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
  const title = String(body.title ?? "").trim();
  const description = String(body.description ?? "").trim();
  const dayLabel = String(body.dayLabel ?? "추가 미션").trim();

  if (!title) {
    return NextResponse.json({ error: "미션 제목을 입력해 주세요." }, { status: 400 });
  }

  const db = getDb();
  db.prepare(
    `INSERT INTO missions (id, room_id, title, description, day_label, created_at) VALUES (?, ?, ?, ?, ?, ?)`
  ).run(generateId(), id, title, description, dayLabel, new Date().toISOString());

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

  const missionId = req.nextUrl.searchParams.get("missionId") ?? "";
  const db = getDb();
  db.prepare("DELETE FROM missions WHERE id = ? AND room_id = ?").run(missionId, id);
  return NextResponse.json({ ok: true });
}
