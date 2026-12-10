import { SourceError, inlineText, } from "../passage.js";
function object(value, path) {
    if (!value || typeof value !== "object" || Array.isArray(value))
        throw new SourceError("Expected an object", path);
    return value;
}
function array(value, path) {
    if (!Array.isArray(value))
        throw new SourceError("Expected an array", path);
    return value;
}
function string(value, path) {
    if (typeof value !== "string")
        throw new SourceError("Expected a string", path);
    return value;
}
function nonEmptyString(value, path) {
    const text = string(value, path);
    if (!text)
        throw new SourceError("Expected a non-empty string", path);
    return text;
}
function positiveInteger(value, path) {
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1)
        throw new SourceError("Expected a positive integer", path);
    return value;
}
function nonNegativeInteger(value, path, label) {
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0)
        throw new SourceError(`Expected a nonnegative ${label}`, path);
    return value;
}
function oneOf(value, choices, path) {
    if (value === undefined)
        return undefined;
    if (!choices.includes(value))
        throw new SourceError(`Expected ${choices.map((choice) => `"${choice}"`).join(" or ")}`, path);
    return value;
}
function passageTranslation(translation) {
    if (typeof translation.id !== "string")
        return undefined;
    return {
        id: nonEmptyString(translation.id, "$.translation.id"),
        ...(typeof translation.name === "string" ? { name: translation.name } : {}),
        ...(typeof translation.language === "string" ? { language: translation.language } : {}),
        ...(translation.textDirection === "ltr" || translation.textDirection === "rtl"
            ? { direction: translation.textDirection }
            : {}),
    };
}
function spaceAfterNote(node, before, next) {
    return node.kind === "note" && separates(inlineText(before), next);
}
function readFootnotes(chapter) {
    const notes = new Map();
    for (const [i, raw] of array(chapter.footnotes, "$.chapter.footnotes").entries()) {
        const path = `$.chapter.footnotes[${i}]`, note = object(raw, path);
        const noteId = nonNegativeInteger(note.noteId, `${path}.noteId`, "note ID");
        if (notes.has(noteId))
            throw new SourceError("Duplicate note ID", `${path}.noteId`);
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
function formattedInline(raw, path, notes, allowPoem = false) {
    if (typeof raw === "string")
        return { kind: "text", text: raw };
    const item = object(raw, path);
    if ("noteId" in item) {
        if (Object.keys(item).length !== 1)
            throw new SourceError("Invalid footnote reference", path);
        const value = item.noteId;
        // Negative integer references retain the unknown-ID error used by this adapter.
        if (typeof value === "number" && Number.isSafeInteger(value) && value < 0)
            throw new SourceError("Unknown footnote ID", `${path}.noteId`);
        let noteId;
        try {
            noteId = nonNegativeInteger(value, `${path}.noteId`, "note ID");
        }
        catch {
            throw new SourceError("Invalid footnote reference", path);
        }
        const note = notes.get(noteId);
        if (!note)
            throw new SourceError("Unknown footnote ID", `${path}.noteId`);
        const text = note.text;
        return {
            kind: "note",
            text,
            marker: "f",
            caller: note.caller,
            attributes: Object.fromEntries(Object.entries(note).filter(([key]) => key !== "text" && key !== "caller")),
            content: [{ kind: "text", text }],
        };
    }
    if ("text" in item) {
        for (const key of Object.keys(item))
            if (!["text", "poem", "wordsOfJesus", "descriptive"].includes(key))
                throw new SourceError("Unsupported formatted text field", `${path}.${key}`);
        const text = string(item.text, `${path}.text`);
        if ("poem" in item && !allowPoem)
            throw new SourceError("Poetry in a subtitle is not representable", `${path}.poem`);
        for (const key of ["wordsOfJesus", "descriptive"])
            if (item[key] !== undefined && typeof item[key] !== "boolean")
                throw new SourceError("Expected a boolean", `${path}.${key}`);
        let node = { kind: "text", text };
        if (item.wordsOfJesus)
            node = { kind: "wj", children: [node] };
        // A descriptive title (USFM \d) inside a verse stays verse text, marked like USJ char markers.
        if (item.descriptive)
            node = { kind: "char", marker: "d", children: [node] };
        return node;
    }
    throw new SourceError("Unsupported inline content", path);
}
/**
 * Convert a Free Use Bible API standard chapter response without making a network request.
 * The translation's ID, name, language and direction become `passage.translation`; the full
 * translation record is also copied to `passage.metadata.translation`.
 * @param input - Chapter response including translation, book and chapter data.
 * @param wordData - Reserved; any defined value is currently unsupported.
 * @param options - Independent separator projection and note-spacing policies.
 * @returns The chapter as a passage.
 * @throws {SourceError} If input or options are malformed, contain unsupported content, or supply word data.
 */
export function fromFreeUseBible(input, wordData, options = {}) {
    if (wordData !== undefined)
        throw new SourceError("Word annotations are not supported", "$.wordData");
    const policies = object(options, "$.options");
    const projectSeparators = oneOf(policies.separatorProjection, ["none", "simple"], "$.options.separatorProjection") ===
        "simple";
    const restoreNoteSpaces = oneOf(policies.noteSpacing, ["restore", "literal"], "$.options.noteSpacing") !== "literal";
    const root = object(input, "$"), chapter = object(root.chapter, "$.chapter");
    const translation = object(root.translation, "$.translation"), book = object(root.book, "$.book");
    for (const key of ["words", "wordData", "wordAnnotations"]) {
        if (key in root || key in chapter)
            throw new SourceError("Word annotations are not supported", key in root ? `$.${key}` : `$.chapter.${key}`);
    }
    for (const key of ["language", "textDirection", "licenseUrl", "licenseNotes"]) {
        if (key in translation && translation[key] !== null)
            string(translation[key], `$.translation.${key}`);
    }
    if (translation.textDirection !== undefined &&
        !["ltr", "rtl"].includes(String(translation.textDirection)))
        throw new SourceError("Expected ltr or rtl", "$.translation.textDirection");
    const passageTranslationValue = passageTranslation(translation);
    const passage = {
        book: nonEmptyString(book.id, "$.book.id"),
        chapter: positiveInteger(chapter.number, "$.chapter.number"),
        blocks: [],
        ...(passageTranslationValue && { translation: passageTranslationValue }),
        metadata: { translation: { ...translation } },
    };
    const notes = readFootnotes(chapter);
    let block;
    let verse = 0;
    let segment;
    let started = false;
    let pendingMarker;
    let verseTextSoFar = ""; // Whole-verse text, so separators see text from earlier segments.
    const seenVerses = new Set();
    function paragraph(marker) {
        block = { kind: "para", verses: [], ...(marker === undefined ? {} : { marker }) };
        passage.blocks.push(block);
        segment = undefined;
    }
    function ensureSegment() {
        if (!block)
            paragraph(pendingMarker);
        pendingMarker = undefined;
        if (!segment) {
            segment = { verse, start: !started, content: [] };
            started = true;
            block.verses.push(segment);
        }
        return segment;
    }
    function append(node) {
        ensureSegment().content.push(node);
        verseTextSoFar += inlineText([node]);
    }
    // Insert into the current verse segment, outside any character/words-of-Jesus span.
    // Looking past structural items avoids duplicate spaces for a break followed by poetry.
    function projectSeparator(following) {
        if (!projectSeparators)
            return;
        const nextText = following.map(leadingText).find((text) => text !== "") ?? "";
        if (touches(verseTextSoFar, nextText))
            append({ kind: "text", text: " " });
    }
    function closeBlock() {
        block = undefined;
        segment = undefined;
    }
    function openVerse() {
        if (!started)
            ensureSegment();
    }
    const content = array(chapter.content, "$.chapter.content");
    for (const [i, raw] of content.entries()) {
        const path = `$.chapter.content[${i}]`, item = object(raw, path);
        const allowed = item.type === "verse"
            ? ["type", "number", "content"]
            : item.type === "line_break"
                ? ["type", "paragraph"]
                : ["type", "content"];
        for (const key of Object.keys(item))
            if (!allowed.includes(key))
                throw new SourceError("Unsupported chapter content field", `${path}.${key}`);
        if (item.type === "line_break") {
            const marker = item.paragraph === undefined ? undefined : string(item.paragraph, `${path}.paragraph`);
            passage.blocks.push({ kind: "lineBreak", ...(marker === undefined ? {} : { marker }) });
            closeBlock();
            pendingMarker = marker;
            continue;
        }
        if (item.type === "heading") {
            const texts = array(item.content, `${path}.content`).map((value, index) => string(value, `${path}.content[${index}]`));
            passage.blocks.push({ kind: "heading", level: 1, text: texts.join(" ") });
            closeBlock();
            continue;
        }
        if (item.type === "hebrew_subtitle") {
            const parts = array(item.content, `${path}.content`);
            const children = [];
            for (const [index, value] of parts.entries()) {
                const node = formattedInline(value, `${path}.content[${index}]`, notes);
                children.push(node);
                if (restoreNoteSpaces && spaceAfterNote(node, children, parts[index + 1]))
                    children.push({ kind: "text", text: " " });
            }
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
            throw new SourceError("Unsupported chapter content", path, typeof item.type === "string" ? item.type : undefined);
        verse = nonNegativeInteger(item.number, `${path}.number`, "verse number");
        if (seenVerses.has(verse))
            throw new SourceError("Duplicate verse number", `${path}.number`);
        seenVerses.add(verse);
        started = false;
        verseTextSoFar = "";
        segment = undefined;
        const items = array(item.content, `${path}.content`);
        if (items.length === 0)
            ensureSegment();
        for (const [j, part] of items.entries()) {
            const itemPath = `${path}.content[${j}]`;
            if (part && typeof part === "object" && !Array.isArray(part)) {
                const piece = part;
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
                    if (piece.lineBreak !== true ||
                        Object.keys(piece).some((key) => key !== "lineBreak" && key !== "paragraph"))
                        throw new SourceError("Invalid inline line break", itemPath);
                    projectSeparator(items.slice(j + 1));
                    if (piece.paragraph === undefined)
                        append({ kind: "break" });
                    else {
                        openVerse();
                        pendingMarker = string(piece.paragraph, `${itemPath}.paragraph`);
                        closeBlock();
                    }
                    continue;
                }
                if ("poem" in piece) {
                    const level = positiveInteger(piece.poem, `${itemPath}.poem`);
                    if (level > 4)
                        throw new SourceError("Unsupported poetry indent", `${itemPath}.poem`);
                    // The poem item itself carries the text that follows the boundary.
                    projectSeparator(items.slice(j));
                    closeBlock();
                    block = { kind: "poetry", indent: level, verses: [] };
                    passage.blocks.push(block);
                }
                else if ("text" in piece && block?.kind === "poetry") {
                    closeBlock();
                }
            }
            else if (typeof part === "string" && block?.kind === "poetry") {
                closeBlock();
            }
            const node = formattedInline(part, itemPath, notes, true);
            append(node);
            if (restoreNoteSpaces && spaceAfterNote(node, ensureSegment().content, items[j + 1]))
                append({ kind: "text", text: " " });
        }
    }
    return passage;
}
/**
 * Whether a space belongs after a footnote marker. The format drops the space a marker replaces,
 * so "only", marker, "Son" means "only Son". This follows the API's own simple-format generator:
 * text on both sides of the marker, with no whitespace at the boundary, and no new poetry line.
 */
function separates(before, next) {
    const poemLine = !!next && typeof next === "object" && "poem" in next;
    return !poemLine && touches(before, leadingText(next));
}
/** The text a raw content item begins with, or "" for notes, breaks and other structural items. */
function leadingText(part) {
    if (typeof part === "string")
        return part;
    if (part && typeof part === "object" && "text" in part)
        return String(part.text);
    return "";
}
/** Whether `before` and `after` are both non-empty and meet with no whitespace between them. */
function touches(before, after) {
    return before !== "" && after !== "" && !/\s$/.test(before) && !/^\s/.test(after);
}
