/**
 * These oracles hold the adapters to their fail-or-preserve contract: unsupported
 * USJ marker children and empty identifiers must be rejected at their source,
 * while representable verses retain their text and have one numeric start.
 * They own the public USJ and Free Use Bible conversion paths.
 *
 * fromUsj(documentWithVerseChildren) // → located SourceError
 * fromUsj(documentWithLabels1aAnd1b) // → one numeric start, both texts and suffixes
 * fromUsj(documentWithRepeatedLabel1) // → located SourceError
 * fromFreeUseBible(chapterWithEmptyBookId) // → located SourceError
 * fromFreeUseBible(validChapter) // → complete, valid Passage
 *
 * A suffix changes a source label, not the numeric verse used by anchors. Thus
 * 1a and 1b retain distinct identities but share one start. Repeated identical
 * start labels are malformed. Markers may have absent or empty child arrays;
 * nonempty arrays must not vanish silently.
 *
 * For every supported marker position, nonempty unrepresentable children are
 * rejected with SourceError at that content path. For every generated verse
 * pair, valid distinct labels preserve text and identity with one start per
 * numeric verse, and repeated labels are rejected. For every generated Free Use
 * Bible identifier pair, empty identifiers are rejected and nonempty ones retained.
 * Authority: docs/adapters.md, Write an adapter; docs/passage-model.md, Guarantees;
 * packages/bible-core/docs/API.md, Source adapters. Decision by Victor (GitHub
 * VictorUvarov), 2026-12-09: the three adapter findings are bugs requiring fixes.
 *
 * The model builds the complete expected passage directly from verse labels
 * and text, without calling any production helper. Each history is one public
 * conversion; the driver observes its return or error, and the check compares
 * it with the model at return. Separate constructed histories force each defect
 * and its valid neighbor. Calibrations plant an incorrect observation to show
 * that each check can reject it.
 *
 * Limits: the grammar covers two verses per chapter in prose paragraphs,
 * continuations, two-chapter USJ documents, and marker children containing text
 * or a sidebar. It does not establish conversion of poetry, tables, notes,
 * arbitrary unknown inputs,
 * or other malformed structures. Those remain contracts of separate adapter
 * work.
 */
import fc from "fast-check";
import { differs, oracleProperty, pass } from "@tanstack/oracles";
import type { Observation, OraclePropertyOptions } from "@tanstack/oracles";
import { fromUsj, fromUsjChapters } from "../src/adapters/usj.ts";
import { fromFreeUseBible } from "../src/adapters/freeUseBible.ts";
import { SourceError } from "../src/passage.ts";
import type { Passage } from "../src/passage.ts";

type History = {
  adapter: "usj" | "chapters" | "free";
  kind: string;
  verse: number;
  first: string;
  second: string;
  split: boolean;
  sidebar: boolean;
  multiChapter: boolean;
  continuation: boolean;
};

type Plan = { history: History; input: unknown };
type Result =
  | { returned: Passage | Passage[] }
  | { sourceError: boolean; path: string | undefined };

const limits =
  "Two prose verses per chapter, optional continuations and a second USJ chapter; marker child payloads and empty identifiers. Other structures and malformed inputs are not established.";

const authority =
  "docs/adapters.md#write-an-adapter; docs/passage-model.md#guarantees; packages/bible-core/docs/API.md#source-adapters. Victor (GitHub VictorUvarov), 2026-12-09: fix all three adapter findings.";

// Strings vary Unicode and empty text; verse numbers vary identity independently
// of the chosen defect. Kinds select source shapes, never expected observations.
function grammar(adapters: History["adapter"][], kinds: string[]): fc.Arbitrary<History> {
  return fc.oneof(
    ...adapters.map((adapter) =>
      fc.record({
        adapter: fc.constant(adapter),
        kind: fc.constantFrom(...kinds.filter((kind) => adapter !== "free" || kind !== "suffix")),
        verse: fc.integer({ min: 1, max: 176 }),
        first: fc.string({ unit: "binary", maxLength: 24 }),
        second: fc.string({ unit: "binary", maxLength: 24 }),
        split: fc.boolean(),
        sidebar: fc.boolean(),
        multiChapter: fc.boolean(),
        continuation: fc.boolean(),
      }),
    ),
  );
}

