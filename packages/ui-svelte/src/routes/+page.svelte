<script lang="ts">
  import type { Block } from "@bible-atlas/bible-core/passage";
  import {
    BibleText,
    BibleInlines,
    BibleTextSkeleton,
  } from "$lib/registry/bible-text/index.js";
  import { passage, highlights } from "$lib/demo/passage.js";

  const firstParagraph = passage.blocks.find(
    (block): block is Extract<Block, { kind: "para" }> => block.kind === "para",
  );
</script>

<main class="mx-auto max-w-5xl space-y-10 p-6">
  <h1 class="text-3xl font-bold">Bible text registry demo</h1>
  <div class="grid gap-8 md:grid-cols-2">
    <section class="space-y-4">
      <h2 class="text-xl font-semibold">Highlighted passage</h2>
      <BibleText {passage} {highlights} />
    </section>
    <section class="space-y-4">
      <h2 class="text-xl font-semibold">Parallel passage · links off</h2>
      <BibleText
        {passage}
        {highlights}
        idPrefix="pv"
        links={false}
      />
    </section>
  </div>
  <section>
    <h2>Single verse</h2>
    {#if firstParagraph}<BibleInlines
        content={firstParagraph.verses[0].content}
      />{/if}
  </section>
  <section>
    <h2>Loading</h2>
    <BibleTextSkeleton />
  </section>
</main>

<style>
  :global(mark[data-hl-color="yellow"]) {
    background: #fef08a;
    color: #292524;
  }
</style>
