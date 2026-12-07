<script lang="ts" generics="T extends BibleHighlight">
  import {
    decoratePassage,
    type Passage,
    type DecoratedVerseSegment,
    type Block,
  } from "@bible-atlas/bible-core/passage";
  import type { HTMLAttributes } from "svelte/elements";
  import type { Snippet } from "svelte";
  import { cn } from "$lib/utils.js";
  import BibleInlines from "./bible-inlines.svelte";
  import type { BibleHighlight, InlineOptions } from "./types.js";

  type Segment = DecoratedVerseSegment<T>;
  type Heading = Extract<Block, { kind: "heading" }>;
  let {
    passage,
    highlights = new Map(),
    idPrefix = "v",
    verseHref = (verse) => `#v${verse}`,
    verseLabel = (segment) =>
      segment.identity?.end && segment.identity.end.number > segment.verse
        ? `${segment.verse}-${segment.identity.end.number}`
        : String(segment.verse),
    verseAriaLabel = (label, segment) =>
      segment.identity?.end && segment.identity.end.number > segment.verse
        ? `Verses ${label}`
        : undefined,
    links,
    linkHref,
    highlightLabel,
    footnoteLabel,
    lang,
    dir,
    class: className,
    heading,
    mark,
    note,
    link,
    ...rest
  }: HTMLAttributes<HTMLElement> &
    InlineOptions<T> & {
      passage: Passage;
      highlights?: ReadonlyMap<number, readonly T[]>;
      idPrefix?: string;
      verseHref?: (verse: number) => string;
      verseLabel?: (segment: Segment) => string;
      verseAriaLabel?: (label: string, segment: Segment) => string | undefined;
      heading?: Snippet<[Heading]>;
    } = $props();
  const decorated = $derived(decoratePassage(passage, highlights));

  function numbers(segment: Segment): string {
    const end = Math.max(
      segment.verse,
      segment.identity?.end?.number ?? segment.verse,
    );

    return Array.from(
      { length: end - segment.verse + 1 },
      (_, i) => segment.verse + i,
    ).join(" ");
  }
</script>

{#snippet verses(segments: Segment[])}{#each segments as segment}{@const label =
      verseLabel(segment)}<span
      id={segment.start ? `${idPrefix}${segment.verse}` : undefined}
      data-verse={segment.verse}
      data-verses={numbers(segment)}
      data-offset={segment.offset}
      class="scroll-mt-24"
    >
      {#if segment.start}<a
          href={verseHref(segment.verse)}
          data-verse-number
          aria-label={verseAriaLabel(label, segment)}
          class="text-[color-mix(in_oklch,var(--secondary)_90%,black)] hover:text-primary dark:text-secondary me-1 align-super text-xs no-underline select-none"
        >
          {label}
        </a>{/if}<BibleInlines
        content={segment.content}
        {links}
        {linkHref}
        {highlightLabel}
        {footnoteLabel}
        {mark}
        {note}
        {link}
      />
    </span>{" "}{/each}{/snippet}

<article class={cn("space-y-4 text-lg leading-relaxed", className)} {...rest}>
  {#each decorated.blocks as block}
    {#if block.kind === "heading"}
      {#if heading}{@render heading(block)}{:else if block.level <= 1}<h2
          {lang}
          {dir}
          class="text-muted-foreground text-base font-semibold tracking-wide"
        >
          {#if block.content}<BibleInlines
              content={block.content}
              {links}
              {linkHref}
              {highlightLabel}
              {footnoteLabel}
              {mark}
              {note}
              {link}
            />{:else}{block.text}{/if}
        </h2>{:else}<h3
          {lang}
          {dir}
          class="text-muted-foreground text-base font-semibold tracking-wide"
        >
          {#if block.content}<BibleInlines
              content={block.content}
              {links}
              {linkHref}
              {highlightLabel}
              {footnoteLabel}
              {mark}
              {note}
              {link}
            />{:else}{block.text}{/if}
        </h3>{/if}
    {:else if block.kind === "para"}<p {lang} {dir}>
        {@render verses(block.verses)}
      </p>
    {:else if block.kind === "poetry"}<p
        {lang}
        {dir}
        data-poetry
        data-indent={block.indent}
        style:padding-inline-start={`${block.indent}em`}
      >
        {@render verses(block.verses)}
      </p>
    {:else if block.kind === "lineBreak"}<div aria-hidden="true"></div>
    {:else}<table {lang} {dir}>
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
  :global(:where(.verses-dimmed span[data-verse].verse-target)) {
    opacity: 1;
  }
  :global(:where(span[data-verse].verse-target-single)) {
    text-decoration: underline;
    text-decoration-color: color-mix(in oklch, var(--primary) 70%, transparent);
    text-decoration-thickness: 2px;
    text-underline-offset: 4px;
  }
</style>
