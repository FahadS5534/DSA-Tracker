"use client";

import { useEffect, useState } from "react";
import {
  Confidence,
  CONFIDENCE_OPTIONS,
  Problem,
  UserProgress,
} from "@/lib/types";
import { formatDuration, getPrerequisiteState } from "@/lib/dsa-utils";
import {
  X,
  ExternalLink,
  Eye,
  EyeOff,
  CheckCircle2,
  Circle,
  Lock,
  Unlock,
  Save,
  Clock,
} from "lucide-react";

interface ProblemDrawerProps {
  problem: Problem | null;
  progress: UserProgress | undefined;
  progressMap: Map<number, UserProgress>;
  onClose: () => void;
  onJumpToProblem: (id: number) => void;
  onToggleAttempted: (problem: Problem) => void;
  onToggleSolved: (problem: Problem) => void;
  onRateConfidence: (problem: Problem, confidence: Confidence) => void;
  onSaveNotes: (
    problemId: number,
    mistakeNotes: string,
    codeSnippet: string
  ) => Promise<void>;
}

export function ProblemDrawer({
  problem,
  progress,
  progressMap,
  onClose,
  onJumpToProblem,
  onToggleAttempted,
  onToggleSolved,
  onRateConfidence,
  onSaveNotes,
}: ProblemDrawerProps) {
  const [mistakeNotes, setMistakeNotes] = useState("");
  const [codeSnippet, setCodeSnippet] = useState("");
  const [revealHint, setRevealHint] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    if (problem) {
      setMistakeNotes(progress?.mistake_notes ?? "");
      setCodeSnippet(progress?.code_snippet ?? "");
      setRevealHint(Boolean(progress?.solved));
      setSavedBanner(false);
    }
  }, [problem, progress?.mistake_notes, progress?.code_snippet, progress?.solved]);

  if (!problem) return null;

  const prereq = getPrerequisiteState(problem, progressMap);

  async function handleSave() {
    if (!problem) return;
    setSaving(true);
    try {
      await onSaveNotes(problem.id, mistakeNotes, codeSnippet);
      setSavedBanner(true);
      setTimeout(() => setSavedBanner(false), 2000);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/60 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-xl flex-col border-l border-zinc-800 bg-zinc-950 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-zinc-800 px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400 mb-1">
              <span className="font-mono font-semibold text-zinc-200">
                #{problem.id}
              </span>
              <span>•</span>
              <span>{problem.phase_tab}</span>
              <span>•</span>
              <span className="truncate">{problem.sub_pattern}</span>
            </div>
            <h2 className="text-base font-semibold text-zinc-100 leading-snug">
              {problem.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Quick Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={problem.practice_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 px-3 py-1.5 text-xs font-semibold text-zinc-950 transition"
            >
              Open on {problem.platform}
              <ExternalLink className="h-3.5 w-3.5" />
            </a>

            <button
              type="button"
              onClick={() => onToggleAttempted(problem)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                progress?.attempted
                  ? "border-sky-500/40 bg-sky-500/15 text-sky-300"
                  : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700"
              }`}
            >
              {progress?.attempted ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <Circle className="h-3.5 w-3.5" />
              )}
              Attempted
            </button>

            <button
              type="button"
              onClick={() => onToggleSolved(problem)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                progress?.solved
                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                  : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700"
              }`}
            >
              {progress?.solved ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <Circle className="h-3.5 w-3.5" />
              )}
              Solved
            </button>

            {(progress?.time_spent_sec ?? 0) > 0 && (
              <span className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-400">
                <Clock className="h-3.5 w-3.5" />
                {formatDuration(progress!.time_spent_sec)}
              </span>
            )}
          </div>

          {/* Prerequisite Guard */}
          {prereq.status === "locked" && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3">
              <div className="flex items-center gap-2 text-xs font-medium text-amber-300 mb-2">
                <Lock className="h-3.5 w-3.5" />
                Prerequisite Locked ({problem.readiness})
              </div>
              <div className="flex flex-wrap gap-2">
                {prereq.missingIds.map((pid) => (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => onJumpToProblem(pid)}
                    className="rounded-md bg-amber-500/20 hover:bg-amber-500/30 px-2.5 py-1 text-xs font-medium text-amber-200 transition cursor-pointer"
                  >
                    Jump to #{pid} →
                  </button>
                ))}
              </div>
            </div>
          )}

          {prereq.status === "unlocked" && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
              <Unlock className="h-3.5 w-3.5" />
              Prerequisites unlocked ({problem.readiness})
            </div>
          )}

          {/* How It Is Related */}
          <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-3.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1">
              How It Is Related
            </div>
            <p className="text-sm text-zinc-200 leading-relaxed">
              {problem.how_related || "—"}
            </p>
          </div>

          {/* Underlying Algorithm (Spoiler-Protected) */}
          <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-3.5">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Underlying Algorithm / Prerequisite
              </span>
              <button
                type="button"
                onClick={() => setRevealHint(!revealHint)}
                className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-zinc-200 cursor-pointer"
              >
                {revealHint ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5" /> Hide
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" /> Reveal Hint
                  </>
                )}
              </button>
            </div>
            {revealHint ? (
              <p className="text-sm text-emerald-300 font-medium">
                {problem.underlying_algo || "None"}
              </p>
            ) : (
              <p className="text-xs text-zinc-500 italic">
                Hidden to keep your attempt blind. Click &ldquo;Reveal Hint&rdquo; if stuck.
              </p>
            )}
          </div>

          {/* Spaced Repetition Confidence */}
          {progress?.solved && (
            <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-3.5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Spaced Repetition
                </span>
                {progress.next_review_at && (
                  <span className="text-xs text-zinc-400">
                    Next review:{" "}
                    <strong className="text-zinc-200">
                      {new Date(progress.next_review_at).toLocaleDateString()}
                    </strong>
                  </span>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {CONFIDENCE_OPTIONS.map((opt) => {
                  const active = progress.confidence === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onRateConfidence(problem, opt.value)}
                      className={`rounded-md border px-2 py-1.5 text-center text-xs font-medium transition cursor-pointer ${
                        active
                          ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-300"
                          : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      <div>{opt.value === "struggled" ? "Struggled" : opt.value === "effort" ? "Effort" : "Clean"}</div>
                      <div className="text-[10px] opacity-75">{opt.days}d</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Mistake Log */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
              Mistake Log &amp; Key Takeaway
            </label>
            <textarea
              rows={3}
              value={mistakeNotes}
              onChange={(e) => setMistakeNotes(e.target.value)}
              placeholder='e.g., "Missed duplicate skip in 3Sum" or "Off-by-one in binary search upper bound"'
              className="w-full rounded-lg border border-zinc-800 bg-zinc-900 p-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
            />
          </div>

          {/* Code Snippet */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
              Personal Solution Snippet
            </label>
            <textarea
              rows={8}
              value={codeSnippet}
              onChange={(e) => setCodeSnippet(e.target.value)}
              placeholder="// Paste your clean solution or template here..."
              className="w-full rounded-lg border border-zinc-800 bg-zinc-900 p-3 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-zinc-800 px-5 py-3 bg-zinc-950">
          <span className="text-xs text-emerald-400">
            {savedBanner ? "Saved & synced to Supabase" : ""}
          </span>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 hover:bg-white disabled:opacity-50 px-4 py-1.5 text-xs font-semibold text-zinc-950 transition cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "Saving..." : "Save Notes & Code"}
          </button>
        </div>
      </div>
    </div>
  );
}
