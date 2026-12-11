<script lang="ts" generics="T extends BibleHighlight">
  import type { Snippet } from "svelte";
  import BibleFootnote from "./bible-footnote.svelte";
  import type { BibleHighlight, BibleInline, BibleInlinesProps, BibleNote } from "./types.ts";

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

<!-- Keep element children tight; block boundaries may break lines. -->
{#snippet wjText(text: string, red: boolean)}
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

{#snippet textNode(node: Extract<BibleInline<T>, { kind: "text" }>, red: boolean)}
  {@const annotations = "annotations" in node ? node.annotations : []}
  {#if annotations.length}
    {#snippet run()}
      {@render wjText(node.text, red)}
    {/snippet}
    {#if mark}
      {@render mark(annotations, run)}
    {:else}
      {@render defaultMark(annotations, run)}
    {/if}
  {:else}
    {@render wjText(node.text, red)}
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

{#snippet noteNode(node: BibleNote)}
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

{#snippet inlines(nodes: readonly BibleInline<T>[], red: boolean)}
  {#each nodes as node}
    {#if node.kind === "text"}
      {@render textNode(node, red)}
    {:else if node.kind === "wj"}
      {@render inlines(node.children, true)}
    {:else if node.kind === "em"}
      <em>{@render inlines(node.children, red)}</em>
    {:else if node.kind === "char"}
      <span data-char={node.marker}>{@render inlines(node.children, red)}</span>
    {:else if node.kind === "break"}
      <br />
    {:else if node.kind === "space"}
      <span data-bible-space>{" "}</span>
    {:else if node.kind === "note"}
      {@render noteNode(node)}
    {:else if node.kind === "link"}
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
