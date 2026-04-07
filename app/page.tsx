'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';

type AnalysisData = {
  scenario_type?: string;
  confidence_score?: string;
  confidence_reason?: string;
  risk_level?: string;
  risk_explanation?: string;
  recommended_next_step_best_practice?: string;
  why_this_matters?: string;
  immediate_actions?: string[];
  next_steps?: string[];
  if_escalates?: string[];
  suggested_hr_response?: string;
  manager_talking_points?: string[];
  leadership_brief?: string;
  documentation_checklist?: string[];
  evidence_to_collect?: string[];
  investigation_questions?: string[];
  suggested_timeline?: string[];
  legal_watchouts?: string[];
  protected_class_sensitivity?: string;
  consistency_check?: string;
  retaliation_risk_check?: string;
  accommodation_leave_check?: string;
  union_cba_check?: string;
  pay_hour_check?: string;
  decision_memo_outline?: string[];
  meeting_prep_checklist?: string[];
  follow_up_checkpoints?: string[];
  missing_info_prompt?: string[];
  option_comparison?: string[];
};

type AnalyzeResponse = {
  analysis?: AnalysisData;
  error?: string;
  retryAfter?: number;
};

const LIST_KEYS: Array<keyof AnalysisData> = [
  'immediate_actions',
  'next_steps',
  'if_escalates',
  'manager_talking_points',
  'documentation_checklist',
  'evidence_to_collect',
  'investigation_questions',
  'suggested_timeline',
  'legal_watchouts',
  'decision_memo_outline',
  'meeting_prep_checklist',
  'follow_up_checkpoints',
  'missing_info_prompt',
  'option_comparison',
];

function asList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item).trim()).filter(Boolean);
}

function sanitizeAnalysis(analysis: AnalysisData): AnalysisData {
  const clean: AnalysisData = { ...analysis };
  LIST_KEYS.forEach((key) => {
    clean[key] = asList(analysis[key]);
  });
  return clean;
}

