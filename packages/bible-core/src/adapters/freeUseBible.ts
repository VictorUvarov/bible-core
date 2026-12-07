import {
  SourceError,
  inlineText,
  type Block,
  type Inline,
  type Passage,
  type VerseSegment,
} from "../passage.ts";

type RecordValue = Record<string, unknown>;

function object(value: unknown, path: string): RecordValue {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new SourceError("Expected an object", path);

  return value as RecordValue;
}

function array(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) throw new SourceError("Expected an array", path);

  return value;
}

function string(value: unknown, path: string): string {
  if (typeof value !== "string") throw new SourceError("Expected a string", path);

  return value;
}

function positiveInteger(value: unknown, path: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1)
    throw new SourceError("Expected a positive integer", path);

  return value;
}

function nonNegativeInteger(value: unknown, path: string, label: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0)
    throw new SourceError(`Expected a nonnegative ${label}`, path);

  return value;
}

function readFootnotes(chapter: RecordValue): Map<number, RecordValue> {
  const notes = new Map<number, RecordValue>();

  for (const [i, raw] of array(chapter.footnotes, "$.chapter.footnotes").entries()) {
    const path = `$.chapter.footnotes[${i}]`,
      note = object(raw, path);

    const noteId = nonNegativeInteger(note.noteId, `${path}.noteId`, "note ID");
    if (notes.has(noteId)) throw new SourceError("Duplicate note ID", `${path}.noteId`);
    string(note.text, `${path}.text`);
    if (note.caller !== null && typeof note.caller !== "string")
      throw new SourceError("Expected a string or null caller", `${path}.caller`);

    if (note.reference !== undefined) {
      const reference = object(note.reference, `${path}.reference`);
      positiveInteger(reference.chapter, `${path}.reference.chapter`);
      nonNegativeInteger(reference.verse, `${path}.reference.verse`, "verse number");
    }

    notes.set(noteId, note);
  }

  return notes;
}

function formattedInline(
  raw: unknown,
  path: string,
  notes: ReadonlyMap<number, RecordValue>,
  allowPoem = false,
): Inline {
  if (typeof raw === "string") return { kind: "text", text: raw };
  const item = object(raw, path);

  if ("noteId" in item) {
    if (Object.keys(item).length !== 1) throw new SourceError("Invalid footnote reference", path);
    const value = item.noteId;
    // Negative integer references retain the unknown-ID error used by this adapter.
    if (typeof value === "number" && Number.isSafeInteger(value) && value < 0)
      throw new SourceError("Unknown footnote ID", `${path}.noteId`);
    let noteId: number;

    try {
      noteId = nonNegativeInteger(value, `${path}.noteId`, "note ID");
    } catch {
      throw new SourceError("Invalid footnote reference", path);
    }

    const note = notes.get(noteId);
    if (!note) throw new SourceError("Unknown footnote ID", `${path}.noteId`);
    const text = note.text as string;

    return {
      kind: "note",
      text,
      marker: "f",
      caller: note.caller as string | null,
      attributes: Object.fromEntries(
        Object.entries(note).filter(([key]) => key !== "text" && key !== "caller"),
      ),
      content: [{ kind: "text", text }],
    };
  }

  if ("text" in item) {
    for (const key of Object.keys(item))
      if (!["text", "poem", "wordsOfJesus"].includes(key))
        throw new SourceError("Unsupported formatted text field", `${path}.${key}`);
    const text = string(item.text, `${path}.text`);
    if ("poem" in item && !allowPoem)
      throw new SourceError("Poetry in a subtitle is not representable", `${path}.poem`);
    if (item.wordsOfJesus !== undefined && typeof item.wordsOfJesus !== "boolean")
      throw new SourceError("Expected a boolean", `${path}.wordsOfJesus`);
    const child: Inline = { kind: "text", text };

    return item.wordsOfJesus ? { kind: "wj", children: [child] } : child;
  }

  throw new SourceError("Unsupported inline content", path);
}

/**
 * Convert a Free Use Bible API standard chapter response without making a network request.
 * Translation metadata is copied to the resulting passage.
 * @param input - Chapter response including translation, book and chapter data.
 * @param wordData - Reserved; any defined value is currently unsupported.
 * @returns The chapter as a passage.
 * @throws {SourceError} If input is malformed, contains unsupported content, or supplies word data.
 */
