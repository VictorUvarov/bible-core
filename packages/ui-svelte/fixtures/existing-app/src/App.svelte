<script lang="ts">
  import { cn } from "cn";
  import BibleText from "#lib/components/bible-text.svelte";
  import BibleInlines from "#lib/components/bible-inlines.svelte";
  import BibleFootnote from "#lib/components/bible-footnote.svelte";
  import BibleTextSkeleton from "#lib/components/bible-text-skeleton.svelte";
  import type { Passage } from "@bible-atlas/bible-core/passage";

  const passage: Passage = { book: "GEN", chapter: 1, blocks: [] };
</script>

<main class={cn("existing-reader")}>
  <BibleText {passage} />
  <BibleInlines content={[{ kind: "text", text: "Invented fixture text." }]} />
  <BibleFootnote note={{ kind: "note", text: "Invented fixture note." }} />
  <BibleTextSkeleton />
</main>
