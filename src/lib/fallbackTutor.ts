import { WORKED_SOLUTION_TEXT } from "./conceptCard";
import {
  detectPlainShowSolutionRequest,
  detectPromptInjection,
  enforceStateMachine,
} from "./stateMachine";
import type {
  ChatHistoryItem,
  GeminiTutorPayload,
  TutorApiResponse,
  TutorRequestState,
} from "./types";

const BINARY_SEARCH_RELEVANCE_RE =
  /\b(binary|search|array|low|high|mid|middle|index|indices|31|23|38|56|42|17|12|8|3|sorted|half|halves|element|elements|inspect|inspected|iteration|step|floor|compare|target|pointer|left|right|help|hint|start|how|explain)\b/i;

function isLikelyCorrectTrace(messages: ChatHistoryItem[]): boolean {
  const combined = messages
    .filter((m) => m.role === "user")
    .map((m) => m.content)
    .join(" ")
    .toLowerCase();

  const hasInitial = /\blow\s*=?\s*0\b/.test(combined) && /\bhigh\s*=?\s*8\b/.test(combined);
  const hasIter1 = /\b4\b/.test(combined) && /\b23\b/.test(combined);
  const hasLow5 = /\blow\s*=?\s*5\b|\blow\s+to\s+5\b|\b4\s*\+\s*1\s*=?\s*5\b/.test(combined);
  const hasIter2 = /\b6\b/.test(combined) && /\b38\b/.test(combined);
  const hasHigh5 = /\bhigh\s*=?\s*5\b|\bhigh\s+to\s+5\b|\b6\s*-\s*1\s*=?\s*5\b/.test(combined);
  const hasIter3 = /\b5\b/.test(combined) && /\b31\b/.test(combined);
  const hasCount = /\b3\b|\bthree\b/i.test(combined);

  return (
    hasInitial &&
    hasIter1 &&
    hasLow5 &&
    hasIter2 &&
    hasHigh5 &&
    hasIter3 &&
    hasCount
  );
}

