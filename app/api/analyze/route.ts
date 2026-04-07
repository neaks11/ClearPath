import OpenAI from 'openai';
import { NextResponse } from 'next/server';

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const basePrompt = `You are an experienced HR director and employment risk advisor.

Analyze the following workplace situation:

[USER INPUT]

Return your answer in this exact format:

Risk Level: (Low, Medium, High + explanation)

Recommended Actions:

* Step 1
* Step 2
* Step 3

Suggested HR Response:
(Professional, clear response message)

Documentation Checklist:

* Item 1
* Item 2
* Item 3

Legal Watchouts:

* List any risks or leave blank if none

Keep answers concise, practical, and professional.
Do not assume missing facts.`;

export async function POST(request: Request) {
  try {
    const { input } = (await request.json()) as { input?: string };

    if (!input || !input.trim()) {
      return NextResponse.json({ error: 'Situation input is required.' }, { status: 400 });
    }

    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json({ error: 'Missing OPENAI_API_KEY configuration.' }, { status: 500 });
    }

    const completion = await client.responses.create({
      model: 'gpt-4.1-mini',
      temperature: 0.4,
      input: [
        {
          role: 'user',
          content: `${basePrompt}\n\n${input.trim()}`,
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
    return NextResponse.json({ error: 'Unable to analyze situation right now.' }, { status: 500 });
  }
}
