import { NextRequest, NextResponse } from "next/server";
import { verifyTeacherAccess } from "@/lib/auth";
import { generateId, getDb } from "@/lib/db";
import { generateManittoMatching, MatchType } from "@/lib/matching";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const room = verifyTeacherAccess(req, id);
  if (!room) {
    return NextResponse.json({ error: "인증 실패" }, { status: 401 });
  }

  const body = await req.json();
  const action = body.action === "confirm" ? "confirm" : "preview";
  const matchType: MatchType =
    body.matchType === "DERANGEMENT" || body.matchType === "SINGLE_CYCLE"
      ? body.matchType
      : room.match_type;
  const excludePreviousRound = Boolean(body.excludePreviousRound);

  const db = getDb();
  const activeStudents = db
    .prepare(
      "SELECT id, student_no, name, nickname FROM students WHERE room_id = ? AND is_active = 1 ORDER BY student_no ASC"
    )
    .all(id) as Array<{
    id: string;
    student_no: number;
    name: string;
    nickname: string | null;
  }>;

  const forbiddenRows = db
    .prepare("SELECT student_a_id, student_b_id FROM forbidden_pairs WHERE room_id = ?")
    .all(id) as Array<{ student_a_id: string; student_b_id: string }>;

  let previousMatches: Array<[string, string]> = [];
  if (excludePreviousRound) {
    const prevRows = db
      .prepare("SELECT giver_id, receiver_id FROM matches WHERE room_id = ?")
      .all(id) as Array<{ giver_id: string; receiver_id: string }>;
    previousMatches = prevRows.map((r) => [r.giver_id, r.receiver_id]);
  }

  // If confirming with pre-generated pairs from preview
  let pairs: Array<{ giverId: string; receiverId: string }> | null = null;
  if (action === "confirm" && Array.isArray(body.pairs) && body.pairs.length > 0) {
    pairs = body.pairs;
  } else {
    const result = generateManittoMatching({
      studentIds: activeStudents.map((s) => s.id),
      matchType,
      forbiddenPairs: forbiddenRows.map((f) => [f.student_a_id, f.student_b_id]),
      previousMatches,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    pairs = result.pairs;
  }

  const studentMap = new Map(activeStudents.map((s) => [s.id, s]));
  const enrichedPairs = pairs!.map((p) => ({
    giverId: p.giverId,
    receiverId: p.receiverId,
    giverName: studentMap.get(p.giverId)?.name ?? "",
    giverNo: studentMap.get(p.giverId)?.student_no ?? 0,
    receiverName: studentMap.get(p.receiverId)?.name ?? "",
    receiverNo: studentMap.get(p.receiverId)?.student_no ?? 0,
  }));

  if (action === "confirm") {
    const nextRound = room.status === "DRAFT" ? room.round_no : room.round_no + 1;
    const insertMatch = db.prepare(
      "INSERT INTO matches (id, room_id, giver_id, receiver_id, round_no) VALUES (?, ?, ?, ?, ?)"
    );
    for (const p of pairs!) {
      insertMatch.run(generateId(), id, p.giverId, p.receiverId, nextRound);
    }
    db.prepare(
      "UPDATE students SET has_drawn = 0 WHERE room_id = ?"
    ).run(id);
    db.prepare(
      "UPDATE rooms SET status = 'ACTIVE', match_type = ?, round_no = ? WHERE id = ?"
    ).run(matchType, nextRound, id);
  }

  return NextResponse.json({ ok: true, pairs: enrichedPairs });
}
