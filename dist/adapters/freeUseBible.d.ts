import { type Passage } from "../passage.js";
/** Text policies for the Free Use Bible adapter. Omitted values keep the adapter's earlier output. */
export type FreeUseBibleOptions = {
    /** Add explicit spaces at simple-format poetry and line/paragraph boundaries. Default: "none". */
    separatorProjection?: "none" | "simple";
    /** Restore inferred spaces after note markers, or concatenate source text literally. Default: "restore". */
    noteSpacing?: "restore" | "literal";
};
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
export declare function fromFreeUseBible(input: unknown, wordData?: unknown, options?: FreeUseBibleOptions): Passage;
