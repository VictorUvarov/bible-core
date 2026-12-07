import { Fragment, type ReactNode } from "react";
import { BibleFootnote } from "./bible-footnote";
import type { BibleHighlight, BibleInline, BibleInlinesProps } from "./types";

export function BibleInlines<T extends BibleHighlight = BibleHighlight>({
  content,
  red = false,
  links = true,
  linkHref = (href) => href,
  highlightLabel = (highlight) => (highlight.hasNote ? "Highlight with note" : "Highlight"),
  footnoteLabel,
  renderMark,
  renderNote,
  renderLink,
}: BibleInlinesProps<T>) {
  function inlines(nodes: readonly BibleInline<T>[], red: boolean): ReactNode {
    return nodes.map((node, index) => {
      let result: ReactNode;

      if (node.kind === "text") {
        const children = red ? <span className="wj">{node.text}</span> : node.text;
        const annotations = "annotations" in node ? node.annotations : [];
        const primary = annotations[0];

        result = primary ? (
          renderMark ? (
            renderMark(annotations, children)
          ) : (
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
          )
        ) : (
          children
        );
      } else if (node.kind === "wj") {
        result = inlines(node.children, true);
      } else if (node.kind === "em") {
        result = <em>{inlines(node.children, red)}</em>;
      } else if (node.kind === "char") {
        result = <span data-char={node.marker}>{inlines(node.children, red)}</span>;
      } else if (node.kind === "break") {
        result = <br />;
      } else if (node.kind === "note") {
        // Evaluate this hook-free renderer here so host functions are consumed
        // before the rendered note content crosses the client boundary.
        result = renderNote ? (
          renderNote(node)
        ) : (
          <BibleFootnote label={footnoteLabel}>
            {node.content
              ? BibleInlines({ content: node.content, links, linkHref, renderLink, footnoteLabel })
              : node.text}
          </BibleFootnote>
        );
      } else {
        const children = inlines(node.children, red);

        result = !links ? (
          <span>{children}</span>
        ) : renderLink ? (
          renderLink(linkHref(node.href), children)
        ) : (
          <a
            data-entity-link=""
            href={linkHref(node.href)}
            className="text-primary decoration-primary/40 underline-offset-2 hover:underline"
          >
            {children}
          </a>
        );
      }

      return <Fragment key={index}>{result}</Fragment>;
    });
  }

  return inlines(content, red);
}