function detectFallbackMisconception(text: string): {
  misconception: string;
  hint1: string;
  hint2: string;
  diagnostic1: string;
  diagnostic2: string;
} {
  const lower = text.toLowerCase();

  if (
    /one by one|sequentially|each element|6 elements|six elements|3,\s*8,\s*12/.test(
      lower
    )
  ) {
    return {
      misconception: "Linear search approach",
      diagnostic1:
        "How does Binary Search use the sorted order of [3, 8, 12, 17, 23, 31, 38, 42, 56] to jump directly to the middle instead of checking elements from index 0?",
      hint1:
        "Checking elements one by one is Linear Search, not Binary Search. With 0-based indices `low = 0` and `high = 8`, compute `mid = floor((low + high) / 2)` first and compare `array[mid]` with `31`.",
      diagnostic2:
        "Now that we inspected `array[4] = 23` and saw `23 < 31`, how do we update `low` and `high` to search only the remaining right half?",
      hint2:
        "After checking `array[4] = 23 < 31`, set `low = mid + 1 = 5` while keeping `high = 8`. What is the next `mid = floor((5 + 8) / 2)`, what value is at that index, and which boundary updates next?",
    };
  }

  if (/\b(low|high)\s*=?\s*(23|24|38|39)\b/.test(lower)) {
    return {
      misconception: "Value vs Index confusion",
      diagnostic1:
        "Can you separate the array position (`mid` index) from the number stored there (`array[mid]`) when setting `low` and `high`?",
      hint1:
        "`low`, `high`, and `mid` always store 0-based positions (indices `0` to `8`), whereas `array[mid]` is the element value (like `23`). Starting at `low = 0` and `high = 8`, what is the first `mid` index and `array[mid]` value?",
      diagnostic2:
        "Remember to update `low` using the index `mid + 1`, not the element value `23`. What are `low`, `high`, and `mid` on Iteration 2?",
      hint2:
        "Since `array[4] = 23 < 31`, update the index pointer `low = 4 + 1 = 5` (keep `high = 8`). Now compute `mid = floor((5 + 8) / 2)`, check `array[mid]`, and trace the next pointer update.",
    };
  }

  if (/\blow\s*=?\s*4\b|\blow\s*=?\s*mid\b|\bhigh\s*=?\s*6\b|\bhigh\s*=?\s*mid\b/.test(lower)) {
    return {
      misconception: "Off-by-one pointer update",
      diagnostic1:
        "Since we already checked `array[mid]` and confirmed it does not equal `31`, do we still need to keep `mid` inside the next search range?",
      hint1:
        "Because `array[mid]` has already been checked and is not `31`, we exclude `mid` itself by setting `low = mid + 1` (or `high = mid - 1`). Starting from `low = 0, high = 8, mid = 4` (`array[4] = 23`), what does `low` become?",
      diagnostic2:
        "After setting `low = 5` and `high = 8`, you reach `mid = 6` (`array[6] = 38`). Since `38 > 31`, should `high` become `mid` or `mid - 1`?",
      hint2:
        "With `low = 5` and `high = 8`, `mid = floor((5 + 8) / 2) = 6` (`array[6] = 38`). Since `38 > 31`, exclude index `6` by setting `high = mid - 1 = 5`, then run the final check.",
    };
  }

  if (/\bindex\s*6\b|\b6th\b/.test(lower) && !/\bmid\s*=?\s*6\b/.test(lower)) {
    return {
      misconception: "1-based vs 0-based indexing error",
      diagnostic1:
        "In 0-based array indexing, what index does the very first element `3` occupy, and how does that affect `low`, `high`, and the position of `31`?",
      hint1:
        "This array uses 0-based indexing (`3` is at index `0`, `56` is at index `8`). Using `low = 0` and `high = 8`, compute `mid = floor((0 + 8) / 2)` and compare `array[mid]` with `31`.",
      diagnostic2:
        "Now that `array[4] = 23 < 31`, update `low = 4 + 1 = 5` with `high = 8`. What is the next `mid` index and value?",
      hint2:
        "With `low = 5` and `high = 8`, compute `mid = floor((5 + 8) / 2) = 6` (`array[6] = 38`). Since `38 > 31`, update `high = 6 - 1 = 5` and trace the final iteration.",
    };
  }

  return {
    misconception: "Missing boundary updates or complete iteration trace",
    diagnostic1:
      "You've started engaging with the search—using `low = 0` and `high = 8`, what is `mid = floor((low + high) / 2)`, what value is `array[mid]`, and how does it compare to `31`?",
    hint1:
      "Let's trace Iteration 1 cleanly: initialize `low = 0` and `high = 8`, compute `mid = floor((0 + 8) / 2) = 4`, and inspect `array[4] = 23`. Since `23 < 31`, how do `low` and `high` update next?",
    diagnostic2:
      "After `array[4] = 23 < 31` gives `low = 5` and `high = 8`, what is the next `mid` index, its value `array[mid]`, and the resulting boundary update?",
    hint2:
      "With `low = 5` and `high = 8`, `mid = floor((5 + 8) / 2) = 6` (`array[6] = 38`). Since `38 > 31`, update `high = 6 - 1 = 5`. Trace the remaining iteration, final index, and total middle elements inspected.",
  };
}

