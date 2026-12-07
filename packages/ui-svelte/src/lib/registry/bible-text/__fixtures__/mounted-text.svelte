<script lang="ts">
  import BibleText from "../bible-text.svelte";
  import { passage, highlights } from "$lib/demo/passage.js";

  const decoratedHighlights = new Map(highlights);
  // Put a mark next to the note trigger so identity checks cover both.
  decoratedHighlights.set(11, [{ id: "lantern", start: 0, end: 10, hasNote: true }]);

  let links = $state(true);
</script>

<button data-toggle onclick={() => (links = !links)}>Toggle links</button>
<BibleText {passage} highlights={decoratedHighlights} {links} />
