import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Table2, Code2 } from 'lucide-react';
import type { CsvPreviewData, OutputFormat } from '../utils/jsonEngine';

interface CodeOutputViewProps {
  output: string;
  format: OutputFormat;
  csvPreview?: CsvPreviewData;
  csvTableMode: boolean;
  onToggleCsvTableMode: (tableMode: boolean) => void;
}

interface FoldBlock {
  startLine: number;
  endLine: number;
  summary: string;
}

function computeFoldBlocks(lines: string[]): Map<number, FoldBlock> {
  const folds = new Map<number, FoldBlock>();
  const stack: Array<{ lineIdx: number; ch: '{' | '[' }> = [];

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trimEnd();
    const last = trimmed[trimmed.length - 1];
    const first = trimmed.trimStart()[0];

    if (last === '{' || last === '[') {
      stack.push({ lineIdx: i, ch: last });
    } else if ((first === '}' || first === ']') && stack.length > 0) {
      const open = stack.pop()!;
      if (i > open.lineIdx + 1) {
        const innerCount = i - open.lineIdx - 1;
        folds.set(open.lineIdx, {
          startLine: open.lineIdx,
          endLine: i,
          summary: open.ch === '{' ? `{ … ${innerCount} lines }` : `[ … ${innerCount} lines ]`,
        });
      }
    }
  }
  return folds;
}

function renderHighlightedJsonLine(line: string): React.ReactNode {
  // Tokenize a single formatted JSON line cleanly without dangerouslySetInnerHTML
  const tokens: React.ReactNode[] = [];
  const regex = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let keyCounter = 0;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIdx) {
      tokens.push(
        <span key={`p-${keyCounter++}`} className="text-slate-500 dark:text-slate-400">
          {line.slice(lastIdx, match.index)}
        </span>
      );
    }

    if (match[1] !== undefined) {
      if (match[2] !== undefined) {
        // Object key
        tokens.push(
          <span key={`k-${keyCounter++}`} className="text-teal-800 dark:text-teal-300 font-medium">
            {match[1]}
          </span>
        );
        tokens.push(
          <span key={`c-${keyCounter++}`} className="text-slate-500 dark:text-slate-400">
            {match[2]}
          </span>
        );
      } else {
        // String value
        tokens.push(
          <span key={`s-${keyCounter++}`} className="text-emerald-700 dark:text-emerald-300">
            {match[1]}
          </span>
        );
      }
    } else if (match[3] !== undefined) {
      const isNull = match[3] === 'null';
      tokens.push(
        <span
          key={`b-${keyCounter++}`}
          className={
            isNull
              ? 'text-slate-500 dark:text-slate-400 italic'
              : 'text-amber-700 dark:text-amber-300 font-medium'
          }
        >
          {match[3]}
        </span>
      );
    } else if (match[4] !== undefined) {
      tokens.push(
        <span key={`n-${keyCounter++}`} className="text-sky-700 dark:text-sky-300">
          {match[4]}
        </span>
      );
    }

    lastIdx = regex.lastIndex;
  }

  if (lastIdx < line.length) {
    tokens.push(
      <span key={`t-${keyCounter++}`} className="text-slate-500 dark:text-slate-400">
        {line.slice(lastIdx)}
      </span>
    );
  }

  return tokens.length > 0 ? tokens : ' ';
}

