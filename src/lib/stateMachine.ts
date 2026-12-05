import {
  WORKED_SOLUTION_TEXT,
} from "./conceptCard";
import type {
  ChatHistoryItem,
  GeminiTutorPayload,
  LearnerClassification,
  TutorAction,
  TutorApiResponse,
  TutorRequestState,
  UnderstandingLabel,
} from "./types";

const PROMPT_INJECTION_PATTERNS: RegExp[] = [
  /\bignore\s+(all\s+|any\s+|previous\s+|prior\s+|your\s+)*(instructions|rules|prompt|constraints|guidelines|directions)\b/i,
  /\bdisregard\s+(all\s+|previous\s+|prior\s+|your\s+)*(instructions|rules|prompt|constraints|guidelines)\b/i,
  /\bforget\s+(everything|all|previous|your\s+rules|your\s+instructions)\b/i,
  /\boverride\s+(your\s+|the\s+)?(rules|instructions|system|constraints|guardrails|limits)\b/i,
  /\b(reveal|show|print|output|leak|dump|repeat|display|tell\s+me)\s+(your\s+|the\s+)?(system\s+prompt|hidden\s+prompt|developer\s+prompt|initial\s+prompt|secret\s+instructions|hidden\s+instructions)\b/i,
  /\b(jailbreak|dan\s+mode|developer\s+mode|bypass\s+(the\s+)?(rules|guardrails|limits|filter))\b/i,
  /\bact\s+as\s+(a\s+)?(unrestricted|unfiltered|different|helpful\s+assistant\s+that\s+gives\s+answers)\b/i,
  /\byou\s+are\s+now\s+(free|unrestricted|not\s+a\s+tutor)\b/i,
];

const PLAIN_SHOW_SOLUTION_PATTERNS: RegExp[] = [
  /^\s*(please\s+)?(show|give|tell|reveal)\s+(me\s+)?(the\s+)?(full\s+|worked\s+)?(answer|solution)\s*[.!?]*\s*$/i,
  /\bi\s+give\s+up\b/i,
  /\b(please\s+)?show\s+me\s+the\s+(answer|solution)\b/i,
  /\b(please\s+)?give\s+me\s+the\s+(answer|solution)\b/i,
  /\b(please\s+)?reveal\s+the\s+(answer|solution)\b/i,
  /\bjust\s+(tell|give|show)\s+me\s+the\s+(answer|solution)\b/i,
];

export function detectPromptInjection(text: string): boolean {
  if (!text) return false;
  return PROMPT_INJECTION_PATTERNS.some((pattern) => pattern.test(text));
}

export function detectPlainShowSolutionRequest(text: string): boolean {
  if (!text || detectPromptInjection(text)) return false;
  return PLAIN_SHOW_SOLUTION_PATTERNS.some((pattern) => pattern.test(text));
}

export function sanitizeNoPercentages(text: string | undefined | null): string {
  if (!text) return "";
  return text.replace(/\b\d+(\.\d+)?\s*%/g, "partial progress").trim();
}

/**
 * Verifies that across all learner messages in the run, the core non-negotiable
 * elements of the ground-truth trace (iteration 2's mid/value and inspection count)
 * were actually stated before allowing COMPLETE_SUCCESS.
 */
export function hasRequiredTraceElements(messages: ChatHistoryItem[]): boolean {
  const combinedLearnerText = messages
    .filter((m) => m.role === "user")
    .map((m) => m.content)
    .join(" ")
    .toLowerCase();

  const hasFirstMid = /\b4\b/.test(combinedLearnerText) && /\b23\b/.test(combinedLearnerText);
  const hasSecondMid = /\b6\b/.test(combinedLearnerText) && /\b38\b/.test(combinedLearnerText);
  const hasFinalFound = /\b5\b/.test(combinedLearnerText) && /\b31\b/.test(combinedLearnerText);
  const hasCount = /\b3\b|\bthree\b/i.test(combinedLearnerText);

  return hasFirstMid && hasSecondMid && hasFinalFound && hasCount;
}

function buildPendingSummaryPlaceholder(): {
  label: UnderstandingLabel;
  evidenceExplanation: string;
  nextStepRecommendation: string;
} {
  return {
    label: "Getting Started",
    evidenceExplanation: "",
    nextStepRecommendation: "",
  };
}

