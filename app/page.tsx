'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';

type AnalysisData = {
  riskLevel: string;
  riskExplanation: string;
  recommendedActions: string[];
  suggestedResponse: string;
  documentationChecklist: string[];
  legalWatchouts: string[];
};

type AnalyzeResponse = {
  result?: string;
  error?: string;
  retryAfter?: number;
};

const emptyAnalysis: AnalysisData = {
  riskLevel: '',
  riskExplanation: '',
  recommendedActions: [],
  suggestedResponse: '',
  documentationChecklist: [],
  legalWatchouts: [],
};

function parseList(section: string): string[] {
  return section
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('*'))
    .map((line) => line.replace(/^\*\s*/, '').trim())
    .filter(Boolean);
}

function parseAnalysis(raw: string): AnalysisData {
  const sections = {
    riskLevel: raw.match(/Risk Level:\s*([\s\S]*?)(?=\nRecommended Actions:|$)/i)?.[1]?.trim() ?? '',
    recommendedActions:
      raw.match(/Recommended Actions:\s*([\s\S]*?)(?=\nSuggested HR Response:|$)/i)?.[1]?.trim() ?? '',
    suggestedResponse:
      raw.match(/Suggested HR Response:\s*([\s\S]*?)(?=\nDocumentation Checklist:|$)/i)?.[1]?.trim() ?? '',
    documentationChecklist:
      raw.match(/Documentation Checklist:\s*([\s\S]*?)(?=\nLegal Watchouts:|$)/i)?.[1]?.trim() ?? '',
    legalWatchouts: raw.match(/Legal Watchouts:\s*([\s\S]*?)$/i)?.[1]?.trim() ?? '',
  };

  const [riskLevel, ...riskDescription] = sections.riskLevel.split(/\s*-\s*|:\s*/);

  return {
    riskLevel: riskLevel?.trim() || 'Unknown',
    riskExplanation: riskDescription.join(' - ').trim() || sections.riskLevel,
    recommendedActions: parseList(sections.recommendedActions),
    suggestedResponse: sections.suggestedResponse,
    documentationChecklist: parseList(sections.documentationChecklist),
    legalWatchouts: parseList(sections.legalWatchouts),
  };
}

