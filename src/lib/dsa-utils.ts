import * as XLSX from "xlsx";
import { Confidence, Problem, StudySession, UserProgress } from "./types";

export function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

export function daysForConfidence(c: Confidence): number {
  switch (c) {
    case "struggled":
      return 3;
    case "effort":
      return 7;
    case "clean":
      return 21;
  }
}

export function isDueForRevision(progress?: UserProgress): boolean {
  if (!progress?.solved || !progress.next_review_at) return false;
  return new Date(progress.next_review_at).getTime() <= Date.now();
}

export interface PrerequisiteState {
  status: "ready" | "unlocked" | "locked" | "concept_review";
  missingIds: number[];
}

export function getPrerequisiteState(
  problem: Problem,
  progressMap: Map<number, UserProgress>
): PrerequisiteState {
  if (problem.prerequisite_ids && problem.prerequisite_ids.length > 0) {
    const missing = problem.prerequisite_ids.filter(
      (id) => !progressMap.get(id)?.solved
    );
    if (missing.length === 0) {
      return { status: "unlocked", missingIds: [] };
    }
    return { status: "locked", missingIds: missing };
  }
  if (problem.readiness.toLowerCase().startsWith("no")) {
    return { status: "concept_review", missingIds: [] };
  }
  return { status: "ready", missingIds: [] };
}

export function todayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins === 0) return `${secs}s`;
  if (mins < 60) return `${mins}m ${secs}s`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return `${hrs}h ${remMins}m`;
}

export function computeStreaks(sessions: StudySession[]): {
  currentStreak: number;
  longestStreak: number;
} {
  const activeDates = new Set(
    sessions
      .filter((s) => s.problems_solved > 0 || s.problems_attempted > 0)
      .map((s) => s.session_date)
  );
  if (activeDates.size === 0) return { currentStreak: 0, longestStreak: 0 };

  // Compute current streak ending today or yesterday
  let currentStreak = 0;
  const cursor = new Date();
  const todayStr = todayDateString();
  if (!activeDates.has(todayStr)) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (true) {
    const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}-${String(cursor.getDate()).padStart(2, "0")}`;
    if (activeDates.has(key)) {
      currentStreak++;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }

  // Compute longest streak
  const sorted = Array.from(activeDates).sort();
  let longestStreak = 0;
  let run = 0;
  let prevTime: number | null = null;
  for (const dateStr of sorted) {
    const t = new Date(dateStr + "T00:00:00Z").getTime();
    if (prevTime !== null && Math.round((t - prevTime) / 86400000) === 1) {
      run++;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prevTime = t;
  }

  return { currentStreak, longestStreak };
}

export function exportBackupJson(
  problems: Problem[],
  progressMap: Map<number, UserProgress>,
  sessions: StudySession[]
): void {
  const payload = {
    exported_at: new Date().toISOString(),
    total_problems: problems.length,
    problems: problems.map((p) => ({
      ...p,
      progress: progressMap.get(p.id) ?? null,
    })),
    study_sessions: sessions,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  triggerDownload(blob, `dsa-tracker-backup-${todayDateString()}.json`);
}

export function exportBackupXlsx(
  problems: Problem[],
  progressMap: Map<number, UserProgress>
): void {
  const wb = XLSX.utils.book_new();
  const rows = problems.map((p) => {
    const prog = progressMap.get(p.id);
    return {
      "Solve Order #": p.id,
      "Phase Tab": p.phase_tab,
      "Topic & Sub-Pattern": p.sub_pattern,
      "Problem Name & LeetCode #": p.title,
      Platform: p.platform,
      "Practice Link": p.practice_url,
      Difficulty: p.difficulty,
      Source: p.source,
      "How It Is Related": p.how_related,
      "Can I Solve It Now?": p.readiness,
      "Underlying Algorithm / Prerequisite": p.underlying_algo,
      Attempted: prog?.attempted ? "✓" : "☐",
      Solved: prog?.solved ? "✓" : "☐",
      Confidence: prog?.confidence ?? "",
      "Next Review At": prog?.next_review_at
        ? new Date(prog.next_review_at).toLocaleDateString()
        : "",
      "Time Spent (sec)": prog?.time_spent_sec ?? 0,
      "Mistake Notes": prog?.mistake_notes ?? "",
      "Code Snippet": prog?.code_snippet ?? "",
    };
  });
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, "DSA Progress");
  XLSX.writeFile(wb, `dsa-tracker-backup-${todayDateString()}.xlsx`);
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
