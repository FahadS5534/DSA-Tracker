"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Problem, UserProgress } from "@/lib/types";
import { formatDuration, getPrerequisiteState } from "@/lib/dsa-utils";
import {
  Play,
  Pause,
  RotateCcw,
  Eye,
  EyeOff,
  ExternalLink,
  Shuffle,
  CheckCircle2,
  Circle,
  FileText,
  Lock,
  Timer,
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
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-8 text-center text-sm text-zinc-400">
        No problems loaded yet.
      </div>
    );
  }

  const prog = progressMap.get(activeProblem.id);
  const prereq = getPrerequisiteState(activeProblem, progressMap);
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      {/* Main Problem Card */}
      <div className="lg:col-span-2 rounded-xl border border-zinc-800 bg-zinc-900/50 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300">
              {prog?.solved ? "Refresher Mode" : "Next Up in Solve Order"}
            </span>
            <span className="text-xs text-zinc-400">
              {activeProblem.phase_tab} • {activeProblem.sub_pattern}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={selectNextUp}
              className="rounded-lg border border-zinc-800 bg-zinc-950 hover:border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-300 transition cursor-pointer"
            >
              Next Unsolved
            </button>
            <button
              type="button"
              onClick={selectRandomSolved}
              disabled={
                problems.filter((p) => progressMap.get(p.id)?.solved).length === 0
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 hover:border-zinc-700 disabled:opacity-40 px-3 py-1.5 text-xs font-medium text-zinc-300 transition cursor-pointer"
            >
              <Shuffle className="h-3.5 w-3.5" />
              Random Solved Refresher
            </button>
          </div>
        </div>

        <div>
          <div className="flex items-center gap-2.5 mb-2">
            <span className="font-mono text-sm font-bold text-zinc-400">
              #{activeProblem.id}
            </span>
            <span
              className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                activeProblem.difficulty === "Easy"
                  ? "bg-emerald-500/15 text-emerald-300"
                  : activeProblem.difficulty === "Medium"
                    ? "bg-amber-500/15 text-amber-300"
                    : "bg-rose-500/15 text-rose-300"
              }`}
            >
              {activeProblem.difficulty}
            </span>
            <span className="rounded-md bg-zinc-800 px-2 py-0.5 text-xs text-zinc-300">
              {activeProblem.source}
            </span>
          </div>
          <h2 className="text-xl font-semibold text-zinc-100">
            {activeProblem.title}
          </h2>
        </div>

        {prereq.status === "locked" && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
            <span className="inline-flex items-center gap-1.5">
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
                  className="rounded bg-amber-500/20 hover:bg-amber-500/30 px-2 py-0.5 font-medium cursor-pointer"
                >
                  Practice #{pid} first
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1">
            How It Is Related
          </div>
          <p className="text-sm text-zinc-300 leading-relaxed">
            {activeProblem.how_related}
          </p>
        </div>

        {/* Blind Hint Box */}
        <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Underlying Algorithm Hint
            </span>
            <button
              type="button"
              onClick={() => setRevealHint(!revealHint)}
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300 cursor-pointer"
            >
              {revealHint ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" /> Hide Hint
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" /> Reveal Hint
                </>
              )}
            </button>
          </div>
          {revealHint ? (
            <p className="text-sm font-medium text-emerald-300">
              {activeProblem.underlying_algo || "None"}
            </p>
          ) : (
            <p className="text-xs text-zinc-500">
              Attempt blind for 15–25 minutes before revealing the algorithm pattern.
            </p>
          )}
        </div>

        {/* Action Row */}
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <a
            href={activeProblem.practice_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 px-4 py-2 text-xs font-semibold text-zinc-950 transition"
          >
            Solve on {activeProblem.platform}
            <ExternalLink className="h-3.5 w-3.5" />
          </a>

          <button
            type="button"
            onClick={() => onToggleAttempted(activeProblem)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium transition cursor-pointer ${
              prog?.attempted
                ? "border-sky-500/40 bg-sky-500/15 text-sky-300"
                : "border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700"
            }`}
          >
            {prog?.attempted ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <Circle className="h-3.5 w-3.5" />
            )}
            Attempted
          </button>

          <button
            type="button"
            onClick={async () => {
              if (elapsedSinceLog > 0) await handleLogTime();
              onToggleSolved(activeProblem);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium transition cursor-pointer ${
              prog?.solved
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                : "border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700"
            }`}
          >
            {prog?.solved ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <Circle className="h-3.5 w-3.5" />
            )}
            Mark Solved
          </button>

          <button
            type="button"
            onClick={() => onOpenDrawer(activeProblem)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 hover:border-zinc-700 px-3.5 py-2 text-xs font-medium text-zinc-300 transition cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5" />
            Mistake Log &amp; Code
          </button>
        </div>
      </div>

      {/* 25-Minute Blind Attempt Timer */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-6 flex flex-col justify-between space-y-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-3">
            <Timer className="h-4 w-4 text-emerald-400" />
            Blind Attempt Timer
          </div>
          <div className="rounded-xl border border-zinc-800 bg-zinc-950 py-8 text-center">
            <div className="font-mono text-5xl font-bold tracking-tight text-zinc-100">
              {mm}:{ss}
            </div>
            <div className="mt-2 text-xs text-zinc-500">
              Total logged on #{activeProblem.id}:{" "}
              <span className="text-zinc-300 font-medium">
                {formatDuration((prog?.time_spent_sec ?? 0) + elapsedSinceLog)}
              </span>
            </div>
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setRunning(!running)}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-semibold transition cursor-pointer ${
                running
                  ? "bg-amber-500 hover:bg-amber-400 text-zinc-950"
                  : "bg-emerald-500 hover:bg-emerald-400 text-zinc-950"
              }`}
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
            </button>
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setSecondsLeft(DEFAULT_SECONDS);
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 hover:border-zinc-700 py-2.5 text-xs font-medium text-zinc-300 transition cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </button>
          </div>

          <button
            type="button"
            disabled={elapsedSinceLog === 0}
            onClick={handleLogTime}
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 hover:border-zinc-700 disabled:opacity-40 py-2 text-xs font-medium text-zinc-300 transition cursor-pointer"
          >
            Save Session Time ({formatDuration(elapsedSinceLog)})
          </button>

          {logStatus && (
            <p className="text-center text-xs text-emerald-400">{logStatus}</p>
          )}
        </div>
      </div>
    </div>
  );
}
