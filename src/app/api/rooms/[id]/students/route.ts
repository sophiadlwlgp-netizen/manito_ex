import { NextRequest, NextResponse } from "next/server";
import { verifyTeacherAccess } from "@/lib/auth";
import { generateId, generateStudentAccessCode, getDb } from "@/lib/db";
import { parseStudentRoster } from "@/lib/validation";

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
  const db = getDb();

  let rows: Array<{ studentNo: number; name: string }> = [];
  if (typeof body.rosterText === "string") {
    rows = parseStudentRoster(body.rosterText);
  } else if (Array.isArray(body.students)) {
    rows = body.students.map((s: { studentNo?: number; name?: string }, idx: number) => ({
      studentNo: Number(s.studentNo ?? idx + 1),
      name: String(s.name ?? "").trim(),
    }));
  }

  rows = rows.filter((r) => r.name.length > 0);
  if (rows.length === 0) {
    return NextResponse.json(
      { error: "등록할 학생 명단이 비어 있습니다." },
      { status: 400 }
    );
  }

  const now = new Date().toISOString();
  const insert = db.prepare(
    `INSERT INTO students (id, room_id, student_no, name, access_code, is_active, created_at)
     VALUES (?, ?, ?, ?, ?, 1, ?)`
  );

  const existingCodes = new Set(
    (
      db
        .prepare("SELECT access_code FROM students WHERE room_id = ?")
        .all(id) as Array<{ access_code: string }>
    ).map((r) => r.access_code)
  );

  for (const row of rows) {
    let code = generateStudentAccessCode(5);
    while (existingCodes.has(code)) {
      code = generateStudentAccessCode(5);
    }
    existingCodes.add(code);
    insert.run(generateId(), id, row.studentNo, row.name, code, now);
  }

  return NextResponse.json({ ok: true, count: rows.length });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const room = verifyTeacherAccess(req, id);
  if (!room) {
    return NextResponse.json({ error: "인증 실패" }, { status: 401 });
  }

  const body = await req.json();
  const studentId = String(body.studentId ?? "");
  if (!studentId) {
    return NextResponse.json({ error: "studentId가 필요합니다." }, { status: 400 });
  }

  const db = getDb();
  if (body.resetPin) {
    db.prepare("UPDATE students SET pin_hash = NULL WHERE id = ? AND room_id = ?").run(
      studentId,
      id
    );
  }
  if (body.resetNickname) {
    db.prepare("UPDATE students SET nickname = NULL WHERE id = ? AND room_id = ?").run(
      studentId,
      id
    );
  }
  if (typeof body.has_drawn === "boolean") {
    db.prepare("UPDATE students SET has_drawn = ? WHERE id = ? AND room_id = ?").run(
      body.has_drawn ? 1 : 0,
      studentId,
      id
    );
  }
  if (typeof body.is_active === "boolean") {
    db.prepare("UPDATE students SET is_active = ? WHERE id = ? AND room_id = ?").run(
      body.is_active ? 1 : 0,
      studentId,
      id
    );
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

  const studentId = req.nextUrl.searchParams.get("studentId") ?? "";
  if (!studentId) {
    return NextResponse.json({ error: "studentId가 필요합니다." }, { status: 400 });
  }

  const db = getDb();
  db.prepare("DELETE FROM students WHERE id = ? AND room_id = ?").run(studentId, id);
  return NextResponse.json({ ok: true });
}