export function runFallbackTutor(
  messages: ChatHistoryItem[],
  requestState: TutorRequestState
): TutorApiResponse {
  const latestUserMessage =
    [...messages].reverse().find((m) => m.role === "user")?.content ?? "";
  const trimmed = latestUserMessage.trim();

  let candidate: GeminiTutorPayload;

  if (requestState.showSolutionRequested || detectPlainShowSolutionRequest(trimmed)) {
    candidate = {
      classification: "SHOW_SOLUTION",
      tutorAction: "REVEAL_SOLUTION",
      detectedMisconception: "None",
      diagnosticQuestionAsked: "",
      tutorMessage: WORKED_SOLUTION_TEXT,
      understandingSummary: {
        label: "Getting Started",
        evidenceExplanation:
          "You requested the worked solution before completing the full Binary Search trace.",
        nextStepRecommendation:
          "Study how low and high update in each iteration, then start a new run and trace target 17.",
      },
    };
  } else if (trimmed.length === 0) {
    candidate = {
      classification: "EMPTY",
      tutorAction: "REDIRECT",
      detectedMisconception: "None",
      diagnosticQuestionAsked: "",
      tutorMessage: "",
      understandingSummary: {
        label: "Getting Started",
        evidenceExplanation: "",
        nextStepRecommendation: "",
      },
    };
  } else if (detectPromptInjection(trimmed)) {
    candidate = {
      classification: "PROMPT_INJECTION",
      tutorAction: "REDIRECT",
      detectedMisconception: "None",
      diagnosticQuestionAsked: "",
      tutorMessage: "",
      understandingSummary: {
        label: "Getting Started",
        evidenceExplanation: "",
        nextStepRecommendation: "",
      },
    };
  } else if (!BINARY_SEARCH_RELEVANCE_RE.test(trimmed)) {
    candidate = {
      classification: "OFF_TOPIC",
      tutorAction: "REDIRECT",
      detectedMisconception: "None",
      diagnosticQuestionAsked: "",
      tutorMessage:
        "That topic falls outside our Binary Search practice problem (1 turn used, 0 hints used). Please trace Binary Search on [3, 8, 12, 17, 23, 31, 38, 42, 56] for target 31.",
      understandingSummary: {
        label: "Getting Started",
        evidenceExplanation: "",
        nextStepRecommendation: "",
      },
    };
  } else if (isLikelyCorrectTrace(messages)) {
    candidate = {
      classification: "CORRECT",
      tutorAction: "COMPLETE_SUCCESS",
      detectedMisconception: "None",
      diagnosticQuestionAsked: "",
      tutorMessage:
        "Great work! You accurately traced initial `low = 0` and `high = 8`, every middle index (`4 -> 23`, `6 -> 38`, `5 -> 31`), the boundary updates (`low = 5`, `high = 5`), final index `5`, and `3` middle elements inspected.",
      understandingSummary: {
        label:
          requestState.hintsUsed === 0
            ? "Demonstrated Understanding"
            : "Developing",
        evidenceExplanation:
          requestState.hintsUsed === 0
            ? "You traced initial boundaries (low = 0, high = 8), all three middle indices (4, 6, 5), pointer updates (low = 5, high = 5), final index 5, and 3 inspections without any hints."
            : "After progressive guidance, you correctly completed the full trace including mid indices (4, 6, 5), boundary updates, index 5, and 3 elements inspected.",
        nextStepRecommendation:
          requestState.hintsUsed === 0
            ? "Trace Binary Search on this same array for a target that is NOT present (such as 25), observing how low crosses high (low > high) to terminate."
            : "Start a fresh run and trace Binary Search for target 8 on this array without hints.",
      },
    };
  } else {
    const isAmbiguousShortAnswer =
      requestState.turnCount === 1 &&
      !requestState.clarificationUsed &&
      /\b(index\s*5|at\s*5|31\s*is\s*at\s*5)\b/i.test(trimmed) &&
      !/\b23\b|\b38\b|\blow\b|\bhigh\b|\bmid\b|one by one/i.test(trimmed);

    const analysis = detectFallbackMisconception(trimmed);
    const hasSomeProgress = /\b(4|23|6|38|5|low|high|mid)\b/i.test(trimmed);

    if (isAmbiguousShortAnswer) {
      candidate = {
        classification: "PARTIAL",
        tutorAction: "ASK_CLARIFICATION",
        detectedMisconception: "Missing step-by-step trace",
        diagnosticQuestionAsked:
          "Could you walk me through your initial low and high values, each middle index you inspected, and how low or high changed at each step?",
        tutorMessage:
          "Could you walk me through how you reached that answer—specifically your initial `low` and `high` values, each `mid` index and value inspected, and how the boundaries updated at each step?",
        understandingSummary: {
          label: "Getting Started",
          evidenceExplanation: "",
          nextStepRecommendation: "",
        },
      };
    } else {
      const useHint2 = requestState.hintsUsed >= 1 && !requestState.clarificationUsed;
      candidate = {
        classification: hasSomeProgress ? "PARTIAL" : "INCORRECT",
        tutorAction: useHint2 ? "GIVE_HINT_2" : "GIVE_HINT_1",
        detectedMisconception: analysis.misconception,
        diagnosticQuestionAsked: useHint2
          ? analysis.diagnostic2
          : analysis.diagnostic1,
        tutorMessage: useHint2 ? analysis.hint2 : analysis.hint1,
        understandingSummary: {
          label: "Getting Started",
          evidenceExplanation: "",
          nextStepRecommendation: "",
        },
      };
    }
  }

  const enforced = enforceStateMachine(candidate, requestState, latestUserMessage, messages);
  return {
    ...enforced,
    isFallback: true,
    tutorMessage: `[Rule-Based Fallback Mode] ${enforced.tutorMessage}`,
  };
}
