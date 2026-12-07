import type { ReactNode } from 'react';
import type { Book } from '../lib/library-db';
import { parseTextWithCitations } from '../lib/source-notebook';
import { dispatchWednesdayAction } from '../lib/wednesday';

export type InlineTextSegment =
  | { type: 'text'; value: string }
  | { type: 'bold'; value: string }
  | { type: 'italic'; value: string };

/**
 * Pure parser converting **bold** and *italic* inline emphasis cleanly
 * so no raw markdown asterisk delimiters leak into UI messages.
 */
export function parseInlineEmphasis(raw: string): InlineTextSegment[] {
  const out: InlineTextSegment[] = [];
  const pattern = /(\*\*([^*\n]+?)\*\*|\*([^*\n]+?)\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(raw)) !== null) {
    if (match.index > lastIndex) {
      out.push({ type: 'text', value: raw.slice(lastIndex, match.index) });
    }
    if (match[2] !== undefined) {
      out.push({ type: 'bold', value: match[2] });
    } else if (match[3] !== undefined) {
      out.push({ type: 'italic', value: match[3] });
    }
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < raw.length) {
    out.push({ type: 'text', value: raw.slice(lastIndex) });
  }
  return out;
}

export function stripMarkdownSyntax(raw: string): string {
  return raw
    .replace(/\*\*([^*\n]+?)\*\*/g, '$1')
    .replace(/\*([^*\n]+?)\*/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/`([^`]+)`/g, '$1');
}

function renderEmphasisNodes(text: string, prefix: string): ReactNode[] {
  return parseInlineEmphasis(text).map((part, idx) => {
    if (part.type === 'bold') {
      return (
        <strong key={`${prefix}-b-${idx}`} className="font-bold">
          {part.value}
        </strong>
      );
    }
    if (part.type === 'italic') {
      return (
        <em key={`${prefix}-i-${idx}`} className="italic">
          {part.value}
        </em>
      );
    }
    return <span key={`${prefix}-t-${idx}`}>{part.value}</span>;
  });
}

export default function WednesdayRichText({
  text,
  books,
  onNavigate,
}: {
  text: string;
  books: Book[];
  onNavigate?: () => void;
}) {
  const resolveBookIdByTitle = (title: string): string | undefined => {
    const low = title.trim().toLowerCase();
    return (
      books.find(b => b.title.toLowerCase() === low)?.id ||
      books.find(b => b.title.toLowerCase().includes(low) || low.includes(b.title.toLowerCase()))?.id
    );
  };

  return (
    <>
      {parseTextWithCitations(text).map((seg, i) => {
        if (seg.type === 'citation' && seg.page && seg.bookTitle) {
          const targetId = resolveBookIdByTitle(seg.bookTitle);
          if (targetId) {
            return (
              <button
                key={`cit-${i}`}
                type="button"
                onClick={() => {
                  dispatchWednesdayAction({ type: 'open-book-page', bookId: targetId, page: seg.page! });
                  onNavigate?.();
                }}
                className="mx-0.5 inline-flex items-center rounded-md bg-[#45695a] px-1.5 py-0.5 text-[10px] font-bold text-white hover:bg-[#36594d]"
              >
                {seg.raw}
              </button>
            );
          }
        }
        return <span key={`seg-${i}`}>{renderEmphasisNodes(seg.raw, `s${i}`)}</span>;
      })}
    </>
  );
}
