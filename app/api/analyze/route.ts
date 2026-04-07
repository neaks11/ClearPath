import OpenAI from 'openai';
import { NextResponse } from 'next/server';

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

type AnalyzeRequest = {
  input?: string;
  compareInput?: string;
  managerMode?: boolean;
};

const outputFormat = `Return your answer in this exact format:

Scenario Type: (Termination, Harassment, Performance, Attendance, Accommodation, Other + one-line reason)
Confidence Score: (0-100 + one line explaining confidence)
Risk Level: (Low, Medium, High + short explanation)
Why This Matters: (1-2 lines)
Recommended next step based on best practices: (single sentence)

Recommended Actions:
Immediate:
* Step

Next Steps:
* Step

If Escalates:
* Step

Suggested HR Response:
(Professional, clear response message)

Documentation Checklist:
* Exact item with dates/witnesses/prior actions where relevant

Suggested Timeline:
* Day 1: ...
* Week 1: ...
* Week 2+: ...

Missing Info Prompt:
* Information that would improve confidence

Legal Watchouts:
* List risks or write "None"

Option Comparison:
* If two options were provided: compare Option A vs Option B and recommend one.
* If no second option was provided: write "Not requested".

Keep answers concise, practical, and professional.
Do not assume missing facts.`;

function getRetryAfterSeconds(error: unknown): number {
  if (!error || typeof error !== 'object') return 20;

  const headers = (error as { headers?: Headers | Record<string, string> }).headers;
  let retryAfterHeader: string | null | undefined;

  if (headers instanceof Headers) {
    retryAfterHeader = headers.get('retry-after');
  } else if (headers) {
    retryAfterHeader = headers['retry-after'];
  }

  const retryAfter = Number(retryAfterHeader);
  return Number.isFinite(retryAfter) && retryAfter > 0 ? Math.ceil(retryAfter) : 20;
}

function isRateLimitError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;

  const candidate = error as { status?: number; code?: string; type?: string };
  return candidate.status === 429 || candidate.code === 'rate_limit_exceeded' || candidate.type === 'rate_limit_error';
}

export async function POST(request: Request) {
  try {
    const { input, compareInput, managerMode } = (await request.json()) as AnalyzeRequest;

    if (!input || !input.trim()) {
      return NextResponse.json({ error: 'Situation input is required.' }, { status: 400 });
    }

    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json({ error: 'Missing OPENAI_API_KEY configuration.' }, { status: 500 });
    }

    const managerInstruction = managerMode
      ? 'Use plain language suitable for frontline managers. Avoid legal jargon.'
      : 'Use HR-professional tone suitable for leadership communication.';

    const comparisonSection = compareInput?.trim()
      ? `\n\nOption A:\n${input.trim()}\n\nOption B:\n${compareInput.trim()}`
      : `\n\nSituation:\n${input.trim()}`;

    const completion = await client.responses.create({
      model: 'gpt-4.1-mini',
      temperature: 0.4,
      input: [
        {
          role: 'user',
          content: `You are an experienced HR director and employment risk advisor.\n${managerInstruction}\n\n${outputFormat}${comparisonSection}`,
        },
      ],
    });

    const result = completion.output_text?.trim();
    if (!result) {
      return NextResponse.json({ error: 'No analysis returned from model.' }, { status: 502 });
    }

    return NextResponse.json({ result });
  } catch (error) {
    console.error(error);

    if (isRateLimitError(error)) {
      const retryAfter = getRetryAfterSeconds(error);
      return NextResponse.json(
        { error: `Rate limit reached. Please wait ${retryAfter} seconds and try again.`, retryAfter },
        { status: 429 },
      );
    }

    return NextResponse.json({ error: 'Unable to analyze situation right now.' }, { status: 500 });
  }
}
