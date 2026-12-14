'use client';

import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface MarkdownMessageProps {
  content: string;
}

const CODE_KEYWORDS = new Set([
  'void', 'int', 'float', 'double', 'bool', 'char', 'byte', 'long', 'unsigned', 'const',
  'static', 'struct', 'return', 'if', 'else', 'for', 'while', 'switch', 'case', 'break',
  'true', 'false', 'HIGH', 'LOW', 'INPUT', 'OUTPUT', 'INPUT_PULLUP', 'Serial', 'pinMode',
  'digitalWrite', 'digitalRead', 'analogRead', 'analogWrite', 'delay', 'setup', 'loop',
  'import', 'from', 'def', 'class', 'True', 'False', 'None', 'try', 'except', 'async',
  'await', 'print', 'Pin', 'time', 'sleep', 'let', 'function',
]);

function highlightCodeLine(line: string): React.ReactNode[] {
  const commentIdx = line.indexOf('//');
  const hashIdx = line.trimStart().startsWith('#') && !line.trimStart().startsWith('#include') && !line.trimStart().startsWith('#define')
    ? line.indexOf('#')
    : -1;

  const splitAt =
    commentIdx >= 0 && (hashIdx < 0 || commentIdx < hashIdx)
      ? commentIdx
      : hashIdx;

  const codePart = splitAt >= 0 ? line.slice(0, splitAt) : line;
  const commentPart = splitAt >= 0 ? line.slice(splitAt) : '';

  const tokens = codePart.split(/("[^"]*"|'[^']*'|\b[A-Za-z_][A-Za-z0-9_]*\b|\b\d+(?:\.\d+)?\b)/g);

  const nodes: React.ReactNode[] = tokens.map((tok, i) => {
    if (!tok) return null;
    if ((tok.startsWith('"') && tok.endsWith('"')) || (tok.startsWith("'") && tok.endsWith("'"))) {
      return (
        <span key={i} className="text-emerald-300">
          {tok}
        </span>
      );
    }
    if (CODE_KEYWORDS.has(tok)) {
      return (
        <span key={i} className="font-semibold text-cyan-300">
          {tok}
        </span>
      );
    }
    if (/^\d+(?:\.\d+)?$/.test(tok)) {
      return (
        <span key={i} className="text-violet-300">
          {tok}
        </span>
      );
    }
    return <React.Fragment key={i}>{tok}</React.Fragment>;
  });

  if (commentPart) {
    nodes.push(
      <span key="comment" className="italic text-slate-500">
        {commentPart}
      </span>
    );
  }
  return nodes;
}

function CodeBlockCard({ lang, code }: { lang: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="my-2.5 overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[#04070e]">
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[#0b1120] px-3 py-1.5">
        <span className="font-mono-code text-[10px] uppercase tracking-wider text-cyan-300">
          {lang || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-white cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-400" />
              <span className="text-emerald-300">Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>Copy code</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-3 font-mono-code text-xs leading-relaxed text-slate-200">
        <code>
          {code.split('\n').map((line, idx) => (
            <div key={idx} className="min-h-[1.25rem]">
              {line.length > 0 ? highlightCodeLine(line) : ' '}
            </div>
          ))}
        </code>
      </pre>
    </div>
  );
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
      return (
        <code
          key={idx}
          className="rounded border border-[var(--border-subtle)] bg-[#060b14] px-1.5 py-0.5 font-mono-code text-[11px] text-cyan-300"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length >= 4) {
      return (
        <strong key={idx} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function MarkdownTextSection({ text }: { text: string }) {
  const lines = text.split('\n');
  const elements: React.ReactNode[] = [];
  let listItems: { ordered: boolean; text: string }[] = [];
  let tableRows: string[][] = [];

  const flushList = (keyPrefix: string) => {
    if (listItems.length === 0) return;
    const isOrdered = listItems[0]?.ordered ?? false;
    const Tag = isOrdered ? 'ol' : 'ul';
    elements.push(
      <Tag
        key={`${keyPrefix}-list-${elements.length}`}
        className={`my-1.5 space-y-1 pl-5 text-sm leading-relaxed text-slate-200 ${
          isOrdered ? 'list-decimal' : 'list-disc'
        }`}
      >
        {listItems.map((item, i) => (
          <li key={i}>{renderInlineMarkdown(item.text)}</li>
        ))}
      </Tag>
    );
    listItems = [];
  };

  const flushTable = (keyPrefix: string) => {
    if (tableRows.length === 0) return;
    const header = tableRows[0] ?? [];
    const body = tableRows.slice(1).filter((r) => !r.every((c) => /^[-:\s]+$/.test(c)));
    elements.push(
      <div
        key={`${keyPrefix}-tbl-${elements.length}`}
        className="my-2 overflow-x-auto rounded-lg border border-[var(--border-subtle)]"
      >
        <table className="w-full border-collapse text-left text-xs">
          <thead className="bg-[#0b1120] font-mono-code text-[11px] text-cyan-300">
            <tr>
              {header.map((cell, idx) => (
                <th key={idx} className="border-b border-[var(--border-subtle)] px-3 py-2">
                  {renderInlineMarkdown(cell)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)] bg-[#060a13] text-slate-200">
            {body.map((row, rIdx) => (
              <tr key={rIdx}>
                {row.map((cell, cIdx) => (
                  <td key={cIdx} className="px-3 py-1.5">
                    {renderInlineMarkdown(cell)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
    tableRows = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i] ?? '';
    const trimmed = raw.trim();

    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      flushList(`l${i}`);
      const cells = trimmed
        .slice(1, -1)
        .split('|')
        .map((c) => c.trim());
      tableRows.push(cells);
      continue;
    } else {
      flushTable(`t${i}`);
    }

    const bulletMatch = /^[-*]\s+(.+)$/.exec(trimmed);
    const orderedMatch = /^\d+\.\s+(.+)$/.exec(trimmed);
    if (bulletMatch || orderedMatch) {
      const ordered = Boolean(orderedMatch);
      if (listItems.length > 0 && listItems[0]!.ordered !== ordered) {
        flushList(`l${i}`);
      }
      listItems.push({
        ordered,
        text: (orderedMatch ? orderedMatch[1] : bulletMatch?.[1]) ?? '',
      });
      continue;
    } else {
      flushList(`l${i}`);
    }

    if (!trimmed) {
      elements.push(<div key={`sp-${i}`} className="h-2" />);
      continue;
    }

    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1]!.length;
      const cls =
        level === 1
          ? 'mt-2 mb-1 text-base font-bold text-white'
          : level === 2
          ? 'mt-2 mb-1 text-sm font-semibold text-cyan-200'
          : 'mt-1.5 mb-0.5 text-xs font-semibold uppercase tracking-wide text-cyan-300';
      elements.push(
        <div key={`h-${i}`} className={cls}>
          {renderInlineMarkdown(headingMatch[2]!)}
        </div>
      );
      continue;
    }

    elements.push(
      <p key={`p-${i}`} className="text-sm leading-relaxed text-slate-200">
        {renderInlineMarkdown(raw)}
      </p>
    );
  }

  flushList('end');
  flushTable('end');

  return <>{elements}</>;
}

export function MarkdownMessage({ content }: MarkdownMessageProps) {
  const segments: Array<{ type: 'text' | 'code'; lang?: string; body: string }> = [];
  const fenceRegex = /```([a-zA-Z0-9_+-]*)\r?\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = fenceRegex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', body: content.slice(lastIndex, match.index) });
    }
    segments.push({
      type: 'code',
      lang: match[1] || 'text',
      body: (match[2] ?? '').replace(/\n$/, ''),
    });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < content.length) {
    segments.push({ type: 'text', body: content.slice(lastIndex) });
  }

  return (
    <div className="space-y-1">
      {segments.map((seg, idx) =>
        seg.type === 'code' ? (
          <CodeBlockCard key={idx} lang={seg.lang ?? ''} code={seg.body} />
        ) : (
          <MarkdownTextSection key={idx} text={seg.body} />
        )
      )}
    </div>
  );
}
