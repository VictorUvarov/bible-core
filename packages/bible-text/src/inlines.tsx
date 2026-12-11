import { Fragment, type ReactNode } from "react";
import type { BibleHighlight, BibleInline, BibleInlinesProps, InlineOptions } from "./types.ts";

type ResolvedInlineOptions<T extends BibleHighlight> = Required<
  Pick<InlineOptions<T>, "links" | "linkHref" | "highlightLabel" | "wordsOfJesusClassName">
> &
  Pick<InlineOptions<T>, "footnoteLabel" | "renderMark" | "renderNote" | "renderLink"> & {
    noteId: () => string;
  };

function defaultMark<T extends BibleHighlight>(
  annotations: T[],
  children: ReactNode,
  highlightLabel: (highlight: T) => string | undefined,
): ReactNode {
  const primary = annotations[0];
  if (!primary) return children;

  return (
    <mark
      data-hl-id={primary.id}
      data-hl-ids={annotations.map((highlight) => highlight.id).join(" ")}
      data-hl-color={primary.color}
      aria-label={highlightLabel(primary)}
      tabIndex={primary.hasNote ? 0 : undefined}
      aria-details={primary.hasNote ? `hl-note-${primary.id}` : undefined}
    >
      {children}
    </mark>
  );
}

function textNode<T extends BibleHighlight>(
  node: Extract<BibleInline<T>, { kind: "text" }>,
  options: ResolvedInlineOptions<T>,
  isRed: boolean,
): ReactNode {
  const children = isRed ? (
    <span className={options.wordsOfJesusClassName}>{node.text}</span>
  ) : (
    node.text
  );

  const annotations = "annotations" in node ? node.annotations : [];
  if (!annotations.length) return children;

  return options.renderMark
    ? options.renderMark(annotations, children)
    : defaultMark(annotations, children, options.highlightLabel);
}

function linkNode<T extends BibleHighlight>(
  href: string,
  children: ReactNode,
  options: ResolvedInlineOptions<T>,
): ReactNode {
  if (!options.links) return <span>{children}</span>;
  const target = options.linkHref(href);
  if (options.renderLink) return options.renderLink(target, children);

  return (
    <a data-entity-link="" href={target} className="bible-link">
      {children}
    </a>
  );
}

function renderInlines<T extends BibleHighlight>(
  nodes: readonly BibleInline<T>[],
  options: ResolvedInlineOptions<T>,
  isRed: boolean,
): ReactNode {
  return nodes.map((node, index) => {
    let result: ReactNode;

    switch (node.kind) {
      case "text":
        result = textNode(node, options, isRed);
        break;
      case "wj":
        result = renderInlines(node.children, options, true);
        break;
      case "em":
        result = <em>{renderInlines(node.children, options, isRed)}</em>;
        break;
      case "char":
        result = (
          <span data-char={node.marker}>{renderInlines(node.children, options, isRed)}</span>
        );

        break;
      case "break":
        result = <br />;
        break;
      case "space":
        result = <span data-bible-space=""> </span>;
        break;

      case "note": {
        const id = options.noteId();

        if (options.renderNote) {
          result = options.renderNote(node);
        } else {
          const children = node.content
            ? renderInlines(
                node.content,
                { ...options, renderMark: undefined, renderNote: undefined },
                false,
              )
            : node.text;

          result = (
            <>
              <button
                type="button"
                data-footnote=""
                popoverTarget={id}
                aria-label={options.footnoteLabel ?? "Footnote"}
                className="bible-footnote"
              >
                ✱
              </button>
              <span id={id} popover="auto" className="bible-note-content">
                {children}
              </span>
            </>
          );
        }

        result = <span data-bible-note="">{result}</span>;
        break;
      }

      case "link":
        result = linkNode(node.href, renderInlines(node.children, options, isRed), options);
        break;

      default: {
        const exhaustive: never = node;

        throw new Error(`Unknown inline: ${exhaustive}`);
      }
    }

    return <Fragment key={index}>{result}</Fragment>;
  });
}

export function BibleInlines<T extends BibleHighlight = BibleHighlight>({
  content,
  red = false,
  links = true,
  linkHref = (href) => href,
  highlightLabel = (highlight) => (highlight.hasNote ? "Highlight with note" : "Highlight"),
  footnoteLabel,
  wordsOfJesusClassName = "bible-wj wj",
  renderMark,
  renderNote,
  renderLink,
  noteId,
}: BibleInlinesProps<T>) {
  let noteIndex = 0;

  const options = {
    links,
    linkHref,
    highlightLabel,
    footnoteLabel,
    wordsOfJesusClassName,
    renderMark,
    renderNote,
    renderLink,
    noteId: () => (noteId ? noteId(++noteIndex) : `v0-n${++noteIndex}`),
  };

  return renderInlines(content, options, red);
}
