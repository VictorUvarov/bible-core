<!-- CUSTOMIZED: existing host Skeleton; preserve this file. -->
<script lang="ts">
  import { cn } from "cn";
  import type { HTMLAttributes } from "svelte/elements";

  let { class: className, ...rest }: HTMLAttributes<HTMLDivElement> = $props();
</script>

<div data-host-skeleton class={cn("rounded-xl bg-stone-200", className)} {...rest}></div>
