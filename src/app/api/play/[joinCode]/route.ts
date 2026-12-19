import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { authenticateStudent } from "@/lib/student-auth";
import { validateNickname } from "@/lib/validation";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ joinCode: string }> }
) {
  const { joinCode } = await context.params;
  const db = getDb();
  const room = db
    .prepare(
      "SELECT id, title, join_code, status, match_type, round_no, hint_stage, giver_role_name, receiver_role_name, reveal_at FROM rooms WHERE UPPER(join_code) = UPPER(?)"
    )
    .get(joinCode.trim()) as
    | {
        id: string;
        title: string;
        join_code: string;
        status: string;
        match_type: string;
        round_no: number;
        hint_stage: number;
        giver_role_name: string;
        receiver_role_name: string;
        reveal_at: string | null;
      }
    | undefined;

  if (!room) {
    return NextResponse.json(
      { error: "존재하지 않는 학급 코드입니다." },
      { status: 404 }
    );
  }

  const students = db
    .prepare(
      `SELECT id, student_no, name,
              CASE WHEN nickname IS NOT NULL THEN 1 ELSE 0 END AS has_nickname,
              CASE WHEN pin_hash IS NOT NULL THEN 1 ELSE 0 END AS has_pin
       FROM students
       WHERE room_id = ? AND is_active = 1
       ORDER BY student_no ASC, name ASC`
    )
    .all(room.id);

  return NextResponse.json({ room, students });
}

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
    return NextResponse.json(
      {
        error: auth.error,
        needsPinSetup: auth.needsPinSetup,
      },
      { status: auth.status }
    );
  }

  const { room, student } = auth;
  const db = getDb();

  // Enforce Korean-only <= 5 chars nickname on first login (or if reset by teacher)
  if (!student.nickname) {
    const rawNick = String(body.nickname ?? "");
    if (!rawNick.trim()) {
      return NextResponse.json(
        {
          error: "익명 소통을 위해 나만의 한글 별명(5자 이하)을 만들어 주세요.",
          needsNickname: true,
          studentName: student.name,
        },
        { status: 400 }
      );
    }
    const nickCheck = validateNickname(rawNick);
    if (!nickCheck.ok) {
      return NextResponse.json(
        {
          error: nickCheck.error,
          needsNickname: true,
          studentName: student.name,
        },
        { status: 400 }
      );
    }

    const dup = db
      .prepare("SELECT id FROM students WHERE room_id = ? AND nickname = ? AND id != ?")
      .get(room.id, nickCheck.value, student.id);
    if (dup) {
      return NextResponse.json(
        {
          error: "이미 다른 친구가 사용 중인 별명입니다. 다른 별명을 입력해 주세요.",
          needsNickname: true,
          studentName: student.name,
        },
        { status: 409 }
      );
    }

    db.prepare("UPDATE students SET nickname = ? WHERE id = ?").run(
      nickCheck.value,
      student.id
    );
    student.nickname = nickCheck.value;
  }

  // Fetch my receiver (the person I take care of)
  const myReceiver = db
    .prepare(
      `SELECT s.id, s.student_no, s.name, s.nickname, s.profile_hint
       FROM matches m
       JOIN students s ON s.id = m.receiver_id
       WHERE m.room_id = ? AND m.round_no = ? AND m.giver_id = ?`
    )
    .get(room.id, room.round_no, student.id) as
    | {
        id: string;
        student_no: number;
        name: string;
        nickname: string | null;
        profile_hint: string;
      }
    | undefined;

  // Fetch my giver (the person taking care of me) - keep identity secret unless REVEALED
  const myGiverRow = db
    .prepare(
      `SELECT s.id, s.student_no, s.name, s.nickname, s.profile_hint
       FROM matches m
       JOIN students s ON s.id = m.giver_id
       WHERE m.room_id = ? AND m.round_no = ? AND m.receiver_id = ?`
    )
    .get(room.id, room.round_no, student.id) as
    | {
        id: string;
        student_no: number;
        name: string;
        nickname: string | null;
        profile_hint: string;
      }
    | undefined;

  const myGiver = myGiverRow
    ? {
        id: myGiverRow.id,
        nickname: myGiverRow.nickname ?? "익명의 마니또",
        profile_hint: room.hint_stage >= 1 ? myGiverRow.profile_hint : "",
        revealedName: room.status === "REVEALED" ? myGiverRow.name : null,
        revealedNo: room.status === "REVEALED" ? myGiverRow.student_no : null,
      }
    : null;

  const missions = db
    .prepare(
      `SELECT mi.id, mi.title, mi.description, mi.day_label,
              CASE WHEN ml.id IS NOT NULL THEN 1 ELSE 0 END AS completed,
              COALESCE(ml.memo, '') AS memo
       FROM missions mi
       LEFT JOIN mission_logs ml ON ml.mission_id = mi.id AND ml.student_id = ?
       WHERE mi.room_id = ?
       ORDER BY mi.created_at ASC`
    )
    .all(student.id, room.id);

  const canViewReceived = room.status === "REVEALED";

  // Messages strictly separated into 2 channels.
  // While active, students can only see messages they sent; received messages unlock only after REVEALED.
  const toReceiverMessages = myReceiver
    ? db
        .prepare(
          `SELECT msg.id, msg.content, msg.created_at,
                  CASE WHEN msg.sender_id = ? THEN 'ME' ELSE 'OTHER' END AS author_role,
                  COALESCE(s.nickname, '익명') AS author_nickname
           FROM messages msg
           JOIN students s ON s.id = msg.sender_id
           WHERE msg.room_id = ? AND msg.is_deleted = 0
             AND (
               (msg.sender_id = ? AND msg.receiver_id = ? AND msg.direction = 'TO_RECEIVER')
               ${canViewReceived ? "OR (msg.sender_id = ? AND msg.receiver_id = ? AND msg.direction = 'TO_GIVER')" : ""}
             )
           ORDER BY msg.created_at ASC`
        )
        .all(
          ...(canViewReceived
            ? [student.id, room.id, student.id, myReceiver.id, myReceiver.id, student.id]
            : [student.id, room.id, student.id, myReceiver.id])
        )
    : [];

  const toGiverMessages = myGiverRow
    ? db
        .prepare(
          `SELECT msg.id, msg.content, msg.created_at,
                  CASE WHEN msg.sender_id = ? THEN 'ME' ELSE 'OTHER' END AS author_role,
                  COALESCE(s.nickname, '익명') AS author_nickname
           FROM messages msg
           JOIN students s ON s.id = msg.sender_id
           WHERE msg.room_id = ? AND msg.is_deleted = 0
             AND (
               (msg.sender_id = ? AND msg.receiver_id = ? AND msg.direction = 'TO_GIVER')
               ${canViewReceived ? "OR (msg.sender_id = ? AND msg.receiver_id = ? AND msg.direction = 'TO_RECEIVER')" : ""}
             )
           ORDER BY msg.created_at ASC`
        )
        .all(
          ...(canViewReceived
            ? [student.id, room.id, student.id, myGiverRow.id, myGiverRow.id, student.id]
            : [student.id, room.id, student.id, myGiverRow.id])
        )
    : [];

  return NextResponse.json({
    room: {
      id: room.id,
      title: room.title,
      join_code: room.join_code,
      status: room.status,
      round_no: room.round_no,
      hint_stage: room.hint_stage,
      giver_role_name: room.giver_role_name || "마니또",
      receiver_role_name: room.receiver_role_name || "마니띠",
      reveal_at: room.reveal_at,
    },
    canViewReceived,
    student: {
      id: student.id,
      student_no: student.student_no,
      name: student.name,
      nickname: student.nickname,
      profile_hint: student.profile_hint,
    },
    myReceiver: myReceiver ?? null,
    myGiver,
    missions,
    toReceiverMessages,
    toGiverMessages,
  });
}
