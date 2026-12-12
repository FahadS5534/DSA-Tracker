import { NextResponse } from "next/server";
import { ensureDb } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const pool = await ensureDb();
    await pool.query(
      `insert into study_sessions (
        session_date, problems_solved, problems_attempted, time_spent_sec, updated_at
      ) values ($1,$2,$3,$4,now())
      on conflict (session_date) do update set
        problems_solved = excluded.problems_solved,
        problems_attempted = excluded.problems_attempted,
        time_spent_sec = excluded.time_spent_sec,
        updated_at = now()`,
      [
        body.session_date,
        Number(body.problems_solved ?? 0),
        Number(body.problems_attempted ?? 0),
        Number(body.time_spent_sec ?? 0),
      ]
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save session" },
      { status: 500 }
    );
  }
}
