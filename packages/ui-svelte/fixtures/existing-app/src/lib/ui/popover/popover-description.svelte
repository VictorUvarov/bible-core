<!-- CUSTOMIZED: existing host Popover; preserve this file. -->
<script lang="ts">
  import { cn } from "cn";
  import type { WithElementRef } from "#lib/element-ref.js";
  import type { HTMLAttributes } from "svelte/elements";

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: WithElementRef<HTMLAttributes<HTMLDivElement>> = $props();
</script>

<div
  bind:this={ref}
  data-slot="popover-description"
  class={cn("text-muted-foreground", className)}
  {...restProps}
>
  {@render children?.()}
</div>