// The resolver creates fresh source data for each run, including calibrations.
function resolve(history: History): Plan {
  const { adapter, kind, verse, first, second, split } = history;
  const numbers = kind === "duplicate" ? [verse, verse] : [verse, verse + 1];

  if (adapter === "free") {
    const content: unknown[] = [{ type: "verse", number: numbers[0], content: [first] }];
    if (split) content.push({ type: "line_break" });
    content.push({ type: "verse", number: numbers[1], content: [second] });

    return {
      history,
      input: {
        translation: { id: kind === "emptyTranslation" ? "" : "test" },
        book: { id: kind === "emptyBook" ? "" : "JHN" },
        chapter: { number: 1, footnotes: [], content },
      },
    };
  }

  const labels = kind === "suffix" ? [`${verse}a`, `${verse}b`] : numbers;
  const starts = labels.map((number) => ({ type: "verse", number }));

  const paragraphs = split
    ? [
        { type: "para", marker: "p", content: [starts[0], first] },
        { type: "para", marker: "p", content: [starts[1], second] },
      ]
    : [{ type: "para", marker: "p", content: [starts[0], first, starts[1], second] }];

  const book = { type: "book", code: "JHN" };
  const chapter = { type: "chapter", number: 1 };
  const targets = { book, chapter, verse: starts[0] };

  if (kind === "book" || kind === "chapter" || kind === "verse") {
    Object.assign(targets[kind], {
      content: history.sidebar ? [{ type: "sidebar", marker: "esb", content: [first] }] : [first],
    });
  } else if (kind === "emptyChildren") {
    for (const target of Object.values(targets)) Object.assign(target, { content: [] });
  }

  const content: unknown[] = [book, chapter, ...paragraphs];
  if (history.continuation) content.push({ type: "para", marker: "p", content: [first] });
  if (adapter === "chapters" && history.multiChapter)
    content.push({ type: "chapter", number: 2 }, ...structuredClone(content.slice(2)));

  return { history, input: { type: "USJ", content } };
}

// Expected data comes from the documented source schema. In particular, the
// numeric grouping rule differs from production's old 'every marker starts' rule.
function model({ history: h }: Plan): Result {
  const markerPaths: Record<string, string> = {
    book: "$.content[0].content",
    chapter: "$.content[1].content",
    verse: "$.content[2].content[0].content",
    emptyBook: "$.book.id",
    emptyTranslation: "$.translation.id",
  };

  if (markerPaths[h.kind]) return { sourceError: true, path: markerPaths[h.kind] };

  if (h.kind === "duplicate") {
    return {
      sourceError: true,
      path:
        h.adapter === "free"
          ? `$.chapter.content[${h.split ? 2 : 1}].number`
          : h.split
            ? "$.content[3].content[0].number"
            : "$.content[2].content[2].number",
    };
  }

  const verses = [h.first, h.second].map((text, i) => {
    const verse = h.verse + (h.kind === "suffix" ? 0 : i);
    const content = [{ kind: "text" as const, text }];
    const start = i === 0 || h.kind !== "suffix";

    return h.adapter === "free"
      ? { verse, start, content }
      : {
          verse,
          start,
          content,
          identity: {
            start: { number: verse, ...(h.kind === "suffix" ? { suffix: i ? "b" : "a" } : {}) },
          },
        };
  });

  const blocks: Passage["blocks"] = [];

  for (const group of h.split ? verses.map((verse) => [verse]) : [verses]) {
    if (h.adapter === "free" && blocks.length) blocks.push({ kind: "lineBreak" });

    blocks.push({
      kind: "para",
      verses: group,
      ...(h.adapter === "free" ? {} : { marker: "p", attributes: undefined }),
    });
  }

  if (h.adapter !== "free" && h.continuation) {
    blocks.push({
      kind: "para",
      marker: "p",
      attributes: undefined,
      verses: [{ ...verses[1], start: false, content: [{ kind: "text", text: h.first }] }],
    });
  }

  const passage: Passage = {
    book: "JHN",
    chapter: 1,
    blocks,
    ...(h.adapter === "free"
      ? { translation: { id: "test" }, metadata: { translation: { id: "test" } } }
      : {}),
  };

  return {
    returned:
      h.adapter === "chapters"
        ? [passage, ...(h.multiChapter ? [{ ...structuredClone(passage), chapter: 2 }] : [])]
        : passage,
  };
}

