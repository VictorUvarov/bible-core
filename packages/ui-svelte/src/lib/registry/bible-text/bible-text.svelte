<script lang="ts" generics="T extends BibleHighlight">
  import { decoratePassage } from "@bible-atlas/bible-core/passage";
  import { cn } from "$lib/utils.js";
  import BibleInlines from "./bible-inlines.svelte";
  import type { BibleHighlight, InlineOptions, BibleSegment, BibleTextProps } from "./types.js";

  type Segment = BibleSegment<T>;

  let {
    passage,
    highlights = new Map(),
    idPrefix = "v",
    verseHref = (verse) => `#v${verse}`,
    verseLabel = (segment) =>
      lastVerse(segment) > segment.verse
        ? `${segment.verse}-${lastVerse(segment)}`
        : String(segment.verse),
    verseAriaLabel = (label, segment) =>
      lastVerse(segment) > segment.verse ? `Verses ${label}` : `Verse ${label}`,
    links,
    linkHref,
    highlightLabel,
    footnoteLabel,
    lang,
    dir = passage.translation?.direction,
    class: className,
    heading,
    mark,
    note,
    link,
    ...rest
  }: BibleTextProps<T> = $props();

  const decorated = $derived(decoratePassage(passage, highlights));

  const inlineOptions = $derived({
    links,
    linkHref,
    highlightLabel,
    footnoteLabel,
    mark,
    note,
    link,
  } satisfies InlineOptions<T>);

  function lastVerse(segment: Segment): number {
    return Math.max(segment.verse, segment.identity?.end?.number ?? segment.verse);
  }

  function coveredVerseNumbers(segment: Segment): string {
    const end = lastVerse(segment);

    return Array.from({ length: end - segment.verse + 1 }, (_, i) => segment.verse + i).join(" ");
  }
</script>

<!-- Keep element children tight; block boundaries may break lines. -->
{#snippet verses(segments: readonly Segment[])}
  {#each segments as segment, index (`${segment.verse}:${segment.offset}`)}
    {@const label = verseLabel(segment)}{#if index > 0}{" "}{/if}<span
      id={segment.start ? `${idPrefix}${segment.verse}` : undefined}
      data-verse={segment.verse}
      data-verses={coveredVerseNumbers(segment)}
      data-offset={segment.offset}
      class="scroll-mt-24"
      >{#if segment.start}<a
          href={verseHref(segment.verse)}
          data-verse-number
          aria-label={verseAriaLabel(label, segment)}
          class="text-[color-mix(in_oklch,var(--secondary)_90%,black)] hover:text-primary dark:text-secondary me-1 align-super text-xs no-underline select-none"
          >{label}</a
        >{/if}<BibleInlines content={segment.content} {...inlineOptions} /></span
    >
  {/each}
{/snippet}

<article
  data-slot="bible-text"
  class={cn("space-y-4 text-lg leading-relaxed", className)}
  {lang}
  {dir}
  {...rest}
>
  {#each decorated.blocks as block}
    {#if block.kind === "heading"}
      {#if heading}{@render heading(block)}{:else}<svelte:element
          this={block.level <= 1 ? "h2" : "h3"}
          {lang}
          {dir}
          data-slot="bible-heading"
          data-level={block.level}
          data-marker={block.marker}
          class="text-muted-foreground text-base font-semibold tracking-wide"
        >
          {#if block.content}<BibleInlines content={block.content} {...inlineOptions} />
          {:else}
            {block.text}
          {/if}
        </svelte:element>
      {/if}
    {:else if block.kind === "para"}<p
        {lang}
        {dir}
        data-slot="bible-paragraph"
        data-marker={block.marker}
      >
        {@render verses(block.verses)}
      </p>
    {:else if block.kind === "poetry"}<p
        {lang}
        {dir}
        data-slot="bible-poetry"
        data-poetry
        data-indent={block.indent}
        data-marker={block.marker}
        style:padding-inline-start={`${block.indent}em`}
      >
        {@render verses(block.verses)}
      </p>
    {:else if block.kind === "lineBreak"}<br />
    {:else}<table {lang} {dir} data-slot="bible-table">
        <tbody>
          {#each block.rows as row}<tr>
              {#each row.cells as cell}<td colspan={cell.colspan}>
                  {@render verses(cell.verses)}
                </td>{/each}
            </tr>{/each}
        </tbody>
      </table>{/if}
  {/each}
</article>

<style>
  :global(:where(.verses-dimmed span[data-verse])) {
    opacity: 0.5;
  }
  :global(:where(span[data-verse].verse-target)) {
    opacity: 1;
  }
  :global(:where(span[data-verse].verse-target-single)) {
    text-decoration: underline;
    text-decoration-color: color-mix(in oklch, var(--primary) 70%, transparent);
    text-decoration-thickness: 2px;
    text-underline-offset: 4px;
  }
</style>
