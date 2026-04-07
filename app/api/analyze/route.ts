import OpenAI from 'openai';
import { NextResponse } from 'next/server';

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

type AnalyzeRequest = {
  input?: string;
  compareInput?: string;
  managerMode?: boolean;
  context?: {
    jurisdiction?: string;
    industry?: string;
    companySize?: string;
    policyStrictness?: string;
    unionWorkforce?: string;
    priorDiscipline?: string;
    hasProtectedClassConcern?: string;
  };
};

function getRetryAfterSeconds(error: unknown): number {
  if (!error || typeof error !== 'object') return 20;
  const headers = (error as { headers?: Headers | Record<string, string> }).headers;
  let retryAfterHeader: string | null | undefined;
  if (headers instanceof Headers) retryAfterHeader = headers.get('retry-after');
  else if (headers) retryAfterHeader = headers['retry-after'];
  const retryAfter = Number(retryAfterHeader);
  return Number.isFinite(retryAfter) && retryAfter > 0 ? Math.ceil(retryAfter) : 20;
}

function isRateLimitError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const candidate = error as { status?: number; code?: string; type?: string };
  return candidate.status === 429 || candidate.code === 'rate_limit_exceeded' || candidate.type === 'rate_limit_error';
}

function safeJsonParse(text: string) {
  try {
    return JSON.parse(text);
  } catch {
    const jsonBlock = text.match(/\{[\s\S]*\}/);
    if (!jsonBlock) return null;
    try {
      return JSON.parse(jsonBlock[0]);
    } catch {
      return null;
    }
  }
}

export async function POST(request: Request) {
  try {
    const { input, compareInput, managerMode, context } = (await request.json()) as AnalyzeRequest;

    if (!input || !input.trim()) {
      return NextResponse.json({ error: 'Situation input is required.' }, { status: 400 });
    }

    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json({ error: 'Missing OPENAI_API_KEY configuration.' }, { status: 500 });
    }

    const tone = managerMode
      ? 'Use plain language for managers. Keep legal terms simple.'
      : 'Use HR-professional language suitable for senior HR and legal stakeholders.';

    const completion = await client.responses.create({
      model: 'gpt-4.1-mini',
      temperature: 0.3,
      input: [
        {
          role: 'user',
          content: `You are an experienced HR director and employment risk advisor. ${tone}

Analyze this case and return valid JSON only (no markdown):
{
  "scenario_type": "",
  "confidence_score": "",
  "confidence_reason": "",
  "risk_level": "Low|Medium|High",
  "risk_explanation": "",
  "recommended_next_step_best_practice": "",
  "why_this_matters": "",
  "immediate_actions": [""],
  "next_steps": [""],
  "if_escalates": [""],
  "suggested_hr_response": "",
  "manager_talking_points": [""],
  "leadership_brief": "",
  "documentation_checklist": [""],
  "evidence_to_collect": [""],
  "investigation_questions": [""],
  "suggested_timeline": [""],
  "legal_watchouts": [""],
  "protected_class_sensitivity": "",
  "consistency_check": "",
  "retaliation_risk_check": "",
  "accommodation_leave_check": "",
  "union_cba_check": "",
  "pay_hour_check": "",
  "decision_memo_outline": [""],
  "meeting_prep_checklist": [""],
  "follow_up_checkpoints": [""],
  "missing_info_prompt": [""],
  "option_comparison": [""]
}

Case details:
- Primary situation: ${input.trim()}
- Option B (if provided): ${compareInput?.trim() || 'Not provided'}
- Jurisdiction: ${context?.jurisdiction || 'Not specified'}
- Industry: ${context?.industry || 'Not specified'}
- Company size: ${context?.companySize || 'Not specified'}
- Policy strictness: ${context?.policyStrictness || 'Not specified'}
- Union workforce: ${context?.unionWorkforce || 'Not specified'}
- Prior discipline record: ${context?.priorDiscipline || 'Not specified'}
- Protected class concern flagged by user: ${context?.hasProtectedClassConcern || 'Not specified'}

Rules:
- Be concise, practical, and compliant-oriented.
- Do not invent facts.
- If uncertain, state assumptions in missing_info_prompt.
- If Option B is not provided, set option_comparison to ["Not requested"].`,
        },
      ],
    });

    const parsed = safeJsonParse(completion.output_text?.trim() || '');
    if (!parsed) {
      return NextResponse.json({ error: 'Model response could not be parsed. Please retry.' }, { status: 502 });
    }

    return NextResponse.json({ analysis: parsed });
  } catch (error) {
    console.error(error);
    if (isRateLimitError(error)) {
      const retryAfter = getRetryAfterSeconds(error);
      return NextResponse.json({ error: `Rate limit reached. Please wait ${retryAfter} seconds and try again.`, retryAfter }, { status: 429 });
    }
    return NextResponse.json({ error: 'Unable to analyze situation right now.' }, { status: 500 });
  }
}
