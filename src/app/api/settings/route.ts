import { NextResponse } from "next/server";
import { ensureDb } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const goal = Math.max(1, Math.min(50, Number(body.daily_goal ?? 3)));
    const pool = await ensureDb();
    await pool.query(
      `insert into user_settings (id, daily_goal, updated_at)
       values (1, $1, now())
       on conflict (id) do update set
         daily_goal = excluded.daily_goal,
         updated_at = now()`,
      [goal]
    );
    return NextResponse.json({ ok: true, daily_goal: goal });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save settings" },
      { status: 500 }
    );
  }
}
