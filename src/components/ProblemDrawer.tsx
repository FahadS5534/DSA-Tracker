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
import { LiquidGlass } from "@/components/ui/liquid-glass";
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
      ? "text-emerald-300 bg-emerald-500/15 border-emerald-400/40"
      : problem.difficulty === "Hard"
        ? "text-rose-300 bg-rose-500/15 border-rose-400/40"
        : "text-amber-300 bg-amber-500/15 border-amber-400/40";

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
    <div className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-xl flex-col border-l border-white/15 bg-[#070912]/90 backdrop-blur-2xl shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 px-6 py-4">
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-widest text-[#38BDF8] mb-1">
              #{problem.id} • {problem.phase_tab}
            </div>
            <h2 className="font-display text-xl font-bold tracking-tight text-[#F8FAFC] leading-snug">
              {problem.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-white/10 border border-white/15 p-2 text-[#CBD5E1] hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {/* Chips */}
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${diffColor}`}>
              {problem.difficulty}
            </span>
            <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-[#F8FAFC]">
              {problem.source}
            </span>
            <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-[#CBD5E1]">
              {problem.sub_pattern}
            </span>
            {(progress?.time_spent_sec ?? 0) > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] text-[#CBD5E1]">
                <Clock className="h-3 w-3" />
                {formatDuration(progress!.time_spent_sec)}
              </span>
            )}
          </div>

          {/* Primary Open + Attempted/Solved */}
          <div className="space-y-2.5">
            <a
              href={problem.practice_url}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#38BDF8] hover:bg-[#7DD3FC] px-4 py-2.5 text-sm font-bold text-slate-950 liquid-glow transition"
            >
              Open {problem.platform}
              <ExternalLink className="h-4 w-4" />
            </a>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onToggleAttempted(problem)}
                className={`inline-flex items-center justify-center gap-2 rounded-full border px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                  progress?.attempted
                    ? "border-amber-400/50 bg-amber-500/15 text-amber-200"
                    : "border-white/15 bg-white/10 text-[#F8FAFC] hover:bg-white/15"
                }`}
              >
                {progress?.attempted ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <Circle className="h-4 w-4" />
                )}
                {progress?.attempted ? "Attempted ✓" : "Attempted"}
              </button>

              <button
                type="button"
                onClick={() => onToggleSolved(problem)}
                className={`inline-flex items-center justify-center gap-2 rounded-full border px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                  progress?.solved
                    ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                    : "border-white/15 bg-white/10 text-[#F8FAFC] hover:bg-white/15"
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
            <div className="liquid-content-card rounded-[24px] border-l-4 border-l-amber-400 p-4">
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
                    className="rounded-full bg-[#0C0F1A] border border-amber-400/40 hover:bg-amber-500/20 px-3 py-1 text-xs font-semibold text-amber-300 transition cursor-pointer"
                  >
                    Jump to #{pid} →
                  </button>
                ))}
              </div>
            </div>
          )}

          {prereq.status === "unlocked" && (
            <div className="liquid-content-card rounded-[20px] border-l-4 border-l-emerald-400 px-4 py-3 flex items-center gap-2 text-xs font-semibold text-emerald-300">
              <Unlock className="h-3.5 w-3.5" />
              Prerequisites unlocked ({problem.readiness})
            </div>
          )}

          {/* How It Is Related */}
          <div className="liquid-content-card rounded-[24px] p-4">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8] mb-1.5">
              How It Is Related
            </div>
            <p className="text-sm text-[#CBD5E1] leading-relaxed">
              {problem.how_related || "—"}
            </p>
          </div>

          {/* Underlying Algorithm (Animated Blur -> Sharp) */}
          <div className="liquid-content-card rounded-[24px] p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">
                Underlying Algorithm
              </span>
              <button
                type="button"
                onClick={() => setRevealHint(!revealHint)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#38BDF8] hover:text-white transition cursor-pointer"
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
            <div className="relative overflow-hidden">
              <p
                className={`text-sm font-semibold text-emerald-300 transition-all duration-300 ${
                  revealHint ? "blur-0 opacity-100" : "blur-md opacity-60 select-none"
                }`}
              >
                {problem.underlying_algo || "None"}
              </p>
              {!revealHint && (
                <div className="absolute inset-0 flex items-center justify-start">
                  <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs text-[#CBD5E1]">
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
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">
                  Spaced Repetition
                </span>
                {progress.next_review_at && (
                  <span className="text-xs text-[#CBD5E1]">
                    Next:{" "}
                    <strong className="text-[#F8FAFC]">
                      {new Date(progress.next_review_at).toLocaleDateString()}
                    </strong>
                  </span>
                )}
              </div>
              <div className="grid grid-cols-3 rounded-full bg-[#0C0F1A] p-1 border border-white/10">
                {CONFIDENCE_OPTIONS.map((opt) => {
                  const active = progress.confidence === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onRateConfidence(problem, opt.value)}
                      className={`rounded-full py-2 text-xs font-semibold transition cursor-pointer ${
                        active
                          ? "bg-[#38BDF8]/20 border border-[#38BDF8]/60 text-white shadow-[0_0_12px_rgba(56,189,248,0.25)]"
                          : "text-[#94A3B8] hover:text-white"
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
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">
                AI &amp; Mistake Notes
              </span>
              <div className="flex items-center gap-2">
                {mistakeNotes.trim() && (
                  <button
                    type="button"
                    onClick={() => setPreviewNotes(!previewNotes)}
                    className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-[#CBD5E1] hover:text-white cursor-pointer"
                  >
                    {previewNotes ? "Edit" : "Preview"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowKeyInput(!showKeyInput)}
                  title="Set Gemini API Key"
                  className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-[#CBD5E1] hover:text-white cursor-pointer"
                >
                  Key
                </button>
                <button
                  type="button"
                  disabled={generating}
                  onClick={() => handleGenerateAiNotes()}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#38BDF8]/50 bg-[#38BDF8]/15 hover:bg-[#38BDF8]/25 disabled:opacity-50 px-3 py-1 text-[11px] font-bold text-[#38BDF8] transition cursor-pointer"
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
              <div className="mt-2.5 liquid-content-card rounded-[18px] p-3 space-y-2 border border-[#38BDF8]/40">
                <p className="text-xs text-[#CBD5E1]">
                  Enter your Gemini API key once (saved locally in this browser):
                </p>
                <div className="flex gap-2">
                  <input
                    type="password"
                    value={keyDraft}
                    onChange={(e) => setKeyDraft(e.target.value)}
                    placeholder="AQ.Ab8... or AIza..."
                    className="flex-1 rounded-[12px] border border-white/10 bg-[#0C0F1A] px-3 py-1.5 text-xs text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!keyDraft.trim()) return;
                      saveGeminiKey(keyDraft);
                      setShowKeyInput(false);
                      handleGenerateAiNotes(keyDraft.trim());
                    }}
                    className="rounded-full bg-[#38BDF8] px-3.5 py-1.5 text-xs font-bold text-slate-950 cursor-pointer"
                  >
                    Save &amp; Generate
                  </button>
                </div>
              </div>
            )}

            {aiError && (
              <div className="mt-2 rounded-[14px] border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                {aiError}
              </div>
            )}

            {previewNotes && mistakeNotes.trim() ? (
              <div className="mt-2 liquid-content-card rounded-[18px] p-4 max-h-96 overflow-y-auto whitespace-pre-wrap text-xs leading-relaxed text-[#E2E8F0]">
                {mistakeNotes}
              </div>
            ) : (
              <textarea
                rows={6}
                value={mistakeNotes}
                onChange={(e) => setMistakeNotes(e.target.value)}
                placeholder='Click "Generate Notes with AI" or log your own mistakes here...'
                className="mt-2 w-full rounded-[18px] border border-white/10 bg-[#0C0F1A] p-3.5 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#38BDF8] focus:outline-none transition"
              />
            )}
          </div>

          {/* Code */}
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">
              Code
            </span>
            <textarea
              rows={8}
              value={codeSnippet}
              onChange={(e) => setCodeSnippet(e.target.value)}
              placeholder="// Paste your clean solution..."
              className="mt-2 w-full rounded-[18px] border border-white/10 bg-[#0C0F1A] p-3.5 font-mono text-xs text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#38BDF8] focus:outline-none transition"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-white/10 px-6 py-3.5 bg-[#0B0D14]/95">
          <span className="text-xs font-medium text-emerald-400">
            {savedBanner ? "Saved & synced to Supabase" : ""}
          </span>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="rounded-full active:scale-[0.98] disabled:opacity-50 transition cursor-pointer"
          >
            <LiquidGlass
              radius={999}
              tint={0.22}
              scale={22}
              bevelDepth={10}
              className="border border-[#38BDF8]/65 bg-[#38BDF8]/25"
              contentClassName="inline-flex items-center gap-2 px-5 py-2 text-xs font-bold text-[#F5F7FA]"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Saving..." : "Save Notes & Code"}
            </LiquidGlass>
          </button>
        </div>
      </div>
    </div>
  );
}
