import React, { useState } from 'react';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { SEO_ROUTES, type SeoRouteConfig } from '../data/seoRoutes';

interface SeoContentSectionProps {
  route: SeoRouteConfig;
  onNavigate: (path: string) => void;
}

function renderFormattedText(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      const inner = part.slice(2, -2);
      return (
        <strong key={idx} className="font-semibold text-slate-900 dark:text-slate-100">
          {inner.includes('`') ? renderFormattedText(inner) : inner}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className="font-mono text-[12px] px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const SeoContentSection: React.FC<SeoContentSectionProps> = ({
  route,
  onNavigate,
}) => {
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  return (
    <article className="mt-8 divide-y divide-slate-200 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
      {/* 1. How to use this specific tool (3 crisp step cards) */}
      <section aria-labelledby="how-to-heading" className="py-12">
        <h2
          id="how-to-heading"
          className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100"
        >
          How to Use the {route.title}
        </h2>
        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-6">
          {route.steps.map((step, idx) => (
            <div
              key={step.title}
              className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            >
              <div className="text-xs font-mono font-semibold text-teal-700 dark:text-teal-400 tabular-nums">
                0{idx + 1}.
              </div>
              <h3 className="mt-2 text-base font-semibold text-slate-900 dark:text-slate-100">
                {step.title}
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Compact Common Syntax Errors Cards (Title + Side-by-Side Avoid vs Valid) */}
      <section aria-labelledby="tips-heading" className="py-12">
        <h2
          id="tips-heading"
          className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100"
        >
          Common Syntax Errors &amp; Troubleshooting Tips
        </h2>
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
          {route.tips.map((tip) => (
            <div
              key={tip.title}
              className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
            >
              <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100">
                {tip.title}
              </h3>
              {(tip.exampleBad || tip.exampleGood) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {tip.exampleBad && (
                    <div className="p-3 rounded-lg bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-900/50">
                      <div className="text-[11px] font-medium text-rose-700 dark:text-rose-300 mb-1">
                        Avoid
                      </div>
                      <pre className="font-mono text-xs text-rose-900 dark:text-rose-200 whitespace-pre-wrap break-all">
                        {tip.exampleBad}
                      </pre>
                    </div>
                  )}
                  {tip.exampleGood && (
                    <div className="p-3 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/50">
                      <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 mb-1">
                        Valid
                      </div>
                      <pre className="font-mono text-xs text-emerald-900 dark:text-emerald-200 whitespace-pre-wrap break-all">
                        {tip.exampleGood}
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 3. Compact FAQ Accordion */}
      <section aria-labelledby="faq-heading" className="py-12">
        <h2
          id="faq-heading"
          className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100"
        >
          Frequently Asked Questions
        </h2>
        <div className="mt-6 divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          {route.faqs.map((faq, idx) => {
            const isOpen = openFaqIdx === idx;
            return (
              <div key={faq.question}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                  className="w-full flex items-center justify-between gap-4 px-6 py-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                >
                  <span className="text-sm sm:text-base font-medium text-slate-900 dark:text-slate-100">
                    {faq.question}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0 transition-transform duration-150 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <div className="px-6 pb-4 pt-0.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
                    {renderFormattedText(faq.answer)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Internal Cross-Links ("Related JSON Tools") */}
      <section aria-labelledby="related-tools-heading" className="py-12">
        <h2
          id="related-tools-heading"
          className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100"
        >
          Related JSON Tools
        </h2>
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {SEO_ROUTES.map((item) => {
            const isCurrent = item.path === route.path;
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(item.path);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                aria-current={isCurrent ? 'page' : undefined}
                className={`group flex items-start justify-between gap-3 p-5 rounded-xl border transition-colors ${
                  isCurrent
                    ? 'bg-teal-50/70 dark:bg-teal-950/30 border-teal-300 dark:border-teal-800'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-teal-500/60 dark:hover:border-teal-600/60'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-teal-700 dark:group-hover:text-teal-300 transition-colors">
                    {item.title}
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                    {item.subtitle}
                  </p>
                </div>
                <ArrowRight
                  className="w-4 h-4 text-slate-400 group-hover:text-teal-700 dark:group-hover:text-teal-300 shrink-0 mt-0.5 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </a>
            );
          })}
        </div>
      </section>
    </article>
  );
};
