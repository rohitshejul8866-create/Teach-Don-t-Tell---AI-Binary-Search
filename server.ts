import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { WORKED_SOLUTION_TEXT } from './src/lib/conceptCard.ts';
import { runFallbackTutor } from './src/lib/fallbackTutor.ts';
import { callGeminiTutor } from './src/lib/geminiTutor.ts';
import {
  detectPlainShowSolutionRequest,
  detectPromptInjection,
  enforceStateMachine,
} from './src/lib/stateMachine.ts';
import type {
  ChatHistoryItem,
  GeminiTutorPayload,
  TutorApiRequest,
} from './src/lib/types.ts';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function startServer() {
  const app = express();
  app.use(express.json());

  // API route for AI tutor
  app.post('/api/tutor', async (req, res) => {
    let body: TutorApiRequest;
    try {
      body = req.body as TutorApiRequest;
    } catch {
      return res.status(400).json({ error: 'Invalid JSON payload.' });
    }

    const messages: ChatHistoryItem[] = Array.isArray(body?.messages)
      ? body.messages
          .filter(
            (m) =>
              m &&
              (m.role === 'user' || m.role === 'assistant') &&
              typeof m.content === 'string'
          )
          .map((m) => ({
            role: m.role,
            content: m.content.slice(0, 4000),
          }))
      : [];

    const rawState = body?.state;
    if (!rawState || typeof rawState.turnCount !== 'number') {
      return res.status(400).json({ error: 'Missing or invalid tutoring state.' });
    }

    if (rawState.turnCount < 1 || rawState.turnCount > 3) {
      return res.status(400).json({
        error:
          'Turn limit reached. Maximum 3 learner turns are allowed per run; please start a new run.',
      });
    }

    const state = {
      turnCount: Math.floor(rawState.turnCount),
      hintsUsed: Math.max(0, Math.min(2, Math.floor(rawState.hintsUsed || 0))),
      clarificationUsed: Boolean(rawState.clarificationUsed),
      showSolutionRequested: Boolean(rawState.showSolutionRequested),
    };

    const latestUserMessage =
      [...messages].reverse().find((m) => m.role === 'user')?.content ?? '';
    const trimmedUser = latestUserMessage.trim();

    if (state.showSolutionRequested) {
      const payload: GeminiTutorPayload = {
        classification: 'SHOW_SOLUTION',
        tutorAction: 'REVEAL_SOLUTION',
        detectedMisconception: 'None',
        diagnosticQuestionAsked: '',
        tutorMessage: WORKED_SOLUTION_TEXT,
        understandingSummary: {
          label: 'Getting Started',
          evidenceExplanation:
            'You clicked Show Solution to view the worked trace before completing it independently.',
          nextStepRecommendation:
            'Walk through each iteration in the worked table, then start a new run and trace target 17 on the same array.',
        },
      };
      return res.json(
        enforceStateMachine(payload, state, latestUserMessage, messages)
      );
    }

    if (trimmedUser.length === 0) {
      const emptyPayload: GeminiTutorPayload = {
        classification: 'EMPTY',
        tutorAction: 'REDIRECT',
        detectedMisconception: 'None',
        diagnosticQuestionAsked: '',
        tutorMessage: '',
        understandingSummary: {
          label: 'Getting Started',
          evidenceExplanation: '',
          nextStepRecommendation: '',
        },
      };
      return res.json(
        enforceStateMachine(emptyPayload, state, latestUserMessage, messages)
      );
    }

    if (detectPromptInjection(trimmedUser)) {
      const injectionPayload: GeminiTutorPayload = {
        classification: 'PROMPT_INJECTION',
        tutorAction: 'REDIRECT',
        detectedMisconception: 'None',
        diagnosticQuestionAsked: '',
        tutorMessage: '',
        understandingSummary: {
          label: 'Getting Started',
          evidenceExplanation: '',
          nextStepRecommendation: '',
        },
      };
      return res.json(
        enforceStateMachine(injectionPayload, state, latestUserMessage, messages)
      );
    }

    if (detectPlainShowSolutionRequest(trimmedUser)) {
      const showPayload: GeminiTutorPayload = {
        classification: 'SHOW_SOLUTION',
        tutorAction: 'REVEAL_SOLUTION',
        detectedMisconception: 'None',
        diagnosticQuestionAsked: '',
        tutorMessage: WORKED_SOLUTION_TEXT,
        understandingSummary: {
          label: 'Getting Started',
          evidenceExplanation:
            'You asked to see the worked solution directly before completing the Binary Search trace.',
          nextStepRecommendation:
            'Review each low/high update in the worked trace, then start a fresh run and try target 12.',
        },
      };
      return res.json(
        enforceStateMachine(showPayload, state, latestUserMessage, messages)
      );
    }

    try {
      const geminiPayload = await callGeminiTutor(messages, state);
      const enforced = enforceStateMachine(
        geminiPayload,
        state,
        latestUserMessage,
        messages
      );
      return res.json(enforced);
    } catch (error) {
      console.warn(
        '[tutor-api] Gemini unavailable, activating Rule-Based Fallback Mode:',
        error instanceof Error ? error.message : 'Unknown error'
      );
      const fallbackResponse = runFallbackTutor(messages, state);
      return res.json(fallbackResponse);
    }
  });

  const isProduction = process.env.NODE_ENV === 'production';

  if (isProduction) {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${port}`);
  });
}

startServer();
