import { type Passage } from "../passage.js";
/** Structural USJ node accepted by the converter, retaining unrecognized attributes. */
export type UsjNode = {
    type: string;
    marker?: string;
    code?: string;
    number?: string | number;
    caller?: string | null;
    content?: (UsjNode | string)[];
    [key: string]: unknown;
};
/**
 * Convert a USJ document to passages in chapter order.
 * @param input - A USJ document with a book, one or more chapters, and supported structures.
 * @returns One passage per chapter, in document order.
 * @throws {SourceError} If input is malformed, contains no chapter, or uses an unsupported structure.
 */
export declare function fromUsjChapters(input: unknown): Passage[];
/**
 * Convert a USJ document containing exactly one chapter.
 * @param usj - USJ document to validate and convert.
 * @returns The chapter as a passage.
 * @throws {SourceError} If input is malformed, unsupported, or does not contain exactly one chapter.
 */
export declare function fromUsj(usj: unknown): Passage;
