'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';

type AnalysisData = {
  scenarioType: string;
  confidenceScore: string;
  confidenceReason: string;
  riskLevel: string;
  riskExplanation: string;
  whyThisMatters: string;
  bestPracticeStep: string;
  immediateActions: string[];
  nextActions: string[];
  escalationActions: string[];
  suggestedResponse: string;
  documentationChecklist: string[];
  timeline: string[];
  missingInfo: string[];
  legalWatchouts: string[];
  optionComparison: string[];
};

type AnalyzeResponse = {
  result?: string;
  error?: string;
  retryAfter?: number;
};

const emptyAnalysis: AnalysisData = {
  scenarioType: '',
  confidenceScore: '',
  confidenceReason: '',
  riskLevel: '',
  riskExplanation: '',
  whyThisMatters: '',
  bestPracticeStep: '',
  immediateActions: [],
  nextActions: [],
  escalationActions: [],
  suggestedResponse: '',
  documentationChecklist: [],
  timeline: [],
  missingInfo: [],
  legalWatchouts: [],
  optionComparison: [],
};

function extractSection(raw: string, label: string, nextLabels: string[]): string {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const next = nextLabels.map((item) => item.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const pattern = new RegExp(`${escaped}:\\s*([\\s\\S]*?)(?=\\n(?:${next}):|$)`, 'i');
  return raw.match(pattern)?.[1]?.trim() ?? '';
}

function parseList(section: string): string[] {
  return section
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('*'))
    .map((line) => line.replace(/^\*\s*/, '').trim())
    .filter((line) => line.toLowerCase() !== 'none' && line.toLowerCase() !== 'not requested');
}

function parseAnalysis(raw: string): AnalysisData {
  const scenarioType = extractSection(raw, 'Scenario Type', ['Confidence Score']);
  const confidenceRaw = extractSection(raw, 'Confidence Score', ['Risk Level']);
  const [confidenceScore, ...confidenceReason] = confidenceRaw.split(/\s*-\s*|:\s*/);
  const riskRaw = extractSection(raw, 'Risk Level', ['Why This Matters']);
  const [riskLevel, ...riskExplanation] = riskRaw.split(/\s*-\s*|:\s*/);

  const actions = extractSection(raw, 'Recommended Actions', [
    'Suggested HR Response',
    'Documentation Checklist',
    'Suggested Timeline',
    'Missing Info Prompt',
    'Legal Watchouts',
    'Option Comparison',
  ]);

  return {
    scenarioType,
    confidenceScore: confidenceScore.trim(),
    confidenceReason: confidenceReason.join(' - ').trim(),
    riskLevel: riskLevel.trim() || 'Unknown',
    riskExplanation: riskExplanation.join(' - ').trim() || riskRaw,
    whyThisMatters: extractSection(raw, 'Why This Matters', ['Recommended next step based on best practices']),
    bestPracticeStep: extractSection(raw, 'Recommended next step based on best practices', ['Recommended Actions']),
    immediateActions: parseList(extractSection(actions, 'Immediate', ['Next Steps', 'If Escalates'])),
    nextActions: parseList(extractSection(actions, 'Next Steps', ['If Escalates'])),
    escalationActions: parseList(extractSection(actions, 'If Escalates', ['Suggested HR Response'])),
    suggestedResponse: extractSection(raw, 'Suggested HR Response', ['Documentation Checklist']),
    documentationChecklist: parseList(extractSection(raw, 'Documentation Checklist', ['Suggested Timeline'])),
    timeline: parseList(extractSection(raw, 'Suggested Timeline', ['Missing Info Prompt'])),
    missingInfo: parseList(extractSection(raw, 'Missing Info Prompt', ['Legal Watchouts'])),
    legalWatchouts: parseList(extractSection(raw, 'Legal Watchouts', ['Option Comparison'])),
    optionComparison: parseList(extractSection(raw, 'Option Comparison', [])),
  };
}

