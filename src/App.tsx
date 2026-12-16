import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDownAZ,
  FileSpreadsheet,
  FileCode2,
  Minimize2,
  Moon,
  Sparkles,
  Sun,
  WrapText,
  Braces,
} from 'lucide-react';
import {
  autoFixJson,
  processJsonInput,
  type IndentOption,
  type OutputFormat,
  type ProcessResult,
} from './utils/jsonEngine';
import type { WorkerRequest, WorkerResponse } from './workers/jsonWorker';
import {
  getRouteConfig,
  SAMPLE_BROKEN_JSON,
  SAMPLE_CSV_JSON,
  SAMPLE_STANDARD_JSON,
  SEO_ROUTES,
  type OutputViewMode,
  type SeoRouteConfig,
} from './data/seoRoutes';
import { syncSeoHead } from './utils/seoHead';
import { JsonInputPane } from './components/JsonInputPane';
import { JsonOutputPane } from './components/JsonOutputPane';
import { AdSenseSlot } from './components/AdSenseSlot';
import { SeoContentSection } from './components/SeoContentSection';

const HEADER_NAV_ROUTES = SEO_ROUTES;

const DEFAULT_SAMPLE_SET = new Set([
  SAMPLE_STANDARD_JSON,
  SAMPLE_CSV_JSON,
  SAMPLE_BROKEN_JSON,
  '',
]);

