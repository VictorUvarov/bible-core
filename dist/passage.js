/** An error locating source content that cannot be represented by an adapter. */
export class SourceError extends Error {
    path;
    marker;
    constructor(message, path, marker) {
        super(`${message} at ${path}${marker === undefined ? "" : ` (${marker})`}`);
        this.path = path;
        this.marker = marker;
        this.name = "SourceError";
    }
}
/**
 * Split visible text at half-open UTF-16 range boundaries and retain every active annotation.
 * Notes and breaks have zero width and wrappers remain intact. Ranges are not validated.
 * @param content - Inline tree whose visible text is measured across all nodes.
 * @param ranges - Ranges and application metadata; choose boundaries that do not split graphemes.
 * @returns A new inline tree with text runs annotated by overlapping original range objects, ordered by start.
 */
export function decorate(content, ranges) {
    return decorateAt(content, ranges, 0);
}
function decorateAt(content, ranges, base) {
    const sorted = [...ranges].sort((a, b) => a.start - b.start);
    let offset = base;
    function visit(nodes) {
        return nodes.flatMap((node) => {
            if (node.kind === "note" || node.kind === "break")
                return [node];
            if (node.kind !== "text")
                return [{ ...node, children: visit(node.children) }];
            const start = offset;
            const end = (offset += node.text.length);
            const bounds = new Set([start, end]);
            for (const range of sorted) {
                if (range.start > start && range.start < end)
                    bounds.add(range.start);
                if (range.end > start && range.end < end)
                    bounds.add(range.end);
            }
            const points = [...bounds].sort((a, b) => a - b);
            return points.slice(0, -1).map((at, i) => ({
                kind: "text",
                text: node.text.slice(at - start, points[i + 1] - start),
                annotations: sorted.filter((range) => range.start <= at && range.end > at),
            }));
        });
    }
    return visit(content);
}
/**
 * Concatenate text recursively, excluding notes and line breaks.
 * @param content - Inline nodes to traverse.
 * @returns The visible text without added separators.
 */
export function inlineText(content) {
    return content
        .map((node) => {
        if (node.kind === "note" || node.kind === "break")
            return "";
        if (node.kind === "text")
            return node.text;
        return inlineText(node.children);
    })
        .join("");
}
function segments(block) {
    if (block.kind === "para" || block.kind === "poetry")
        return block.verses;
    if (block.kind === "table")
        return block.rows.flatMap((row) => row.cells.flatMap((cell) => cell.verses));
    return [];
}
function passageSegments(passage) {
    return passage.blocks.flatMap(segments);
}
function coverageEnd(segment) {
    return segment.identity?.end?.number ?? segment.verse;
}
function findVerseStart(ordered, verse) {
    if (!Number.isSafeInteger(verse))
        return undefined;
    return ordered.find((segment) => segment.start && verse >= segment.verse && verse <= coverageEnd(segment));
}
/** Resolve a covered verse number to its first owning start segment in document order. Non-integers match nothing. */
export function resolveVerse(passage, verse) {
    return findVerseStart(passageSegments(passage), verse);
}
/**
 * Select unique verse groups in document order, including every continuation segment.
 * Coverage includes bridge ends and ignores suffixes. `validatePassage` reports overlapping
 * coverage; if a passage overlaps anyway, the first owning start is used.
 * Missing verses are omitted. Returned segments are the original passage objects.
 */
