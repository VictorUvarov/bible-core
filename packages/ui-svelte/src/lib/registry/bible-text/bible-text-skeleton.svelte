<script lang="ts">
  import { Skeleton } from "$lib/registry/ui/skeleton/index.js";

  let {
    label = "Loading chapter",
    srLabel = "Loading chapter",
  }: { label?: string; srLabel?: string } = $props();

  const paragraphs = [
    ["100%", "97%", "92%", "64%"],
    ["100%", "95%", "58%"],
    ["98%", "100%", "91%", "73%"],
    ["100%", "88%"],
  ];
</script>

<article
  class="space-y-4 text-lg leading-relaxed"
  aria-busy="true"
  aria-live="polite"
  aria-label={label}
>
  <span class="sr-only">{srLabel}</span>
  {#each paragraphs as widths}<div class="space-y-2.5">
      {#each widths as width}<Skeleton
          class="h-[1.1em] dark:bg-foreground/10"
          style="width: {width}"
        />{/each}
    </div>{/each}
</article>
