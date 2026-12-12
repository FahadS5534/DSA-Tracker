import { NextResponse } from "next/server";
import { ensureDb } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const pool = await ensureDb();
    await pool.query(
      `insert into user_progress (
        problem_id, attempted, solved, confidence, next_review_at,
        review_count, time_spent_sec, mistake_notes, code_snippet, updated_at
      ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,now())
      on conflict (problem_id) do update set
        attempted = excluded.attempted,
        solved = excluded.solved,
        confidence = excluded.confidence,
        next_review_at = excluded.next_review_at,
        review_count = excluded.review_count,
        time_spent_sec = excluded.time_spent_sec,
        mistake_notes = excluded.mistake_notes,
        code_snippet = excluded.code_snippet,
        updated_at = now()`,
      [
        body.problem_id,
        Boolean(body.attempted),
        Boolean(body.solved),
        body.confidence ?? null,
        body.next_review_at ?? null,
        Number(body.review_count ?? 0),
        Number(body.time_spent_sec ?? 0),
        String(body.mistake_notes ?? ""),
        String(body.code_snippet ?? ""),
      ]
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save progress" },
      { status: 500 }
    );
  }
}