export function selectVerses(passage, verses) {
    const ordered = passageSegments(passage);
    const startKeys = new Set();
    for (const verse of verses) {
        const start = findVerseStart(ordered, verse);
        if (start)
            startKeys.add(start.verse);
    }
    const groups = new Map();
    for (const segment of ordered) {
        if (!startKeys.has(segment.verse))
            continue;
        const group = groups.get(segment.verse);
        if (group)
            group.push(segment);
        else
            groups.set(segment.verse, [segment]);
    }
    return [...groups.values()];
}
/** Concatenate a verse's visible text in document order without separators. */
export function verseText(passage, verse) {
    return passageSegments(passage)
        .filter((segment) => segment.verse === verse)
        .map((segment) => inlineText(segment.content))
        .join("");
}
const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
const isCount = (value, min) => typeof value === "number" && Number.isSafeInteger(value) && value >= min;
/** Run `visit` for each item of an array, or report that the value is not an array. */
function eachItem(value, path, check, noun, visit) {
    if (!Array.isArray(value))
        return check.report(path, "Expected an array");
    if (check.visiting.has(value))
        return check.report(path, "Expected acyclic content");
    check.visiting.add(value);
    for (let i = 0; i < value.length; i++) {
        if (!(i in value)) {
            check.report(`${path}[${i}]`, `Expected ${noun}`);
            continue;
        }
        visit(value[i], `${path}[${i}]`);
    }
    check.visiting.delete(value);
}
const INLINE_FIELDS = {
    text: (node) => (typeof node.text === "string" ? undefined : ["text", "Expected a string"]),
    note: (node) => (typeof node.text === "string" ? undefined : ["text", "Expected a string"]),
    link: (node) => (typeof node.href === "string" ? undefined : ["href", "Expected a string"]),
    char: (node) => typeof node.marker === "string" && node.marker ? undefined : ["marker", "Expected a marker"],
    em: () => undefined,
    wj: () => undefined,
    break: () => undefined,
};
function checkInline(node, at, check) {
    if (!isObject(node))
        return check.report(at, "Expected an inline node");
    if (typeof node.kind !== "string" || !Object.hasOwn(INLINE_FIELDS, node.kind))
        return check.report(`${at}.kind`, "Unknown inline kind");
    const field = INLINE_FIELDS[node.kind];
    const issue = field(node);
    if (issue)
        check.report(`${at}.${issue[0]}`, issue[1]);
    if (node.kind === "note") {
        if (node.content !== undefined)
            checkInlines(node.content, `${at}.content`, check);
    }
    else if (node.kind !== "text" && node.kind !== "break") {
        checkInlines(node.children, `${at}.children`, check);
    }
}
function checkInlines(nodes, path, check) {
    eachItem(nodes, path, check, "an inline node", (node, at) => checkInline(node, at, check));
}
function checkStart(verse, start, at, check) {
    if (start === true) {
        if (check.started.has(verse))
            check.report(at, `Verse ${verse} starts more than once`);
        check.started.add(verse);
    }
    else if (start !== false)
        check.report(at, "Expected a boolean");
    else if (!check.started.has(verse))
        check.report(at, `Verse ${verse} continues before it starts`);
}
function checkIdentity(verse, identity, at, check) {
    if (identity === undefined)
        return;
    const start = isObject(identity) && isObject(identity.start) ? identity.start.number : undefined;
    const end = isObject(identity) && isObject(identity.end) ? identity.end.number : undefined;
    if (start !== verse)
        check.report(`${at}.start`, "Expected the segment's verse number");
    if (end !== undefined && (!isCount(end, 0) || end < verse))
        check.report(`${at}.end`, "Expected a verse number at or after the start");
}
function checkCoverage(segment, at, check) {
    const bridgeEnd = coverageEnd(segment);
    // Malformed ends are reported by checkIdentity; treat them as covering only the start verse.
    const end = isCount(bridgeEnd, 0) && bridgeEnd > segment.verse ? bridgeEnd : segment.verse;
    for (const [owner, last] of check.covered)
        if (owner !== segment.verse && owner <= end && segment.verse <= last)
            check.report(at, `Verse ${segment.verse} overlaps verses covered by verse ${owner}`);
    check.covered.set(segment.verse, Math.max(check.covered.get(segment.verse) ?? end, end));
}
function checkSegment(segment, at, check) {
    if (!isObject(segment))
        return check.report(at, "Expected a verse segment");
    const verse = segment.verse;
    if (!isCount(verse, 0))
        return check.report(`${at}.verse`, "Expected a verse number");
    checkStart(verse, segment.start, `${at}.start`, check);
    checkIdentity(verse, segment.identity, `${at}.identity`, check);
    checkCoverage(segment, at, check);
    checkInlines(segment.content, `${at}.content`, check);
}
function checkVerses(segments, path, check) {
    eachItem(segments, path, check, "a verse segment", (segment, at) => checkSegment(segment, at, check));
}
function checkHeading(block, at, check) {
    if (!isCount(block.level, 0))
        check.report(`${at}.level`, "Expected a nonnegative integer");
    if (typeof block.text !== "string")
        return check.report(`${at}.text`, "Expected a string");
    if (block.content === undefined)
        return;
    let validContent = true;
    checkInlines(block.content, `${at}.content`, {
        ...check,
        report(path, message) {
            validContent = false;
            check.report(path, message);
        },
    });
    if (validContent && inlineText(block.content) !== block.text)
        check.report(`${at}.text`, "Expected the visible text of content");
}
function checkTable(block, at, check) {
    eachItem(block.rows, `${at}.rows`, check, "a table row", (row, rowPath) => {
        if (!isObject(row))
            return check.report(rowPath, "Expected a table row");
        eachItem(row.cells, `${rowPath}.cells`, check, "a table cell", (cell, cellPath) => {
            if (!isObject(cell))
                return check.report(cellPath, "Expected a table cell");
            if (cell.colspan !== undefined && !isCount(cell.colspan, 1))
                check.report(`${cellPath}.colspan`, "Expected a positive integer");
            checkVerses(cell.verses, `${cellPath}.verses`, check);
        });
    });
}
function checkBlock(block, at, check) {
    if (!isObject(block))
        return check.report(at, "Expected a block");
    switch (block.kind) {
        case "heading":
            return checkHeading(block, at, check);
        case "poetry":
            if (![1, 2, 3, 4].includes(block.indent))
                check.report(`${at}.indent`, "Expected 1, 2, 3 or 4");
            return checkVerses(block.verses, `${at}.verses`, check);
        case "para":
            return checkVerses(block.verses, `${at}.verses`, check);
        case "table":
            return checkTable(block, at, check);
        case "lineBreak":
            return;
        default:
            check.report(`${at}.kind`, "Unknown block kind");
    }
}
function checkTranslation(translation, check) {
    if (translation === undefined)
        return;
    if (!isObject(translation))
        return check.report("$.translation", "Expected an object");
    if (typeof translation.id !== "string" || !translation.id)
        check.report("$.translation.id", "Expected a translation ID");
    if (translation.direction !== undefined &&
        !["ltr", "rtl"].includes(translation.direction))
        check.report("$.translation.direction", "Expected ltr or rtl");
}
/**
 * Check a value against the guarantees documented for `Passage`, for adapter tests and untrusted input.
 * @param passage - Value to check; it need not be typed as a passage.
 * @returns Every issue found, in document order; empty when the passage meets all guarantees.
 */