function Card({ title, children, full = false }: { title: string; children: React.ReactNode; full?: boolean }) {
  return (
    <article className={`rounded-3xl bg-white p-6 shadow-soft ${full ? 'md:col-span-2' : ''}`}>
      <h3 className="text-lg font-semibold text-deepNavy">{title}</h3>
      <div className="mt-3 text-slate-700">{children}</div>
    </article>
  );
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

  const [jurisdiction, setJurisdiction] = useState('US Federal');
  const [industry, setIndustry] = useState('General');
  const [companySize, setCompanySize] = useState('50-250');
  const [policyStrictness, setPolicyStrictness] = useState('Standard');
  const [unionWorkforce, setUnionWorkforce] = useState('No');
  const [priorDiscipline, setPriorDiscipline] = useState('Unknown');
  const [protectedClassConcern, setProtectedClassConcern] = useState('Not sure');

  useEffect(() => {
    if (!retryAfter) return;
    const timer = setInterval(() => setRetryAfter((seconds) => (seconds <= 1 ? 0 : seconds - 1)), 1000);
    return () => clearInterval(timer);
  }, [retryAfter]);

  const riskPillClass = useMemo(() => {
    const value = analysis?.risk_level?.toLowerCase() || '';
    if (value.includes('low')) return 'bg-emerald-100 text-emerald-700';
    if (value.includes('medium')) return 'bg-amber-100 text-amber-700';
    if (value.includes('high')) return 'bg-rose-100 text-rose-700';
    return 'bg-slate-100 text-slate-700';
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
          context: {
            jurisdiction,
            industry,
            companySize,
            policyStrictness,
            unionWorkforce,
            priorDiscipline,
            hasProtectedClassConcern: protectedClassConcern,
          },
        }),
      });

      const data = (await response.json()) as AnalyzeResponse;
      if (!response.ok) {
        if (response.status === 429 && data.retryAfter) setRetryAfter(data.retryAfter);
        throw new Error(data.error || 'Unable to analyze this situation right now.');
      }

      if (!data.analysis) throw new Error('No analysis returned.');
      setAnalysis(sanitizeAnalysis(data.analysis));
    } catch (err) {
      setAnalysis(null);
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  const copyResponse = async () => {
    if (!analysis?.suggested_hr_response) return;
    await navigator.clipboard.writeText(analysis.suggested_hr_response);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  return (
    <main className="min-h-screen bg-slateBg px-4 py-10 md:py-16">
      <div className="mx-auto w-full max-w-6xl space-y-8">
        <header className="space-y-3 rounded-3xl bg-white p-8 shadow-soft">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brandBlue">Clear Path</p>
          <h1 className="text-3xl font-semibold leading-tight text-deepNavy md:text-4xl">Make the right HR decision—before it becomes a problem</h1>
          <p className="text-sm text-slate-600">Specialized HR decision system: compliance-aware, documentation-ready, and leadership-ready outputs.</p>
        </header>

        <form onSubmit={runAnalysis} className="space-y-4 rounded-3xl bg-white p-6 shadow-soft md:p-8">
          <div className="grid gap-3 md:grid-cols-3">
            <select value={jurisdiction} onChange={(e) => setJurisdiction(e.target.value)} className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-sm">
              <option>US Federal</option><option>California</option><option>Texas</option><option>New York</option><option>Illinois</option>
            </select>
            <select value={industry} onChange={(e) => setIndustry(e.target.value)} className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-sm">
              <option>General</option><option>Healthcare</option><option>Retail</option><option>Manufacturing</option><option>Technology</option>
            </select>
            <select value={companySize} onChange={(e) => setCompanySize(e.target.value)} className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-sm">
              <option>1-49</option><option>50-250</option><option>251-1000</option><option>1000+</option>
            </select>
            <select value={policyStrictness} onChange={(e) => setPolicyStrictness(e.target.value)} className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-sm">
              <option>Lenient</option><option>Standard</option><option>Strict</option>
            </select>
            <select value={unionWorkforce} onChange={(e) => setUnionWorkforce(e.target.value)} className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-sm">
              <option>No</option><option>Yes</option><option>Partial</option>
            </select>
            <select value={priorDiscipline} onChange={(e) => setPriorDiscipline(e.target.value)} className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-sm">
              <option>Unknown</option><option>None</option><option>Verbal warning</option><option>Written warning</option><option>PIP complete</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => setManagerMode((v) => !v)} className={`rounded-full px-4 py-2 text-sm font-medium ${managerMode ? 'bg-brandBlue text-white' : 'bg-slate-100 text-slate-700'}`}>{managerMode ? 'Manager Mode' : 'HR Mode'}</button>
            <button type="button" onClick={() => setCompareMode((v) => !v)} className={`rounded-full px-4 py-2 text-sm font-medium ${compareMode ? 'bg-brandBlue text-white' : 'bg-slate-100 text-slate-700'}`}>Compare 2 options</button>
            <select value={protectedClassConcern} onChange={(e) => setProtectedClassConcern(e.target.value)} className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-sm">
              <option>Not sure</option><option>Yes</option><option>No</option>
            </select>
          </div>

          <textarea value={input} onChange={(e) => setInput(e.target.value)} placeholder="Describe your workplace situation (no names or confidential info needed)..." className="min-h-44 w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 text-base" />
          {compareMode ? <textarea value={compareInput} onChange={(e) => setCompareInput(e.target.value)} placeholder="Option B for side-by-side comparison..." className="min-h-28 w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 text-base" /> : null}

          <button type="submit" disabled={loading || !input.trim() || retryAfter > 0} className="rounded-xl bg-brandBlue px-6 py-3 text-sm font-semibold text-white disabled:opacity-60">
            {loading ? 'Analyzing...' : retryAfter > 0 ? `Try again in ${retryAfter}s` : 'Analyze Situation'}
          </button>
          {error ? <p className="text-sm text-riskRed">{error}</p> : null}
        </form>

        {analysis ? (
          <section className="grid gap-4 md:grid-cols-2">
            <Card title="Scenario Type"><p>{analysis.scenario_type}</p></Card>
            <Card title="Confidence Score"><p>{analysis.confidence_score}</p><p className="text-sm text-slate-500">{analysis.confidence_reason}</p></Card>
            <Card title="Risk Level" full><span className={`rounded-full px-4 py-1 text-sm font-semibold ${riskPillClass}`}>{analysis.risk_level}</span><p className="mt-2">{analysis.risk_explanation}</p></Card>
            <Card title="Why This Matters" full><p>{analysis.why_this_matters}</p><p className="mt-2 rounded-lg bg-slate-50 p-2 text-sm">Recommended next step based on best practices: {analysis.recommended_next_step_best_practice}</p></Card>
            <Card title="Immediate Actions"><ul className="list-disc space-y-1 pl-5">{analysis.immediate_actions?.map((i, idx) => <li key={idx}>{i}</li>)}</ul></Card>
            <Card title="Next Steps"><ul className="list-disc space-y-1 pl-5">{analysis.next_steps?.map((i, idx) => <li key={idx}>{i}</li>)}</ul></Card>
            <Card title="If Escalates" full><ul className="list-disc space-y-1 pl-5">{analysis.if_escalates?.map((i, idx) => <li key={idx}>{i}</li>)}</ul></Card>
            <Card title="Suggested HR Response" full><button type="button" onClick={copyResponse} className="mb-2 rounded-md border px-2 py-1 text-xs">{copied ? 'Copied!' : 'Copy'}</button><p className="whitespace-pre-wrap">{analysis.suggested_hr_response}</p></Card>
            <Card title="Manager Talking Points"><ul className="list-disc space-y-1 pl-5">{analysis.manager_talking_points?.map((i, idx) => <li key={idx}>{i}</li>)}</ul></Card>
            <Card title="Leadership Brief"><p>{analysis.leadership_brief}</p></Card>
            <Card title="Documentation Checklist"><ul className="list-disc space-y-1 pl-5">{analysis.documentation_checklist?.map((i, idx) => <li key={idx}>{i}</li>)}</ul></Card>
            <Card title="Evidence to Collect"><ul className="list-disc space-y-1 pl-5">{analysis.evidence_to_collect?.map((i, idx) => <li key={idx}>{i}</li>)}</ul></Card>
            <Card title="Investigation Questions"><ul className="list-disc space-y-1 pl-5">{analysis.investigation_questions?.map((i, idx) => <li key={idx}>{i}</li>)}</ul></Card>
            <Card title="Suggested Timeline"><ul className="list-disc space-y-1 pl-5">{analysis.suggested_timeline?.map((i, idx) => <li key={idx}>{i}</li>)}</ul></Card>
            <Card title="Legal Watchouts"><ul className="list-disc space-y-1 pl-5">{analysis.legal_watchouts?.map((i, idx) => <li key={idx}>{i}</li>)}</ul></Card>
            <Card title="Protected Class Sensitivity"><p>{analysis.protected_class_sensitivity}</p></Card>
            <Card title="Consistency Check"><p>{analysis.consistency_check}</p></Card>
            <Card title="Retaliation Risk Check"><p>{analysis.retaliation_risk_check}</p></Card>
            <Card title="Accommodation/Leave Check"><p>{analysis.accommodation_leave_check}</p></Card>
            <Card title="Union/CBA Check"><p>{analysis.union_cba_check}</p></Card>
            <Card title="Pay/Hour Check"><p>{analysis.pay_hour_check}</p></Card>
            <Card title="Decision Memo Outline"><ul className="list-disc space-y-1 pl-5">{analysis.decision_memo_outline?.map((i, idx) => <li key={idx}>{i}</li>)}</ul></Card>
            <Card title="Meeting Prep Checklist"><ul className="list-disc space-y-1 pl-5">{analysis.meeting_prep_checklist?.map((i, idx) => <li key={idx}>{i}</li>)}</ul></Card>
            <Card title="Follow-up Checkpoints"><ul className="list-disc space-y-1 pl-5">{analysis.follow_up_checkpoints?.map((i, idx) => <li key={idx}>{i}</li>)}</ul></Card>
            <Card title="Missing Info Prompt"><ul className="list-disc space-y-1 pl-5">{analysis.missing_info_prompt?.map((i, idx) => <li key={idx}>{i}</li>)}</ul></Card>
            <Card title="Option Comparison" full><ul className="list-disc space-y-1 pl-5">{analysis.option_comparison?.map((i, idx) => <li key={idx}>{i}</li>)}</ul></Card>
          </section>
        ) : null}
      </div>
    </main>
  );
}
