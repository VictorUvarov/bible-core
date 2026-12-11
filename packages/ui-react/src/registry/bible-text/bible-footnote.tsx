"use client";

import { MessageCircle } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { ReactNode } from "react";

/** Only rendered content and a serialisable label cross the client boundary. */
export type BibleFootnoteProps = { label?: string; children: ReactNode };

export function BibleFootnote({ label = "Footnote", children }: BibleFootnoteProps) {
  return (
    <Popover>
      <PopoverTrigger
        data-footnote=""
        className="text-muted-foreground/70 hover:text-foreground mx-0.5 inline-flex align-text-top"
        aria-label={label}
      >
        <MessageCircle className="size-3.5" />
      </PopoverTrigger>
      <PopoverContent className="w-auto max-w-xs">{children}</PopoverContent>
    </Popover>
  );
}
