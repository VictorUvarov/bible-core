import { Skeleton } from "@/components/ui/skeleton";

const paragraphs = [
  ["100%", "97%", "92%", "64%"],
  ["100%", "95%", "58%"],
  ["98%", "100%", "91%", "73%"],
  ["100%", "88%"],
];

export function BibleTextSkeleton({
  label = "Loading chapter",
  srLabel,
}: {
  label?: string;
  srLabel?: string;
}) {
  return (
    <article
      className="space-y-4 text-lg leading-relaxed"
      aria-busy="true"
      aria-live="polite"
      aria-label={label}
    >
      {srLabel ? <span className="sr-only">{srLabel}</span> : null}
      {paragraphs.map((widths, index) => (
        <div className="space-y-2.5" key={index}>
          {widths.map((width, index) => (
            <Skeleton key={index} className="h-[1.1em] dark:bg-foreground/10" style={{ width }} />
          ))}
        </div>
      ))}
    </article>
  );
}
