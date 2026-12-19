import { NextRequest, NextResponse } from "next/server";
import { verifyTeacherAccess } from "@/lib/auth";
import { getDb } from "@/lib/db";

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
  const messageId = String(body.messageId ?? "");
  const isDeleted = body.is_deleted ? 1 : 0;

  const db = getDb();
  db.prepare("UPDATE messages SET is_deleted = ? WHERE id = ? AND room_id = ?").run(
    isDeleted,
    messageId,
    id
  );
  return NextResponse.json({ ok: true });
}
