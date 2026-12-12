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
  clearSavedGeminiKey,
  extractJavaCode,
  generateProblemNotes,
  getSavedGeminiKey,
  saveGeminiKey,
} from "@/lib/gemini";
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
  Sparkles,
  Loader2,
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
  const [generating, setGenerating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [showKeyInput, setShowKeyInput] = useState(false);
  const [keyDraft, setKeyDraft] = useState("");
  const [previewNotes, setPreviewNotes] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    if (problem) {
      const notes = progress?.mistake_notes ?? "";
      setMistakeNotes(notes);
      setCodeSnippet(progress?.code_snippet ?? "");
      setRevealHint(Boolean(progress?.solved));
      setPreviewNotes(notes.includes("📌 Problem Information"));
      setAiError(null);
      setShowKeyInput(false);
      setSavedBanner(false);
    }
  }, [problem, progress?.mistake_notes, progress?.code_snippet, progress?.solved]);

  if (!problem) return null;

  const prereq = getPrerequisiteState(problem, progressMap);
  const diffColor =
    problem.difficulty === "Easy"
      ? "text-emerald-300 bg-emerald-500/15 border-emerald-500/35"
      : problem.difficulty === "Hard"
        ? "text-[#FF7043] bg-[#FF5722]/15 border-[#FF5722]/35"
        : "text-amber-300 bg-amber-500/15 border-amber-500/35";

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

  async function handleGenerateAiNotes(customKey?: string) {
    if (!problem) return;
    if (!customKey && !getSavedGeminiKey()) {
      setShowKeyInput(true);
      return;
    }
    setGenerating(true);
    setAiError(null);
    try {
      const generated = await generateProblemNotes(problem, customKey);
      const extractedJava = extractJavaCode(generated);
      const nextCode =
        !codeSnippet.trim() && extractedJava ? extractedJava : codeSnippet;
      setMistakeNotes(generated);
      setCodeSnippet(nextCode);
      setPreviewNotes(true);
      await onSaveNotes(problem.id, generated, nextCode);
      setSavedBanner(true);
      setTimeout(() => setSavedBanner(false), 2500);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to generate notes";
      if (msg === "MISSING_GEMINI_KEY") {
        setShowKeyInput(true);
      } else if (msg.includes("API key not valid") || msg.includes("400")) {
        clearSavedGeminiKey();
        setShowKeyInput(true);
        setAiError("Saved API key was invalid. Please paste your Gemini key again.");
      } else {
        setAiError(msg);
      }
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-xl flex-col border-l border-white/10 bg-[#0A0A0C]/95 backdrop-blur-xl shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 px-6 py-4">
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-widest text-[#FF1E2D] mb-1">
              #{problem.id} • {problem.phase_tab}
            </div>
            <h2 className="font-display text-xl font-bold uppercase tracking-tight text-[#F5F5F5] leading-snug">
              {problem.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-[#151518] border border-white/10 p-2 text-[#A1A1AA] hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Overline Chips */}
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${diffColor}`}>
              {problem.difficulty}
            </span>
            <span className="rounded-full border border-white/10 bg-[#1C1C20] px-2.5 py-0.5 text-[11px] font-medium text-[#F5F5F5]">
              {problem.source}
            </span>
            <span className="rounded-full border border-white/10 bg-[#1C1C20] px-2.5 py-0.5 text-[11px] font-medium text-[#A1A1AA]">
              {problem.sub_pattern}
            </span>
            {(progress?.time_spent_sec ?? 0) > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-[#1C1C20] px-2.5 py-0.5 text-[11px] text-[#A1A1AA]">
                <Clock className="h-3 w-3" />
                {formatDuration(progress!.time_spent_sec)}
              </span>
            )}
          </div>

          {/* Primary Open + Attempted/Solved Actions */}
          <div className="space-y-2.5">
            <a
              href={problem.practice_url}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 rounded-[15px] bg-[#E50914] hover:bg-[#FF1E2D] px-4 py-2.5 text-sm font-semibold text-white noir-red-glow transition"
            >
              Open {problem.platform}
              <ExternalLink className="h-4 w-4" />
            </a>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onToggleAttempted(problem)}
                className={`inline-flex items-center justify-center gap-2 rounded-[15px] border px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                  progress?.attempted
                    ? "border-amber-400/50 bg-amber-500/15 text-amber-300"
                    : "border-white/10 bg-[#1C1C20] text-[#F5F5F5] hover:border-white/20"
                }`}
              >
                {progress?.attempted ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <Circle className="h-4 w-4" />
                )}
                {progress?.attempted ? "Attempted ✓" : "Mark Attempted"}
              </button>

              <button
                type="button"
                onClick={() => onToggleSolved(problem)}
                className={`inline-flex items-center justify-center gap-2 rounded-[15px] border px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                  progress?.solved
                    ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-300"
                    : "border-white/10 bg-[#1C1C20] text-[#F5F5F5] hover:border-white/20"
                }`}
              >
                {progress?.solved ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <Circle className="h-4 w-4" />
                )}
                {progress?.solved ? "Solved ✓" : "Mark Solved"}
              </button>
            </div>
          </div>

          {/* Prerequisite Guard */}
          {prereq.status === "locked" && (
            <div className="noir-card rounded-[20px] border-l-4 border-l-amber-400 p-4">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-300 mb-2">
                <Lock className="h-3.5 w-3.5" />
                Prerequisite Locked ({problem.readiness})
              </div>
              <div className="flex flex-wrap gap-2">
                {prereq.missingIds.map((pid) => (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => onJumpToProblem(pid)}
                    className="rounded-full bg-[#1C1C20] border border-amber-400/40 hover:bg-amber-500/20 px-3 py-1 text-xs font-semibold text-amber-300 transition cursor-pointer"
                  >
                    Jump to #{pid} →
                  </button>
                ))}
              </div>
            </div>
          )}

          {prereq.status === "unlocked" && (
            <div className="noir-card rounded-[18px] border-l-4 border-l-emerald-400 px-4 py-3 flex items-center gap-2 text-xs font-semibold text-emerald-300">
              <Unlock className="h-3.5 w-3.5" />
              Prerequisites unlocked ({problem.readiness})
            </div>
          )}

          {/* How It Is Related */}
          <div>
            <SectionAccentHeading title="How It Is Related" />
            <div className="mt-2 noir-card rounded-[20px] p-4">
              <p className="text-sm text-[#A1A1AA] leading-relaxed">
                {problem.how_related || "—"}
              </p>
            </div>
          </div>

          {/* Underlying Algorithm (Animated Blur -> Sharp) */}
          <div>
            <div className="flex items-center justify-between">
              <SectionAccentHeading title="Underlying Algorithm" />
              <button
                type="button"
                onClick={() => setRevealHint(!revealHint)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FF1E2D] hover:text-white transition cursor-pointer"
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
            <div className="mt-2 noir-card rounded-[20px] p-4 relative overflow-hidden">
              <p
                className={`text-sm font-semibold text-emerald-300 transition-all duration-300 ${
                  revealHint ? "blur-0 opacity-100" : "blur-md opacity-60 select-none"
                }`}
              >
                {problem.underlying_algo || "None"}
              </p>
              {!revealHint && (
                <div className="absolute inset-0 flex items-center justify-start px-4">
                  <span className="rounded-full border border-white/10 bg-[#1C1C20]/90 px-3 py-1 text-xs text-[#A1A1AA]">
                    Tap Reveal Hint when ready
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Spaced Repetition Segmented Control */}
          {progress?.solved && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <SectionAccentHeading title="Spaced Repetition" />
                {progress.next_review_at && (
                  <span className="text-xs text-[#A1A1AA]">
                    Next:{" "}
                    <strong className="text-[#F5F5F5]">
                      {new Date(progress.next_review_at).toLocaleDateString()}
                    </strong>
                  </span>
                )}
              </div>
              <div className="grid grid-cols-3 rounded-full bg-[#151518] p-1 border border-white/10">
                {CONFIDENCE_OPTIONS.map((opt) => {
                  const active = progress.confidence === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onRateConfidence(problem, opt.value)}
                      className={`rounded-full py-2 text-xs font-semibold transition cursor-pointer ${
                        active
                          ? "bg-[#E50914]/20 border border-[#E50914]/60 text-white shadow-[0_0_12px_rgba(229,9,20,0.25)]"
                          : "text-[#A1A1AA] hover:text-white"
                      }`}
                    >
                      {opt.value === "struggled"
                        ? "Struggled 3d"
                        : opt.value === "effort"
                          ? "Effort 7d"
                          : "Clean 21d"}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* AI Notes + Mistake Notes */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <SectionAccentHeading title="AI & Mistake Notes" />
              <div className="flex items-center gap-2">
                {mistakeNotes.trim() && (
                  <button
                    type="button"
                    onClick={() => setPreviewNotes(!previewNotes)}
                    className="rounded-full border border-white/10 bg-[#1C1C20] px-2.5 py-1 text-[11px] font-semibold text-[#A1A1AA] hover:text-white cursor-pointer"
                  >
                    {previewNotes ? "Edit" : "Preview"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowKeyInput(!showKeyInput)}
                  title="Set Gemini API Key"
                  className="rounded-full border border-white/10 bg-[#1C1C20] px-2.5 py-1 text-[11px] font-semibold text-[#A1A1AA] hover:text-white cursor-pointer"
                >
                  Key
                </button>
                <button
                  type="button"
                  disabled={generating}
                  onClick={() => handleGenerateAiNotes()}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E50914]/50 bg-[#E50914]/15 hover:bg-[#E50914]/25 disabled:opacity-50 px-3 py-1 text-[11px] font-bold text-[#FF1E2D] transition cursor-pointer"
                >
                  {generating ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Sparkles className="h-3 w-3" />
                  )}
                  {generating ? "Generating..." : "Generate Notes with AI"}
                </button>
              </div>
            </div>

            {showKeyInput && (
              <div className="mt-2.5 noir-card rounded-[16px] p-3 space-y-2 border border-[#E50914]/40">
                <p className="text-xs text-[#A1A1AA]">
                  Enter your Gemini API key once (saved locally in this browser):
                </p>
                <div className="flex gap-2">
                  <input
                    type="password"
                    value={keyDraft}
                    onChange={(e) => setKeyDraft(e.target.value)}
                    placeholder="AQ.Ab8... or AIza..."
                    className="flex-1 rounded-[12px] border border-white/10 bg-[#1C1C20] px-3 py-1.5 text-xs text-[#F5F5F5] focus:border-[#E50914] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!keyDraft.trim()) return;
                      saveGeminiKey(keyDraft);
                      setShowKeyInput(false);
                      handleGenerateAiNotes(keyDraft.trim());
                    }}
                    className="rounded-[12px] bg-[#E50914] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                  >
                    Save &amp; Generate
                  </button>
                </div>
              </div>
            )}

            {aiError && (
              <div className="mt-2 rounded-[12px] border border-[#FF1E2D]/40 bg-[#E50914]/15 px-3 py-2 text-xs text-[#FFB4AA]">
                {aiError}
              </div>
            )}

            {previewNotes && mistakeNotes.trim() ? (
              <div className="mt-2 noir-card rounded-[16px] p-4 max-h-96 overflow-y-auto whitespace-pre-wrap text-xs leading-relaxed text-[#E5E2E1]">
                {mistakeNotes}
              </div>
            ) : (
              <textarea
                rows={6}
                value={mistakeNotes}
                onChange={(e) => setMistakeNotes(e.target.value)}
                placeholder='Click "Generate Notes with AI" or log your own mistakes here...'
                className="mt-2 w-full rounded-[16px] border border-white/10 bg-[#1C1C20] p-3.5 text-sm text-[#F5F5F5] placeholder:text-[#6B6B73] focus:border-[#E50914] focus:outline-none transition"
              />
            )}
          </div>

          {/* Code */}
          <div>
            <SectionAccentHeading title="Code" />
            <textarea
              rows={8}
              value={codeSnippet}
              onChange={(e) => setCodeSnippet(e.target.value)}
              placeholder="// Paste your clean solution..."
              className="mt-2 w-full rounded-[16px] border border-white/10 bg-[#1C1C20] p-3.5 font-mono text-xs text-[#F5F5F5] placeholder:text-[#6B6B73] focus:border-[#E50914] focus:outline-none transition"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-white/10 px-6 py-3.5 bg-[#0A0A0C]">
          <span className="text-xs font-medium text-emerald-400">
            {savedBanner ? "Saved & synced to Supabase" : ""}
          </span>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-2 rounded-[15px] bg-[#E50914] hover:bg-[#FF1E2D] active:scale-[0.98] disabled:opacity-50 px-5 py-2 text-xs font-semibold text-white noir-red-glow transition cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "Saving..." : "Save Notes & Code"}
          </button>
        </div>
      </div>
    </div>
  );
}

function SectionAccentHeading({ title }: { title: string }) {
  return (
    <div className="inline-flex items-center gap-2">
      <span className="h-4 w-1 rounded-full bg-[#E50914]" />
      <span className="text-[11px] font-bold uppercase tracking-wider text-[#F5F5F5]">
        {title}
      </span>
    </div>
  );
}