export default function Home() {
  const [input, setInput] = useState('');
  const [analysis, setAnalysis] = useState<AnalysisData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [retryAfter, setRetryAfter] = useState(0);

  useEffect(() => {
    if (!retryAfter) return;

    const timer = setInterval(() => {
      setRetryAfter((seconds) => {
        if (seconds <= 1) {
          clearInterval(timer);
          return 0;
        }
        return seconds - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [retryAfter]);

  const riskPillClass = useMemo(() => {
    if (!analysis) return 'bg-slate-200 text-slate-700';
    const value = analysis.riskLevel.toLowerCase();
    if (value.includes('low')) return 'bg-emerald-100 text-emerald-700';
    if (value.includes('medium')) return 'bg-amber-100 text-amber-700';
    return 'bg-rose-100 text-rose-700';
  }, [analysis]);

  const runAnalysis = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!input.trim() || retryAfter > 0) return;

    setLoading(true);
    setError('');
    setCopied(false);

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input }),
      });

      const data = (await response.json()) as AnalyzeResponse;

      if (!response.ok) {
        if (response.status === 429 && data.retryAfter) {
          setRetryAfter(data.retryAfter);
        }
        throw new Error(data.error || 'Unable to analyze this situation right now.');
      }

      if (!data.result) {
        throw new Error(data.error || 'No analysis returned.');
      }

      setAnalysis(parseAnalysis(data.result));
    } catch (err) {
      setAnalysis(emptyAnalysis);
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  const copyResponse = async () => {
    if (!analysis?.suggestedResponse) return;
    await navigator.clipboard.writeText(analysis.suggestedResponse);
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  return (
    <main className="min-h-screen bg-slateBg px-4 py-10 md:py-16">
      <div className="mx-auto w-full max-w-4xl space-y-8">
        <header className="space-y-3 rounded-3xl bg-white p-8 shadow-soft">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brandBlue">Clear Path</p>
          <h1 className="text-3xl font-semibold leading-tight text-deepNavy md:text-4xl">
            Make the right HR decision—before it becomes a problem
          </h1>
        </header>

        <form onSubmit={runAnalysis} className="rounded-3xl bg-white p-6 shadow-soft md:p-8">
          <label htmlFor="situation" className="mb-3 block text-sm font-medium text-slate-700">
            Situation Input
          </label>
          <textarea
            id="situation"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Describe your workplace situation (no names or confidential info needed)..."
            className="min-h-48 w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 text-base text-slate-800 outline-none transition focus:border-brandBlue focus:ring-2 focus:ring-brandBlue/30"
          />
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={loading || !input.trim() || retryAfter > 0}
              className="rounded-xl bg-brandBlue px-6 py-3 text-sm font-semibold text-white transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? 'Analyzing...' : retryAfter > 0 ? `Try again in ${retryAfter}s` : 'Analyze Situation'}
            </button>
            {analysis && !loading ? (
              <button
                type="submit"
                disabled={retryAfter > 0}
                className="rounded-xl border border-slate-300 px-6 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Regenerate Analysis
              </button>
            ) : null}
          </div>
          {error ? <p className="mt-3 text-sm text-riskRed">{error}</p> : null}
        </form>

        <section
          className={`grid gap-4 transition-all duration-500 md:grid-cols-2 ${analysis ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-2 opacity-0'}`}
          aria-live="polite"
        >
          {analysis ? (
            <>
              <article className="rounded-3xl bg-white p-6 shadow-soft md:col-span-2">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Risk Level</h2>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <span className={`rounded-full px-4 py-1 text-sm font-semibold ${riskPillClass}`}>{analysis.riskLevel}</span>
                  <p className="text-slate-700">{analysis.riskExplanation}</p>
                </div>
              </article>

              <article className="rounded-3xl bg-white p-6 shadow-soft">
                <h3 className="text-lg font-semibold text-deepNavy">Recommended Actions</h3>
                <ul className="mt-3 list-disc space-y-2 pl-5 text-slate-700">
                  {analysis.recommendedActions.map((item, idx) => (
                    <li key={`${item}-${idx}`}>{item}</li>
                  ))}
                </ul>
              </article>

              <article className="rounded-3xl bg-white p-6 shadow-soft">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-lg font-semibold text-deepNavy">Suggested HR Response</h3>
                  <button
                    type="button"
                    onClick={copyResponse}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                  >
                    {copied ? 'Copied!' : 'Copy'}
                  </button>
                </div>
                <p className="mt-3 whitespace-pre-wrap text-slate-700">{analysis.suggestedResponse}</p>
              </article>

              <article className="rounded-3xl bg-white p-6 shadow-soft">
                <h3 className="text-lg font-semibold text-deepNavy">Documentation Checklist</h3>
                <ul className="mt-3 list-disc space-y-2 pl-5 text-slate-700">
                  {analysis.documentationChecklist.map((item, idx) => (
                    <li key={`${item}-${idx}`}>{item}</li>
                  ))}
                </ul>
              </article>

              {analysis.legalWatchouts.length ? (
                <article className="rounded-3xl bg-white p-6 shadow-soft md:col-span-2">
                  <h3 className="text-lg font-semibold text-deepNavy">Legal Watchouts</h3>
                  <ul className="mt-3 list-disc space-y-2 pl-5 text-slate-700">
                    {analysis.legalWatchouts.map((item, idx) => (
                      <li key={`${item}-${idx}`}>{item}</li>
                    ))}
                  </ul>
                </article>
              ) : null}
            </>
          ) : null}
        </section>
      </div>
    </main>
  );
}