export default function Home() {
  const [input, setInput] = useState('');
  const [compareInput, setCompareInput] = useState('');
  const [compareMode, setCompareMode] = useState(false);
  const [managerMode, setManagerMode] = useState(false);
  const [analysis, setAnalysis] = useState<AnalysisData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [retryAfter, setRetryAfter] = useState(0);

  useEffect(() => {
    if (!retryAfter) return;
    const timer = setInterval(() => setRetryAfter((seconds) => (seconds <= 1 ? 0 : seconds - 1)), 1000);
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

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input,
          compareInput: compareMode ? compareInput : undefined,
          managerMode,
        }),
      });

      const data = (await response.json()) as AnalyzeResponse;
      if (!response.ok) {
        if (response.status === 429 && data.retryAfter) setRetryAfter(data.retryAfter);
        throw new Error(data.error || 'Unable to analyze this situation right now.');
      }

      if (!data.result) throw new Error('No analysis returned.');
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
      <div className="mx-auto w-full max-w-5xl space-y-8">
        <header className="space-y-3 rounded-3xl bg-white p-8 shadow-soft">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brandBlue">Clear Path</p>
          <h1 className="text-3xl font-semibold leading-tight text-deepNavy md:text-4xl">
            Make the right HR decision—before it becomes a problem
          </h1>
        </header>

        <form onSubmit={runAnalysis} className="space-y-4 rounded-3xl bg-white p-6 shadow-soft md:p-8">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setManagerMode((current) => !current)}
              className={`rounded-full px-4 py-2 text-sm font-medium ${managerMode ? 'bg-brandBlue text-white' : 'bg-slate-100 text-slate-700'}`}
            >
              {managerMode ? 'Manager Version: ON' : 'HR Version: ON'}
            </button>
            <button
              type="button"
              onClick={() => setCompareMode((current) => !current)}
              className={`rounded-full px-4 py-2 text-sm font-medium ${compareMode ? 'bg-brandBlue text-white' : 'bg-slate-100 text-slate-700'}`}
            >
              Compare 2 options
            </button>
          </div>

          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Describe your workplace situation (no names or confidential info needed)..."
            className="min-h-44 w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 text-base text-slate-800 outline-none transition focus:border-brandBlue focus:ring-2 focus:ring-brandBlue/30"
          />

          {compareMode ? (
            <textarea
              value={compareInput}
              onChange={(event) => setCompareInput(event.target.value)}
              placeholder="Optional Option B to compare (e.g., final warning instead of termination)..."
              className="min-h-32 w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 text-base text-slate-800 outline-none transition focus:border-brandBlue focus:ring-2 focus:ring-brandBlue/30"
            />
          ) : null}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={loading || !input.trim() || retryAfter > 0}
              className="rounded-xl bg-brandBlue px-6 py-3 text-sm font-semibold text-white transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? 'Analyzing...' : retryAfter > 0 ? `Try again in ${retryAfter}s` : 'Analyze Situation'}
            </button>
          </div>
          {error ? <p className="text-sm text-riskRed">{error}</p> : null}
        </form>

        {analysis ? (
          <section className="grid gap-4 transition-all duration-500 md:grid-cols-2" aria-live="polite">
            <article className="rounded-3xl bg-white p-6 shadow-soft">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Scenario Type</h2>
              <p className="mt-2 text-slate-700">{analysis.scenarioType}</p>
            </article>

            <article className="rounded-3xl bg-white p-6 shadow-soft">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Confidence Score</h2>
              <p className="mt-2 text-slate-900">{analysis.confidenceScore}</p>
              <p className="mt-1 text-sm text-slate-600">{analysis.confidenceReason}</p>
            </article>

            <article className="rounded-3xl bg-white p-6 shadow-soft md:col-span-2">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Risk Level</h2>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <span className={`rounded-full px-4 py-1 text-sm font-semibold ${riskPillClass}`}>{analysis.riskLevel}</span>
                <p className="text-slate-700">{analysis.riskExplanation}</p>
              </div>
            </article>

            <article className="rounded-3xl bg-white p-6 shadow-soft md:col-span-2">
              <h3 className="text-lg font-semibold text-deepNavy">Why This Matters</h3>
              <p className="mt-3 text-slate-700">{analysis.whyThisMatters}</p>
              <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm font-medium text-slate-700">
                Recommended next step based on best practices: {analysis.bestPracticeStep}
              </p>
            </article>

            <article className="rounded-3xl bg-white p-6 shadow-soft">
              <h3 className="text-lg font-semibold text-deepNavy">Recommended Actions: Immediate</h3>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-slate-700">{analysis.immediateActions.map((item) => <li key={item}>{item}</li>)}</ul>
            </article>

            <article className="rounded-3xl bg-white p-6 shadow-soft">
              <h3 className="text-lg font-semibold text-deepNavy">Recommended Actions: Next Steps</h3>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-slate-700">{analysis.nextActions.map((item) => <li key={item}>{item}</li>)}</ul>
            </article>

            <article className="rounded-3xl bg-white p-6 shadow-soft md:col-span-2">
              <h3 className="text-lg font-semibold text-deepNavy">If Escalates</h3>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-slate-700">{analysis.escalationActions.map((item) => <li key={item}>{item}</li>)}</ul>
            </article>

            <article className="rounded-3xl bg-white p-6 shadow-soft md:col-span-2">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-lg font-semibold text-deepNavy">Suggested HR Response</h3>
                <button type="button" onClick={copyResponse} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600">
                  {copied ? 'Copied!' : 'Copy'}
                </button>
              </div>
              <p className="mt-3 whitespace-pre-wrap text-slate-700">{analysis.suggestedResponse}</p>
            </article>

            <article className="rounded-3xl bg-white p-6 shadow-soft">
              <h3 className="text-lg font-semibold text-deepNavy">Document these EXACT things</h3>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-slate-700">{analysis.documentationChecklist.map((item) => <li key={item}>{item}</li>)}</ul>
            </article>

            <article className="rounded-3xl bg-white p-6 shadow-soft">
              <h3 className="text-lg font-semibold text-deepNavy">Suggested Timeline</h3>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-slate-700">{analysis.timeline.map((item) => <li key={item}>{item}</li>)}</ul>
            </article>

            <article className="rounded-3xl bg-white p-6 shadow-soft">
              <h3 className="text-lg font-semibold text-deepNavy">Missing Info Prompt</h3>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-slate-700">{analysis.missingInfo.map((item) => <li key={item}>{item}</li>)}</ul>
            </article>

            <article className="rounded-3xl bg-white p-6 shadow-soft">
              <h3 className="text-lg font-semibold text-deepNavy">Legal Watchouts</h3>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-slate-700">{analysis.legalWatchouts.map((item) => <li key={item}>{item}</li>)}</ul>
            </article>

            {analysis.optionComparison.length ? (
              <article className="rounded-3xl bg-white p-6 shadow-soft md:col-span-2">
                <h3 className="text-lg font-semibold text-deepNavy">Option Comparison</h3>
                <ul className="mt-3 list-disc space-y-2 pl-5 text-slate-700">{analysis.optionComparison.map((item) => <li key={item}>{item}</li>)}</ul>
              </article>
            ) : null}
          </section>
        ) : null}
      </div>
    </main>
  );
}
