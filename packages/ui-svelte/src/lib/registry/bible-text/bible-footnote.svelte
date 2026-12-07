<script lang="ts">
  import MessageCircle from "@lucide/svelte/icons/message-circle";
  import { Popover, PopoverContent, PopoverTrigger } from "$lib/registry/ui/popover/index.js";
  import BibleInlines from "./bible-inlines.svelte";
  import type { BibleFootnoteProps } from "./types.js";

  let { note, label = "Footnote", options }: BibleFootnoteProps = $props();
</script>

{#snippet body()}
  {#if note.content}
    <BibleInlines content={note.content} {...options} />
  {:else}
    {note.text}
  {/if}
{/snippet}

<Popover
  ><PopoverTrigger
    data-footnote
    class="text-muted-foreground/70 hover:text-foreground mx-0.5 inline-flex align-text-top"
    aria-label={label}><MessageCircle class="size-3.5" /></PopoverTrigger
  ><PopoverContent class="w-auto max-w-xs">{@render body()}</PopoverContent></Popover
>
