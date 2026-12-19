import { NextRequest, NextResponse } from "next/server";
import { generateId, getDb } from "@/lib/db";
import { authenticateStudent } from "@/lib/student-auth";
import { moderateMessage } from "@/lib/validation";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ joinCode: string }> }
) {
  const { joinCode } = await context.params;
  const body = await req.json();

  const auth = authenticateStudent({
    joinCode,
    accessCode: body.accessCode ? String(body.accessCode) : undefined,
    studentId: body.studentId ? String(body.studentId) : undefined,
    pin: body.pin ? String(body.pin) : undefined,
  });

  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { room, student } = auth;
  const db = getDb();
  const action = String(body.action ?? "");

  if (action === "update_hint") {
    const hint = String(body.profileHint ?? "").trim().slice(0, 120);
    db.prepare("UPDATE students SET profile_hint = ? WHERE id = ?").run(hint, student.id);
    return NextResponse.json({ ok: true });
  }

  if (action === "complete_mission") {
    const missionId = String(body.missionId ?? "");
    const memo = String(body.memo ?? "").trim().slice(0, 100);
    const existing = db
      .prepare("SELECT id FROM mission_logs WHERE mission_id = ? AND student_id = ?")
      .get(missionId, student.id) as { id: string } | undefined;

    if (existing) {
      db.prepare("DELETE FROM mission_logs WHERE id = ?").run(existing.id);
      return NextResponse.json({ ok: true, completed: false });
    }

    db.prepare(
      "INSERT INTO mission_logs (id, mission_id, student_id, memo, completed_at) VALUES (?, ?, ?, ?, ?)"
    ).run(generateId(), missionId, student.id, memo, new Date().toISOString());
    return NextResponse.json({ ok: true, completed: true });
  }

  if (action === "send_message") {
    const direction =
      body.direction === "TO_GIVER" ? "TO_GIVER" : "TO_RECEIVER";
    const rawContent = String(body.content ?? "").trim();
    if (!rawContent) {
      return NextResponse.json({ error: "쪽지 내용을 입력해 주세요." }, { status: 400 });
    }
    if (rawContent.length > 300) {
      return NextResponse.json(
        { error: "쪽지는 300자 이내로 작성해 주세요." },
        { status: 400 }
      );
    }

    let targetId: string | undefined;
    if (direction === "TO_RECEIVER") {
      const row = db
        .prepare(
          "SELECT receiver_id FROM matches WHERE room_id = ? AND round_no = ? AND giver_id = ?"
        )
        .get(room.id, room.round_no, student.id) as
        | { receiver_id: string }
        | undefined;
      targetId = row?.receiver_id;
    } else {
      const row = db
        .prepare(
          "SELECT giver_id FROM matches WHERE room_id = ? AND round_no = ? AND receiver_id = ?"
        )
        .get(room.id, room.round_no, student.id) as
        | { giver_id: string }
        | undefined;
      targetId = row?.giver_id;
    }

    if (!targetId) {
      return NextResponse.json(
        { error: "아직 마니또 매칭이 확정되지 않았습니다." },
        { status: 400 }
      );
    }

    // Limit to 1 message per day (KST) per direction
    const now = new Date();
    const kstNow = new Date(now.getTime() + 9 * 60 * 60 * 1000);
    const todayKst = kstNow.toISOString().slice(0, 10);
    const existingToday = (
      db
        .prepare(
          "SELECT id, created_at FROM messages WHERE room_id = ? AND sender_id = ? AND direction = ? AND is_deleted = 0"
        )
        .all(room.id, student.id, direction) as Array<{
        id: string;
        created_at: string;
      }>
    ).some((row) => {
      const d = new Date(row.created_at);
      const kst = new Date(d.getTime() + 9 * 60 * 60 * 1000);
      return kst.toISOString().slice(0, 10) === todayKst;
    });

    if (existingToday) {
      return NextResponse.json(
        {
          error:
            "쪽지는 하루에 한 번만 보낼 수 있습니다. 수정이 필요하면 아래 보낸 쪽지에서 수정해 주세요.",
        },
        { status: 429 }
      );
    }

    const { flagged, cleaned } = moderateMessage(rawContent);
    db.prepare(
      `INSERT INTO messages (id, room_id, sender_id, receiver_id, direction, content, is_flagged, is_deleted, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`
    ).run(
      generateId(),
      room.id,
      student.id,
      targetId,
      direction,
      cleaned,
      flagged ? 1 : 0,
      new Date().toISOString()
    );

    return NextResponse.json({ ok: true, flagged });
  }

  if (action === "edit_message") {
    const messageId = String(body.messageId ?? "");
    const rawContent = String(body.content ?? "").trim();
    if (!messageId) {
      return NextResponse.json({ error: "쪽지 ID가 필요합니다." }, { status: 400 });
    }
    if (!rawContent) {
      return NextResponse.json({ error: "쪽지 내용을 입력해 주세요." }, { status: 400 });
    }
    if (rawContent.length > 300) {
      return NextResponse.json(
        { error: "쪽지는 300자 이내로 작성해 주세요." },
        { status: 400 }
      );
    }

    const existing = db
      .prepare(
        "SELECT id FROM messages WHERE id = ? AND room_id = ? AND sender_id = ? AND is_deleted = 0"
      )
      .get(messageId, room.id, student.id) as { id: string } | undefined;

    if (!existing) {
      return NextResponse.json(
        { error: "수정할 수 있는 쪽지를 찾을 수 없습니다." },
        { status: 404 }
      );
    }

    const { flagged, cleaned } = moderateMessage(rawContent);
    db.prepare(
      "UPDATE messages SET content = ?, is_flagged = ? WHERE id = ? AND sender_id = ?"
    ).run(cleaned, flagged ? 1 : 0, messageId, student.id);

    return NextResponse.json({ ok: true, flagged });
  }

  return NextResponse.json({ error: "지원하지 않는 작업입니다." }, { status: 400 });
}