export default function App() {
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );
  const route: SeoRouteConfig = getRouteConfig(pathname);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window === 'undefined') return 'light';
    const saved = localStorage.getItem('purejson_theme');
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  const [input, setInput] = useState<string>(() => route.sampleJson);
  const [format, setFormat] = useState<OutputFormat>(() => route.defaultFormat);
  const [indent, setIndent] = useState<IndentOption>('2');
  const [sortKeys, setSortKeys] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<OutputViewMode>(() => route.defaultViewMode);
  const [csvTableMode, setCsvTableMode] = useState<boolean>(() =>
    Boolean(route.defaultCsvTablePreview)
  );
  const [mobilePane, setMobilePane] = useState<'input' | 'output'>('input');
  const [fixChanges, setFixChanges] = useState<string[]>([]);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  const [result, setResult] = useState<ProcessResult>(() =>
    processJsonInput(route.sampleJson, {
      format: route.defaultFormat,
      indent: '2',
      sortKeys: false,
    })
  );

  const workerRef = useRef<Worker | null>(null);
  const requestIdRef = useRef<number>(0);

  // Sync theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('purejson_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  // Sync dynamic <head> SEO tags & FAQPage JSON-LD schema
  useEffect(() => {
    syncSeoHead(route);
  }, [route]);

  // Handle browser back/forward navigation
  useEffect(() => {
    const onPopState = () => {
      const nextPath = window.location.pathname;
      const nextRoute = getRouteConfig(nextPath);
      setPathname(nextPath);
      setFormat(nextRoute.defaultFormat);
      setViewMode(nextRoute.defaultViewMode);
      setCsvTableMode(Boolean(nextRoute.defaultCsvTablePreview));
      setFixChanges([]);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Initialize Web Worker
  useEffect(() => {
    try {
      const worker = new Worker(new URL('./workers/jsonWorker.ts', import.meta.url), {
        type: 'module',
      });
      worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
        const msg = event.data;
        if (msg.id !== requestIdRef.current) return;
        if (msg.type === 'process') {
          setResult(msg.result);
          setIsProcessing(false);
        } else if (msg.type === 'autofix') {
          setInput(msg.result.fixed);
          setFixChanges(
            msg.result.changes.length > 0
              ? msg.result.changes
              : ['Validated and normalized formatting']
          );
          setIsProcessing(false);
        }
      };
      worker.onerror = () => {
        // Fallback handled on next processing tick
        workerRef.current = null;
        setIsProcessing(false);
      };
      workerRef.current = worker;
      return () => {
        worker.terminate();
        workerRef.current = null;
      };
    } catch {
      workerRef.current = null;
      return undefined;
    }
  }, []);

  // Process JSON via Web Worker whenever input or transform options change
  useEffect(() => {
    const nextId = ++requestIdRef.current;

    if (workerRef.current) {
      setIsProcessing(true);
      const timer = setTimeout(() => {
        const req: WorkerRequest = {
          id: nextId,
          type: 'process',
          raw: input,
          format,
          indent,
          sortKeys,
        };
        workerRef.current?.postMessage(req);
      }, input.length > 40000 ? 120 : 15);
      return () => clearTimeout(timer);
    }

    const syncRes = processJsonInput(input, { format, indent, sortKeys });
    setResult(syncRes);
    setIsProcessing(false);
    return undefined;
  }, [input, format, indent, sortKeys]);

  const navigateToRoute = useCallback(
    (targetPath: string) => {
      const nextRoute = getRouteConfig(targetPath);
      if (window.location.pathname !== nextRoute.path) {
        window.history.pushState({}, '', nextRoute.path);
      }
      setPathname(nextRoute.path);
      setFormat(nextRoute.defaultFormat);
      setViewMode(nextRoute.defaultViewMode);
      setCsvTableMode(Boolean(nextRoute.defaultCsvTablePreview));
      setFixChanges([]);

      // If current input is just one of the built-in samples or empty, switch to the new route's best sample
      if (DEFAULT_SAMPLE_SET.has(input)) {
        setInput(nextRoute.sampleJson);
      }
    },
    [input]
  );

  const handleAutoFix = useCallback(() => {
    if (!input.trim()) return;
    if (workerRef.current) {
      const nextId = ++requestIdRef.current;
      setIsProcessing(true);
      const req: WorkerRequest = {
        id: nextId,
        type: 'autofix',
        raw: input,
        indent,
      };
      workerRef.current.postMessage(req);
    } else {
      const res = autoFixJson(input, indent);
      setInput(res.fixed);
      setFixChanges(
        res.changes.length > 0 ? res.changes : ['Validated and normalized formatting']
      );
    }
  }, [input, indent]);

  const handleSelectFormat = (nextFormat: OutputFormat) => {
    setFormat(nextFormat);
    setViewMode('code');
    if (nextFormat === 'csv') {
      setCsvTableMode(true);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 transition-colors duration-150">
      {/* Top Bar (3-zone contract) */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigateToRoute('/');
            }}
            className="text-lg font-display font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            PureJSON
          </a>

          {/* Zone 2: Concise single-line nav links to all 7 pSEO routes */}
          <nav
            aria-label="Primary JSON Tools"
            className="hidden lg:flex items-center gap-5 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            {HEADER_NAV_ROUTES.map((item) => {
              const active = item.path === route.path;
              return (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => {
                    e.preventDefault();
                    navigateToRoute(item.path);
                  }}
                  aria-current={active ? 'page' : undefined}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                    active
                      ? 'text-teal-700 dark:text-teal-300 border-teal-700 dark:border-teal-400'
                      : 'border-transparent hover:text-slate-900 dark:hover:text-white hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  {item.navLabel}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: Theme Toggle Action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {theme === 'light' ? (
                <>
                  <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Dark</span>
                </>
              ) : (
                <>
                  <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Light</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 space-y-5">
        {/* Hero Title & Reassuring Client-Side Badge */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="max-w-3xl">
            <h1 className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-slate-900 dark:text-white text-balance">
              {route.h1}
            </h1>
            <p className="mt-1.5 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              {route.subtitle}
            </p>
          </div>

          <div className="shrink-0">
            <div className="inline-flex items-center px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
              🔒 100% Client-Side • Zero Data Leaves Your Browser
            </div>
          </div>
        </div>

        {/* AdSense Zone 1: Above the Fold (below header/hero, separated from editor controls) */}
        <AdSenseSlot slotId="above-fold-leaderboard" />

        {/* Transformation Toolbar */}
        <div
          aria-label="JSON Transformation Controls"
          className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/90 dark:border-slate-800 shadow-xs"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Primary Output Modes */}
            <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-full bg-slate-100/90 dark:bg-slate-800/90">
              <button
                type="button"
                onClick={() => handleSelectFormat('formatted')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-full transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  format === 'formatted'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs ring-1 ring-slate-900/5 dark:ring-white/10'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <WrapText className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Format</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectFormat('minified')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-full transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  format === 'minified'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs ring-1 ring-slate-900/5 dark:ring-white/10'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Minify</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectFormat('csv')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-full transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  format === 'csv'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs ring-1 ring-slate-900/5 dark:ring-white/10'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                <span>JSON to CSV</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectFormat('yaml')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-full transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  format === 'yaml'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs ring-1 ring-slate-900/5 dark:ring-white/10'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Braces className="w-3.5 h-3.5" aria-hidden="true" />
                <span>JSON to YAML</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectFormat('typescript')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-full transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  format === 'typescript'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs ring-1 ring-slate-900/5 dark:ring-white/10'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <FileCode2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>JSON to TypeScript</span>
              </button>
            </div>

            {/* Indentation selector */}
            <div
              aria-label="Indentation size"
              className="inline-flex items-center gap-1 p-1 rounded-full bg-slate-100/90 dark:bg-slate-800/90"
            >
              {(['2', '4', 'tab'] as IndentOption[]).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => {
                    setIndent(opt);
                    if (format === 'minified') setFormat('formatted');
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-full transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                    indent === opt && format !== 'minified'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs ring-1 ring-slate-900/5 dark:ring-white/10'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {opt === 'tab' ? 'Tab' : `${opt} Spaces`}
                </button>
              ))}
            </div>

            {/* Sort Keys (A-Z) Toggle */}
            <button
              type="button"
              aria-pressed={sortKeys}
              onClick={() => setSortKeys((s) => !s)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-full border transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                sortKeys
                  ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-300 dark:border-teal-700 text-teal-800 dark:text-teal-200 shadow-xs'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <ArrowDownAZ className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sort Keys (A-Z)</span>
            </button>
          </div>

          {/* 1-Click Auto-Fix CTA */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAutoFix}
              disabled={!input.trim()}
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-full transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:pointer-events-none ${
                !result.valid || route.highlightAutoFix
                  ? 'bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white shadow-xs'
                  : 'border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>✨ 1-Click Auto-Fix</span>
            </button>
          </div>
        </div>

        {/* Mobile Input/Output Pane Switcher */}
        <div className="flex lg:hidden items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setMobilePane('input')}
            className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              mobilePane === 'input'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Input JSON {!result.valid && !result.isEmpty ? '· Error' : ''}
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('output')}
            className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              mobilePane === 'output'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Output ({viewMode === 'tree' ? 'Tree' : format.toUpperCase()})
          </button>
        </div>

        {/* Dual-Pane Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
          <div className={mobilePane === 'input' ? 'flex flex-col' : 'hidden lg:flex lg:flex-col'}>
            <JsonInputPane
              value={input}
              onChange={(next) => {
                setInput(next);
                if (fixChanges.length > 0) setFixChanges([]);
              }}
              lineCount={result.lineCount}
              charCount={result.charCount}
              inputBytes={result.inputBytes}
              error={result.error}
              isValid={result.valid}
              isEmpty={result.isEmpty}
              isProcessing={isProcessing}
              highlightAutoFix={route.highlightAutoFix}
              fixChanges={fixChanges}
              onDismissFixChanges={() => setFixChanges([])}
              onAutoFix={handleAutoFix}
              onLoadSample={() => {
                setFixChanges([]);
                setInput(route.path === '/fix-invalid-json' ? SAMPLE_STANDARD_JSON : route.sampleJson);
              }}
              onLoadBrokenSample={
                route.path === '/fix-invalid-json'
                  ? () => {
                      setFixChanges([]);
                      setInput(SAMPLE_BROKEN_JSON);
                    }
                  : undefined
              }
            />
          </div>

          <div className={mobilePane === 'output' ? 'flex flex-col' : 'hidden lg:flex lg:flex-col'}>
            <JsonOutputPane
              result={result}
              format={format}
              viewMode={viewMode}
              onChangeViewMode={setViewMode}
              csvTableMode={csvTableMode}
              onToggleCsvTableMode={setCsvTableMode}
              onAutoFix={handleAutoFix}
              onLoadSample={() => {
                setFixChanges([]);
                setInput(route.sampleJson);
              }}
            />
          </div>
        </div>

        {/* AdSense Zone 2: Between Tool Workspace and Below-the-Fold SEO Content */}
        <AdSenseSlot slotId="mid-workspace-seo-divider" />

        {/* Dynamic Below-the-Fold SEO Guide */}
        <SeoContentSection route={route} onNavigate={navigateToRoute} />
      </main>

      {/* Clean Minimal Footer with Related JSON Tools Link Bar */}
      <footer className="mt-14 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-5 border-b border-slate-100 dark:border-slate-800/80">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0">
              Related JSON Tools
            </span>
            <nav
              aria-label="Related JSON Tools"
              className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600 dark:text-slate-400"
            >
              {SEO_ROUTES.map((item) => {
                const active = item.path === route.path;
                return (
                  <a
                    key={item.path}
                    href={item.path}
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToRoute(item.path);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    aria-current={active ? 'page' : undefined}
                    className={`transition-colors whitespace-nowrap ${
                      active
                        ? 'font-semibold text-teal-700 dark:text-teal-300'
                        : 'hover:text-slate-900 dark:hover:text-slate-100 hover:underline'
                    }`}
                  >
                    {item.title}
                  </a>
                );
              })}
            </nav>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-2">
              <span className="font-display font-semibold text-slate-800 dark:text-slate-200">
                PureJSON
              </span>
              <span aria-hidden="true">·</span>
              <span>RFC 8259 Client-Side JSON Studio</span>
            </div>
            <span>100% Local Processing · Zero Server Uploads</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
