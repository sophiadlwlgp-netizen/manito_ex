import { NextRequest } from "next/server";
import { getDb, hashSecret } from "./db";

export interface RoomRow {
  id: string;
  title: string;
  join_code: string;
  admin_pin_hash: string;
  status: "DRAFT" | "ACTIVE" | "REVEALED" | "CLOSED";
  match_type: "SINGLE_CYCLE" | "DERANGEMENT";
  round_no: number;
  hint_stage: number;
  giver_role_name: string;
  receiver_role_name: string;
  start_at: string | null;
  reveal_at: string | null;
  created_at: string;
}

export function verifyTeacherAccess(req: NextRequest, roomId: string): RoomRow | null {
  const db = getDb();
  const room = db
    .prepare("SELECT * FROM rooms WHERE id = ?")
    .get(roomId) as RoomRow | undefined;

  if (!room) return null;

  const pin = req.headers.get("x-admin-pin") ?? "";
  if (!pin || hashSecret(pin) !== room.admin_pin_hash) {
    return null;
  }
  return room;
}
