# Clear Path

Clear Path is a modern SaaS-style HR decision simulator built with Next.js and Tailwind CSS.

## Getting Started

1. Install dependencies:

```bash
npm install
```

2. Configure environment variables:

```bash
cp .env.example .env.local
```

Then set `OPENAI_API_KEY`.

3. Start development server:

```bash
npm run dev
```

4. Open [http://localhost:3000](http://localhost:3000).

## MVP Features

- Situation input for workplace scenarios
- Structured HR analysis output cards
- Scenario type detection + confidence framing
- Immediate / Next Steps / If Escalates action framework
- Suggested response with copy action
- Documentation prompts, timeline, missing-info prompts
- Manager mode toggle + optional two-option comparison
- API route integration with OpenAI
