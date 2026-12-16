import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardPaste,
  FileJson,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { formatBytes, type JsonValidationError } from '../utils/jsonEngine';

interface JsonInputPaneProps {
  value: string;
  onChange: (next: string) => void;
  lineCount: number;
  charCount: number;
  inputBytes: number;
  error?: JsonValidationError;
  isValid: boolean;
  isEmpty: boolean;
  isProcessing: boolean;
  highlightAutoFix?: boolean;
  fixChanges: string[];
  onDismissFixChanges: () => void;
  onAutoFix: () => void;
  onLoadSample: () => void;
  onLoadBrokenSample?: () => void;
}

export const JsonInputPane: React.FC<JsonInputPaneProps> = ({
  value,
  onChange,
  lineCount,
  charCount,
  inputBytes,
  error,
  isValid,
  isEmpty,
  isProcessing,
  highlightAutoFix,
  fixChanges,
  onDismissFixChanges,
  onAutoFix,
  onLoadSample,
  onLoadBrokenSample,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [pasteHint, setPasteHint] = useState<string | null>(null);

  const visibleLines = useMemo(() => {
    const count = Math.max(1, lineCount || value.split(/\r\n|\r|\n/).length);
    // Cap gutter DOM nodes at 15,000 lines for huge payloads to keep scroll silky
    const renderCount = Math.min(count, 15000);
    return Array.from({ length: renderCount }, (_, idx) => idx + 1);
  }, [lineCount, value]);

  const handleScroll = () => {
    if (textareaRef.current && gutterRef.current) {
      gutterRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  };

  const handlePaste = async () => {
    setPasteHint(null);
    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        const text = await navigator.clipboard.readText();
        if (text) {
          onChange(text);
          return;
        }
      }
      textareaRef.current?.focus();
      setPasteHint('Press Ctrl+V / Cmd+V inside the editor to paste.');
    } catch {
      textareaRef.current?.focus();
      setPasteHint('Clipboard permission blocked — press Ctrl+V / Cmd+V in the editor.');
    }
  };

  const handleFileRead = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChange(reader.result);
      }
    };
    reader.readAsText(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileRead(file);
      e.target.value = '';
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFileRead(file);
    }
  };

  const jumpToErrorLine = () => {
    const ta = textareaRef.current;
    if (!ta || !error) return;
    ta.focus();
    const safeOffset = Math.min(error.offset, value.length);
    ta.setSelectionRange(safeOffset, safeOffset + 1);
    const lineHeight = 24; // leading-6 = 24px
    const targetTop = Math.max(0, (error.line - 4) * lineHeight);
    ta.scrollTop = targetTop;
    if (gutterRef.current) {
      gutterRef.current.scrollTop = targetTop;
    }
  };

  return (
    <section
      aria-label="JSON Input Editor"
      className="flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xs"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
    >
      {/* Pane Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80">
        <div className="flex items-center gap-3 min-w-0">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
            Raw JSON Input
          </h2>
          <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums font-mono">
            <span>{lineCount.toLocaleString()} lines</span>
            <span aria-hidden="true">·</span>
            <span>{charCount.toLocaleString()} chars</span>
            <span aria-hidden="true">·</span>
            <span>{formatBytes(inputBytes)}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={handlePaste}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Paste JSON from clipboard"
          >
            <ClipboardPaste className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Paste</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Upload a .json file from your device"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Upload .json</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.txt,application/json"
            onChange={handleFileChange}
            className="hidden"
            aria-label="Upload JSON file"
          />

          <button
            type="button"
            onClick={onLoadSample}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Load sample JSON data"
          >
            <FileJson className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sample JSON</span>
          </button>

          {onLoadBrokenSample && (
            <button
              type="button"
              onClick={onLoadBrokenSample}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Load a malformed JSON sample to test Auto-Fix"
            >
              <span>Broken Sample</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onChange('')}
            disabled={isEmpty}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg text-slate-600 dark:text-slate-400 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Clear input"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* Mobile byte counter strip */}
      <div className="flex sm:hidden items-center justify-between px-4 py-1.5 border-b border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 tabular-nums font-mono">
        <span>{lineCount.toLocaleString()} lines · {charCount.toLocaleString()} chars</span>
        <span>{formatBytes(inputBytes)}</span>
      </div>

      {pasteHint && (
        <div className="flex items-center justify-between gap-2 px-4 py-1.5 bg-slate-100 dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
          <span>{pasteHint}</span>
          <button
            type="button"
            onClick={() => setPasteHint(null)}
            className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-100 cursor-pointer"
            aria-label="Dismiss hint"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Editor Body with Line Numbers */}
      <div className="relative flex flex-1 min-h-[380px] lg:min-h-[500px] max-h-[640px] bg-white dark:bg-[#0F172A]">
        {/* Gutter */}
        <div
          ref={gutterRef}
          aria-hidden="true"
          className="select-none w-12 shrink-0 py-3 pr-2.5 pl-1 text-right font-mono text-[12px] leading-6 text-slate-400 dark:text-slate-500 bg-slate-50/70 dark:bg-slate-900/60 border-r border-slate-200 dark:border-slate-800 overflow-hidden tabular-nums"
        >
          {visibleLines.map((ln) => {
            const isErrLine = !isValid && error?.line === ln;
            return (
              <div
                key={ln}
                className={
                  isErrLine
                    ? 'bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 font-semibold -mx-1 px-1 rounded-xs'
                    : ''
                }
              >
                {ln}
              </div>
            );
          })}
        </div>

        {/* Textarea */}
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onScroll={handleScroll}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          aria-label="Raw JSON input text area"
          placeholder='Paste JSON here, or drag & drop a .json file...'
          className="editor-scroll flex-1 w-full h-full p-3 font-mono text-[13px] leading-6 text-slate-800 dark:text-slate-100 bg-transparent resize-none focus:outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500 overflow-auto"
        />

        {/* Drag-and-drop overlay */}
        {isDragging && (
          <div className="absolute inset-0 bg-teal-50/90 dark:bg-teal-950/90 border-2 border-dashed border-teal-600 dark:border-teal-400 flex flex-col items-center justify-center gap-2 z-10 pointer-events-none">
            <Upload className="w-7 h-7 text-teal-700 dark:text-teal-300" />
            <p className="text-sm font-medium text-teal-900 dark:text-teal-100">
              Drop your .json file to load locally
            </p>
          </div>
        )}
      </div>

      {/* Validation Status / Error Banner */}
      {!isEmpty && !isValid && error && (
        <div
          role="alert"
          className="px-4 py-3 border-t border-rose-200 dark:border-rose-900/70 bg-rose-50/90 dark:bg-rose-950/40"
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-rose-800 dark:text-rose-200 tabular-nums">
                    Invalid JSON · Line {error.line}, Column {error.column}
                  </span>
                </div>
                <p className="text-xs text-rose-700 dark:text-rose-300 mt-1 leading-relaxed">
                  {error.explanation}
                </p>
                {error.lineText && (
                  <pre className="mt-1.5 px-2.5 py-1.5 rounded-md bg-white/80 dark:bg-slate-950/60 border border-rose-200/80 dark:border-rose-900/60 font-mono text-[11px] text-rose-900 dark:text-rose-200 overflow-x-auto">
                    {error.lineText}
                  </pre>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={jumpToErrorLine}
                className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200 bg-white dark:bg-slate-900 hover:bg-rose-100/60 dark:hover:bg-rose-900/40 transition-colors whitespace-nowrap cursor-pointer"
              >
                Jump to Line {error.line}
              </button>
              <button
                type="button"
                onClick={onAutoFix}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg text-white transition-colors whitespace-nowrap cursor-pointer ${
                  highlightAutoFix
                    ? 'bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 shadow-xs'
                    : 'bg-rose-700 hover:bg-rose-800 dark:bg-rose-600 dark:hover:bg-rose-500'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>✨ 1-Click Auto-Fix</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Auto-fix success notice */}
      {fixChanges.length > 0 && isValid && (
        <div className="px-4 py-2.5 border-t border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/80 dark:bg-emerald-950/30 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2 text-xs text-emerald-900 dark:text-emerald-200">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <span className="font-semibold">Auto-Fix applied: </span>
              <span>{fixChanges.join(' · ')}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismissFixChanges}
            className="text-emerald-700 dark:text-emerald-300 hover:text-emerald-900 dark:hover:text-emerald-100 cursor-pointer"
            aria-label="Dismiss auto-fix summary"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Footer status strip */}
      <div className="flex items-center justify-between px-4 py-1.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-2">
          {isEmpty ? (
            <span>Ready for JSON input</span>
          ) : isProcessing ? (
            <span>Validating locally…</span>
          ) : isValid ? (
            <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Valid RFC 8259 JSON</span>
            </span>
          ) : (
            <span className="text-rose-700 dark:text-rose-400 font-medium">
              Syntax error detected
            </span>
          )}
        </div>
        <span className="hidden sm:inline text-slate-400 dark:text-slate-500">
          Drag &amp; drop .json supported
        </span>
      </div>
    </section>
  );
};
