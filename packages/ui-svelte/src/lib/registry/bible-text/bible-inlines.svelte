<script lang="ts" generics="T extends BibleHighlight">
  import type { Inline, DecoratedInline } from "@bible-atlas/bible-core/passage";
  import type { Snippet } from "svelte";
  import BibleFootnote from "./bible-footnote.svelte";
  import type { BibleHighlight, BibleInlinesProps } from "./types.js";

  let {
    content,
    red = false,
    links = true,
    linkHref = (href) => href,
    highlightLabel = (highlight) => (highlight.hasNote ? "Highlight with note" : "Highlight"),
    footnoteLabel,
    mark,
    note,
    link,
  }: BibleInlinesProps<T> = $props();
</script>

<!-- Whitespace becomes verse text and shifts offsets: keep element children tight; block boundaries may break lines. The offset tests enforce this. -->
{#snippet textNode(text: string, red: boolean)}
  {#if red}
    <span class="wj">{text}</span>
  {:else}
    {text}
  {/if}
{/snippet}

{#snippet defaultMark(annotations: T[], run: Snippet)}
  {@const primary = annotations[0]}
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -- Notes attached to highlights must be keyboard reachable. -->
  <mark
    data-hl-id={primary.id}
    data-hl-ids={annotations.map((h) => h.id).join(" ")}
    data-hl-color={primary.color}
    aria-label={highlightLabel?.(primary)}
    tabindex={primary.hasNote ? 0 : undefined}
    aria-details={primary.hasNote ? `hl-note-${primary.id}` : undefined}>{@render run()}</mark
  >
{/snippet}

{#snippet textRun(node: Extract<Inline | DecoratedInline<T>, { kind: "text" }>, red: boolean)}
  {@const annotations = "annotations" in node ? node.annotations : []}
  {#if annotations.length}
    {#snippet run()}
      {@render textNode(node.text, red)}
    {/snippet}
    {#if mark}
      {@render mark(annotations, run)}
    {:else}
      {@render defaultMark(annotations, run)}
    {/if}
  {:else}
    {@render textNode(node.text, red)}
  {/if}
{/snippet}

{#snippet linkNode(href: string, children: Snippet)}
  {#if !links}
    <span>{@render children()}</span>
  {:else if link}
    {@render link(linkHref(href), children)}
  {:else}
    <a
      data-entity-link
      href={linkHref(href)}
      class="text-primary decoration-primary/40 underline-offset-2 hover:underline"
      >{@render children()}</a
    >
  {/if}
{/snippet}

{#snippet noteNode(node: Extract<Inline, { kind: "note" }>)}
  {#if note}
    {@render note(node)}
  {:else}
    <BibleFootnote
      note={node}
      label={footnoteLabel}
      options={{ links, linkHref, link, footnoteLabel }}
    />
  {/if}
{/snippet}

{#snippet inlines(nodes: readonly (Inline | DecoratedInline<T>)[], red = false)}
  {#each nodes as node}
    {#if node.kind === "text"}
      {@render textRun(node, red)}
    {:else if node.kind === "wj"}
      {@render inlines(node.children, true)}
    {:else if node.kind === "em"}
      <em>{@render inlines(node.children, red)}</em>
    {:else if node.kind === "char"}
      <span data-char={node.marker}>{@render inlines(node.children, red)}</span>
    {:else if node.kind === "break"}
      <br />
    {:else if node.kind === "note"}
      {@render noteNode(node)}
    {:else}
      {#snippet children()}
        {@render inlines(node.children, red)}
      {/snippet}
      {@render linkNode(node.href, children)}
    {/if}
  {/each}
{/snippet}
{@render inlines(content, red)}

<style>
  :global(:where(.wj)) {
    color: var(--bible-words-of-jesus, oklch(0.55 0.2 27));
  }
</style>
