"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import problemsFallback from "@/data/problems.json";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import {
  Confidence,
  PHASE_TABS,
  Problem,
  StudySession,
  UserProgress,
} from "@/lib/types";
import {
  addDaysIso,
  daysForConfidence,
  getPrerequisiteState,
  isDueForRevision,
  todayDateString,
} from "@/lib/dsa-utils";
import { AuthScreen } from "./AuthScreen";
import { ConfidenceModal } from "./ConfidenceModal";
import { ProblemDrawer } from "./ProblemDrawer";
import { FocusMode } from "./FocusMode";
import { DashboardView } from "./DashboardView";
import {
  Terminal,
  ListChecks,
  CalendarClock,
  Timer,
  BarChart3,
  LogOut,
  Search,
  ExternalLink,
  CheckCircle2,
  Circle,
  Lock,
  Unlock,
  FileText,
  AlertTriangle,
} from "lucide-react";

type NavTab = "tracker" | "revision" | "focus" | "dashboard";

export function TrackerApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [problems, setProblems] = useState<Problem[]>(
    problemsFallback as Problem[]
  );
  const [progressMap, setProgressMap] = useState<Map<number, UserProgress>>(
    new Map()
  );
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [dailyGoal, setDailyGoal] = useState<number>(3);
  const [loadingData, setLoadingData] = useState(true);
  const [dbSetupError, setDbSetupError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>("tracker");
  const [search, setSearch] = useState("");
  const [phaseFilter, setPhaseFilter] = useState<string>("All");
  const [subPatternFilter, setSubPatternFilter] = useState<string>("All");
  const [diffFilter, setDiffFilter] = useState<string>("All");
  const [sourceFilter, setSourceFilter] = useState<string>("All");
  const [readinessFilter, setReadinessFilter] = useState<string>("All");
  const [statusFilter, setStatusFilter] = useState<string>("All");

  const [drawerProblemId, setDrawerProblemId] = useState<number | null>(null);
  const [confidenceTarget, setConfidenceTarget] = useState<Problem | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setAuthChecked(true);
      setLoadingData(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
      setAuthChecked(true);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const loadData = useCallback(async (uid: string) => {
    setLoadingData(true);
    setDbSetupError(null);
    try {
      const [probRes, progRes, sessRes, setRes] = await Promise.all([
        supabase.from("problems").select("*").order("id", { ascending: true }),
        supabase.from("user_progress").select("*").eq("user_id", uid),
        supabase
          .from("study_sessions")
          .select("*")
          .eq("user_id", uid)
          .order("session_date", { ascending: false }),
        supabase
          .from("user_settings")
          .select("*")
          .eq("user_id", uid)
          .maybeSingle(),
      ]);

      if (probRes.error) {
        setDbSetupError(probRes.error.message);
      } else if (probRes.data && probRes.data.length > 0) {
        setProblems(probRes.data as Problem[]);
      }

      if (!progRes.error && progRes.data) {
        const map = new Map<number, UserProgress>();
        for (const row of progRes.data as UserProgress[]) {
          map.set(row.problem_id, row);
        }
        setProgressMap(map);
      }

      if (!sessRes.error && sessRes.data) {
        setSessions(sessRes.data as StudySession[]);
      }

      if (!setRes.error && setRes.data?.daily_goal) {
        setDailyGoal(setRes.data.daily_goal);
      }
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    loadData(user.id);

    const channel = supabase
      .channel(`dsa-sync-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "user_progress",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          if (payload.eventType === "DELETE") {
            const oldRow = payload.old as Partial<UserProgress>;
            if (oldRow.problem_id) {
              setProgressMap((prev) => {
                const next = new Map(prev);
                next.delete(oldRow.problem_id!);
                return next;
              });
            }
          } else if (payload.new) {
            const row = payload.new as UserProgress;
            setProgressMap((prev) => {
              const next = new Map(prev);
              next.set(row.problem_id, row);
              return next;
            });
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "study_sessions",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          if (payload.new) {
            const row = payload.new as StudySession;
            setSessions((prev) => {
              const filtered = prev.filter(
                (s) => s.session_date !== row.session_date
              );
              return [row, ...filtered].sort((a, b) =>
                b.session_date.localeCompare(a.session_date)
              );
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, loadData]);

  const bumpStudySession = useCallback(
    async (deltaSolved: number, deltaAttempted: number, deltaSec: number) => {
      if (!user) return;
      const today = todayDateString();
      const existing = sessions.find((s) => s.session_date === today);
      const nextRow: StudySession = {
        user_id: user.id,
        session_date: today,
        problems_solved: Math.max(
          0,
          (existing?.problems_solved ?? 0) + deltaSolved
        ),
        problems_attempted: Math.max(
          0,
          (existing?.problems_attempted ?? 0) + deltaAttempted
        ),
        time_spent_sec: Math.max(
          0,
          (existing?.time_spent_sec ?? 0) + deltaSec
        ),
      };

      setSessions((prev) => [
        nextRow,
        ...prev.filter((s) => s.session_date !== today),
      ]);

      await supabase
        .from("study_sessions")
        .upsert(nextRow, { onConflict: "user_id,session_date" });
    },
    [user, sessions]
  );

  const upsertProgress = useCallback(
    async (problemId: number, patch: Partial<UserProgress>) => {
      if (!user) return;
      const existing = progressMap.get(problemId);
      const merged: UserProgress = {
        user_id: user.id,
        problem_id: problemId,
        attempted: existing?.attempted ?? false,
        solved: existing?.solved ?? false,
        confidence: existing?.confidence ?? null,
        next_review_at: existing?.next_review_at ?? null,
        review_count: existing?.review_count ?? 0,
        time_spent_sec: existing?.time_spent_sec ?? 0,
        mistake_notes: existing?.mistake_notes ?? "",
        code_snippet: existing?.code_snippet ?? "",
        updated_at: new Date().toISOString(),
        ...patch,
      };

      setProgressMap((prev) => {
        const next = new Map(prev);
        next.set(problemId, merged);
        return next;
      });

      await supabase
        .from("user_progress")
        .upsert(merged, { onConflict: "user_id,problem_id" });
    },
    [user, progressMap]
  );

  const handleToggleAttempted = useCallback(
    async (problem: Problem) => {
      const cur = progressMap.get(problem.id);
      const nextAttempted = !cur?.attempted;
      await upsertProgress(problem.id, { attempted: nextAttempted });
      if (nextAttempted) {
        await bumpStudySession(0, 1, 0);
      }
    },
    [progressMap, upsertProgress, bumpStudySession]
  );

  const handleToggleSolved = useCallback(
    async (problem: Problem) => {
      const cur = progressMap.get(problem.id);
      if (cur?.solved) {
        await upsertProgress(problem.id, {
          solved: false,
          confidence: null,
          next_review_at: null,
        });
      } else {
        setConfidenceTarget(problem);
      }
    },
    [progressMap, upsertProgress]
  );

  const handleSelectConfidence = useCallback(
    async (confidence: Confidence) => {
      if (!confidenceTarget) return;
      const problem = confidenceTarget;
      const cur = progressMap.get(problem.id);
      const wasSolved = Boolean(cur?.solved);
      const days = daysForConfidence(confidence);
      setConfidenceTarget(null);

      await upsertProgress(problem.id, {
        attempted: true,
        solved: true,
        confidence,
        next_review_at: addDaysIso(days),
        review_count: (cur?.review_count ?? 0) + 1,
      });

      if (!wasSolved) {
        await bumpStudySession(1, cur?.attempted ? 0 : 1, 0);
      }
    },
    [confidenceTarget, progressMap, upsertProgress, bumpStudySession]
  );

  const handleRateConfidence = useCallback(
    async (problem: Problem, confidence: Confidence) => {
      const cur = progressMap.get(problem.id);
      const days = daysForConfidence(confidence);
      await upsertProgress(problem.id, {
        attempted: true,
        solved: true,
        confidence,
        next_review_at: addDaysIso(days),
        review_count: (cur?.review_count ?? 0) + 1,
      });
    },
    [progressMap, upsertProgress]
  );

  const handleSaveNotes = useCallback(
    async (problemId: number, mistakeNotes: string, codeSnippet: string) => {
      await upsertProgress(problemId, {
        mistake_notes: mistakeNotes,
        code_snippet: codeSnippet,
      });
    },
    [upsertProgress]
  );

  const handleLogTime = useCallback(
    async (problemId: number, seconds: number) => {
      const cur = progressMap.get(problemId);
      await upsertProgress(problemId, {
        time_spent_sec: (cur?.time_spent_sec ?? 0) + seconds,
      });
      await bumpStudySession(0, 0, seconds);
    },
    [progressMap, upsertProgress, bumpStudySession]
  );

  const handleUpdateDailyGoal = useCallback(
    async (goal: number) => {
      if (!user) return;
      setDailyGoal(goal);
      await supabase
        .from("user_settings")
        .upsert(
          { user_id: user.id, daily_goal: goal },
          { onConflict: "user_id" }
        );
    },
    [user]
  );

  const handleJumpToProblem = useCallback((id: number) => {
    setActiveTab("tracker");
    setPhaseFilter("All");
    setSubPatternFilter("All");
    setDiffFilter("All");
    setSourceFilter("All");
    setReadinessFilter("All");
    setStatusFilter("All");
    setSearch("");
    setDrawerProblemId(id);
    setTimeout(() => {
      document
        .getElementById(`problem-row-${id}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 80);
  }, []);

  const subPatterns = useMemo(() => {
    const set = new Set<string>();
    for (const p of problems) {
      if (phaseFilter === "All" || p.phase_tab === phaseFilter) {
        set.add(p.sub_pattern);
      }
    }
    return Array.from(set);
  }, [problems, phaseFilter]);

  const dueProblems = useMemo(() => {
    return problems
      .filter((p) => isDueForRevision(progressMap.get(p.id)))
      .sort((a, b) => {
        const ta = new Date(
          progressMap.get(a.id)!.next_review_at!
        ).getTime();
        const tb = new Date(
          progressMap.get(b.id)!.next_review_at!
        ).getTime();
        return ta - tb;
      });
  }, [problems, progressMap]);

  const filteredProblems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return problems.filter((p) => {
      if (phaseFilter !== "All" && p.phase_tab !== phaseFilter) return false;
      if (subPatternFilter !== "All" && p.sub_pattern !== subPatternFilter)
        return false;
      if (diffFilter !== "All" && p.difficulty !== diffFilter) return false;
      if (sourceFilter !== "All") {
        const isStriver = p.source.toLowerCase().includes("striver");
        if (sourceFilter === "Striver A2Z" && !isStriver) return false;
        if (sourceFilter === "Related LC" && isStriver) return false;
      }

      const prog = progressMap.get(p.id);
      const prereq = getPrerequisiteState(p, progressMap);

      if (readinessFilter === "Ready Now") {
        if (prereq.status === "locked") return false;
      } else if (readinessFilter === "Prerequisite Locked") {
        if (prereq.status !== "locked") return false;
      }

      if (statusFilter === "Todo" && (prog?.attempted || prog?.solved))
        return false;
      if (statusFilter === "Attempted" && (!prog?.attempted || prog?.solved))
        return false;
      if (statusFilter === "Solved" && !prog?.solved) return false;
      if (statusFilter === "Due for Revision" && !isDueForRevision(prog))
        return false;

      if (q) {
        const hay = `${p.id} ${p.title} ${p.sub_pattern} ${p.underlying_algo}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [
    problems,
    progressMap,
    search,
    phaseFilter,
    subPatternFilter,
    diffFilter,
    sourceFilter,
    readinessFilter,
    statusFilter,
  ]);

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-950 text-xs text-zinc-500">
        Loading session...
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  const solvedCount = problems.filter(
    (p) => progressMap.get(p.id)?.solved
  ).length;
  const drawerProblem =
    drawerProblemId !== null
      ? problems.find((p) => p.id === drawerProblemId) ?? null
      : null;

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <Terminal className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-semibold text-zinc-100">
                DSA Practice Tracker
              </div>
              <div className="text-[11px] text-zinc-400">
                {solvedCount} / {problems.length || 214} solved • Live Sync
              </div>
            </div>
          </div>

          <nav className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900/70 p-1">
            <TabButton
              active={activeTab === "tracker"}
              onClick={() => setActiveTab("tracker")}
              icon={<ListChecks className="h-3.5 w-3.5" />}
              label="Tracker"
            />
            <TabButton
              active={activeTab === "revision"}
              onClick={() => setActiveTab("revision")}
              icon={<CalendarClock className="h-3.5 w-3.5" />}
              label="Due"
              badge={dueProblems.length}
            />
            <TabButton
              active={activeTab === "focus"}
              onClick={() => setActiveTab("focus")}
              icon={<Timer className="h-3.5 w-3.5" />}
              label="Focus"
            />
            <TabButton
              active={activeTab === "dashboard"}
              onClick={() => setActiveTab("dashboard")}
              icon={<BarChart3 className="h-3.5 w-3.5" />}
              label="Dashboard"
            />
          </nav>

          <div className="flex items-center gap-2.5">
            <span className="hidden sm:inline text-xs text-zinc-500">
              {user.email}
            </span>
            <button
              type="button"
              onClick={() => supabase.auth.signOut()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 hover:border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-300 transition cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6">
        {dbSetupError && !loadingData && (
          <div className="mb-6 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200 space-y-1.5">
            <div className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="h-4 w-4" />
              Supabase Sync Warning
            </div>
            <p className="text-amber-200/80">{dbSetupError}</p>
          </div>
        )}

        {activeTab === "tracker" && (
          <div className="space-y-4">
            {/* Phase Tabs */}
            <div className="flex flex-wrap items-center gap-1.5">
              {["All", ...PHASE_TABS].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setPhaseFilter(tab);
                    setSubPatternFilter("All");
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                    phaseFilter === tab
                      ? "bg-emerald-500 text-zinc-950 font-semibold"
                      : "border border-zinc-800 bg-zinc-900/60 text-zinc-300 hover:border-zinc-700"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            {/* Search & Filters */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
              <div className="relative lg:col-span-2">
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-zinc-500" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search #, title, LC #, or algorithm..."
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900 pl-8 pr-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500/60 focus:outline-none"
                />
              </div>

              <select
                value={subPatternFilter}
                onChange={(e) => setSubPatternFilter(e.target.value)}
                className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-xs text-zinc-200 focus:outline-none"
              >
                <option value="All">All Sub-Patterns</option>
                {subPatterns.map((sp) => (
                  <option key={sp} value={sp}>
                    {sp}
                  </option>
                ))}
              </select>

              <select
                value={diffFilter}
                onChange={(e) => setDiffFilter(e.target.value)}
                className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-xs text-zinc-200 focus:outline-none"
              >
                <option value="All">All Difficulties</option>
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
              </select>

              <select
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value)}
                className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-xs text-zinc-200 focus:outline-none"
              >
                <option value="All">All Sources</option>
                <option value="Striver A2Z">Striver A2Z</option>
                <option value="Related LC">Related LC</option>
              </select>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={readinessFilter}
                  onChange={(e) => setReadinessFilter(e.target.value)}
                  className="rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-2 text-xs text-zinc-200 focus:outline-none"
                >
                  <option value="All">Readiness</option>
                  <option value="Ready Now">Ready Now</option>
                  <option value="Prerequisite Locked">Prereq Locked</option>
                </select>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-2 text-xs text-zinc-200 focus:outline-none"
                >
                  <option value="All">Status</option>
                  <option value="Todo">Todo</option>
                  <option value="Attempted">Attempted</option>
                  <option value="Solved">Solved</option>
                  <option value="Due for Revision">Due</option>
                </select>
              </div>
            </div>

            <div className="text-xs text-zinc-500">
              Showing {filteredProblems.length} of {problems.length} problems
              (ordered by Solve Order #)
            </div>

            {/* Problem Table */}
            <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/40">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-zinc-800 bg-zinc-950/70 text-zinc-400">
                    <tr>
                      <th className="px-3 py-3 font-medium w-14">#</th>
                      <th className="px-3 py-3 font-medium">Problem &amp; Pattern</th>
                      <th className="px-3 py-3 font-medium w-24">Difficulty</th>
                      <th className="px-3 py-3 font-medium w-36">Readiness</th>
                      <th className="px-3 py-3 font-medium w-28">Practice</th>
                      <th className="px-3 py-3 font-medium text-center w-20">Attempted</th>
                      <th className="px-3 py-3 font-medium text-center w-20">Solved</th>
                      <th className="px-3 py-3 font-medium text-center w-16">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/70">
                    {filteredProblems.map((p) => {
                      const prog = progressMap.get(p.id);
                      const prereq = getPrerequisiteState(p, progressMap);
                      const due = isDueForRevision(prog);

                      return (
                        <tr
                          key={p.id}
                          id={`problem-row-${p.id}`}
                          className={`transition hover:bg-zinc-900/70 ${
                            prog?.solved ? "bg-emerald-950/10" : ""
                          }`}
                        >
                          <td className="px-3 py-3 font-mono font-semibold text-zinc-400">
                            {p.id}
                          </td>
                          <td className="px-3 py-3">
                            <button
                              type="button"
                              onClick={() => setDrawerProblemId(p.id)}
                              className="text-left font-medium text-zinc-100 hover:text-emerald-400 transition cursor-pointer"
                            >
                              {p.title}
                            </button>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-500">
                              <span>{p.sub_pattern}</span>
                              <span>•</span>
                              <span
                                className={
                                  p.source.toLowerCase().includes("striver")
                                    ? "text-sky-400/90"
                                    : "text-zinc-400"
                                }
                              >
                                {p.source}
                              </span>
                              {due && (
                                <span className="rounded bg-amber-500/15 px-1.5 py-0.2 text-[10px] font-medium text-amber-300">
                                  Due
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <span
                              className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-medium ${
                                p.difficulty === "Easy"
                                  ? "bg-emerald-500/15 text-emerald-300"
                                  : p.difficulty === "Medium"
                                    ? "bg-amber-500/15 text-amber-300"
                                    : "bg-rose-500/15 text-rose-300"
                              }`}
                            >
                              {p.difficulty}
                            </span>
                          </td>
                          <td className="px-3 py-3">
                            {prereq.status === "locked" ? (
                              <div className="flex flex-wrap gap-1">
                                {prereq.missingIds.map((pid) => (
                                  <button
                                    key={pid}
                                    type="button"
                                    onClick={() => handleJumpToProblem(pid)}
                                    title={`Jump to prerequisite #${pid}`}
                                    className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 px-2 py-0.5 text-[11px] font-medium text-amber-300 cursor-pointer"
                                  >
                                    <Lock className="h-3 w-3" />#{pid}
                                  </button>
                                ))}
                              </div>
                            ) : prereq.status === "unlocked" ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-300">
                                <Unlock className="h-3 w-3" />
                                Unlocked
                              </span>
                            ) : prereq.status === "concept_review" ? (
                              <span className="inline-block rounded-md bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-300">
                                Learn Algo
                              </span>
                            ) : (
                              <span className="text-[11px] text-zinc-500">
                                Ready
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3">
                            <a
                              href={p.practice_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-950 hover:border-zinc-700 px-2.5 py-1 text-[11px] font-medium text-zinc-200 transition"
                            >
                              {p.platform}
                              <ExternalLink className="h-3 w-3 text-zinc-400" />
                            </a>
                          </td>
                          <td className="px-3 py-3 text-center">
                            <button
                              type="button"
                              onClick={() => handleToggleAttempted(p)}
                              aria-label={`Toggle attempted for #${p.id}`}
                              className="inline-flex items-center justify-center rounded p-1 hover:bg-zinc-800 cursor-pointer"
                            >
                              {prog?.attempted ? (
                                <CheckCircle2 className="h-4 w-4 text-sky-400" />
                              ) : (
                                <Circle className="h-4 w-4 text-zinc-600" />
                              )}
                            </button>
                          </td>
                          <td className="px-3 py-3 text-center">
                            <button
                              type="button"
                              onClick={() => handleToggleSolved(p)}
                              aria-label={`Toggle solved for #${p.id}`}
                              className="inline-flex items-center justify-center rounded p-1 hover:bg-zinc-800 cursor-pointer"
                            >
                              {prog?.solved ? (
                                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                              ) : (
                                <Circle className="h-4 w-4 text-zinc-600" />
                              )}
                            </button>
                          </td>
                          <td className="px-3 py-3 text-center">
                            <button
                              type="button"
                              onClick={() => setDrawerProblemId(p.id)}
                              className={`inline-flex items-center justify-center rounded p-1 hover:bg-zinc-800 cursor-pointer ${
                                prog?.mistake_notes || prog?.code_snippet
                                  ? "text-emerald-400"
                                  : "text-zinc-500"
                              }`}
                            >
                              <FileText className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === "revision" && (
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-semibold text-zinc-100">
                Due for Revision ({dueProblems.length})
              </h2>
              <p className="text-xs text-zinc-400">
                Solved problems whose spaced-repetition interval has elapsed.
                Re-solve blind and re-rate your confidence.
              </p>
            </div>

            {dueProblems.length === 0 ? (
              <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-10 text-center text-sm text-zinc-400">
                You are all caught up! No overdue problems right now.
              </div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {dueProblems.map((p) => {
                  const prog = progressMap.get(p.id)!;
                  return (
                    <div
                      key={p.id}
                      className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs text-zinc-400">
                            #{p.id} • {p.phase_tab} •{" "}
                            <span className="text-amber-300">
                              Due{" "}
                              {new Date(
                                prog.next_review_at!
                              ).toLocaleDateString()}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setDrawerProblemId(p.id)}
                            className="mt-1 text-left text-sm font-semibold text-zinc-100 hover:text-emerald-400 cursor-pointer"
                          >
                            {p.title}
                          </button>
                        </div>
                        <a
                          href={p.practice_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="shrink-0 inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs text-zinc-200 hover:border-zinc-700"
                        >
                          {p.platform}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>

                      {prog.mistake_notes && (
                        <div className="rounded-md bg-zinc-950/80 px-3 py-2 text-xs text-zinc-300 border border-zinc-800/80">
                          <span className="text-zinc-500">Note: </span>
                          {prog.mistake_notes}
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-[11px] text-zinc-500">
                          Re-rate after review:
                        </span>
                        <div className="flex gap-1.5">
                          {(["struggled", "effort", "clean"] as Confidence[]).map(
                            (c) => (
                              <button
                                key={c}
                                type="button"
                                onClick={() => handleRateConfidence(p, c)}
                                className="rounded-md border border-zinc-800 bg-zinc-950 hover:border-emerald-500/50 px-2.5 py-1 text-[11px] font-medium text-zinc-200 cursor-pointer"
                              >
                                {c === "struggled"
                                  ? "Struggled (3d)"
                                  : c === "effort"
                                    ? "Effort (7d)"
                                    : "Clean (21d)"}
                              </button>
                            )
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === "focus" && (
          <FocusMode
            problems={problems}
            progressMap={progressMap}
            onToggleAttempted={handleToggleAttempted}
            onToggleSolved={handleToggleSolved}
            onLogTime={handleLogTime}
            onOpenDrawer={(p) => setDrawerProblemId(p.id)}
            onJumpToProblem={handleJumpToProblem}
          />
        )}

        {activeTab === "dashboard" && (
          <DashboardView
            problems={problems}
            progressMap={progressMap}
            sessions={sessions}
            dailyGoal={dailyGoal}
            onUpdateDailyGoal={handleUpdateDailyGoal}
          />
        )}
      </main>

      <ProblemDrawer
        problem={drawerProblem}
        progress={
          drawerProblem ? progressMap.get(drawerProblem.id) : undefined
        }
        progressMap={progressMap}
        onClose={() => setDrawerProblemId(null)}
        onJumpToProblem={handleJumpToProblem}
        onToggleAttempted={handleToggleAttempted}
        onToggleSolved={handleToggleSolved}
        onRateConfidence={handleRateConfidence}
        onSaveNotes={handleSaveNotes}
      />

      <ConfidenceModal
        problem={confidenceTarget}
        onSelect={handleSelectConfidence}
        onClose={() => setConfidenceTarget(null)}
      />
    </div>
  );
}

function TabButton({
  active,
  onClick,
  icon,
  label,
  badge,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  badge?: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
        active
          ? "bg-zinc-800 text-zinc-100"
          : "text-zinc-400 hover:text-zinc-200"
      }`}
    >
      {icon}
      <span>{label}</span>
      {badge !== undefined && badge > 0 && (
        <span className="rounded-full bg-amber-500/20 px-1.5 py-0.2 text-[10px] font-semibold text-amber-300">
          {badge}
        </span>
      )}
    </button>
  );
}
