## Writer Studio

Writer Studio is a focused drafting app for turning rough ideas into publish-ready writing with AI-assisted workflows.

Current MVP features:

- Idea Inbox (tweet/long-post/story capture)
- Draft Studio (title, intent, long-form editor, style guardrails)
- Parallel Brainstorm panel
- AI Copilot revision passes (hook, stress-test, tighten voice)
- Version Timeline with snapshot restore
- Publish Packager outputs for tweet, thread, and newsletter format
- Provider + model dropdowns (`OpenAI`, `Anthropic`, `Gemini`, `xAI`, `Groq`, `Custom`)
- Adapter-routed mock Copilot backend at `POST /api/copilot`
- Reusable voice profile presets with one-click guardrail injection
- Local browser persistence (`localStorage`)

## Getting Started

Run the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Main files:

- `app/page.tsx` UI + client state
- `app/api/copilot/route.ts` mock backend API route
- `app/globals.css` visual system (colors, panels, typography, motion)
- `lib/ai/providers.ts` provider/model catalog + helper lookups
- `lib/ai/mock-copilot.ts` provider adapter registry and mock revision logic
- `lib/writing/voice-profiles.ts` reusable writing voice presets

## Build

```bash
npm run build -- --webpack
```

The explicit `--webpack` build is currently the most reliable option in restricted/sandboxed environments.

## Next Iteration

Planned next step is replacing the mock copilot route with real provider adapters and secure API-key handling.
