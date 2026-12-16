import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  ChevronsDownUp,
  ChevronsUpDown,
  Search,
  X,
} from 'lucide-react';

interface TreeOutputViewProps {
  data: unknown;
}

interface TreeNodeProps {
  nodeKey: string | number | null;
  value: unknown;
  path: string;
  depth: number;
  searchQuery: string;
  expandSignal: { version: number; expandAll: boolean };
  copiedPath: string | null;
  onCopyPath: (path: string) => void;
}

function matchesSearch(key: string | number | null, value: unknown, query: string): boolean {
  if (!query) return true;
  const q = query.toLowerCase();
  if (key !== null && String(key).toLowerCase().includes(q)) return true;
  if (value === null) return 'null'.includes(q);
  if (typeof value !== 'object') {
    return String(value).toLowerCase().includes(q);
  }
  // Check recursively up to reasonable depth
  const stack: unknown[] = [value];
  let visited = 0;
  while (stack.length > 0 && visited < 2500) {
    const curr = stack.pop();
    visited++;
    if (curr === null) {
      if ('null'.includes(q)) return true;
    } else if (typeof curr !== 'object') {
      if (String(curr).toLowerCase().includes(q)) return true;
    } else if (Array.isArray(curr)) {
      for (let i = 0; i < curr.length; i++) stack.push(curr[i]);
    } else {
      for (const [k, v] of Object.entries(curr as Record<string, unknown>)) {
        if (k.toLowerCase().includes(q)) return true;
        stack.push(v);
      }
    }
  }
  return false;
}

