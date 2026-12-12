import { NextResponse } from "next/server";
import { ensureDb } from "@/lib/db";

export async function GET() {
  try {
    const pool = await ensureDb();
    const [probRes, progRes, sessRes, setRes] = await Promise.all([
      pool.query("select * from problems order by id asc"),
      pool.query("select * from user_progress"),
      pool.query(
        "select to_char(session_date, 'YYYY-MM-DD') as session_date, problems_solved, problems_attempted, time_spent_sec from study_sessions order by session_date desc"
      ),
      pool.query("select daily_goal from user_settings where id = 1"),
    ]);

    return NextResponse.json({
      problems: probRes.rows,
      progress: progRes.rows,
      sessions: sessRes.rows,
      dailyGoal: setRes.rows[0]?.daily_goal ?? 3,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Database error" },
      { status: 500 }
    );
  }
}
