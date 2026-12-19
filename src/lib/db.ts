import { DatabaseSync } from "node:sqlite";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "manitto.db");

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;

  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  const db = new DatabaseSync(DB_PATH);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");

  db.exec(`
    CREATE TABLE IF NOT EXISTS rooms (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      join_code TEXT NOT NULL UNIQUE,
      admin_pin_hash TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'DRAFT',
      match_type TEXT NOT NULL DEFAULT 'SINGLE_CYCLE',
      round_no INTEGER NOT NULL DEFAULT 1,
      hint_stage INTEGER NOT NULL DEFAULT 0,
      giver_role_name TEXT NOT NULL DEFAULT '마니또',
      receiver_role_name TEXT NOT NULL DEFAULT '마니띠',
      start_at TEXT,
      reveal_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS students (
      id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL,
      student_no INTEGER NOT NULL,
      name TEXT NOT NULL,
      nickname TEXT,
      access_code TEXT NOT NULL,
      pin_hash TEXT,
      profile_hint TEXT DEFAULT '',
      has_drawn INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS matches (
      id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL,
      giver_id TEXT NOT NULL,
      receiver_id TEXT NOT NULL,
      round_no INTEGER NOT NULL DEFAULT 1,
      FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE,
      FOREIGN KEY (giver_id) REFERENCES students(id) ON DELETE CASCADE,
      FOREIGN KEY (receiver_id) REFERENCES students(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS forbidden_pairs (
      id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL,
      student_a_id TEXT NOT NULL,
      student_b_id TEXT NOT NULL,
      FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE,
      FOREIGN KEY (student_a_id) REFERENCES students(id) ON DELETE CASCADE,
      FOREIGN KEY (student_b_id) REFERENCES students(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS missions (
      id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      day_label TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS mission_logs (
      id TEXT PRIMARY KEY,
      mission_id TEXT NOT NULL,
      student_id TEXT NOT NULL,
      memo TEXT DEFAULT '',
      completed_at TEXT NOT NULL,
      UNIQUE(mission_id, student_id),
      FOREIGN KEY (mission_id) REFERENCES missions(id) ON DELETE CASCADE,
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL,
      sender_id TEXT NOT NULL,
      receiver_id TEXT NOT NULL,
      direction TEXT NOT NULL,
      content TEXT NOT NULL,
      is_flagged INTEGER NOT NULL DEFAULT 0,
      is_deleted INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE,
      FOREIGN KEY (sender_id) REFERENCES students(id) ON DELETE CASCADE,
      FOREIGN KEY (receiver_id) REFERENCES students(id) ON DELETE CASCADE
    );
  `);

  // Safe migration for existing databases
  try {
    db.exec("ALTER TABLE rooms ADD COLUMN start_at TEXT;");
  } catch {
    // Column already exists
  }
  try {
    db.exec("ALTER TABLE rooms ADD COLUMN giver_role_name TEXT NOT NULL DEFAULT '마니또';");
  } catch {
    // Column already exists
  }
  try {
    db.exec("ALTER TABLE rooms ADD COLUMN receiver_role_name TEXT NOT NULL DEFAULT '마니띠';");
  } catch {
    // Column already exists
  }
  try {
    db.exec("ALTER TABLE students ADD COLUMN has_drawn INTEGER NOT NULL DEFAULT 0;");
  } catch {
    // Column already exists
  }

  dbInstance = db;
  return db;
}

export function hashSecret(secret: string): string {
  return crypto.createHash("sha256").update(secret).digest("hex");
}

export function generateId(): string {
  return crypto.randomUUID();
}

export function generateJoinCode(length = 6): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < length; i += 1) {
    code += chars[crypto.randomInt(0, chars.length)];
  }
  return code;
}

export function generateStudentAccessCode(length = 5): string {
  const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  let code = "";
  for (let i = 0; i < length; i += 1) {
    code += chars[crypto.randomInt(0, chars.length)];
  }
  return code;
}

export const DEFAULT_MISSIONS = [
  {
    day_label: "Day 1",
    title: "눈 마주치면 환하게 웃어주기",
    description: "오늘 하루 마니띠와 눈이 마주쳤을 때 따뜻한 미소를 보내 보세요.",
  },
  {
    day_label: "Day 2",
    title: "익명 칭찬 쪽지 남기기",
    description: "익명 쪽지함을 통해 상대방의 장점이나 고마웠던 점을 한 가지 적어 보내요.",
  },
  {
    day_label: "Day 3",
    title: "작은 도움 건네기",
    description: "필기구 빌려주기, 물건 주워주기, 자리 정리 돕기 등 소소한 배려를 실천해 보세요.",
  },
  {
    day_label: "Day 4",
    title: "응원 한 마디 전하기",
    description: "오늘 하루도 힘낼 수 있도록 익명 쪽지로 따뜻한 응원 메시지를 보내 보세요.",
  },
];
