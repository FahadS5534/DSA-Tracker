export type Difficulty = "Easy" | "Medium" | "Hard";
export type Platform = "LeetCode" | "GFG";
export type Confidence = "struggled" | "effort" | "clean";

export interface Problem {
  id: number;
  phase_tab: string;
  sub_pattern: string;
  title: string;
  practice_url: string;
  platform: Platform;
  difficulty: Difficulty;
  source: string;
  how_related: string;
  readiness: string;
  prerequisite_ids: number[];
  underlying_algo: string;
}

export interface UserProgress {
  user_id?: string;
  problem_id: number;
  attempted: boolean;
  solved: boolean;
  confidence: Confidence | null;
  next_review_at: string | null;
  review_count: number;
  time_spent_sec: number;
  mistake_notes: string;
  code_snippet: string;
  updated_at: string;
}

export interface StudySession {
  id?: number;
  user_id?: string;
  session_date: string; // YYYY-MM-DD
  problems_solved: number;
  problems_attempted: number;
  time_spent_sec: number;
  updated_at?: string;
}

export interface UserSettings {
  user_id?: string;
  daily_goal: number;
  updated_at?: string;
}

export const PHASE_TABS = [
  "1. Arrays",
  "2. Sliding Window & 2P",
  "3. Stack & Queues",
  "4. Binary Search",
  "5. Multi-Pattern",
] as const;

export const CONFIDENCE_OPTIONS: {
  value: Confidence;
  label: string;
  sublabel: string;
  days: number;
}[] = [
  {
    value: "struggled",
    label: "Struggled / Needed Hint",
    sublabel: "Review in 3 days",
    days: 3,
  },
  {
    value: "effort",
    label: "Solved with Effort",
    sublabel: "Review in 7 days",
    days: 7,
  },
  {
    value: "clean",
    label: "Clean Solve",
    sublabel: "Review in 21 days",
    days: 21,
  },
];
