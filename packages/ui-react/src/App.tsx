import { BibleText, BibleInlines, BibleTextSkeleton } from "./registry/bible-text";
import { passage, highlights } from "./demo/passage";

const firstParagraph = passage.blocks.find((block) => block.kind === "para");

export function App() {
  return (
    <main className="mx-auto max-w-5xl space-y-10 p-6">
      <h1 className="text-3xl font-bold">Bible text registry demo</h1>
      <div className="grid gap-8 md:grid-cols-2">
        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Highlighted passage</h2>
          <BibleText passage={passage} highlights={highlights} />
        </section>
        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Parallel passage · links off</h2>
          <BibleText passage={passage} highlights={highlights} idPrefix="pv" links={false} />
        </section>
      </div>
      <aside id="hl-note-overlap">An invented annotation shared by both columns.</aside>
      <section>
        <h2>Single verse</h2>
        {firstParagraph ? <BibleInlines content={firstParagraph.verses[0].content} /> : null}
      </section>
      <section>
        <h2>Loading</h2>
        <BibleTextSkeleton />
      </section>
    </main>
  );
}
