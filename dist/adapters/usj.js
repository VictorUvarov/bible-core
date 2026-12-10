import { SourceError, inlineText, } from "../passage.js";
// Milestones carry no text, so their children cannot be represented.
const MILESTONE_TYPES = new Set(["chapter", "verse"]);
function readNode(value, path) {
    if (!value || typeof value !== "object" || Array.isArray(value))
        throw new SourceError("Expected a USJ node", path);
    const node = value;
    if (typeof node.type !== "string")
        throw new SourceError("Expected a node type", `${path}.type`);
    if (node.marker !== undefined && typeof node.marker !== "string")
        throw new SourceError("Expected a marker string", `${path}.marker`);
    if (node.caller !== undefined && node.caller !== null && typeof node.caller !== "string")
        throw new SourceError("Expected a string or null caller", `${path}.caller`, node.marker);
    if (node.number !== undefined &&
        typeof node.number !== "string" &&
        typeof node.number !== "number")
        throw new SourceError("Expected a string or number", `${path}.number`, node.marker);
    if (node.content !== undefined && !Array.isArray(node.content))
        throw new SourceError("Expected an array", `${path}.content`, node.marker);
    if (node.content?.length && MILESTONE_TYPES.has(node.type))
        throw new SourceError("Content on this marker is not representable", `${path}.content`, node.marker ?? node.type);
    return node;
}
const BASE_OMIT = ["type", "marker", "content"];
const HEADING_MARKER = /^(?:s[1-4]?|ms\d*|d)$/;
const PARA_MARKER = /^(?:p|m|pi\d*)$/;
function nodeChildren(node) {
    return node.content ?? [];
}
function attributes(node, omit) {
    const value = Object.fromEntries(Object.entries(node).filter(([key]) => !omit.includes(key)));
    return Object.keys(value).length ? value : undefined;
}
function flattenNoteText(nodes) {
    return nodes
        .map((node) => {
        if (node.kind === "text")
            return node.text;
        if (node.kind === "break")
            return "";
        if (node.kind === "note")
            return node.text;
        return flattenNoteText(node.children);
    })
        .join("");
}
/** Suffixes compare case-insensitively; the source case is kept in the identity. */
function suffixKey(label) {
    return label.suffix?.toLowerCase() ?? "";
}
function verseIdentity(number, path) {
    const match = /^([1-9]\d*)([a-z]?)(?:-([1-9]\d*)([a-z]?))?$/i.exec(String(number));
    if (!match)
        throw new SourceError("Invalid verse label", path, String(number));
    const start = { number: Number(match[1]), ...(match[2] ? { suffix: match[2] } : {}) };
    const end = match[3]
        ? { number: Number(match[3]), ...(match[4] ? { suffix: match[4] } : {}) }
        : undefined;
    if (!Number.isSafeInteger(start.number) ||
        (end &&
            (!Number.isSafeInteger(end.number) ||
                end.number < start.number ||
                (end.number === start.number && suffixKey(end) < suffixKey(start)))))
        throw new SourceError("Invalid verse range", path, String(number));
    return { start, ...(end ? { end } : {}) };
}
function inline(nodes, path, single = false) {
    return nodes.flatMap((value, i) => {
        const at = single ? path : `${path}[${i}]`;
        if (typeof value === "string")
            return [{ kind: "text", text: value }];
        const node = readNode(value, at);
        if (node.type === "note") {
            const content = inline(nodeChildren(node), `${at}.content`);
            return [
                {
                    kind: "note",
                    marker: node.marker,
                    caller: node.caller,
                    text: flattenNoteText(content),
                    content,
                    attributes: attributes(node, [...BASE_OMIT, "caller"]),
                },
            ];
        }
        if (node.type !== "char")
            throw new SourceError("Unsupported inline structure", at, node.marker ?? node.type);
        const children = inline(nodeChildren(node), `${at}.content`);
        const extra = attributes(node, BASE_OMIT);
        const metadata = { marker: node.marker, ...(extra ? { attributes: extra } : {}) };
        if (node.marker === "wj")
            return [{ kind: "wj", children, ...metadata }];
        if (node.marker === "add" || node.marker === "it")
            return [{ kind: "em", children, ...metadata }];
        if (!node.marker)
            throw new SourceError("Missing character marker", at);
        return [{ kind: "char", children, ...metadata, marker: node.marker }];
    });
}
function headingBlock(node, at) {
    const marker = node.marker ?? "";
    const content = inline(nodeChildren(node), `${at}.content`);
    return {
        kind: "heading",
        level: marker === "d" ? 0 : Number(marker.match(/\d+/)?.[0] ?? 1),
        text: inlineText(content),
        marker,
        content,
        attributes: attributes(node, BASE_OMIT),
    };
}
function tableCell(node, at) {
    if ((node.type !== "table:cell" && node.type !== "cell") || !node.marker)
        throw new SourceError("Expected table cell", at, node.marker ?? node.type);
    const { marker, align, colspan } = node;
    const extra = attributes(node, [...BASE_OMIT, "align", "colspan"]);
    if (align !== undefined && typeof align !== "string")
        throw new SourceError("Invalid cell alignment", at, marker);
    const span = typeof colspan === "string" && /^[1-9]\d*$/.test(colspan) ? Number(colspan) : colspan;
    if (span !== undefined && (typeof span !== "number" || !Number.isSafeInteger(span) || span < 1))
        throw new SourceError("Invalid cell span", `${at}.colspan`, marker);
    return {
        marker,
        verses: [],
        ...(align === undefined ? {} : { align }),
        ...(span === undefined ? {} : { colspan: span }),
        ...(extra ? { attributes: extra } : {}),
    };
}
/**
 * Convert a USJ document to passages in chapter order.
 * @param input - A USJ document with a book, one or more chapters, and supported structures.
 * @returns One passage per chapter, in document order.
 * @throws {SourceError} If input is malformed, contains no chapter, or uses an unsupported structure.
 */