export function validatePassage(passage) {
    if (!isObject(passage))
        return [{ path: "$", message: "Expected an object" }];
    const issues = [];
    let path = "$";
    const check = {
        report: (at, message) => void issues.push({ path: at, message }),
        visiting: new WeakSet(),
        started: new Set(),
        covered: new Map(),
    };
    try {
        path = "$.book";
        if (typeof passage.book !== "string" || !passage.book)
            check.report("$.book", "Expected a book code");
        path = "$.chapter";
        if (!isCount(passage.chapter, 1))
            check.report("$.chapter", "Expected a positive integer");
        path = "$.translation";
        checkTranslation(passage.translation, check);
        path = "$.blocks";
        eachItem(passage.blocks, "$.blocks", check, "a block", (block, at) => {
            path = at;
            checkBlock(block, at, check);
        });
    }
    catch (error) {
        issues.push({
            path,
            message: `value could not be read: ${error instanceof Error ? error.message : String(error)}`,
        });
    }
    return issues;
}
/** Decorate verse-relative UTF-16 ranges and record each segment's offset. Ranges are not validated or clamped. */
export function decoratePassage(passage, ranges) {
    const offsets = new Map();
    function decorateSegment(segment) {
        const offset = offsets.get(segment.verse) ?? 0;
        const end = offset + inlineText(segment.content).length;
        const matching = (ranges.get(segment.verse) ?? []).filter((range) => range.start < end && range.end > offset);
        offsets.set(segment.verse, end);
        return { ...segment, offset, content: decorateAt(segment.content, matching, offset) };
    }
    return {
        ...passage,
        blocks: passage.blocks.map((block) => {
            if (block.kind === "para" || block.kind === "poetry") {
                return { ...block, verses: block.verses.map(decorateSegment) };
            }
            if (block.kind === "table") {
                return {
                    ...block,
                    rows: block.rows.map((row) => ({
                        ...row,
                        cells: row.cells.map((cell) => ({ ...cell, verses: cell.verses.map(decorateSegment) })),
                    })),
                };
            }
            return block;
        }),
    };
}
