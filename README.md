MINDSTEP — AI Learning Companion

Teach, Don't Tell. · Understand the why. Own the how.

Submission Portal Description (132 words)

MINDSTEP is a Socratic AI learning companion built around one principle: Teach, Don't Tell. Rather than revealing answers on demand, MINDSTEP evaluates a learner's natural-language reasoning about Binary Search across a strict, server-enforced three-turn session. Learners trace boundaries, middle indices, and comparisons against an interactive sorted-array visualization while receiving up to two progressive hints or one neutral clarification. A structured Gemini API integration paired with Zod schema validation and HMAC-signed ephemeral state tokens ensures deterministic limit enforcement, prompt-injection resilience, and zero storage of personal learner data. Each completed run concludes with one of three evidence-based understanding labels (Demonstrated Understanding, Developing, or Getting Started), a worked or verified trace, and one personalised next-step recommendation—alongside a clearly labelled temporary fallback if the AI provider is unavailable.
1. Project Introduction

MINDSTEP is an AI-powered Socratic learning companion designed to help learners internalise algorithmic reasoning instead of passively copying answers. Focusing on Binary Search over a sorted array, MINDSTEP evaluates how a learner thinks—checking initial search boundaries, middle-index calculations, boundary updates, final target position, and inspection count—while guiding them step by step.

2. Problem Being Solved

Conventional LLM chatbots undermine deep learning by immediately handing out complete worked solutions, failing to enforce pedagogical guardrails, and hallucinating out-of-scope content or unearned praise. Learners miss the opportunity to catch misconceptions (such as scanning linearly instead of halving the search space) on their own. MINDSTEP solves this by pairing Generative AI reasoning assessment with a deterministic, server-enforced tutoring state machine.

3. Product Features

Landing Experience: Focused welcome screen explaining the Socratic approach with zero-friction entry (Start Learning) and no login or personal data collection.
Persistent Learning Workspace: Always-visible sorted array visualization ([3, 8, 12, 17, 23, 31, 38, 42, 56], Target 31, zero-based indices 0–8), exact practice problem, and unmodified Binary Search Concept Card.
Anti-Spoiler Interactive Array Visualization: Distinguishes active search range, verified progress, eliminated elements, middle position, and target found—without ever leaking future mid positions or the final index before permitted. Unlocks an interactive step-by-step trace player once a run completes.
Server-Enforced Tutoring Limits:
Maximum 3 learner turns per run (every submission—correct, incorrect, partial, empty, off-topic, prompt injection, or show solution—consumes 1 turn; Turn 4 is strictly rejected).
Maximum 2 progressive hints per run.
Maximum 1 neutral clarifying question per run (never carries clues, never reduces understanding level).
Show Solution button and natural-language requests ("Show me the answer") immediately reveal the worked trace, consume the current turn, and close the run.
Evidence-Based Understanding Summary: Assigns exactly one of Demonstrated Understanding, Developing, or Getting Started alongside an evidence-grounded reason, copyable reference trace table, one personalised next step, and a Start New Run reset.
Clearly Labelled Temporary Fallback: When GEMINI_API_KEY is absent or the Gemini provider fails/times out/rate-limits, MINDSTEP degrades gracefully to a deterministic rule-based evaluator explicitly flagged in the UI as a temporary fallback.
4. Technology Stack

Framework: Next.js 16 (App Router, TypeScript)
UI & Styling: React 19, Tailwind CSS v4, Lucide icons
Generative AI: Google GenAI SDK (@google/genai) using server-side generateContent with JSON Schema structured output and runtime model verification (ai.models.list)
Validation & Security: Zod runtime schema validation, Node crypto HMAC-SHA256 signed state tokens, input/output sanitization
Testing: Vitest automated test suite covering all 16 required tutoring scenarios, sample answers, API route security, and replay protection
5. Application Architecture

src/
├── app/
│   ├── api/
│   │   └── tutor/
│   │       ├── route.ts          # POST /api/tutor — Zod validation, token verification, state machine execution
│   │       └── status/route.ts   # GET /api/tutor/status — non-secret provider availability indicator
│   ├── globals.css               # Midnight SaaS visual tokens & reduced-motion support
│   ├── layout.tsx                # Root metadata & semantic dark shell
│   └── page.tsx                  # Landing view <-> Learning workspace switcher
├── components/
│   ├── ArrayVisualization.tsx    # 9-element array blocks, boundary markers & post-completion trace stepper
│   ├── BrandMark.tsx             # Custom geometric SVG symbol & MINDSTEP wordmark
│   ├── ConceptAndProblem.tsx     # Exact Concept Card & Practice Problem
│   ├── LandingView.tsx           # Welcome experience & 3 feature highlights
│   ├── LearningWorkspace.tsx     # Split-pane workspace, turn/hint meters, conversation log, composer
│   └── UnderstandingSummary.tsx  # Label badge, summary, single next step, copyable trace table, Start New Run
└── lib/
    ├── ai/
    │   ├── fallback-evaluator.ts # Clearly labelled temporary fallback when Gemini is unavailable
    │   ├── gemini-client.ts      # Server-only @google/genai client, model catalog verification, structured JSON
    │   └── prompts.ts            # System instruction & delimited turn prompt builder
    └── tutor/
        ├── concept-card.ts       # Exact Concept Card & Practice Problem constants
        ├── reference-solution.server.ts # Server-only reference trace & worked explanation
        ├── schemas.ts            # Zod schemas for AI output, state, visual state, API requests/responses
        ├── security.ts           # Input sanitization, prompt-injection detection, output leak guards
        ├── service.ts            # Orchestrates token check, prechecks, Gemini/fallback, state transitions
        ├── session-token.ts      # HMAC-SHA256 signing/verification & in-memory turn replay protection
        └── state-machine.ts      # Deterministic 3-turn / 2-hint / 1-clarification transition engine
