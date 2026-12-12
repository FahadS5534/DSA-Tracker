import { Pool } from "pg";
import problemsData from "@/data/problems.json";
import type { Problem } from "./types";

declare global {
  // eslint-disable-next-line no-var
  var __dsaPgPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __dsaDbInitialized: Promise<void> | undefined;
}

function getPool(): Pool {
  if (!global.__dsaPgPool) {
    const connStr = process.env.DATABASE_URL;
    if (!connStr) {
      throw new Error("DATABASE_URL is not configured");
    }
    global.__dsaPgPool = new Pool({
      connectionString: connStr,
      max: 10,
      ssl: connStr.includes("localhost")
        ? false
        : { rejectUnauthorized: false },
    });
  }
  return global.__dsaPgPool;
}

export async function ensureDb(): Promise<Pool> {
  const pool = getPool();
  if (!global.__dsaDbInitialized) {
    global.__dsaDbInitialized = (async () => {
      await pool.query(`
        create table if not exists problems (
          id integer primary key,
          phase_tab text not null,
          sub_pattern text not null,
          title text not null,
          practice_url text not null,
          platform text not null,
          difficulty text not null,
          source text not null,
          how_related text not null default '',
          readiness text not null default 'Yes',
          prerequisite_ids integer[] not null default '{}',
          underlying_algo text not null default ''
        );

        create table if not exists user_progress (
          problem_id integer primary key references problems(id) on delete cascade,
          attempted boolean not null default false,
          solved boolean not null default false,
          confidence text,
          next_review_at timestamptz,
          review_count integer not null default 0,
          time_spent_sec integer not null default 0,
          mistake_notes text not null default '',
          code_snippet text not null default '',
          updated_at timestamptz not null default now()
        );

        create table if not exists study_sessions (
          session_date date primary key,
          problems_solved integer not null default 0,
          problems_attempted integer not null default 0,
          time_spent_sec integer not null default 0,
          updated_at timestamptz not null default now()
        );

        create table if not exists user_settings (
          id integer primary key default 1,
          daily_goal integer not null default 3,
          updated_at timestamptz not null default now()
        );
      `);

      const { rows } = await pool.query<{ count: string }>(
        "select count(*)::text as count from problems"
      );
      if (Number(rows[0]?.count ?? 0) < 214) {
        const list = problemsData as Problem[];
        for (const p of list) {
          await pool.query(
            `insert into problems (
              id, phase_tab, sub_pattern, title, practice_url, platform,
              difficulty, source, how_related, readiness, prerequisite_ids, underlying_algo
            ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
            on conflict (id) do update set
              phase_tab = excluded.phase_tab,
              sub_pattern = excluded.sub_pattern,
              title = excluded.title,
              practice_url = excluded.practice_url,
              platform = excluded.platform,
              difficulty = excluded.difficulty,
              source = excluded.source,
              how_related = excluded.how_related,
              readiness = excluded.readiness,
              prerequisite_ids = excluded.prerequisite_ids,
              underlying_algo = excluded.underlying_algo`,
            [
              p.id,
              p.phase_tab,
              p.sub_pattern,
              p.title,
              p.practice_url,
              p.platform,
              p.difficulty,
              p.source,
              p.how_related,
              p.readiness,
              p.prerequisite_ids ?? [],
              p.underlying_algo,
            ]
          );
        }
      }
    })();
  }
  await global.__dsaDbInitialized;
  return pool;
}