// The driver records the complete public result and catches production errors,
// so a crash is judged by the law rather than mistaken for a test setup failure.
function driver(plan: Plan, observe: (checkpoint: string, value: unknown) => void): void {
  const before = structuredClone(plan.input);
  let result: Result;

  try {
    const convert = { usj: fromUsj, chapters: fromUsjChapters, free: fromFreeUseBible }[
      plan.history.adapter
    ];

    result = { returned: convert(plan.input) };
  } catch (error) {
    result = {
      sourceError: error instanceof SourceError,
      path: error instanceof SourceError ? error.path : undefined,
    };
  }

  observe("return", result);
  observe("input", { before, after: plan.input });
}

// Each law has its own generated campaign and mandatory histories. The checker
// accepts no substitute output: rejected valid input is a violation too.
function register(
  id: string,
  statement: string,
  adapters: History["adapter"][],
  kinds: string[],
): void {
  // A chapter resets verse ownership; a paragraph preserves it. These histories
  // keep the same complete-passage model and make both boundaries observable.
  const extra = adapters.includes("chapters") ? ["chapter-reset", "continuation"] : [];

  const check: OraclePropertyOptions<History, Result, Plan>["check"] = (_plan, trace, expected) => {
    const input = trace.find((item) => item.checkpoint === "input")?.value as
      | { before: unknown; after: unknown }
      | undefined;

    return (
      differs("return", id, trace.find((item) => item.checkpoint === "return")?.value, expected) ??
      differs("input", id, input?.after, input?.before) ??
      pass
    );
  };

  oracleProperty({
    id,
    owns: [
      "packages/bible-core/src/adapters/usj.ts#fromUsj",
      "packages/bible-core/src/adapters/freeUseBible.ts#fromFreeUseBible",
    ],
    law: { statement, authority, limits },
    histories: {
      arbitrary: grammar(adapters, kinds),
      runs: 100,
      fixedSeeds: [20261209],
      states: [...kinds, ...extra],
      constructed: [
        ...kinds.map((kind) => ({
          name: kind,
          enters: [kind],
          build: (base: History): History => ({
            ...base,
            kind,
            adapter: kind === "suffix" && base.adapter === "free" ? "usj" : base.adapter,
          }),
        })),
        ...extra.map((state) => ({
          name: state,
          enters: ["valid", state],
          build: (base: History): History => ({
            ...base,
            kind: "valid",
            adapter: state === "chapter-reset" ? "chapters" : "usj",
            multiChapter: state === "chapter-reset",
            continuation: state === "continuation",
          }),
        })),
      ],
    },
    resolve,
    model,
    reached: ({ history: h }) => [
      h.kind,
      ...(["valid", "emptyChildren", "suffix"].includes(h.kind) && h.adapter !== "free"
        ? [
            ...(h.multiChapter && h.adapter === "chapters" ? ["chapter-reset"] : []),
            ...(h.continuation ? ["continuation"] : []),
          ]
        : []),
    ],
    driver,
    check,
    calibrations: [
      {
        name: "wrong public return",
        law: id,
        history: { constructed: "valid" },
        corrupt: (trace: readonly Observation[]) =>
          trace.map((item) =>
            item.checkpoint === "return" ? { ...item, value: { returned: null } } : item,
          ),
      },
    ],
  });
}

register(
  "usj-marker-content",
  "For every generated USJ marker position, nonempty unrepresentable children produce a located SourceError; absent or empty children preserve the complete valid passage.",
  ["usj", "chapters"],
  ["valid", "emptyChildren", "book", "chapter", "verse"],
);

register(
  "adapter-verse-starts",
  "For every generated verse pair, distinct labels preserve the complete passage with one start per numeric verse, and repeated identical start labels produce a located SourceError.",
  ["usj", "chapters", "free"],
  ["valid", "duplicate", "suffix"],
);

register(
  "adapter-identifiers",
  "For every generated Free Use Bible identifier pair, empty identifiers produce a located SourceError and nonempty identifiers preserve the complete passage.",
  ["free"],
  ["valid", "emptyBook", "emptyTranslation"],
);