export function fromFreeUseBible(input: unknown, wordData?: unknown): Passage {
  if (wordData !== undefined)
    throw new SourceError("Word annotations are not supported", "$.wordData");

  const root = object(input, "$"),
    chapter = object(root.chapter, "$.chapter");

  const translation = object(root.translation, "$.translation"),
    book = object(root.book, "$.book");

  for (const key of ["words", "wordData", "wordAnnotations"]) {
    if (key in root || key in chapter)
      throw new SourceError(
        "Word annotations are not supported",
        key in root ? `$.${key}` : `$.chapter.${key}`,
      );
  }

  for (const key of ["language", "textDirection", "licenseUrl", "licenseNotes"]) {
    if (key in translation && translation[key] !== null)
      string(translation[key], `$.translation.${key}`);
  }

  if (
    translation.textDirection !== undefined &&
    !["ltr", "rtl"].includes(String(translation.textDirection))
  )
    throw new SourceError("Expected ltr or rtl", "$.translation.textDirection");

  const passage: Passage = {
    book: string(book.id, "$.book.id"),
    chapter: positiveInteger(chapter.number, "$.chapter.number"),
    blocks: [],
    metadata: { translation: { ...translation } },
  };

  const notes = readFootnotes(chapter);
  let block: Extract<Block, { kind: "para" | "poetry" }> | undefined;
  let verse = 0;
  let segment: VerseSegment | undefined;
  let started = false;
  let pendingMarker: string | undefined;

  function paragraph(marker?: string): void {
    block = { kind: "para", verses: [], ...(marker === undefined ? {} : { marker }) };
    passage.blocks.push(block);
    segment = undefined;
  }

  function ensureSegment(): VerseSegment {
    if (!block) paragraph(pendingMarker);
    pendingMarker = undefined;

    if (!segment) {
      segment = { verse, start: !started, content: [] };
      started = true;
      block!.verses.push(segment);
    }

    return segment;
  }

  function append(node: Inline): void {
    ensureSegment().content.push(node);
  }

  function closeBlock(): void {
    block = undefined;
    segment = undefined;
  }

  function openVerse(): void {
    if (!started) ensureSegment();
  }

  const content = array(chapter.content, "$.chapter.content");

  for (const [i, raw] of content.entries()) {
    const path = `$.chapter.content[${i}]`,
      item = object(raw, path);

    const allowed =
      item.type === "verse"
        ? ["type", "number", "content"]
        : item.type === "line_break"
          ? ["type", "paragraph"]
          : ["type", "content"];

    for (const key of Object.keys(item))
      if (!allowed.includes(key))
        throw new SourceError("Unsupported chapter content field", `${path}.${key}`);

    if (item.type === "line_break") {
      const marker =
        item.paragraph === undefined ? undefined : string(item.paragraph, `${path}.paragraph`);

      passage.blocks.push({ kind: "lineBreak", ...(marker === undefined ? {} : { marker }) });
      closeBlock();
      pendingMarker = marker;
      continue;
    }

    if (item.type === "heading") {
      const texts = array(item.content, `${path}.content`).map((value, index) =>
        string(value, `${path}.content[${index}]`),
      );

      passage.blocks.push({ kind: "heading", level: 1, text: texts.join(" ") });
      closeBlock();
      continue;
    }

    if (item.type === "hebrew_subtitle") {
      const children = array(item.content, `${path}.content`).map((value, index) =>
        formattedInline(value, `${path}.content[${index}]`, notes),
      );

      const text = inlineText(children);

      passage.blocks.push({
        kind: "heading",
        level: 0,
        marker: "hebrew_subtitle",
        text,
        content: children,
      });

      closeBlock();
      continue;
    }

    if (item.type !== "verse")
      throw new SourceError(
        "Unsupported chapter content",
        path,
        typeof item.type === "string" ? item.type : undefined,
      );
    verse = nonNegativeInteger(item.number, `${path}.number`, "verse number");
    started = false;
    segment = undefined;
    const items = array(item.content, `${path}.content`);
    if (items.length === 0) ensureSegment();

    for (const [j, part] of items.entries()) {
      const itemPath = `${path}.content[${j}]`;

      if (part && typeof part === "object" && !Array.isArray(part)) {
        const piece = part as RecordValue;

        if ("heading" in piece) {
          if (Object.keys(piece).length !== 1)
            throw new SourceError("Invalid inline heading", itemPath);
          openVerse();

          passage.blocks.push({
            kind: "heading",
            level: 1,
            text: string(piece.heading, `${itemPath}.heading`),
          });

          closeBlock();
          continue;
        }

        if ("lineBreak" in piece) {
          if (
            piece.lineBreak !== true ||
            Object.keys(piece).some((key) => key !== "lineBreak" && key !== "paragraph")
          )
            throw new SourceError("Invalid inline line break", itemPath);

          if (piece.paragraph === undefined) append({ kind: "break" });
          else {
            openVerse();
            pendingMarker = string(piece.paragraph, `${itemPath}.paragraph`);
            closeBlock();
          }

          continue;
        }

        if ("poem" in piece) {
          const level = positiveInteger(piece.poem, `${itemPath}.poem`);
          if (level > 4) throw new SourceError("Unsupported poetry indent", `${itemPath}.poem`);
          closeBlock();
          block = { kind: "poetry", indent: level as 1 | 2 | 3 | 4, verses: [] };
          passage.blocks.push(block);
        } else if ("text" in piece && block?.kind === "poetry") {
          closeBlock();
        }
      } else if (typeof part === "string" && block?.kind === "poetry") {
        closeBlock();
      }

      append(formattedInline(part, itemPath, notes, true));
    }
  }

  return passage;
}
