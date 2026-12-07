<script lang="ts">
  import {
    BibleText,
    BibleInlines,
    BibleTextSkeleton,
  } from "$lib/registry/bible-text/index.js";
  import { passage, highlights } from "$lib/demo/passage.js";

  const verse = passage.blocks.find((block) => block.kind === "para");
</script>

<main class="mx-auto max-w-5xl space-y-10 p-6">
  <h1 class="text-3xl font-bold">Bible text registry demo</h1>
  <div class="grid gap-8 md:grid-cols-2">
    <BibleText {passage} {highlights} /><BibleText
      {passage}
      {highlights}
      idPrefix="pv"
      links={false}
    />
  </div>
  <section>
    <h2>Single verse</h2>
    {#if verse?.kind === "para"}<BibleInlines
        content={verse.verses[0].content}
      />{/if}
  </section>
  <section>
    <h2>Loading</h2>
    <BibleTextSkeleton />
  </section>
</main>
