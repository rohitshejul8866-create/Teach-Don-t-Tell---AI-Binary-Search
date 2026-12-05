"use client";

import { useState } from "react";
import {
  BookOpen,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Target,
} from "lucide-react";
import {
  LEARNING_NOTES,
  PRACTICE_ARRAY,
  REQUIRED_ELEMENTS,
  TARGET_ELEMENT,
} from "@/lib/conceptCard";

export function PracticeProblemPanel() {
  const [notesOpen, setNotesOpen] = useState(false);

  return (
    <aside className="flex flex-col gap-4">
      {/* Pinned Practice Problem Bento Card */}
      <section
        aria-label="Practice Problem"
        className="rounded-3xl border-2 border-zinc-950 bg-white p-5 shadow-[5px_5px_0px_#09090b]"
      >
        <div className="flex items-start justify-between gap-2 border-b-2 border-zinc-100 pb-3.5">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-zinc-950 bg-violet-200 px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-zinc-950">
              Pinned Quest
            </span>
            <h2 className="mt-2 text-lg font-black tracking-tight text-zinc-950">
              Trace Binary Search
            </h2>
          </div>
          <div className="flex items-center gap-1.5 rounded-2xl border-2 border-zinc-950 bg-lime-300 px-3 py-1.5 shadow-[2px_2px_0px_#09090b]">
            <Target className="h-4 w-4 text-zinc-950" aria-hidden="true" />
            <span className="text-xs font-bold text-zinc-900">Target:</span>
            <span className="font-mono text-base font-black text-zinc-950">
              {TARGET_ELEMENT}
            </span>
          </div>
        </div>

        {/* Array with 0-8 Keycap Index Badges */}
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-600">
              Sorted Array (0-Indexed)
            </p>
            <span className="rounded-md bg-zinc-100 px-2 py-0.5 font-mono text-[10px] font-bold text-zinc-700">
              n = {PRACTICE_ARRAY.length}
            </span>
          </div>
          <div
            className="grid grid-cols-9 gap-1 sm:gap-1.5"
            role="table"
            aria-label="Sorted array elements and indices"
          >
            {PRACTICE_ARRAY.map((value, idx) => (
              <div
                key={idx}
                className="group flex flex-col items-center"
                role="cell"
              >
                <div className="flex h-11 w-full items-center justify-center rounded-xl border-2 border-zinc-950 bg-zinc-50 font-mono text-sm font-black text-zinc-950 shadow-[2px_2px_0px_#09090b] transition-transform group-hover:-translate-y-0.5 group-hover:bg-lime-100">
                  {value}
                </div>
                <span className="mt-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full border border-zinc-950 bg-zinc-950 px-1.5 font-mono text-[10px] font-bold text-lime-300">
                  {idx}
                </span>
              </div>
            ))}
          </div>
          <p className="mt-2.5 text-[11px] font-medium text-zinc-500">
            Top tiles: values &middot; Bottom pills: indices{" "}
            <code className="rounded bg-zinc-100 px-1 font-mono font-bold text-zinc-900">
              0
            </code>{" "}
            to{" "}
            <code className="rounded bg-zinc-100 px-1 font-mono font-bold text-zinc-900">
              8
            </code>
          </p>
        </div>

        {/* Required Explanation Checklist */}
        <div className="mt-4 rounded-2xl border-2 border-zinc-950 bg-amber-50/70 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-zinc-950">
            <CheckSquare className="h-4 w-4 text-violet-600" aria-hidden="true" />
            <span>Your Checklist to Pass</span>
          </div>
          <ol className="mt-2.5 space-y-1.5 text-xs font-medium leading-relaxed text-zinc-800">
            {REQUIRED_ELEMENTS.map((item, i) => (
              <li key={i} className="flex gap-2">
                <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-zinc-950 font-mono text-[10px] font-bold text-lime-300 mt-0.5">
                  {i + 1}
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Collapsible Concept Card Reference */}
      <section
        aria-label="Concept Card Reference"
        className="rounded-3xl border-2 border-zinc-950 bg-white shadow-[4px_4px_0px_#09090b]"
      >
        <button
          type="button"
          onClick={() => setNotesOpen((prev) => !prev)}
          aria-expanded={notesOpen}
          className="flex w-full items-center justify-between rounded-3xl px-5 py-3.5 text-left transition-colors hover:bg-lime-50"
        >
          <span className="flex items-center gap-2 text-sm font-extrabold text-zinc-950">
            <BookOpen className="h-4 w-4 text-violet-600" aria-hidden="true" />
            Concept Card Reference
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-zinc-950 bg-zinc-100 px-2.5 py-0.5 text-[11px] font-bold text-zinc-900">
            {notesOpen ? "Hide" : "Peek Notes"}
            {notesOpen ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </span>
        </button>

        {notesOpen && (
          <div className="space-y-3 border-t-2 border-zinc-100 px-5 pb-5 pt-3.5 text-xs leading-relaxed text-zinc-700">
            <div>
              <h3 className="font-extrabold uppercase tracking-wide text-zinc-950">
                Learning Objective
              </h3>
              <p className="mt-1 font-medium text-zinc-600">
                {LEARNING_NOTES.objective}
              </p>
            </div>

            <div>
              <h3 className="font-extrabold uppercase tracking-wide text-zinc-950">
                Algorithm Rules
              </h3>
              <ul className="mt-1.5 space-y-1.5">
                {LEARNING_NOTES.rules.map((rule, idx) => (
                  <li
                    key={idx}
                    className="flex gap-2 rounded-lg bg-zinc-50 px-2.5 py-1.5 border border-zinc-200"
                  >
                    <span className="font-mono font-bold text-violet-600">
                      &rarr;
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-zinc-900">
                      {rule}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="font-extrabold uppercase tracking-wide text-zinc-950">
                Key Points &amp; Complexity
              </h3>
              <ul className="mt-1.5 space-y-1 font-medium text-zinc-700">
                {LEARNING_NOTES.importantPoints.map((pt, idx) => (
                  <li key={idx} className="flex gap-2">
                    <span className="font-bold text-violet-600">&bull;</span>
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </section>
    </aside>
  );
}
