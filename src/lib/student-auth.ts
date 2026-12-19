import { getDb, hashSecret } from "./db";
import { RoomRow } from "./auth";

export interface StudentRow {
  id: string;
  room_id: string;
  student_no: number;
  name: string;
  nickname: string | null;
  access_code: string;
  pin_hash: string | null;
  profile_hint: string;
  is_active: number;
}

export function authenticateStudent(params: {
  joinCode: string;
  accessCode?: string;
  studentId?: string;
  pin?: string;
}):
  | { ok: true; room: RoomRow; student: StudentRow }
  | { ok: false; status: number; error: string; needsPinSetup?: boolean; needsNickname?: boolean } {
  const db = getDb();
  const room = db
    .prepare("SELECT * FROM rooms WHERE UPPER(join_code) = UPPER(?)")
    .get(params.joinCode.trim()) as RoomRow | undefined;

  if (!room) {
    return { ok: false, status: 404, error: "존재하지 않는 학급 코드입니다." };
  }

  let student: StudentRow | undefined;

  if (params.accessCode) {
    student = db
      .prepare(
        "SELECT * FROM students WHERE room_id = ? AND UPPER(access_code) = UPPER(?) AND is_active = 1"
      )
      .get(room.id, params.accessCode.trim()) as StudentRow | undefined;
    if (!student) {
      return { ok: false, status: 401, error: "개인 입장 코드가 올바르지 않습니다." };
    }
  } else if (params.studentId) {
    student = db
      .prepare("SELECT * FROM students WHERE id = ? AND room_id = ? AND is_active = 1")
      .get(params.studentId, room.id) as StudentRow | undefined;
    if (!student) {
      return { ok: false, status: 404, error: "학생 정보를 찾을 수 없습니다." };
    }

    const pin = String(params.pin ?? "").trim();
    if (!student.pin_hash) {
      if (pin.length < 4) {
        return {
          ok: false,
          status: 400,
          error: "최초 접속입니다. 4자리 이상 개인 PIN을 설정해 주세요.",
          needsPinSetup: true,
        };
      }
      const nextHash = hashSecret(pin);
      db.prepare("UPDATE students SET pin_hash = ? WHERE id = ?").run(nextHash, student.id);
      student.pin_hash = nextHash;
    } else if (hashSecret(pin) !== student.pin_hash) {
      return { ok: false, status: 401, error: "개인 PIN이 올바르지 않습니다." };
    }
  } else {
    return { ok: false, status: 400, error: "입장 코드 또는 학생 정보를 입력해 주세요." };
  }

  return { ok: true, room, student };
}
