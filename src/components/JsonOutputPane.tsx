import React, { useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  FolderTree,
  Sparkles,
  FileWarning,
} from 'lucide-react';
import {
  formatBytes,
  type OutputFormat,
  type ProcessResult,
} from '../utils/jsonEngine';
import type { OutputViewMode } from '../data/seoRoutes';
import { CodeOutputView } from './CodeOutputView';
import { TreeOutputView } from './TreeOutputView';

interface JsonOutputPaneProps {
  result: ProcessResult;
  format: OutputFormat;
  viewMode: OutputViewMode;
  onChangeViewMode: (mode: OutputViewMode) => void;
  csvTableMode: boolean;
  onToggleCsvTableMode: (tableMode: boolean) => void;
  onAutoFix: () => void;
  onLoadSample: () => void;
}

const FORMAT_LABELS: Record<OutputFormat, string> = {
  formatted: 'Formatted JSON',
  minified: 'Minified JSON',
  csv: 'CSV Output',
  yaml: 'YAML Output',
  typescript: 'TypeScript Interfaces',
};

const FORMAT_EXTENSIONS: Record<OutputFormat, { ext: string; mime: string }> = {
  formatted: { ext: 'formatted.json', mime: 'application/json;charset=utf-8' },
  minified: { ext: 'data.min.json', mime: 'application/json;charset=utf-8' },
  csv: { ext: 'export.csv', mime: 'text/csv;charset=utf-8' },
  yaml: { ext: 'config.yaml', mime: 'text/yaml;charset=utf-8' },
  typescript: { ext: 'types.ts', mime: 'text/typescript;charset=utf-8' },
};

export const JsonOutputPane: React.FC<JsonOutputPaneProps> = ({
  result,
  format,
  viewMode,
  onChangeViewMode,
  csvTableMode,
  onToggleCsvTableMode,
  onAutoFix,
  onLoadSample,
}) => {
  const [copied, setCopied] = useState(false);

  const canExport = !result.isEmpty && result.valid && result.output.length > 0;

  const handleCopy = async () => {
    if (!canExport) return;
    try {
      await navigator.clipboard.writeText(result.output);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback copy via temporary textarea
      const ta = document.createElement('textarea');
      ta.value = result.output;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleDownload = () => {
    if (!canExport) return;
    const { ext, mime } = FORMAT_EXTENSIONS[format];
    const blob = new Blob([result.output], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = ext;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section
      aria-label="Formatted Output Workspace"
      className="flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xs"
    >
      {/* Output Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80">
        <div className="flex items-center gap-3 min-w-0">
          {/* Code View vs Tree View Switch */}
          <div
            role="tablist"
            aria-label="Output view mode"
            className="inline-flex items-center gap-1 p-0.5 bg-slate-200/75 dark:bg-slate-800 rounded-lg"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'code'}
              onClick={() => onChangeViewMode('code')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'code'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Code View</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'tree'}
              onClick={() => onChangeViewMode('tree')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'tree'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <FolderTree className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tree View</span>
            </button>
          </div>

          <span className="hidden xl:inline text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
            {FORMAT_LABELS[format]}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {canExport && (
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums font-mono mr-1">
              <span>{formatBytes(result.outputBytes)}</span>
              {result.savingsPercent !== undefined && result.savingsPercent > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                    -{result.savingsPercent}% saved
                  </span>
                </>
              )}
            </span>
          )}

          <button
            type="button"
            onClick={handleCopy}
            disabled={!canExport}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                <span className="text-emerald-700 dark:text-emerald-300">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Copy</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownload}
            disabled={!canExport}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Download</span>
          </button>
        </div>
      </div>

      {/* Main Output Viewport */}
      <div className="flex flex-col flex-1 min-h-[380px] lg:min-h-[500px] max-h-[640px]">
        {result.isEmpty ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-white dark:bg-[#0F172A]">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
              Output will appear here instantly
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm">
              Paste JSON on the left, drop a .json file, or load a sample dataset to inspect and convert locally.
            </p>
            <button
              type="button"
              onClick={onLoadSample}
              className="mt-4 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              Load Sample JSON
            </button>
          </div>
        ) : !result.valid ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-white dark:bg-[#0F172A]">
            <FileWarning className="w-8 h-8 text-rose-500 dark:text-rose-400 mb-3" aria-hidden="true" />
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              Waiting for valid JSON
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md leading-relaxed">
              {result.error?.explanation || 'Fix the syntax error on the left or run 1-Click Auto-Fix to repair common issues automatically.'}
            </p>
            <button
              type="button"
              onClick={onAutoFix}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>✨ 1-Click Auto-Fix</span>
            </button>
          </div>
        ) : viewMode === 'tree' ? (
          <TreeOutputView data={result.parsed} />
        ) : (
          <CodeOutputView
            output={result.output}
            format={format}
            csvPreview={result.csvPreview}
            csvTableMode={csvTableMode}
            onToggleCsvTableMode={onToggleCsvTableMode}
          />
        )}
      </div>

      {/* Footer Metadata Strip */}
      <div className="flex items-center justify-between px-4 py-1.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
        <div className="flex items-center gap-2 font-mono">
          <span>{FORMAT_LABELS[format]}</span>
          {canExport && (
            <>
              <span aria-hidden="true">·</span>
              <span>{result.nodeCount.toLocaleString()} nodes</span>
            </>
          )}
        </div>
        <span className="font-mono">{formatBytes(result.outputBytes)}</span>
      </div>
    </section>
  );
};