const TreeNode: React.FC<TreeNodeProps> = ({
  nodeKey,
  value,
  path,
  depth,
  searchQuery,
  expandSignal,
  copiedPath,
  onCopyPath,
}) => {
  const isArray = Array.isArray(value);
  const isObject = value !== null && typeof value === 'object' && !isArray;
  const isContainer = isArray || isObject;

  const [localExpanded, setLocalExpanded] = useState<boolean>(depth < 2);
  const [lastSignalVersion, setLastSignalVersion] = useState<number>(expandSignal.version);
  const [childLimit, setChildLimit] = useState<number>(150);

  if (expandSignal.version !== lastSignalVersion) {
    setLastSignalVersion(expandSignal.version);
    setLocalExpanded(expandSignal.expandAll);
  }

  const isExpanded = searchQuery ? true : localExpanded;

  const entries = useMemo(() => {
    if (!isContainer) return [];
    if (isArray) {
      return (value as unknown[]).map((v, idx) => [idx, v] as [number, unknown]);
    }
    return Object.entries(value as Record<string, unknown>);
  }, [isContainer, isArray, value]);

  const filteredEntries = useMemo(() => {
    if (!searchQuery) return entries;
    // If the key itself matches, show all its children; otherwise filter children that match
    if (nodeKey !== null && String(nodeKey).toLowerCase().includes(searchQuery.toLowerCase())) {
      return entries;
    }
    return entries.filter(([k, v]) => matchesSearch(k, v, searchQuery));
  }, [entries, searchQuery, nodeKey]);

  const renderPrimitive = (val: unknown) => {
    if (val === null) {
      return <span className="text-slate-500 dark:text-slate-400 italic">null</span>;
    }
    if (typeof val === 'string') {
      return (
        <span className="text-emerald-700 dark:text-emerald-300 break-all">
          &quot;{val}&quot;
        </span>
      );
    }
    if (typeof val === 'number') {
      return <span className="text-sky-700 dark:text-sky-300 tabular-nums">{val}</span>;
    }
    if (typeof val === 'boolean') {
      return (
        <span className="text-amber-700 dark:text-amber-300 font-medium">
          {String(val)}
        </span>
      );
    }
    return <span>{String(val)}</span>;
  };

  const isMatchHighlight =
    searchQuery.length > 0 &&
    ((nodeKey !== null && String(nodeKey).toLowerCase().includes(searchQuery.toLowerCase())) ||
      (!isContainer && String(value).toLowerCase().includes(searchQuery.toLowerCase())));

  return (
    <div className="font-mono text-[13px] leading-6">
      <div
        className={`group flex items-center justify-between gap-2 px-2 py-0.5 rounded-md hover:bg-slate-100/80 dark:hover:bg-slate-800/50 ${
          isMatchHighlight ? 'bg-teal-50 dark:bg-teal-950/50' : ''
        }`}
        style={{ paddingLeft: `${depth * 18 + 8}px` }}
      >
        <div className="flex items-start gap-1.5 min-w-0 flex-1">
          {isContainer ? (
            <button
              type="button"
              onClick={() => setLocalExpanded((e) => !e)}
              aria-label={isExpanded ? 'Collapse node' : 'Expand node'}
              className="mt-1 p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 shrink-0 cursor-pointer"
            >
              {isExpanded ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
            </button>
          ) : (
            <span className="w-4 shrink-0" />
          )}

          <div className="min-w-0 flex-1 break-words">
            {nodeKey !== null && (
              <>
                <span className="text-teal-800 dark:text-teal-300 font-medium">
                  {typeof nodeKey === 'number' ? `[${nodeKey}]` : `"${nodeKey}"`}
                </span>
                <span className="text-slate-400 dark:text-slate-500 mx-1">:</span>
              </>
            )}

            {isContainer ? (
              <button
                type="button"
                onClick={() => setLocalExpanded((e) => !e)}
                className="text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
              >
                {isArray ? `Array(${entries.length})` : `Object(${entries.length})`}
                {!isExpanded && (
                  <span className="ml-1.5 text-slate-400 dark:text-slate-500">
                    {isArray ? '[…]' : '{…}'}
                  </span>
                )}
              </button>
            ) : (
              renderPrimitive(value)
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onCopyPath(path)}
          title={`Copy JSONPath: ${path}`}
          className="opacity-0 group-hover:opacity-100 focus:opacity-100 inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] rounded text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-opacity shrink-0 cursor-pointer"
        >
          {copiedPath === path ? (
            <>
              <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
              <span className="text-emerald-700 dark:text-emerald-300">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>Path</span>
            </>
          )}
        </button>
      </div>

      {isContainer && isExpanded && (
        <div>
          {filteredEntries.slice(0, childLimit).map(([k, v]) => {
            const childPath =
              typeof k === 'number'
                ? `${path}[${k}]`
                : /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(k)
                  ? `${path}.${k}`
                  : `${path}[${JSON.stringify(k)}]`;
            return (
              <TreeNode
                key={String(k)}
                nodeKey={k}
                value={v}
                path={childPath}
                depth={depth + 1}
                searchQuery={searchQuery}
                expandSignal={expandSignal}
                copiedPath={copiedPath}
                onCopyPath={onCopyPath}
              />
            );
          })}
          {filteredEntries.length > childLimit && (
            <div style={{ paddingLeft: `${(depth + 1) * 18 + 24}px` }} className="py-1">
              <button
                type="button"
                onClick={() => setChildLimit((n) => n + 200)}
                className="text-xs font-sans font-medium text-teal-700 dark:text-teal-300 hover:underline cursor-pointer"
              >
                Show {Math.min(200, filteredEntries.length - childLimit)} more items (
                {filteredEntries.length - childLimit} remaining)…
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const TreeOutputView: React.FC<TreeOutputViewProps> = ({ data }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandSignal, setExpandSignal] = useState({ version: 0, expandAll: true });
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const handleCopyPath = async (path: string) => {
    try {
      await navigator.clipboard.writeText(path);
      setCopiedPath(path);
      setTimeout(() => setCopiedPath((curr) => (curr === path ? null : curr)), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-white dark:bg-[#0F172A]">
      {/* Tree Search & Expand/Collapse Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60">
        <div className="relative flex-1 min-w-[180px]">
          <Search
            className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter keys or values…"
            aria-label="Filter JSON tree keys or values"
            className="w-full pl-8 pr-7 py-1 text-xs rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-teal-600 dark:focus:border-teal-400"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setExpandSignal((s) => ({ version: s.version + 1, expandAll: true }))}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <ChevronsUpDown className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Expand All</span>
          </button>
          <button
            type="button"
            onClick={() => setExpandSignal((s) => ({ version: s.version + 1, expandAll: false }))}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <ChevronsDownUp className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Collapse All</span>
          </button>
        </div>
      </div>

      {/* Tree Content */}
      <div className="editor-scroll flex-1 overflow-auto py-2 px-1">
        <TreeNode
          nodeKey={null}
          value={data}
          path="$"
          depth={0}
          searchQuery={searchQuery.trim()}
          expandSignal={expandSignal}
          copiedPath={copiedPath}
          onCopyPath={handleCopyPath}
        />
      </div>
    </div>
  );
};
