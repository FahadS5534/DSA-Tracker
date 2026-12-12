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
import { LiquidGlass } from "./ui/liquid-glass";
import {
  ListChecks,
  CalendarClock,
  Play,
  User as UserIcon,
  LogOut,
  Search,
  ExternalLink,
  Check,
  RefreshCw,
  AlertTriangle,
  Verified,
  X,
} from "lucide-react";

type NavTab = "tracker" | "revision" | "focus" | "dashboard";

const NAV_TABS: { id: NavTab; label: string }[] = [
  { id: "tracker", label: "Tracker" },
  { id: "revision", label: "Due" },
  { id: "focus", label: "Focus" },
  { id: "dashboard", label: "Dashboard" },
];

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
  const [refreshSpin, setRefreshSpin] = useState(false);

  const [activeTab, setActiveTab] = useState<NavTab>("tracker");
  const [search, setSearch] = useState("");
  const [phaseFilter, setPhaseFilter] = useState<string>("All");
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
    diffFilter,
    sourceFilter,
    readinessFilter,
    statusFilter,
  ]);

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center text-xs text-[#6B6B73]">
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
  const nextUnsolved =
    problems.find((p) => !progressMap.get(p.id)?.solved) ?? null;
  const drawerProblem =
    drawerProblemId !== null
      ? problems.find((p) => p.id === drawerProblemId) ?? null
      : null;

  const activeNavIndex = NAV_TABS.findIndex((t) => t.id === activeTab);
  const hasFilters =
    phaseFilter !== "All" ||
    diffFilter !== "All" ||
    sourceFilter !== "All" ||
    readinessFilter !== "All" ||
    statusFilter !== "All" ||
    search.length > 0;

  return (
    <div className="min-h-screen pb-28">
      {/* Noir Header */}
      <header className="sticky top-0 z-30 border-b border-white/5 bg-[#0A0A0C]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5">
          <div className="flex items-center gap-3">
            <span className="font-display text-base font-black tracking-[0.18em] text-[#FF1E2D]">
              DSA TRACKER
            </span>
            <span className="hidden sm:inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#151518] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#A1A1AA]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#FF1E2D] noir-live-dot" />
              {solvedCount} / {problems.length || 214} Solved
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              title="Refresh"
              onClick={() => {
                setRefreshSpin(true);
                loadData(user.id).finally(() =>
                  setTimeout(() => setRefreshSpin(false), 500)
                );
              }}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-[#151518] text-[#F5F5F5] hover:border-white/25 transition cursor-pointer"
            >
              <RefreshCw
                className={`h-4 w-4 transition-transform duration-500 ${
                  refreshSpin ? "rotate-[360deg]" : ""
                }`}
              />
            </button>
            <button
              type="button"
              title="Sign Out"
              onClick={() => supabase.auth.signOut()}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-[#151518] text-[#F5F5F5] hover:border-[#E50914]/50 hover:text-[#FF1E2D] transition cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        {dbSetupError && !loadingData && (
          <div className="mb-6 noir-card rounded-[18px] border-l-4 border-l-amber-400 p-4 text-xs text-amber-200 flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
            <span>{dbSetupError}</span>
          </div>
        )}

        {activeTab === "tracker" && (
          <div className="space-y-5">
            {/* Noir Search Pill */}
            <div className="relative">
              <Search className="absolute left-4 top-3.5 h-4 w-4 text-[#A1A1AA]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search #, title, LC #, or algorithm..."
                className="w-full rounded-full border border-white/10 bg-[#1C1C20] pl-11 pr-10 py-3 text-sm text-[#F5F5F5] placeholder:text-[#6B6B73] focus:border-[#E50914] focus:shadow-[0_0_18px_rgba(229,9,20,0.2)] focus:outline-none transition"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-3.5 top-3 rounded-full p-1 text-[#6B6B73] hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Noir Hero Card (Next Unsolved) */}
            {nextUnsolved && !search && (
              <div className="noir-card rounded-[26px] border border-[#E50914]/40 bg-gradient-to-br from-[#E50914]/20 via-[#151518] to-[#0F0F12] p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[#FF1E2D] noir-live-dot" />
                  <span className="text-[11px] font-bold uppercase tracking-widest text-[#FF1E2D]">
                    NEXT UP • #{nextUnsolved.id}
                  </span>
                </div>

                <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-tight text-[#F5F5F5]">
                  {nextUnsolved.title}
                </h1>

                <div className="flex flex-wrap gap-2">
                  <span className="rounded-full border border-white/10 bg-[#1C1C20] px-3 py-1 text-[11px] font-semibold text-[#F5F5F5]">
                    {nextUnsolved.phase_tab}
                  </span>
                  <DifficultyChip difficulty={nextUnsolved.difficulty} />
                </div>

                {nextUnsolved.how_related && (
                  <p className="max-w-3xl text-xs sm:text-sm text-[#A1A1AA] line-clamp-2">
                    {nextUnsolved.how_related}
                  </p>
                )}

                <div className="flex flex-wrap gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setDrawerProblemId(nextUnsolved.id)}
                    className="inline-flex items-center gap-2 rounded-[15px] bg-[#E50914] hover:bg-[#FF1E2D] active:scale-[0.98] px-5 py-2.5 text-xs font-semibold text-white noir-red-glow transition cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Start Solving
                  </button>
                  <a
                    href={nextUnsolved.practice_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-[15px] border border-white/15 bg-[#1C1C20] hover:border-white/30 px-5 py-2.5 text-xs font-semibold text-[#F5F5F5] transition"
                  >
                    Open {nextUnsolved.platform}
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            )}

            {/* Phases */}
            <div className="space-y-2.5">
              <div className="font-display text-sm font-bold tracking-tight text-[#F5F5F5]">
                Phases
              </div>
              <div className="flex flex-wrap gap-2">
                {["All", ...PHASE_TABS].map((tab) => {
                  const selected = phaseFilter === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setPhaseFilter(tab)}
                      className={`rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${
                        selected
                          ? "bg-[#E50914]/20 border border-[#E50914]/70 text-[#FF1E2D]"
                          : "border border-white/10 bg-[#151518] text-[#A1A1AA] hover:text-white"
                      }`}
                    >
                      {tab}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Filter Pills */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <NoirSelect
                value={diffFilter}
                onChange={setDiffFilter}
                options={[
                  ["All", "Diff: All"],
                  ["Easy", "Easy"],
                  ["Medium", "Medium"],
                  ["Hard", "Hard"],
                ]}
              />
              <NoirSelect
                value={sourceFilter}
                onChange={setSourceFilter}
                options={[
                  ["All", "Source: All"],
                  ["Striver A2Z", "Striver A2Z"],
                  ["Related LC", "Related LC"],
                ]}
              />
              <NoirSelect
                value={statusFilter}
                onChange={setStatusFilter}
                options={[
                  ["All", "Status: All"],
                  ["Todo", "Todo"],
                  ["Attempted", "Attempted"],
                  ["Solved", "Solved"],
                  ["Due for Revision", "Due"],
                ]}
              />
              <NoirSelect
                value={readinessFilter}
                onChange={setReadinessFilter}
                options={[
                  ["All", "Readiness: All"],
                  ["Ready Now", "Ready Now"],
                  ["Prerequisite Locked", "Prereq Locked"],
                ]}
              />
            </div>

            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#F5F5F5]">
                Problems ({filteredProblems.length})
              </h2>
              {hasFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setPhaseFilter("All");
                    setDiffFilter("All");
                    setSourceFilter("All");
                    setReadinessFilter("All");
                    setStatusFilter("All");
                  }}
                  className="text-xs font-bold text-[#FF1E2D] hover:text-white cursor-pointer"
                >
                  Reset ›
                </button>
              )}
            </div>

            {/* Noir Problem Cards */}
            <div className="space-y-2.5">
              {filteredProblems.map((p) => {
                const prog = progressMap.get(p.id);
                const prereq = getPrerequisiteState(p, progressMap);
                const solved = Boolean(prog?.solved);
                const diffDot =
                  p.difficulty === "Easy"
                    ? "bg-emerald-400"
                    : p.difficulty === "Hard"
                      ? "bg-[#FF5722]"
                      : "bg-amber-400";

                return (
                  <div
                    key={p.id}
                    id={`problem-row-${p.id}`}
                    className="noir-card rounded-[18px] px-4 py-3 flex items-center gap-3 hover:border-white/20 transition"
                  >
                    <button
                      type="button"
                      onClick={() => setDrawerProblemId(p.id)}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] border border-white/10 bg-[#1C1C20] font-mono text-xs font-bold cursor-pointer"
                    >
                      <span className={solved ? "text-emerald-400" : "text-[#A1A1AA]"}>
                        #{p.id}
                      </span>
                    </button>

                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => setDrawerProblemId(p.id)}
                        className="text-left text-sm font-bold text-[#F5F5F5] hover:text-[#FF1E2D] transition cursor-pointer"
                      >
                        {p.title}
                      </button>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#A1A1AA]">
                        <span className={`h-2 w-2 rounded-full ${diffDot}`} />
                        <span className="truncate">
                          {p.sub_pattern} • {p.difficulty}
                        </span>
                        {prereq.status === "locked" && (
                          <button
                            type="button"
                            onClick={() =>
                              handleJumpToProblem(prereq.missingIds[0])
                            }
                            className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-[10.5px] font-semibold text-amber-300 hover:bg-amber-500/25 cursor-pointer"
                          >
                            Needs #{prereq.missingIds.join(", #")} (jump)
                          </button>
                        )}
                      </div>
                    </div>

                    <a
                      href={p.practice_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={`Open ${p.platform}`}
                      className="rounded-full p-2 text-[#A1A1AA] hover:text-white transition"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>

                    <button
                      type="button"
                      onClick={() => handleToggleSolved(p)}
                      aria-label={`Toggle solved for #${p.id}`}
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition active:scale-95 cursor-pointer ${
                        solved
                          ? "border-emerald-400 bg-emerald-500/20 text-emerald-400"
                          : "border-white/15 bg-transparent text-[#6B6B73] hover:border-white/30"
                      }`}
                    >
                      {solved ? (
                        <Check className="h-4 w-4 stroke-[3]" />
                      ) : (
                        <span className="h-1.5 w-1.5 rounded-full bg-current" />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === "revision" && (
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="h-2 w-2 rounded-full bg-[#FF1E2D] noir-live-dot" />
              <h2 className="font-display text-lg font-bold text-[#F5F5F5]">
                Due for Revision ({dueProblems.length})
              </h2>
            </div>

            {dueProblems.length === 0 ? (
              <div className="noir-card rounded-[24px] py-14 px-6 flex flex-col items-center text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full border border-white/15 bg-[#1C1C20] text-emerald-400 shadow-[0_0_24px_rgba(16,185,129,0.2)] mb-4">
                  <Verified className="h-8 w-8" />
                </div>
                <h3 className="font-display text-xl font-bold text-[#F5F5F5]">
                  ALL CAUGHT UP
                </h3>
                <p className="mt-1 text-xs text-[#A1A1AA]">
                  No overdue spaced-repetition reviews right now.
                </p>
              </div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {dueProblems.map((p) => {
                  const prog = progressMap.get(p.id)!;
                  return (
                    <div
                      key={p.id}
                      className="noir-card rounded-[22px] border-l-4 border-l-[#E50914] p-5 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-[11px] font-bold uppercase tracking-wider text-[#FF1E2D]">
                            #{p.id} • {p.phase_tab}
                          </div>
                          <button
                            type="button"
                            onClick={() => setDrawerProblemId(p.id)}
                            className="mt-1 text-left font-display text-base font-bold text-[#F5F5F5] hover:text-[#FF1E2D] cursor-pointer"
                          >
                            {p.title}
                          </button>
                        </div>
                        <a
                          href={p.practice_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="shrink-0 inline-flex items-center gap-1 rounded-full border border-white/10 bg-[#1C1C20] px-3 py-1 text-xs font-semibold text-[#F5F5F5]"
                        >
                          {p.platform}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>

                      {prog.mistake_notes && (
                        <div className="rounded-[12px] border border-white/10 bg-[#1C1C20] px-3.5 py-2.5 text-xs text-[#A1A1AA]">
                          {prog.mistake_notes}
                        </div>
                      )}

                      <div className="grid grid-cols-3 gap-2 pt-1">
                        {(["struggled", "effort", "clean"] as Confidence[]).map(
                          (c) => {
                            const col =
                              c === "struggled"
                                ? "border-[#FF1E2D]/55 bg-[#E50914]/15 text-[#FF1E2D]"
                                : c === "effort"
                                  ? "border-amber-400/55 bg-amber-500/15 text-amber-300"
                                  : "border-emerald-400/55 bg-emerald-500/15 text-emerald-300";
                            return (
                              <button
                                key={c}
                                type="button"
                                onClick={() => handleRateConfidence(p, c)}
                                className={`rounded-full border py-2 text-xs font-bold transition active:scale-95 cursor-pointer ${col}`}
                              >
                                {c === "struggled"
                                  ? "3d"
                                  : c === "effort"
                                    ? "7d"
                                    : "21d"}
                              </button>
                            );
                          }
                        )}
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
            userEmail={user.email}
            onUpdateDailyGoal={handleUpdateDailyGoal}
          />
        )}
      </main>

      {/* Floating Liquid Glass Pill Navbar */}
      <nav className="fixed bottom-4 left-1/2 z-40 w-[min(92vw,420px)] -translate-x-1/2">
        <LiquidGlass
          radius={32}
          tint={0.08}
          scale={28}
          bevelDepth={12}
          aberration={3}
          className="border border-white/15 bg-[#151518]/75 p-1.5 shadow-[0_14px_34px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.2)]"
        >
          <div className="relative grid grid-cols-4 h-14">
            {/* Sliding Red Highlight */}
            <div
              className="absolute top-0.5 bottom-0.5 w-[calc(25%-4px)] left-0.5 rounded-[24px] bg-[#E50914]/20 border border-[#E50914]/50 shadow-[0_0_20px_rgba(229,9,20,0.3)] transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
              style={{ transform: `translateX(${activeNavIndex * 100}%)` }}
            />

            {NAV_TABS.map((t) => {
              const active = activeTab === t.id;
              const badge = t.id === "revision" ? dueProblems.length : 0;
              const Icon =
                t.id === "tracker"
                  ? ListChecks
                  : t.id === "revision"
                    ? CalendarClock
                    : t.id === "focus"
                      ? Play
                      : UserIcon;

              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className="relative z-10 flex flex-col items-center justify-center gap-0.5 cursor-pointer"
                >
                  <div
                    className={`relative transition-transform duration-200 ${
                      active ? "-translate-y-0.5 scale-110 text-[#FF1E2D]" : "text-[#6B6B73]"
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    {badge > 0 && (
                      <span className="absolute -right-2.5 -top-1.5 rounded-full bg-[#E50914] px-1.5 py-0.2 text-[9px] font-bold text-white shadow-[0_0_8px_rgba(229,9,20,0.6)]">
                        {badge}
                      </span>
                    )}
                  </div>
                  <span
                    className={`text-[10px] font-semibold ${
                      active ? "text-[#FF1E2D]" : "text-[#6B6B73]"
                    }`}
                  >
                    {t.label}
                  </span>
                </button>
              );
            })}
          </div>
        </LiquidGlass>
      </nav>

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

function DifficultyChip({ difficulty }: { difficulty: string }) {
  const cls =
    difficulty === "Easy"
      ? "text-emerald-300 bg-emerald-500/15 border-emerald-500/35"
      : difficulty === "Hard"
        ? "text-[#FF7043] bg-[#FF5722]/15 border-[#FF5722]/35"
        : "text-amber-300 bg-amber-500/15 border-amber-500/35";
  return (
    <span className={`rounded-full border px-3 py-1 text-[11px] font-semibold ${cls}`}>
      {difficulty}
    </span>
  );
}

function NoirSelect({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (val: string) => void;
  options: [string, string][];
}) {
  const active = value !== "All";
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`rounded-full border px-3.5 py-2 text-xs font-semibold focus:outline-none transition cursor-pointer ${
        active
          ? "border-[#E50914]/60 bg-[#E50914]/15 text-[#FF1E2D]"
          : "border-white/10 bg-[#151518] text-[#F5F5F5]"
      }`}
    >
      {options.map(([val, label]) => (
        <option key={val} value={val} className="bg-[#1C1C20] text-[#F5F5F5]">
          {label}
        </option>
      ))}
    </select>
  );
}