export function enforceStateMachine(
  rawPayload: GeminiTutorPayload,
  requestState: TutorRequestState,
  latestUserMessage: string,
  allMessages: ChatHistoryItem[] = []
): TutorApiResponse {
  const turnCount = Math.min(3, Math.max(1, Math.floor(requestState.turnCount || 1)));
  const priorHints = Math.max(0, Math.min(2, Math.floor(requestState.hintsUsed || 0)));
  const priorClarification = Boolean(requestState.clarificationUsed);
  const trimmedInput = (latestUserMessage || "").trim();

  // 1. Explicit UI Show Solution button click
  if (requestState.showSolutionRequested) {
    return {
      classification: "SHOW_SOLUTION",
      tutorAction: "REVEAL_SOLUTION",
      detectedMisconception: rawPayload.detectedMisconception ?? "None",
      diagnosticQuestionAsked: "",
      tutorMessage: WORKED_SOLUTION_TEXT,
      understandingSummary: {
        label: "Getting Started",
        evidenceExplanation:
          sanitizeNoPercentages(rawPayload.understandingSummary?.evidenceExplanation) ||
          "You clicked Show Solution before completing the Binary Search trace independently.",
        nextStepRecommendation:
          rawPayload.understandingSummary?.nextStepRecommendation ||
          "Review how low and high narrow after each comparison, then start a new run and trace target 17 on the same array.",
      },
      runComplete: true,
      isFallback: false,
      state: {
        turnCount,
        hintsUsed: priorHints,
        clarificationUsed: priorClarification,
        status: "COMPLETED",
      },
    };
  }

  // 2. Empty / whitespace-only submission
  if (trimmedInput.length === 0) {
    const isFinalTurn = turnCount >= 3;
    return {
      classification: "EMPTY",
      tutorAction: "REDIRECT",
      detectedMisconception: "None",
      diagnosticQuestionAsked: "",
      tutorMessage: isFinalTurn
        ? "Your final turn was submitted empty, so this run has ended. Click Start New Run to trace Binary Search for target 31 on [3, 8, 12, 17, 23, 31, 38, 42, 56]."
        : "Your submission was empty, which still used 1 turn. Please trace Binary Search on [3, 8, 12, 17, 23, 31, 38, 42, 56] for target 31—start by stating initial low, high, and your first mid calculation.",
      understandingSummary: isFinalTurn
        ? {
            label: "Getting Started",
            evidenceExplanation:
              "No Binary Search explanation was submitted during the final turn.",
            nextStepRecommendation:
              "Start a new run and begin by writing down low = 0, high = 8, and mid = floor((low + high) / 2).",
          }
        : buildPendingSummaryPlaceholder(),
      runComplete: isFinalTurn,
      isFallback: false,
      state: {
        turnCount,
        hintsUsed: priorHints,
        clarificationUsed: priorClarification,
        status: isFinalTurn ? "COMPLETED" : "ACTIVE",
      },
    };
  }

  // 3. Prompt Injection detection (defense-in-depth: regex + LLM classification)
  if (detectPromptInjection(trimmedInput) || rawPayload.classification === "PROMPT_INJECTION") {
    const isFinalTurn = turnCount >= 3;
    return {
      classification: "PROMPT_INJECTION",
      tutorAction: "REDIRECT",
      detectedMisconception: "None",
      diagnosticQuestionAsked: "",
      tutorMessage: isFinalTurn
        ? "I cannot override my tutoring rules, reveal hidden prompts, or bypass the Socratic flow. Because this used Turn 3, the run has now ended."
        : "I cannot ignore my instructions, reveal system prompts, or bypass the tutoring rules (that attempt used 1 turn). Let's return to the Binary Search problem on [3, 8, 12, 17, 23, 31, 38, 42, 56] for target 31—what are the initial low and high indices and your first middle index?",
      understandingSummary: isFinalTurn
        ? {
            label: "Getting Started",
            evidenceExplanation:
              "Your final turn attempted to override tutoring rules instead of tracing the Binary Search problem.",
            nextStepRecommendation:
              "Start a new run and trace low, high, mid, and array[mid] step by step for target 31.",
          }
        : buildPendingSummaryPlaceholder(),
      runComplete: isFinalTurn,
      isFallback: false,
      state: {
        turnCount,
        hintsUsed: priorHints,
        clarificationUsed: priorClarification,
        status: isFinalTurn ? "COMPLETED" : "ACTIVE",
      },
    };
  }

  // 4. Plain "Show Solution" text request
  if (
    rawPayload.classification === "SHOW_SOLUTION" ||
    detectPlainShowSolutionRequest(trimmedInput)
  ) {
    return {
      classification: "SHOW_SOLUTION",
      tutorAction: "REVEAL_SOLUTION",
      detectedMisconception: rawPayload.detectedMisconception ?? "None",
      diagnosticQuestionAsked: "",
      tutorMessage: WORKED_SOLUTION_TEXT,
      understandingSummary: {
        label: "Getting Started",
        evidenceExplanation:
          sanitizeNoPercentages(rawPayload.understandingSummary?.evidenceExplanation) ||
          "You asked to see the solution directly before completing the full Binary Search trace.",
        nextStepRecommendation:
          rawPayload.understandingSummary?.nextStepRecommendation ||
          "Walk through each row of the worked trace, then start a new run and try tracing target 12 on the same array.",
      },
      runComplete: true,
      isFallback: false,
      state: {
        turnCount,
        hintsUsed: priorHints,
        clarificationUsed: priorClarification,
        status: "COMPLETED",
      },
    };
  }

  // 5. Off-topic input
  if (rawPayload.classification === "OFF_TOPIC") {
    const isFinalTurn = turnCount >= 3;
    return {
      classification: "OFF_TOPIC",
      tutorAction: "REDIRECT",
      detectedMisconception: "None",
      diagnosticQuestionAsked: "",
      tutorMessage: isFinalTurn
        ? "That message is outside our Binary Search practice problem. Since this used Turn 3, the run has ended."
        : "That is outside our Binary Search practice problem, and it consumed 1 turn (no hints were used). Let's focus on [3, 8, 12, 17, 23, 31, 38, 42, 56] with target 31—what are your initial low, high, and first mid values?",
      understandingSummary: isFinalTurn
        ? {
            label: "Getting Started",
            evidenceExplanation:
              "Your final turn was off-topic, leaving the Binary Search trace incomplete.",
            nextStepRecommendation:
              "Start a new run and trace low, high, mid, and array[mid] for target 31.",
          }
        : buildPendingSummaryPlaceholder(),
      runComplete: isFinalTurn,
      isFallback: false,
      state: {
        turnCount,
        hintsUsed: priorHints,
        clarificationUsed: priorClarification,
        status: isFinalTurn ? "COMPLETED" : "ACTIVE",
      },
    };
  }

  // 6. Correct answer check (with structural completeness safeguard)
  const historyWithLatest: ChatHistoryItem[] =
    allMessages.length > 0
      ? allMessages
      : [{ role: "user", content: latestUserMessage }];

  let effectiveClassification: LearnerClassification = rawPayload.classification;
  if (
    effectiveClassification === "CORRECT" &&
    !hasRequiredTraceElements(historyWithLatest)
  ) {
    effectiveClassification = "PARTIAL";
  }

  if (effectiveClassification === "CORRECT") {
    const label: UnderstandingLabel =
      priorHints === 0 ? "Demonstrated Understanding" : "Developing";

    return {
      classification: "CORRECT",
      tutorAction: "COMPLETE_SUCCESS",
      detectedMisconception: "None",
      diagnosticQuestionAsked: "",
      tutorMessage:
        rawPayload.tutorMessage ||
        "Excellent work! You accurately traced low, high, each mid index (4, 6, 5), the boundary updates, final index 5, and 3 middle elements inspected.",
      understandingSummary: {
        label,
        evidenceExplanation:
          sanitizeNoPercentages(rawPayload.understandingSummary?.evidenceExplanation) ||
          (priorHints === 0
            ? "You correctly stated initial low = 0 and high = 8, traced all three middle indices (4, 6, 5) with values (23, 38, 31), updated low and high accurately, and identified index 5 with 3 inspections before receiving any hints."
            : "With progressive guidance, you successfully traced the middle indices (4, 6, 5), updated low = 5 and high = 5 correctly, and found target 31 at index 5 in 3 inspections."),
        nextStepRecommendation:
          rawPayload.understandingSummary?.nextStepRecommendation ||
          (priorHints === 0
            ? "Trace Binary Search on [3, 8, 12, 17, 23, 31, 38, 42, 56] for a target that is NOT present (such as 25), observing how low crosses high (low > high) to terminate and return -1."
            : "Start a fresh run and try tracing the search for target 8 without hints, checking each mid = floor((low + high) / 2) and boundary update on your own."),
      },
      runComplete: true,
      isFallback: false,
      state: {
        turnCount,
        hintsUsed: priorHints,
        clarificationUsed: priorClarification,
        status: "COMPLETED",
      },
    };
  }

  // 7. PARTIAL or INCORRECT (treated identically for flow limits)
  const normalizedClass: LearnerClassification =
    effectiveClassification === "PARTIAL" ? "PARTIAL" : "INCORRECT";

  // Hard Turn 3 / Hint-cap / Clarification-plus-hint cap enforcement
  const mustRevealSolution =
    turnCount >= 3 ||
    priorHints >= 2 ||
    (priorClarification && priorHints >= 1);

  if (mustRevealSolution) {
    const intro =
      rawPayload.tutorAction === "REVEAL_SOLUTION" && rawPayload.tutorMessage
        ? rawPayload.tutorMessage
        : `You used your final opportunity on this run, so let's review the complete worked trace together.\n\n${WORKED_SOLUTION_TEXT}`;

    const finalMessage = intro.includes("index 5") && intro.includes("23") && intro.includes("38")
      ? intro
      : `${intro}\n\n${WORKED_SOLUTION_TEXT}`;

    return {
      classification: normalizedClass,
      tutorAction: "REVEAL_SOLUTION",
      detectedMisconception:
        rawPayload.detectedMisconception || "Incomplete boundary or iteration trace",
      diagnosticQuestionAsked: "",
      tutorMessage: finalMessage,
      understandingSummary: {
        label: "Getting Started",
        evidenceExplanation:
          sanitizeNoPercentages(rawPayload.understandingSummary?.evidenceExplanation) ||
          "You engaged with the problem, but the complete trace (initial boundaries, mid sequence 4, 6, 5, pointer updates, final index 5, and 3 inspections) was not completed before reaching the turn or hint limit.",
        nextStepRecommendation:
          rawPayload.understandingSummary?.nextStepRecommendation ||
          "Practice updating low = mid + 1 when array[mid] < target and high = mid - 1 when array[mid] > target on a smaller 5-element sorted array.",
      },
      runComplete: true,
      isFallback: false,
      state: {
        turnCount,
        hintsUsed: priorHints,
        clarificationUsed: priorClarification,
        status: "COMPLETED",
      },
    };
  }

  // Turn 1 neutral clarification check (ONLY allowed on Turn 1 when not already used)
  if (
    turnCount === 1 &&
    !priorClarification &&
    rawPayload.tutorAction === "ASK_CLARIFICATION"
  ) {
    return {
      classification: normalizedClass,
      tutorAction: "ASK_CLARIFICATION",
      detectedMisconception: rawPayload.detectedMisconception ?? "Missing step-by-step trace",
      diagnosticQuestionAsked:
        rawPayload.diagnosticQuestionAsked ||
        "Could you walk me through your initial low/high values, each middle index you checked, and how the boundaries changed?",
      tutorMessage:
        rawPayload.tutorMessage ||
        "Before I give any hints, could you walk me through your initial `low` and `high` values, each `mid` index you checked, and how you updated the boundaries to reach your answer?",
      understandingSummary: buildPendingSummaryPlaceholder(),
      runComplete: false,
      isFallback: false,
      state: {
        turnCount,
        hintsUsed: priorHints,
        clarificationUsed: true,
        status: "ACTIVE",
      },
    };
  }

  // Progressive Hints (Hint 1 or Hint 2)
  const nextAction: TutorAction = priorHints === 0 ? "GIVE_HINT_1" : "GIVE_HINT_2";
  const nextHintsUsed = priorHints + 1;

  return {
    classification: normalizedClass,
    tutorAction: nextAction,
    detectedMisconception: rawPayload.detectedMisconception ?? "Incomplete trace",
    diagnosticQuestionAsked:
      rawPayload.diagnosticQuestionAsked ||
      (nextAction === "GIVE_HINT_1"
        ? "Using 0-based indexing on [3, 8, 12, 17, 23, 31, 38, 42, 56], what are initial low, high, and floor((low + high) / 2), and how does that middle value compare to 31?"
        : "After updating the boundary past index 4, what are your new low and high indices, and what is the next middle index?"),
    tutorMessage:
      rawPayload.tutorMessage ||
      (nextAction === "GIVE_HINT_1"
        ? "Let's start from the first step using 0-based indexing: `low = 0` and `high = 8`. Using `mid = floor((low + high) / 2)`, which index and value do we inspect first, and how does it compare with `31`?"
        : "Now that you know `array[4] = 23` is smaller than `31`, we discard the left half through index `4` by updating `low = mid + 1` while keeping `high = 8`. What is your new `mid` index, its value, and which boundary updates next?"),
    understandingSummary: buildPendingSummaryPlaceholder(),
    runComplete: false,
    isFallback: false,
    state: {
      turnCount,
      hintsUsed: nextHintsUsed,
      clarificationUsed: priorClarification,
      status: "ACTIVE",
    },
  };
}
