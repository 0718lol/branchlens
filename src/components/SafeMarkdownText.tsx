import type { ReactNode } from 'react';

function renderInline(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*|\[S\d+\])/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={key++} className="font-semibold text-[var(--text-primary)]">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={key++}
          className="rounded bg-[var(--bg-surface-elevated)] px-1 py-0.5 font-mono text-[11px]"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(
        <em key={key++} className="italic">
          {token.slice(1, -1)}
        </em>,
      );
    } else if (/^\[S\d+\]$/.test(token)) {
      parts.push(
        <span
          key={key++}
          className="mx-0.5 inline-flex items-center rounded bg-indigo-500/15 px-1 py-0.5 font-mono text-[10px] font-semibold text-indigo-600 dark:text-indigo-300"
        >
          {token}
        </span>,
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts;
}

/**
 * Safe, zero-dangerouslySetInnerHTML renderer for structured research node answers.
 */
export function SafeMarkdownText({ text }: { text: string }) {
  const lines = text.split('\n');
  const blocks: ReactNode[] = [];
  let listItems: string[] = [];
  let key = 0;

  const flushList = () => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={key++} className="my-1.5 space-y-1 pl-4 text-xs leading-relaxed">
        {listItems.map((item, idx) => (
          <li key={idx} className="list-disc text-[var(--text-primary)]/90">
            {renderInline(item)}
          </li>
        ))}
      </ul>,
    );
    listItems = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      continue;
    }

    if (line.startsWith('### ')) {
      flushList();
      blocks.push(
        <h4
          key={key++}
          className="mt-2 mb-1 text-xs font-semibold tracking-tight text-[var(--text-primary)]"
        >
          {renderInline(line.slice(4))}
        </h4>,
      );
    } else if (line.startsWith('- ') || /^\d+\.\s+/.test(line)) {
      const content = line.replace(/^(-|\d+\.)\s+/, '');
      listItems.push(content);
    } else if (line.startsWith('> ')) {
      flushList();
      blocks.push(
        <p
          key={key++}
          className="my-1.5 border-l-2 border-indigo-500/50 pl-2.5 text-[11px] italic text-[var(--text-secondary)]"
        >
          {renderInline(line.slice(2))}
        </p>,
      );
    } else {
      flushList();
      blocks.push(
        <p key={key++} className="my-1 text-xs leading-relaxed text-[var(--text-primary)]/90">
          {renderInline(line)}
        </p>,
      );
    }
  }
  flushList();

  return <div>{blocks}</div>;
}