function renderHighlightedYamlLine(line: string): React.ReactNode {
  const keyMatch = /^(\s*(?:-\s+)?)([a-zA-Z0-9_."-]+)(:\s*)(.*)$/.exec(line);
  if (keyMatch) {
    const [, prefix, key, colon, val] = keyMatch;
    return (
      <>
        <span className="text-slate-500 dark:text-slate-400">{prefix}</span>
        <span className="text-teal-800 dark:text-teal-300 font-medium">{key}</span>
        <span className="text-slate-500 dark:text-slate-400">{colon}</span>
        <span className="text-emerald-700 dark:text-emerald-300">{val}</span>
      </>
    );
  }
  const listMatch = /^(\s*-\s+)(.*)$/.exec(line);
  if (listMatch) {
    return (
      <>
        <span className="text-slate-500 dark:text-slate-400">{listMatch[1]}</span>
        <span className="text-emerald-700 dark:text-emerald-300">{listMatch[2]}</span>
      </>
    );
  }
  return <span className="text-slate-700 dark:text-slate-200">{line}</span>;
}

function renderHighlightedTsLine(line: string): React.ReactNode {
  const kwMatch = /^(\s*)(export\s+(?:interface|type)\s+)([A-Za-z0-9_]+)(.*)$/.exec(line);
  if (kwMatch) {
    return (
      <>
        <span>{kwMatch[1]}</span>
        <span className="text-indigo-700 dark:text-indigo-300 font-medium">{kwMatch[2]}</span>
        <span className="text-teal-800 dark:text-teal-300 font-semibold">{kwMatch[3]}</span>
        <span className="text-slate-500 dark:text-slate-400">{kwMatch[4]}</span>
      </>
    );
  }
  const propMatch = /^(\s*)([a-zA-Z0-9_$"'-]+\??)(:\s*)(.+)(;)$/.exec(line);
  if (propMatch) {
    return (
      <>
        <span>{propMatch[1]}</span>
        <span className="text-slate-800 dark:text-slate-100">{propMatch[2]}</span>
        <span className="text-slate-500 dark:text-slate-400">{propMatch[3]}</span>
        <span className="text-sky-700 dark:text-sky-300">{propMatch[4]}</span>
        <span className="text-slate-500 dark:text-slate-400">{propMatch[5]}</span>
      </>
    );
  }
  return <span className="text-slate-700 dark:text-slate-300">{line}</span>;
}

export const CodeOutputView: React.FC<CodeOutputViewProps> = ({
  output,
  format,
  csvPreview,
  csvTableMode,
  onToggleCsvTableMode,
}) => {
  const [collapsedStarts, setCollapsedStarts] = useState<Set<number>>(new Set());
  const [forceFullRender, setForceFullRender] = useState(false);

  const isLargePayload = output.length > 120000;
  const lines = useMemo(() => {
    if (format === 'minified' || (isLargePayload && !forceFullRender)) {
      return [];
    }
    return output.split('\n');
  }, [output, format, isLargePayload, forceFullRender]);

  const foldBlocks = useMemo(() => {
    if (format !== 'formatted' || lines.length === 0 || lines.length > 4000) {
      return new Map<number, FoldBlock>();
    }
    return computeFoldBlocks(lines);
  }, [format, lines]);

  const toggleFold = (startLine: number) => {
    setCollapsedStarts((prev) => {
      const next = new Set(prev);
      if (next.has(startLine)) next.delete(startLine);
      else next.add(startLine);
      return next;
    });
  };

  // CSV Table Preview
  if (format === 'csv' && csvPreview) {
    const maxPreviewRows = 300;
    const previewRows = csvPreview.rows.slice(0, maxPreviewRows);
    const hasMoreRows = csvPreview.rows.length > maxPreviewRows;

    return (
      <div className="flex flex-col flex-1 min-h-0">
        <div className="flex items-center justify-between gap-2 px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
          <div className="flex items-center gap-1 p-0.5 bg-slate-200/70 dark:bg-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => onToggleCsvTableMode(true)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                csvTableMode
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Table Preview</span>
            </button>
            <button
              type="button"
              onClick={() => onToggleCsvTableMode(false)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                !csvTableMode
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Raw CSV</span>
            </button>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums font-mono">
            {csvPreview.rows.length.toLocaleString()} rows · {csvPreview.headers.length} cols
          </span>
        </div>

        {csvTableMode ? (
          <div className="editor-scroll flex-1 overflow-auto bg-white dark:bg-[#0F172A]">
            {csvPreview.headers.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No tabular rows found in this JSON payload.
              </div>
            ) : (
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-slate-800/95 border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    <th className="py-2 px-3 font-mono font-medium text-slate-400 dark:text-slate-500 w-10 text-right border-r border-slate-200 dark:border-slate-700 tabular-nums">
                      #
                    </th>
                    {csvPreview.headers.map((header) => (
                      <th
                        key={header}
                        className="py-2 px-3 font-mono font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap border-r border-slate-200/70 dark:border-slate-700/70 last:border-r-0"
                      >
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {previewRows.map((row, rIdx) => (
                    <tr
                      key={rIdx}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-1.5 px-3 font-mono text-slate-400 dark:text-slate-500 text-right border-r border-slate-100 dark:border-slate-800 tabular-nums">
                        {rIdx + 1}
                      </td>
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className="py-1.5 px-3 font-mono text-slate-700 dark:text-slate-200 max-w-[260px] truncate border-r border-slate-100/70 dark:border-slate-800/60 last:border-r-0"
                          title={cell}
                        >
                          {cell === '' ? (
                            <span className="text-slate-300 dark:text-slate-600">—</span>
                          ) : (
                            cell
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {hasMoreRows && (
              <div className="px-4 py-2.5 text-xs text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
                Showing first {maxPreviewRows} rows in preview. Copy or Download exports all{' '}
                {csvPreview.rows.length.toLocaleString()} rows.
              </div>
            )}
          </div>
        ) : (
          <pre className="editor-scroll flex-1 p-4 font-mono text-[13px] leading-6 text-slate-800 dark:text-slate-100 overflow-auto whitespace-pre bg-white dark:bg-[#0F172A]">
            {output}
          </pre>
        )}
      </div>
    );
  }

  // Minified or Large payload fast view
  if (format === 'minified' || (isLargePayload && !forceFullRender)) {
    return (
      <div className="flex flex-col flex-1 min-h-0 bg-white dark:bg-[#0F172A]">
        {isLargePayload && format !== 'minified' && (
          <div className="flex items-center justify-between px-4 py-2 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-900/60 text-xs text-amber-800 dark:text-amber-200">
            <span>Large payload detected — fast plain-text rendering active for smooth scrolling.</span>
            <button
              type="button"
              onClick={() => setForceFullRender(true)}
              className="font-medium underline cursor-pointer ml-3 whitespace-nowrap"
            >
              Enable syntax colors
            </button>
          </div>
        )}
        <pre className="editor-scroll flex-1 p-4 font-mono text-[13px] leading-6 text-slate-800 dark:text-slate-100 overflow-auto whitespace-pre-wrap break-all">
          {output}
        </pre>
      </div>
    );
  }

  // Interactive line-numbered syntax-highlighted code view with collapsible blocks
  const renderedLines: React.ReactNode[] = [];
  for (let i = 0; i < lines.length; i++) {
    const fold = foldBlocks.get(i);
    const isCollapsed = fold ? collapsedStarts.has(i) : false;
    const lineText = lines[i];

    renderedLines.push(
      <div
        key={i}
        className="flex items-start hover:bg-slate-50/90 dark:hover:bg-slate-800/35 group"
      >
        {/* Line number + fold toggle */}
        <div className="select-none w-14 shrink-0 pr-2 pl-2 flex items-center justify-end gap-1 font-mono text-[12px] leading-6 text-slate-400 dark:text-slate-500 tabular-nums border-r border-slate-100 dark:border-slate-800/80">
          {fold ? (
            <button
              type="button"
              onClick={() => toggleFold(i)}
              aria-label={isCollapsed ? `Expand block at line ${i + 1}` : `Collapse block at line ${i + 1}`}
              className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 cursor-pointer"
            >
              {isCollapsed ? (
                <ChevronRight className="w-3 h-3" />
              ) : (
                <ChevronDown className="w-3 h-3" />
              )}
            </button>
          ) : (
            <span className="w-4" />
          )}
          <span>{i + 1}</span>
        </div>

        {/* Code content */}
        <div className="flex-1 px-3 font-mono text-[13px] leading-6 whitespace-pre overflow-x-visible">
          {format === 'formatted' && renderHighlightedJsonLine(lineText)}
          {format === 'yaml' && renderHighlightedYamlLine(lineText)}
          {format === 'typescript' && renderHighlightedTsLine(lineText)}
          {isCollapsed && fold && (
            <button
              type="button"
              onClick={() => toggleFold(i)}
              className="ml-2 px-1.5 py-0.5 text-[11px] rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-teal-500 cursor-pointer"
            >
              {fold.summary}
            </button>
          )}
        </div>
      </div>
    );

    if (isCollapsed && fold) {
      i = fold.endLine - 1;
    }
  }

  return (
    <div className="editor-scroll flex-1 overflow-auto py-2 bg-white dark:bg-[#0F172A]">
      <div className="min-w-max">{renderedLines}</div>
    </div>
  );
};