6. AI Integration Architecture

All AI calls execute strictly inside the server-side Next.js route (POST /api/tutor). No API keys are ever prefixed with NEXT_PUBLIC_ or sent to the browser.
When GEMINI_API_KEY is configured, resolveVerifiedGeminiModel queries ai.models.list() (cached in memory) to verify that GEMINI_MODEL exists and supports generateContent—or automatically selects the newest supported Gemini Flash model if GEMINI_MODEL is unset.
Calls request responseMimeType: "application/json" with responseJsonSchema enforcing the exact 10-field tutoring JSON contract, validated at runtime via AIModelOutputSchema.safeParse().
Control Separation: The AI supplies assessment and tutoring prose; the deterministic TypeScript state machine (applyTutorTurn) independently owns and enforces turn count, hint count, clarification count, run completion, solution reveal eligibility, and understanding labels.
7. Prompt Design Explanation

Role & Grounding Isolation: buildTutorSystemInstruction() embeds only the authorized Binary Search Concept Card, Practice Problem, and internal assessment reference trace inside Gemini's dedicated systemInstruction field.
Untrusted Input Delimitation: Learner messages are never concatenated into system instructions; they are sanitized and wrapped inside explicit <learner_submission>...</learner_submission> tags in the user prompt alongside prior run turns.
Socratic Rubric: Instructs the model to assess all 5 reasoning criteria (low=0, high=8, every mid and array[mid], low/high updates, final index 5, and 3 middle elements inspected), treat incomplete explanations as partially_correct, keep clarifying questions clue-free, and avoid leaking index 5 or future steps inside hints.
8. Tutoring Interaction Flow

Turn 1: Evaluate initial reasoning.
Completely correct → immediate Understanding Summary (Demonstrated Understanding).
Essential info missing and ambiguous → up to 1 neutral clarifying_question (0 hints consumed).
Incorrect or partially correct → hint_1 (guides toward initial boundaries and first mid calculation).
Turn 2: Evaluate updated reasoning with run history.
Completely correct → Summary (Demonstrated Understanding if 0 hints were used; Developing if Hint 1 was used).
Incorrect or partially correct → hint_1 (if Turn 1 was a clarification/redirect, ensuring at most Hint 1 is ever provided after a clarification) or hint_2 (if Hint 1 was already used).
Turn 3 (Final Turn): Evaluate final attempt.
Completely correct → Summary (Developing if hints were used, else Demonstrated Understanding).
Otherwise (incorrect, partial, empty, off-topic, or injection) → Worked Solution revealed, run closed, label set to Getting Started.
Empty / Off-topic / Unsupported / Prompt Injection: Consume 1 turn, issue a short polite redirect without hints (or close with the worked solution if on Turn 3).
Show Solution: Immediately consumes the current turn, closes the run, reveals the full worked trace, and assigns Getting Started.
9. Understanding Assessment Rules

Demonstrated Understanding: Correct reasoning completed with 0 hints (clarificationUsed does not lower this level). Recommends a Concept Card extension (e.g., tracing an absent target).
Developing: Correct reasoning completed after 1 or more hints. Summarises what the learner grasped and what guidance helped, plus one targeted next step.
Getting Started: Learner requested the worked solution or did not reach a complete explanation within 3 turns. Identifies gaps to focus on next.
No fake percentages, numeric scores, or multiple labels are ever generated.
10. Security and Privacy Decisions

No PII / No Persistent Storage: Zero login, zero user profiles, zero database storage of learner conversations. Run state is ephemeral per session.
Server-Only Reference Solution: reference-solution.server.ts is excluded from client components and only returned in API payloads once the run completes or solution reveal is authorized.
Signed State & Anti-Replay: Each run turn returns an HMAC-SHA256 signed stateToken. Server verification rejects tampered tokens, blocks stale turn replays in memory, and rejects any Turn 4 attempt with HTTP 400 (TURN_LIMIT_EXCEEDED).
Prompt-Injection Defense: Deterministic pre-checks (detectPromptInjection) plus system-prompt isolation classify injection attempts as prompt_injection (even when combined with "show me the answer"), consume 1 turn, issue a redirect, and never reveal system prompts or credentials. Output guards also scan tutor messages for secret/clue leaks before rendering.
Security Headers: Configured via next.config.ts (X-Frame-Options: DENY, X-Content-Type-Options: nosniff, strict Referrer-Policy, Permissions-Policy).
11. Environment Setup Instructions

Copy .env.example to .env.local:
cp .env.example .env.local
Configure environment variables in .env.local:
GEMINI_API_KEY — Your Google AI Studio / Gemini API key (server-side only).
GEMINI_MODEL — Optional model ID (e.g., gemini-2.5-flash). Leave blank to let MINDSTEP query the provider's live model list and choose a supported Flash model automatically.
MINDSTEP_SESSION_SECRET — Optional 32+ character random secret for signing ephemeral session tokens across instances.
Never commit .env.local or expose API keys in client code.
12. Local Development Instructions

npm install
npm run dev
Open http://localhost:3000 in your browser. If GEMINI_API_KEY is not set, the tutor header automatically displays Fallback Mode and labels fallback responses transparently.

13. Testing Instructions

Run the automated test suite, TypeScript typecheck, ESLint check, and production build:

npm run test
npm run typecheck
npm run lint
npm run build
The test suite in tests/tutor-scenarios.test.ts and tests/api-and-security.test.ts covers all 16 required scenarios, sample answers (correct, partial, linear search, prose, markdown table), HTTP API route validation, token replay protection, Turn 4 rejection, and client-bundle secret isolation.

