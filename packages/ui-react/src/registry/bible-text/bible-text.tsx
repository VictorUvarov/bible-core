import { BibleText as Passage } from "@/components/passage";
import { BibleInlines as PassageInlines } from "@/components/inlines";
import type {
  BibleHighlight,
  BibleInlinesProps,
  BibleTextProps,
  InlineOptions,
} from "@/components/types";
import { BibleFootnote } from "./bible-footnote";

const WORDS_OF_JESUS_CLASS = "wj";

// Note content is rendered on the server. Only children and a label cross
// the Radix client boundary; host callbacks stay in this module.
function inlineOptions<T extends BibleHighlight>(options: InlineOptions<T>): InlineOptions<T> {
  const wordsOfJesusClassName = options.wordsOfJesusClassName ?? WORDS_OF_JESUS_CLASS;

  return {
    ...options,
    wordsOfJesusClassName,
    renderNote:
      options.renderNote ??
      ((note) => (
        <BibleFootnote label={options.footnoteLabel}>
          {note.content
            ? PassageInlines({
                content: note.content,
                links: options.links,
                linkHref: options.linkHref,
                renderLink: options.renderLink,
                footnoteLabel: options.footnoteLabel,
                wordsOfJesusClassName,
              })
            : note.text}
        </BibleFootnote>
      )),
  };
}

export function BibleInlines<T extends BibleHighlight = BibleHighlight>(
  props: BibleInlinesProps<T>,
) {
  return <PassageInlines {...props} {...inlineOptions(props)} />;
}

export function BibleText<T extends BibleHighlight = BibleHighlight>({
  className,
  ...props
}: BibleTextProps<T>) {
  return (
    <Passage
      {...props}
      {...inlineOptions(props)}
      className={[
        "space-y-4 text-lg leading-relaxed",
        "[&_.bible-verse-number]:text-muted-foreground [&_.bible-verse-number]:me-1 [&_.bible-verse-number]:align-super [&_.bible-verse-number]:text-xs [&_.bible-verse-number]:no-underline",
        "[&_.bible-heading]:text-muted-foreground [&_.bible-heading]:text-base [&_.bible-heading]:font-semibold [&_.bible-heading]:tracking-wide",
        "[&_.bible-link]:text-primary [&_.bible-link]:decoration-primary/40 [&_.bible-link]:underline-offset-2 [&_.bible-link:hover]:underline",
        "[&_.bible-poetry]:ps-[calc(var(--bible-poetry-level)*1em)]",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    />
  );
}
