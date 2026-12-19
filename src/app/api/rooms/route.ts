import { NextRequest, NextResponse } from "next/server";
import {
  DEFAULT_MISSIONS,
  generateId,
  generateJoinCode,
  getDb,
  hashSecret,
} from "@/lib/db";

export async function GET() {
  const db = getDb();
  const rooms = db
    .prepare(
      `SELECT r.id, r.title, r.join_code, r.status, r.match_type, r.round_no, r.start_at, r.reveal_at, r.created_at,
              (SELECT COUNT(*) FROM students s WHERE s.room_id = r.id AND s.is_active = 1) AS student_count
       FROM rooms r
       ORDER BY r.created_at DESC`
    )
    .all();

  return NextResponse.json({ rooms });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const title = String(body.title ?? "").trim();
    const adminPin = String(body.adminPin ?? "").trim();
    const matchType =
      body.matchType === "DERANGEMENT" ? "DERANGEMENT" : "SINGLE_CYCLE";
    const startAt = body.startAt ? String(body.startAt) : null;
    const revealAt = body.revealAt ? String(body.revealAt) : null;

    if (!title) {
      return NextResponse.json(
        { error: "방 이름을 입력해 주세요." },
        { status: 400 }
      );
    }
    if (startAt && revealAt && startAt > revealAt) {
      return NextResponse.json(
        { error: "마니또 시작일은 공개 예정일보다 늦을 수 없습니다." },
        { status: 400 }
      );
    }
    if (adminPin.length < 4) {
      return NextResponse.json(
        { error: "교사 관리 비밀번호는 4자 이상이어야 합니다." },
        { status: 400 }
      );
    }

    const db = getDb();
    let joinCode = generateJoinCode(6);
    while (db.prepare("SELECT id FROM rooms WHERE join_code = ?").get(joinCode)) {
      joinCode = generateJoinCode(6);
    }

    const roomId = generateId();
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO rooms (id, title, join_code, admin_pin_hash, status, match_type, round_no, hint_stage, start_at, reveal_at, created_at)
       VALUES (?, ?, ?, ?, 'DRAFT', ?, 1, 0, ?, ?, ?)`
    ).run(roomId, title, joinCode, hashSecret(adminPin), matchType, startAt, revealAt, now);

    const insertMission = db.prepare(
      `INSERT INTO missions (id, room_id, title, description, day_label, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    for (const m of DEFAULT_MISSIONS) {
      insertMission.run(generateId(), roomId, m.title, m.description, m.day_label, now);
    }

    return NextResponse.json(
      {
        room: {
          id: roomId,
          title,
          join_code: joinCode,
          status: "DRAFT",
          match_type: matchType,
          round_no: 1,
          start_at: startAt,
          reveal_at: revealAt,
          created_at: now,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { error: "방 생성 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
