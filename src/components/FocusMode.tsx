"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Problem, UserProgress } from "@/lib/types";
import { formatDuration, getPrerequisiteState } from "@/lib/dsa-utils";
import { LiquidGlass } from "@/components/ui/liquid-glass";
import {
  Play,
  Pause,
  RotateCcw,
  Eye,
  EyeOff,
  ExternalLink,
  Save,
  Lock,
} from "lucide-react";

interface FocusModeProps {
  problems: Problem[];
  progressMap: Map<number, UserProgress>;
  onToggleAttempted: (problem: Problem) => void;
  onToggleSolved: (problem: Problem) => void;
  onLogTime: (problemId: number, seconds: number) => Promise<void>;
  onOpenDrawer: (problem: Problem) => void;
  onJumpToProblem: (id: number) => void;
}

const DEFAULT_SECONDS = 25 * 60;

export function FocusMode({
  problems,
  progressMap,
  onToggleAttempted,
  onToggleSolved,
  onLogTime,
  onOpenDrawer,
  onJumpToProblem,
}: FocusModeProps) {
  const nextUnsolved = useMemo(() => {
    return problems.find((p) => !progressMap.get(p.id)?.solved) ?? problems[0] ?? null;
  }, [problems, progressMap]);

  const [activeProblem, setActiveProblem] = useState<Problem | null>(nextUnsolved);
  const [mode, setMode] = useState<"next" | "random">("next");
  const [revealHint, setRevealHint] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(DEFAULT_SECONDS);
  const [running, setRunning] = useState(false);
  const [elapsedSinceLog, setElapsedSinceLog] = useState(0);
  const [logStatus, setLogStatus] = useState<string | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!activeProblem && nextUnsolved) {
      setActiveProblem(nextUnsolved);
    }
  }, [activeProblem, nextUnsolved]);

  useEffect(() => {
    if (!running) {
      if (intervalRef.current) clearInterval(intervalRef.current);
      return;
    }
    intervalRef.current = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
      setElapsedSinceLog((e) => e + 1);
    }, 1000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [running]);

  function selectNextUp() {
    setRunning(false);
    setMode("next");
    setSecondsLeft(DEFAULT_SECONDS);
    setElapsedSinceLog(0);
    setRevealHint(false);
    setActiveProblem(nextUnsolved);
  }

  function selectRandomSolved() {
    const solved = problems.filter((p) => progressMap.get(p.id)?.solved);
    if (solved.length === 0) return;
    const pick = solved[Math.floor(Math.random() * solved.length)];
    setRunning(false);
    setMode("random");
    setSecondsLeft(DEFAULT_SECONDS);
    setElapsedSinceLog(0);
    setRevealHint(false);
    setActiveProblem(pick);
  }

  async function handleLogTime() {
    if (!activeProblem || elapsedSinceLog <= 0) return;
    const delta = elapsedSinceLog;
    setElapsedSinceLog(0);
    await onLogTime(activeProblem.id, delta);
    setLogStatus(`Logged ${formatDuration(delta)} to #${activeProblem.id}`);
    setTimeout(() => setLogStatus(null), 2500);
  }

  if (!activeProblem) {
    return (
      <div className="liquid-content-card rounded-[28px] p-8 text-center text-sm text-[#CBD5E1]">
        No problems loaded yet.
      </div>
    );
  }

  const prog = progressMap.get(activeProblem.id);
  const prereq = getPrerequisiteState(activeProblem, progressMap);
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  const progressRatio = secondsLeft / DEFAULT_SECONDS;
  const dashOffset = circumference * (1 - progressRatio);
  const hasSolved = problems.some((p) => progressMap.get(p.id)?.solved);

  return (
    <div className="space-y-5">
      {/* Liquid Segmented Control */}
      <div className="relative grid grid-cols-2 rounded-full bg-[#0C0F1A] p-1 border border-white/10 max-w-md">
        <div
          className={`absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-full bg-[#38BDF8]/20 border border-[#38BDF8]/55 shadow-[0_0_14px_rgba(56,189,248,0.25)] transition-transform duration-300 ease-out ${
            mode === "random" ? "translate-x-[calc(100%+4px)]" : "translate-x-0"
          }`}
        />
        <button
          type="button"
          onClick={selectNextUp}
          className={`relative z-10 rounded-full py-2 text-xs font-semibold transition cursor-pointer ${
            mode === "next" ? "text-white" : "text-[#94A3B8]"
          }`}
        >
          Next Unsolved
        </button>
        <button
          type="button"
          disabled={!hasSolved}
          onClick={selectRandomSolved}
          className={`relative z-10 rounded-full py-2 text-xs font-semibold transition disabled:opacity-40 cursor-pointer ${
            mode === "random" ? "text-white" : "text-[#94A3B8]"
          }`}
        >
          Random Solved
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        {/* Problem Card */}
        <div className="lg:col-span-3 liquid-content-card rounded-[28px] p-6 space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#38BDF8]/15 border border-[#38BDF8]/40 px-2.5 py-0.5 text-[11px] font-bold text-[#38BDF8]">
              #{activeProblem.id}
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                activeProblem.difficulty === "Easy"
                  ? "text-emerald-300 bg-emerald-500/15 border-emerald-400/40"
                  : activeProblem.difficulty === "Hard"
                    ? "text-rose-300 bg-rose-500/15 border-rose-400/40"
                    : "text-amber-300 bg-amber-500/15 border-amber-400/40"
              }`}
            >
              {activeProblem.difficulty}
            </span>
            <span className="text-xs text-[#CBD5E1]">
              {activeProblem.phase_tab} • {activeProblem.sub_pattern}
            </span>
          </div>

          <h2 className="font-display text-2xl font-bold tracking-tight text-[#F8FAFC]">
            {activeProblem.title}
          </h2>

          {prereq.status === "locked" && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[18px] border border-amber-400/35 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <Lock className="h-3.5 w-3.5" />
                Missing prerequisite: {activeProblem.readiness}
              </span>
              <div className="flex gap-2">
                {prereq.missingIds.map((pid) => (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => {
                      const found = problems.find((p) => p.id === pid);
                      if (found) setActiveProblem(found);
                      else onJumpToProblem(pid);
                    }}
                    className="rounded-full bg-[#0C0F1A] border border-amber-400/40 px-3 py-0.5 font-semibold cursor-pointer"
                  >
                    Practice #{pid} first
                  </button>
                ))}
              </div>
            </div>
          )}

          <p className="text-sm text-[#CBD5E1] leading-relaxed">
            {activeProblem.how_related}
          </p>

          <div className="rounded-[18px] border border-white/10 bg-[#0C0F1A] p-4">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">
                Algorithm Hint
              </span>
              <button
                type="button"
                onClick={() => setRevealHint(!revealHint)}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#38BDF8] hover:text-white cursor-pointer"
              >
                {revealHint ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5" /> Hide
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" /> Reveal
                  </>
                )}
              </button>
            </div>
            <p
              className={`text-sm ${
                revealHint
                  ? "font-semibold text-emerald-300"
                  : "text-[#8492A6]"
              }`}
            >
              {revealHint
                ? activeProblem.underlying_algo || "None"
                : "Attempt blind for 15–25 minutes before revealing."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <a
              href={activeProblem.practice_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#10131B] hover:bg-white/10 px-4 py-2.5 text-xs font-semibold text-[#F5F7FA] transition"
            >
              Open {activeProblem.platform}
              <ExternalLink className="h-3.5 w-3.5" />
            </a>

            <button
              type="button"
              onClick={() => onToggleAttempted(activeProblem)}
              className={`rounded-full border px-4 py-2.5 text-xs font-semibold transition cursor-pointer ${
                prog?.attempted
                  ? "border-amber-400/50 bg-amber-500/15 text-amber-200"
                  : "border-white/15 bg-white/10 text-[#F8FAFC] hover:bg-white/15"
              }`}
            >
              {prog?.attempted ? "Attempted ✓" : "Attempted"}
            </button>

            <button
              type="button"
              onClick={async () => {
                if (elapsedSinceLog > 0) await handleLogTime();
                onToggleSolved(activeProblem);
              }}
              className={`rounded-full border px-4 py-2.5 text-xs font-semibold transition cursor-pointer ${
                prog?.solved
                  ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                  : "border-white/15 bg-white/10 text-[#F8FAFC] hover:bg-white/15"
              }`}
            >
              {prog?.solved ? "Solved ✓" : "Mark Solved"}
            </button>

            <button
              type="button"
              onClick={() => onOpenDrawer(activeProblem)}
              className="rounded-full border border-white/15 px-4 py-2.5 text-xs font-semibold text-[#CBD5E1] hover:text-white transition cursor-pointer"
            >
              Notes &amp; Code
            </button>
          </div>
        </div>

        {/* Flat Timer Card + ONE prominent glass Start/Pause button */}
        <div className="lg:col-span-2 liquid-content-card rounded-[28px] p-6 flex flex-col items-center justify-between space-y-6">
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#94A3B8]">
            Blind Attempt Timer
          </span>

          <div className="relative flex h-[214px] w-[214px] items-center justify-center rounded-full border border-white/10 bg-[#10131B]">
            <svg width="214" height="214" className="-rotate-90">
              <defs>
                <linearGradient id="liquidRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#38BDF8" />
                  <stop offset="100%" stopColor="#10B981" />
                </linearGradient>
              </defs>
              <circle
                cx="107"
                cy="107"
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.1)"
                strokeWidth="9"
              />
              <circle
                cx="107"
                cy="107"
                r={radius}
                fill="none"
                stroke="url(#liquidRingGrad)"
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-[stroke-dashoffset] duration-700 ease-linear"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-4xl font-bold tracking-tight text-[#F8FAFC]">
                {mm}:{ss}
              </span>
              <span className="mt-1 text-[10px] font-bold uppercase tracking-widest text-[#94A3B8]">
                Logged {formatDuration((prog?.time_spent_sec ?? 0) + elapsedSinceLog)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setSecondsLeft(DEFAULT_SECONDS);
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#10131B] hover:bg-white/10 px-4 py-2.5 text-xs font-semibold text-[#F8FAFC] active:scale-95 transition cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>

            <button
              type="button"
              onClick={() => setRunning(!running)}
              className="rounded-full active:scale-95 transition cursor-pointer"
            >
              <LiquidGlass
                radius={999}
                tint={0.22}
                scale={22}
                bevelDepth={10}
                className="border border-[#38BDF8]/65 bg-[#38BDF8]/25"
                contentClassName="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-bold text-[#F5F7FA]"
              >
                {running ? (
                  <>
                    <Pause className="h-4 w-4" /> Pause
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" /> Start 25m
                  </>
                )}
              </LiquidGlass>
            </button>

            <button
              type="button"
              disabled={elapsedSinceLog === 0}
              onClick={handleLogTime}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#10131B] hover:bg-white/10 disabled:opacity-35 px-4 py-2.5 text-xs font-semibold text-[#F8FAFC] active:scale-95 transition cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              Save
            </button>
          </div>

          {logStatus && (
            <p className="text-xs font-medium text-emerald-400">{logStatus}</p>
          )}
        </div>
      </div>
    </div>
  );
}
