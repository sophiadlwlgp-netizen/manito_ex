import { NextRequest, NextResponse } from "next/server";
import { verifyTeacherAccess } from "@/lib/auth";
import { generateId, getDb } from "@/lib/db";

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
  const studentAId = String(body.studentAId ?? "");
  const studentBId = String(body.studentBId ?? "");

  if (!studentAId || !studentBId || studentAId === studentBId) {
    return NextResponse.json(
      { error: "서로 다른 두 학생을 선택해 주세요." },
      { status: 400 }
    );
  }

  const db = getDb();
  const exists = db
    .prepare(
      `SELECT id FROM forbidden_pairs
       WHERE room_id = ? AND ((student_a_id = ? AND student_b_id = ?) OR (student_a_id = ? AND student_b_id = ?))`
    )
    .get(id, studentAId, studentBId, studentBId, studentAId);

  if (!exists) {
    db.prepare(
      `INSERT INTO forbidden_pairs (id, room_id, student_a_id, student_b_id) VALUES (?, ?, ?, ?)`
    ).run(generateId(), id, studentAId, studentBId);
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const room = verifyTeacherAccess(req, id);
  if (!room) {
    return NextResponse.json({ error: "인증 실패" }, { status: 401 });
  }

  const pairId = req.nextUrl.searchParams.get("pairId") ?? "";
  const db = getDb();
  db.prepare("DELETE FROM forbidden_pairs WHERE id = ? AND room_id = ?").run(pairId, id);
  return NextResponse.json({ ok: true });
}
