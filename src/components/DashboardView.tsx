"use client";

import { useEffect, useMemo, useState } from "react";
import { PHASE_TABS, Problem, StudySession, UserProgress } from "@/lib/types";
import {
  computeStreaks,
  exportBackupJson,
  exportBackupXlsx,
  isDueForRevision,
  todayDateString,
} from "@/lib/dsa-utils";
import { Flame, FileSpreadsheet, FileJson } from "lucide-react";

interface DashboardViewProps {
  problems: Problem[];
  progressMap: Map<number, UserProgress>;
  sessions: StudySession[];
  dailyGoal: number;
  userEmail?: string | null;
  onUpdateDailyGoal: (goal: number) => Promise<void>;
}

export function DashboardView({
  problems,
  progressMap,
  sessions,
  dailyGoal,
  userEmail,
  onUpdateDailyGoal,
}: DashboardViewProps) {
  const [goalInput, setGoalInput] = useState(String(dailyGoal));
  const [reducedGlass, setReducedGlass] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("dsa_reduced_glass") === "true";
    setReducedGlass(saved);
    document.documentElement.dataset.reducedGlass = saved ? "true" : "false";
  }, []);

  function toggleReducedGlass(next: boolean) {
    setReducedGlass(next);
    localStorage.setItem("dsa_reduced_glass", String(next));
    document.documentElement.dataset.reducedGlass = next ? "true" : "false";
  }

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
      return {
        tab,
        total: list.length,
        solved: phaseSolved,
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

  const initial = userEmail?.trim() ? userEmail.trim()[0].toUpperCase() : "D";

  return (
    <div className="space-y-5">
      {/* Header Card */}
      <div className="liquid-content-card rounded-[28px] p-6 space-y-5">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#38BDF8] font-display text-2xl font-bold text-slate-950">
            {initial}
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-xl font-bold tracking-tight text-[#F8FAFC]">
              Your Progress
            </h2>
            <p className="truncate text-xs text-[#CBD5E1]">
              {userEmail || "Striver A2Z + Exhaustive Related LeetCode"}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <StatTile label="Solved" value={String(stats.solved)} accent="emerald" />
          <StatTile label="Attempted" value={String(stats.attempted)} accent="amber" />
          <StatTile
            label="Due"
            value={String(stats.due)}
            accent={stats.due > 0 ? "rose" : "default"}
          />
        </div>
      </div>

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatTile label="Total" value={String(stats.total)} sub="208 LC + 6 GFG" />
        <StatTile
          label="Completion"
          value={`${stats.pct}%`}
          sub={`${stats.total - stats.solved} left`}
          accent="emerald"
        />
        <StatTile label="Striver A2Z" value={String(stats.striverTotal)} sub="Core Anchors" />
        <StatTile label="Related LC" value={String(stats.relatedTotal)} sub="Twists & Patterns" />
        <StatTile label="Attempted" value={String(stats.attempted)} sub="In Progress" accent="amber" />
        <StatTile
          label="Due Review"
          value={String(stats.due)}
          sub="Spaced Rep"
          accent={stats.due > 0 ? "rose" : "default"}
        />
      </div>

      {/* Daily Goal & Streak + Export */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2 liquid-content-card rounded-[26px] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">
              Daily Target &amp; Streak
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
                className="w-14 rounded-full border border-white/15 bg-[#0C0F1A] px-2 py-1 text-center text-xs text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none"
              />
              <span className="text-xs text-[#8492A6]">/day</span>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="font-display text-lg font-bold text-[#F8FAFC]">
              {todaySolved} / {dailyGoal} solved today
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#F8FAFC]">
              <Flame className="h-4 w-4 text-[#38BDF8]" />
              {currentStreak}d (best {longestStreak}d)
            </span>
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-[#10131B] border border-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] to-[#10B981] transition-all duration-500"
              style={{
                width: `${Math.min(100, Math.round((todaySolved / Math.max(1, dailyGoal)) * 100))}%`,
              }}
            />
          </div>
        </div>

        <div className="liquid-content-card rounded-[26px] p-5 flex flex-col justify-between space-y-3">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">
            Backup Progress
          </span>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => exportBackupXlsx(problems, progressMap)}
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/10 hover:bg-white/15 py-2.5 text-xs font-semibold text-[#F8FAFC] transition cursor-pointer"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-400" />
              Export .xlsx
            </button>
            <button
              type="button"
              onClick={() => exportBackupJson(problems, progressMap, sessions)}
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/10 hover:bg-white/15 py-2.5 text-xs font-semibold text-[#F8FAFC] transition cursor-pointer"
            >
              <FileJson className="h-3.5 w-3.5 text-[#38BDF8]" />
              Export .json
            </button>
          </div>
        </div>
      </div>

      {/* Luminous Cyan Activity Heatmap */}
      <div className="liquid-content-card rounded-[26px] p-5">
        <div className="flex items-center justify-between mb-3.5">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">
            Activity Heatmap (Last 18 Weeks)
          </h3>
          <div className="flex items-center gap-1.5 text-[11px] text-[#8492A6]">
            <span>Less</span>
            <span className="h-3 w-3 rounded-[4px] bg-[#10131B]" />
            <span className="h-3 w-3 rounded-[4px] bg-[#38BDF8]/35" />
            <span className="h-3 w-3 rounded-[4px] bg-[#38BDF8]/70" />
            <span className="h-3 w-3 rounded-[4px] bg-[#38BDF8]" />
            <span>More</span>
          </div>
        </div>
        <div className="grid grid-flow-col grid-rows-7 gap-1 overflow-x-auto pb-1">
          {heatmapDays.map((d) => {
            const bg =
              d.count === 0
                ? "bg-[#10131B]"
                : d.count === 1
                  ? "bg-[#38BDF8]/35"
                  : d.count <= 3
                    ? "bg-[#38BDF8]/70"
                    : "bg-[#38BDF8]";
            return (
              <div
                key={d.date}
                title={`${d.date}: ${d.count} actions`}
                className={`h-3.5 w-3.5 rounded-[4px] ${bg}`}
              />
            );
          })}
        </div>
      </div>

      {/* Topic Progress */}
      <div className="liquid-content-card rounded-[26px] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/10">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">
            Topic &amp; Difficulty Progress
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 bg-[#0C0F1A]/60 text-[#94A3B8]">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Topic Tab</th>
                <th className="px-4 py-2.5 font-semibold">Solved</th>
                <th className="px-4 py-2.5 font-semibold">Easy</th>
                <th className="px-4 py-2.5 font-semibold">Medium</th>
                <th className="px-4 py-2.5 font-semibold">Hard</th>
                <th className="px-4 py-2.5 font-semibold w-48">Progress</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {stats.byPhase.map((row) => {
                const pct =
                  row.total > 0 ? Math.round((row.solved / row.total) * 100) : 0;
                return (
                  <tr key={row.tab} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-3 font-semibold text-[#F8FAFC]">
                      {row.tab}
                    </td>
                    <td className="px-4 py-3 text-[#CBD5E1]">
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
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#0C0F1A]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] to-[#10B981]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="w-9 text-right text-[#CBD5E1]">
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
      {/* Appearance: Reduced Glass */}
      <div className="liquid-content-card rounded-[26px] p-5 flex items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-[#F5F7FA]">Reduced glass</h3>
          <p className="text-xs text-[#94A3B8]">
            Use solid surfaces with no backdrop refraction or blur
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={reducedGlass}
          onClick={() => toggleReducedGlass(!reducedGlass)}
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition cursor-pointer ${
            reducedGlass
              ? "border-[#38BDF8] bg-[#38BDF8]"
              : "border-white/15 bg-[#10131B]"
          }`}
        >
          <span
            className={`inline-block h-5 w-5 rounded-full bg-white transition-transform ${
              reducedGlass ? "translate-x-6" : "translate-x-1"
            }`}
          />
        </button>
      </div>
    </div>
  );
}

function StatTile({
  label,
  value,
  sub,
  accent = "default",
}: {
  label: string;
  value: string;
  sub?: string;
  accent?: "default" | "emerald" | "amber" | "rose";
}) {
  const valueColor =
    accent === "emerald"
      ? "text-emerald-400"
      : accent === "amber"
        ? "text-amber-400"
        : accent === "rose"
          ? "text-rose-400"
          : "text-[#F8FAFC]";

  return (
    <div className="rounded-[22px] border border-white/10 bg-[#0C0F1A]/75 p-4">
      <div className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
        {label}
      </div>
      <div className={`mt-1 font-display text-2xl font-bold ${valueColor}`}>
        {value}
      </div>
      {sub && <div className="mt-0.5 text-[11px] text-[#8492A6]">{sub}</div>}
    </div>
  );
}