export function fromUsjChapters(input) {
    const usj = readNode(input, "$");
    if (usj.type !== "USJ")
        throw new SourceError("Expected a USJ document", "$", usj.type);
    if (!Array.isArray(usj.content))
        throw new SourceError("Expected an array", "$.content");
    const passages = [];
    let book = "";
    let passage;
    let identity;
    let container;
    let segment;
    const startLabels = new Set();
    // Last verse covered in this chapter by each owning numeric verse.
    const coverageEnd = new Map();
    function append(nodes, path) {
        if (!container || !identity)
            throw new SourceError("Inline content outside a verse", path);
        if (!nodes.length)
            return;
        if (!segment) {
            segment = { verse: identity.start.number, identity, start: false, content: [] };
            container.verses.push(segment);
        }
        segment.content.push(...nodes);
    }
    function closeBlock() {
        container = undefined;
        segment = undefined;
    }
    function visit(nodes, path) {
        for (let i = 0; i < nodes.length; i++) {
            const value = nodes[i];
            const at = `${path}[${i}]`;
            if (typeof value === "string") {
                append([{ kind: "text", text: value }], at);
                continue;
            }
            const node = readNode(value, at);
            if (node.type === "book") {
                if (typeof node.code !== "string" || !node.code)
                    throw new SourceError("Missing book code", at);
                book = node.code;
                // Book content is the `\id` description, which the passage model omits.
                continue;
            }
            if (node.type === "chapter") {
                if (node.number === undefined && node.eid !== undefined)
                    continue;
                if (!book)
                    throw new SourceError("Chapter has no book", at);
                const chapter = Number(node.number);
                if (!Number.isSafeInteger(chapter) || chapter < 1)
                    throw new SourceError("Invalid chapter", at, String(node.number));
                passage = { book, chapter, blocks: [] };
                passages.push(passage);
                identity = undefined;
                startLabels.clear();
                coverageEnd.clear();
                closeBlock();
                continue;
            }
            if (!passage)
                throw new SourceError("Content outside a chapter", at, node.marker ?? node.type);
            if (node.type === "verse") {
                if (node.number === undefined && node.eid !== undefined)
                    continue;
                if (node.number === undefined)
                    throw new SourceError("Missing verse label", at);
                if (!container)
                    throw new SourceError("Verse outside a paragraph or cell", at);
                identity = verseIdentity(node.number, at);
                const label = `${identity.start.number}${suffixKey(identity.start)}`;
                if (startLabels.has(label))
                    throw new SourceError("Duplicate verse label", `${at}.number`, String(node.number));
                startLabels.add(label);
                // Coverage ignores suffixes: 4b after 3-4a is rejected because verse 4 would have two owners.
                const owner = identity.start.number;
                const last = identity.end?.number ?? owner;
                for (const [other, end] of coverageEnd)
                    if (other !== owner && other <= last && owner <= end)
                        throw new SourceError("Overlapping verse coverage", `${at}.number`, String(node.number));
                segment = { verse: owner, identity, start: !coverageEnd.has(owner), content: [] };
                coverageEnd.set(owner, Math.max(coverageEnd.get(owner) ?? owner, last));
                container.verses.push(segment);
                continue;
            }
            if (node.type === "para") {
                const marker = node.marker ?? "";
                if (HEADING_MARKER.test(marker)) {
                    passage.blocks.push(headingBlock(node, at));
                    closeBlock();
                    continue;
                }
                const poetry = /^q([1-4])$/.exec(marker);
                if (!poetry && !PARA_MARKER.test(marker))
                    throw new SourceError("Unsupported paragraph marker", at, marker);
                const block = poetry
                    ? {
                        kind: "poetry",
                        indent: Number(poetry[1]),
                        verses: [],
                        marker,
                        attributes: attributes(node, BASE_OMIT),
                    }
                    : {
                        kind: "para",
                        verses: [],
                        marker,
                        attributes: attributes(node, BASE_OMIT),
                    };
                passage.blocks.push(block);
                closeBlock();
                container = block;
                visit(nodeChildren(node), `${at}.content`);
                continue;
            }
            if (node.type === "table") {
                const table = {
                    kind: "table",
                    rows: [],
                    attributes: attributes(node, ["type", "content"]),
                };
                passage.blocks.push(table);
                closeBlock();
                for (const [rowIndex, rawRow] of nodeChildren(node).entries()) {
                    const rowPath = `${at}.content[${rowIndex}]`;
                    const row = readNode(rawRow, rowPath);
                    if (row.type !== "table:row" && row.type !== "row")
                        throw new SourceError("Expected table row", rowPath, row.type);
                    const cells = [];
                    table.rows.push({
                        cells,
                        marker: row.marker,
                        attributes: attributes(row, BASE_OMIT),
                    });
                    for (const [cellIndex, rawCell] of nodeChildren(row).entries()) {
                        const cellPath = `${rowPath}.content[${cellIndex}]`;
                        const cell = readNode(rawCell, cellPath);
                        const target = tableCell(cell, cellPath);
                        cells.push(target);
                        closeBlock();
                        container = target;
                        visit(nodeChildren(cell), `${cellPath}.content`);
                    }
                }
                closeBlock();
                continue;
            }
            if (node.type === "char" || node.type === "note") {
                append(inline([node], at, true), at);
                continue;
            }
            throw new SourceError("Unsupported USJ structure", at, node.marker ?? node.type);
        }
    }
    visit(usj.content, "$.content");
    if (!passages.length)
        throw new SourceError("No chapter in USJ document", "$");
    return passages;
}
/**
 * Convert a USJ document containing exactly one chapter.
 * @param usj - USJ document to validate and convert.
 * @returns The chapter as a passage.
 * @throws {SourceError} If input is malformed, unsupported, or does not contain exactly one chapter.
 */
export function fromUsj(usj) {
    const passages = fromUsjChapters(usj);
    if (passages.length !== 1)
        throw new SourceError("Expected exactly one chapter", "$");
    return passages[0];
}
