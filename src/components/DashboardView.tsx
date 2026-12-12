"use client";

import { useMemo, useState } from "react";
import { PHASE_TABS, Problem, StudySession, UserProgress } from "@/lib/types";
import {
  computeStreaks,
  exportBackupJson,
  exportBackupXlsx,
  isDueForRevision,
  todayDateString,
} from "@/lib/dsa-utils";
import { Download, Flame, Target, FileSpreadsheet, FileJson } from "lucide-react";

interface DashboardViewProps {
  problems: Problem[];
  progressMap: Map<number, UserProgress>;
  sessions: StudySession[];
  dailyGoal: number;
  onUpdateDailyGoal: (goal: number) => Promise<void>;
}

export function DashboardView({
  problems,
  progressMap,
  sessions,
  dailyGoal,
  onUpdateDailyGoal,
}: DashboardViewProps) {
  const [goalInput, setGoalInput] = useState(String(dailyGoal));

  const stats = useMemo(() => {
    const total = problems.length;
    const striverTotal = problems.filter((p) =>
      p.source.toLowerCase().includes("striver")
    ).length;
    const relatedTotal = total - striverTotal;

    let attempted = 0;
    let solved = 0;
    let due = 0;
    for (const p of problems) {
      const prog = progressMap.get(p.id);
      if (prog?.attempted) attempted++;
      if (prog?.solved) solved++;
      if (isDueForRevision(prog)) due++;
    }
    const pct = total > 0 ? Math.round((solved / total) * 100) : 0;

    const byPhase = PHASE_TABS.map((tab) => {
      const list = problems.filter((p) => p.phase_tab === tab);
      const countDiff = (d: "Easy" | "Medium" | "Hard") => {
        const sub = list.filter((p) => p.difficulty === d);
        const done = sub.filter((p) => progressMap.get(p.id)?.solved).length;
        return { total: sub.length, solved: done };
      };
      const phaseSolved = list.filter((p) => progressMap.get(p.id)?.solved).length;
      const phaseAttempted = list.filter(
        (p) => progressMap.get(p.id)?.attempted
      ).length;
      return {
        tab,
        total: list.length,
        solved: phaseSolved,
        attempted: phaseAttempted,
        easy: countDiff("Easy"),
        medium: countDiff("Medium"),
        hard: countDiff("Hard"),
      };
    });

    return { total, striverTotal, relatedTotal, attempted, solved, due, pct, byPhase };
  }, [problems, progressMap]);

  const todayStr = todayDateString();
  const todaySolved =
    sessions.find((s) => s.session_date === todayStr)?.problems_solved ?? 0;
  const { currentStreak, longestStreak } = useMemo(
    () => computeStreaks(sessions),
    [sessions]
  );

  // Build 18-week (126-day) activity heatmap grid
  const heatmapDays = useMemo(() => {
    const sessionMap = new Map<string, number>();
    for (const s of sessions) {
      sessionMap.set(s.session_date, s.problems_solved + s.problems_attempted);
    }
    const days: { date: string; count: number }[] = [];
    const today = new Date();
    for (let i = 125; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      days.push({ date: key, count: sessionMap.get(key) ?? 0 });
    }
    return days;
  }, [sessions]);

  return (
    <div className="space-y-6">
      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <KpiCard label="Total Problems" value={String(stats.total)} sub="208 LC + 6 GFG" />
        <KpiCard label="Striver Refreshers" value={String(stats.striverTotal)} sub="Core A2Z Anchors" />
        <KpiCard label="Related LeetCode" value={String(stats.relatedTotal)} sub="Twists & Patterns" />
        <KpiCard label="Attempted" value={String(stats.attempted)} sub="Marked ✓" accent="sky" />
        <KpiCard label="Solved" value={`${stats.solved} (${stats.pct}%)`} sub={`${stats.total - stats.solved} remaining`} accent="emerald" />
        <KpiCard label="Due for Revision" value={String(stats.due)} sub="Spaced Repetition" accent={stats.due > 0 ? "amber" : "default"} />
      </div>

      {/* Daily Goal + Streak + Export */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
              <Target className="h-4 w-4 text-emerald-400" />
              Daily Target
            </span>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min={1}
                max={50}
                value={goalInput}
                onChange={(e) => setGoalInput(e.target.value)}
                onBlur={() => {
                  const n = Math.max(1, Math.min(50, Number(goalInput) || 3));
                  setGoalInput(String(n));
                  if (n !== dailyGoal) onUpdateDailyGoal(n);
                }}
                className="w-14 rounded-md border border-zinc-800 bg-zinc-950 px-2 py-1 text-center text-xs text-zinc-100"
              />
              <span className="text-xs text-zinc-500">/day</span>
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-bold text-zinc-100">
              {todaySolved} / {dailyGoal}
            </span>
            <span className="text-xs text-zinc-400">solved today</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
            <div
              className="h-full bg-emerald-500 transition-all"
              style={{
                width: `${Math.min(100, Math.round((todaySolved / Math.max(1, dailyGoal)) * 100))}%`,
              }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5 flex items-center justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2">
              <Flame className="h-4 w-4 text-amber-400" />
              Consistency Streak
            </div>
            <div className="text-3xl font-bold text-zinc-100">
              {currentStreak} <span className="text-sm font-normal text-zinc-400">days</span>
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-zinc-500">Longest Streak</div>
            <div className="text-lg font-semibold text-zinc-200">
              {longestStreak} days
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5 flex flex-col justify-between">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-3">
            <Download className="h-4 w-4 text-zinc-400" />
            Backup Progress
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => exportBackupXlsx(problems, progressMap)}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 hover:border-zinc-700 py-2 text-xs font-medium text-zinc-200 transition cursor-pointer"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-400" />
              Export .xlsx
            </button>
            <button
              type="button"
              onClick={() => exportBackupJson(problems, progressMap, sessions)}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 hover:border-zinc-700 py-2 text-xs font-medium text-zinc-200 transition cursor-pointer"
            >
              <FileJson className="h-3.5 w-3.5 text-sky-400" />
              Export .json
            </button>
          </div>
        </div>
      </div>

      {/* Activity Heatmap */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Activity Heatmap (Last 18 Weeks)
          </h3>
          <div className="flex items-center gap-1.5 text-[11px] text-zinc-500">
            <span>Less</span>
            <span className="h-3 w-3 rounded-xs bg-zinc-800" />
            <span className="h-3 w-3 rounded-xs bg-emerald-900" />
            <span className="h-3 w-3 rounded-xs bg-emerald-700" />
            <span className="h-3 w-3 rounded-xs bg-emerald-500" />
            <span>More</span>
          </div>
        </div>
        <div className="grid grid-flow-col grid-rows-7 gap-1 overflow-x-auto pb-1">
          {heatmapDays.map((d) => {
            const bg =
              d.count === 0
                ? "bg-zinc-800/80"
                : d.count === 1
                  ? "bg-emerald-900"
                  : d.count <= 3
                    ? "bg-emerald-700"
                    : "bg-emerald-500";
            return (
              <div
                key={d.date}
                title={`${d.date}: ${d.count} actions`}
                className={`h-3.5 w-3.5 rounded-xs ${bg}`}
              />
            );
          })}
        </div>
      </div>

      {/* Per-Topic Breakdown Table */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-zinc-800">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Progress by Topic &amp; Difficulty
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-zinc-800 bg-zinc-950/60 text-zinc-400">
              <tr>
                <th className="px-4 py-2.5 font-medium">Topic Tab</th>
                <th className="px-4 py-2.5 font-medium">Solved</th>
                <th className="px-4 py-2.5 font-medium">Easy</th>
                <th className="px-4 py-2.5 font-medium">Medium</th>
                <th className="px-4 py-2.5 font-medium">Hard</th>
                <th className="px-4 py-2.5 font-medium w-48">Progress</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {stats.byPhase.map((row) => {
                const pct =
                  row.total > 0 ? Math.round((row.solved / row.total) * 100) : 0;
                return (
                  <tr key={row.tab} className="hover:bg-zinc-900/60">
                    <td className="px-4 py-3 font-medium text-zinc-200">
                      {row.tab}
                    </td>
                    <td className="px-4 py-3 text-zinc-300">
                      {row.solved} / {row.total}
                    </td>
                    <td className="px-4 py-3 text-emerald-400">
                      {row.easy.solved}/{row.easy.total}
                    </td>
                    <td className="px-4 py-3 text-amber-400">
                      {row.medium.solved}/{row.medium.total}
                    </td>
                    <td className="px-4 py-3 text-rose-400">
                      {row.hard.solved}/{row.hard.total}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-800">
                          <div
                            className="h-full bg-emerald-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="w-9 text-right text-zinc-400">
                          {pct}%
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  sub,
  accent = "default",
}: {
  label: string;
  value: string;
  sub: string;
  accent?: "default" | "emerald" | "sky" | "amber";
}) {
  const valueColor =
    accent === "emerald"
      ? "text-emerald-400"
      : accent === "sky"
        ? "text-sky-400"
        : accent === "amber"
          ? "text-amber-400"
          : "text-zinc-100";

  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
      <div className="text-[11px] font-medium text-zinc-400">{label}</div>
      <div className={`mt-1 text-xl font-bold ${valueColor}`}>{value}</div>
      <div className="mt-0.5 text-[11px] text-zinc-500">{sub}</div>
    </div>
  );
}
