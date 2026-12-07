<script lang="ts" generics="T extends BibleHighlight">
  import type { Inline, DecoratedInline } from "@bible-atlas/bible-core/passage";
  import BibleFootnote from "./bible-footnote.svelte";
  import type { BibleHighlight, BibleInlinesProps } from "./types.js";

  let { content, red = false, links = true, linkHref = (href) => href, highlightLabel = (highlight) => highlight.hasNote ? "Highlight with note" : "Highlight", footnoteLabel, mark, note, link }: BibleInlinesProps<T> = $props();
</script>

<!-- Keep inline markup tight: whitespace here becomes part of stored verse offsets. -->
{#snippet textRun(text: string, red: boolean)}{#if red}<span class="wj">{text}</span>{:else}{text}{/if}{/snippet}
{#snippet inlines(nodes: readonly (Inline | DecoratedInline<T>)[], red = false)}{#each nodes as node}{#if node.kind === "text"}{@const annotations = "annotations" in node ? node.annotations : []}{#if annotations.length}{#snippet run()}{@render textRun(node.text, red)}{/snippet}{#if mark}{@render mark(annotations, run)}{:else}<!-- svelte-ignore a11y_no_noninteractive_tabindex -- Notes attached to highlights must be keyboard reachable. --><mark data-hl-id={annotations[0].id} data-hl-ids={annotations.map((h) => h.id).join(" ")} data-hl-color={annotations[0].color} aria-label={highlightLabel?.(annotations[0])} tabindex={annotations[0].hasNote ? 0 : undefined} aria-details={annotations[0].hasNote ? `hl-note-${annotations[0].id}` : undefined}>{@render run()}</mark>{/if}{:else}{@render textRun(node.text, red)}{/if}{:else if node.kind === "wj"}{@render inlines(node.children, true)}{:else if node.kind === "em"}<em>{@render inlines(node.children, red)}</em>{:else if node.kind === "char"}<span data-char={node.marker}>{@render inlines(node.children, red)}</span>{:else if node.kind === "break"}<br />{:else if node.kind === "note"}{#if note}{@render note(node)}{:else}<BibleFootnote note={node} label={footnoteLabel} />{/if}{:else}{#snippet children()}{@render inlines(node.children, red)}{/snippet}{#if !links}<span>{@render children()}</span>{:else if link}{@render link(linkHref(node.href), children)}{:else}<a data-entity-link href={linkHref(node.href)} class="text-primary decoration-primary/40 underline-offset-2 hover:underline">{@render children()}</a>{/if}{/if}{/each}{/snippet}
{@render inlines(content, red)}

<style>
  :global(:where(.wj)) { color: var(--bible-words-of-jesus, oklch(0.55 0.2 27)); }
</style>
