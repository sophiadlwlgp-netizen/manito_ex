import { NextRequest, NextResponse } from "next/server";
import { verifyTeacherAccess } from "@/lib/auth";
import { getDb, hashSecret } from "@/lib/db";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const room = verifyTeacherAccess(req, id);
  if (!room) {
    return NextResponse.json(
      { error: "인증되지 않았거나 존재하지 않는 방입니다." },
      { status: 401 }
    );
  }

  const db = getDb();
  const students = db
    .prepare(
      `SELECT id, room_id, student_no, name, nickname, access_code, profile_hint, has_drawn, is_active,
              CASE WHEN pin_hash IS NOT NULL THEN 1 ELSE 0 END AS has_pin,
              created_at
       FROM students WHERE room_id = ? ORDER BY student_no ASC, name ASC`
    )
    .all(id);

  const forbiddenPairs = db
    .prepare(
      `SELECT fp.id, fp.student_a_id, fp.student_b_id,
              sa.name AS student_a_name, sb.name AS student_b_name
       FROM forbidden_pairs fp
       JOIN students sa ON sa.id = fp.student_a_id
       JOIN students sb ON sb.id = fp.student_b_id
       WHERE fp.room_id = ?`
    )
    .all(id);

  const matches = db
    .prepare(
      `SELECT m.id, m.giver_id, m.receiver_id, m.round_no,
              g.student_no AS giver_no, g.name AS giver_name, g.nickname AS giver_nickname,
              r.student_no AS receiver_no, r.name AS receiver_name, r.nickname AS receiver_nickname
       FROM matches m
       JOIN students g ON g.id = m.giver_id
       JOIN students r ON r.id = m.receiver_id
       WHERE m.room_id = ? AND m.round_no = ?
       ORDER BY g.student_no ASC`
    )
    .all(id, room.round_no);

  const missions = db
    .prepare(
      `SELECT mi.*,
              (SELECT COUNT(*) FROM mission_logs ml WHERE ml.mission_id = mi.id) AS completed_count
       FROM missions mi WHERE mi.room_id = ? ORDER BY mi.created_at ASC`
    )
    .all(id);

  const missionLogs = db
    .prepare(
      `SELECT ml.id, ml.mission_id, ml.student_id, ml.memo, ml.completed_at,
              mi.title AS mission_title, mi.day_label
       FROM mission_logs ml
       JOIN missions mi ON mi.id = ml.mission_id
       WHERE mi.room_id = ?`
    )
    .all(id);

  const messages = db
    .prepare(
      `SELECT msg.id, msg.direction, msg.content, msg.is_flagged, msg.is_deleted, msg.created_at,
              s.id AS sender_id, s.student_no AS sender_no, s.name AS sender_name, s.nickname AS sender_nickname,
              r.id AS receiver_id, r.student_no AS receiver_no, r.name AS receiver_name, r.nickname AS receiver_nickname
       FROM messages msg
       JOIN students s ON s.id = msg.sender_id
       JOIN students r ON r.id = msg.receiver_id
       WHERE msg.room_id = ?
       ORDER BY msg.created_at DESC`
    )
    .all(id);

  return NextResponse.json({
    room: {
      id: room.id,
      title: room.title,
      join_code: room.join_code,
      status: room.status,
      match_type: room.match_type,
      round_no: room.round_no,
      hint_stage: room.hint_stage,
      giver_role_name: room.giver_role_name || "마니또",
      receiver_role_name: room.receiver_role_name || "마니띠",
      start_at: room.start_at,
      reveal_at: room.reveal_at,
      created_at: room.created_at,
    },
    students,
    forbiddenPairs,
    matches,
    missions,
    missionLogs,
    messages,
  });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const db = getDb();
  const room = db.prepare("SELECT * FROM rooms WHERE id = ?").get(id) as
    | { admin_pin_hash: string }
    | undefined;
  if (!room) {
    return NextResponse.json({ error: "방을 찾을 수 없습니다." }, { status: 404 });
  }
  const body = await req.json();
  const pin = String(body.adminPin ?? "");
  if (hashSecret(pin) !== room.admin_pin_hash) {
    return NextResponse.json(
      { error: "관리 비밀번호가 올바르지 않습니다." },
      { status: 401 }
    );
  }
  return NextResponse.json({ ok: true });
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
  const db = getDb();

  const nextStatus = body.status ?? room.status;
  const nextMatchType = body.match_type ?? room.match_type;
  const nextHintStage =
    typeof body.hint_stage === "number" ? body.hint_stage : room.hint_stage;
  const nextTitle = body.title ? String(body.title).trim() : room.title;
  const nextGiverRole = body.giver_role_name
    ? String(body.giver_role_name).trim().slice(0, 20)
    : room.giver_role_name || "마니또";
  const nextReceiverRole = body.receiver_role_name
    ? String(body.receiver_role_name).trim().slice(0, 20)
    : room.receiver_role_name || "마니띠";
  const nextStartAt =
    body.start_at !== undefined ? body.start_at : room.start_at;
  const nextRevealAt =
    body.reveal_at !== undefined ? body.reveal_at : room.reveal_at;

  db.prepare(
    `UPDATE rooms SET title = ?, status = ?, match_type = ?, hint_stage = ?, giver_role_name = ?, receiver_role_name = ?, start_at = ?, reveal_at = ? WHERE id = ?`
  ).run(
    nextTitle,
    nextStatus,
    nextMatchType,
    nextHintStage,
    nextGiverRole,
    nextReceiverRole,
    nextStartAt,
    nextRevealAt,
    id
  );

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
  const db = getDb();
  db.prepare("DELETE FROM rooms WHERE id = ?").run(id);
  return NextResponse.json({ ok: true });
}
