"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  Lock,
  Users,
  ArrowLeft,
  ArrowRight,
  Sparkles,
  Calendar,
} from "lucide-react";

interface RoomSummary {
  id: string;
  title: string;
  join_code: string;
  status: "DRAFT" | "ACTIVE" | "REVEALED" | "CLOSED";
  match_type: "SINGLE_CYCLE" | "DERANGEMENT";
  round_no: number;
  start_at: string | null;
  reveal_at: string | null;
  student_count: number;
  created_at: string;
}

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  DRAFT: { label: "준비 중", cls: "bg-slate-100 text-slate-700" },
  ACTIVE: { label: "진행 중", cls: "bg-emerald-100 text-emerald-700" },
  REVEALED: { label: "공개 완료", cls: "bg-indigo-100 text-indigo-700" },
  CLOSED: { label: "종료", cls: "bg-rose-100 text-rose-700" },
};

export default function TeacherDashboardPage() {
  const router = useRouter();
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [loading, setLoading] = useState(true);

  // Create form
  const [title, setTitle] = useState("");
  const [adminPin, setAdminPin] = useState("");
  const [matchType, setMatchType] = useState<"SINGLE_CYCLE" | "DERANGEMENT">(
    "SINGLE_CYCLE"
  );
  const [startAt, setStartAt] = useState("");
  const [revealAt, setRevealAt] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");

  // PIN modal
  const [selectedRoom, setSelectedRoom] = useState<RoomSummary | null>(null);
  const [enterPin, setEnterPin] = useState("");
  const [pinError, setPinError] = useState("");

  const fetchRooms = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/rooms");
      const data = await res.json();
      setRooms(data.rooms ?? []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRooms();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError("");
    setCreating(true);
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          adminPin,
          matchType,
          startAt: startAt || null,
          revealAt: revealAt || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCreateError(data.error ?? "방 생성 실패");
        return;
      }
      sessionStorage.setItem(`teacher_pin_${data.room.id}`, adminPin);
      router.push(`/teacher/room/${data.room.id}/manage`);
    } catch {
      setCreateError("네트워크 오류가 발생했습니다.");
    } finally {
      setCreating(false);
    }
  };

  const handleOpenRoom = (room: RoomSummary) => {
    const saved = sessionStorage.getItem(`teacher_pin_${room.id}`);
    if (saved) {
      router.push(`/teacher/room/${room.id}/manage`);
      return;
    }
    setSelectedRoom(room);
    setEnterPin("");
    setPinError("");
  };

  const handleVerifyPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRoom) return;
    setPinError("");
    const res = await fetch(`/api/rooms/${selectedRoom.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ adminPin: enterPin }),
    });
    if (!res.ok) {
      const data = await res.json();
      setPinError(data.error ?? "비밀번호가 올바르지 않습니다.");
      return;
    }
    sessionStorage.setItem(`teacher_pin_${selectedRoom.id}`, enterPin);
    router.push(`/teacher/room/${selectedRoom.id}/manage`);
  };

  return (
    <div className="min-h-screen bg-[#faf9f6] px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-5xl">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            홈으로
          </Link>
          <span className="text-xs font-semibold text-amber-700 bg-amber-100 px-3 py-1 rounded-full">
            교사 관리 대시보드
          </span>
        </div>

        <h1 className="mt-4 text-3xl font-extrabold text-slate-900">
          학급 마니또 방 관리
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          새로운 마니또 방을 만들거나 기존에 만든 학급 방에 입장하세요.
        </p>

        <div className="mt-8 grid gap-8 lg:grid-cols-5">
          {/* Create Room Form */}
          <div className="lg:col-span-2">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                <Plus className="h-5 w-5 text-indigo-600" />
                새 마니또 방 만들기
              </h2>

              <form onSubmit={handleCreate} className="mt-5 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600">
                    방 이름 (학급 / 회차)
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="예: 3학년 2반 1학기 마니또"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600">
                    교사 관리 비밀번호 (4자 이상)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={4}
                    value={adminPin}
                    onChange={(e) => setAdminPin(e.target.value)}
                    placeholder="방 관리 시 사용할 비밀번호"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600">
                    매칭 방식
                  </label>
                  <select
                    value={matchType}
                    onChange={(e) =>
                      setMatchType(e.target.value as "SINGLE_CYCLE" | "DERANGEMENT")
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="SINGLE_CYCLE">
                      단일 순환 고리 (꼬리물기 추천)
                    </option>
                    <option value="DERANGEMENT">완전 순열 (무작위 1:1)</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600">
                      마니또 시작일 (선택)
                    </label>
                    <input
                      type="date"
                      value={startAt}
                      onChange={(e) => setStartAt(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600">
                      공개 예정일 (선택)
                    </label>
                    <input
                      type="date"
                      value={revealAt}
                      min={startAt || undefined}
                      onChange={(e) => setRevealAt(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>

                {createError && (
                  <p className="text-xs font-medium text-rose-600">{createError}</p>
                )}

                <button
                  type="submit"
                  disabled={creating}
                  className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-bold text-white transition hover:bg-indigo-700 disabled:opacity-50"
                >
                  {creating ? "생성 중..." : "방 만들고 학생 등록하기"}
                </button>
              </form>
            </div>
          </div>

          {/* Room List */}
          <div className="lg:col-span-3">
            <h2 className="text-lg font-bold text-slate-900">생성된 방 목록</h2>
            {loading ? (
              <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                목록을 불러오는 중입니다...
              </div>
            ) : rooms.length === 0 ? (
              <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white/70 p-10 text-center">
                <Sparkles className="mx-auto h-8 w-8 text-amber-500" />
                <p className="mt-3 text-sm font-medium text-slate-700">
                  아직 생성된 마니또 방이 없습니다.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  왼쪽에서 첫 번째 학급 마니또 방을 만들어 보세요!
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {rooms.map((room) => {
                  const badge = STATUS_BADGE[room.status] ?? STATUS_BADGE.DRAFT;
                  return (
                    <button
                      key={room.id}
                      onClick={() => handleOpenRoom(room)}
                      className="flex w-full items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-indigo-300 hover:shadow-md"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                          <span className="text-xs font-semibold text-slate-500">
                            {room.round_no}회차 · 코드 {room.join_code}
                          </span>
                        </div>
                        <h3 className="mt-1.5 text-base font-bold text-slate-900">
                          {room.title}
                        </h3>
                        <div className="mt-2 flex items-center gap-4 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3.5 w-3.5" />
                            학생 {room.student_count}명
                          </span>
                          {(room.start_at || room.reveal_at) && (
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3.5 w-3.5" />
                              {room.start_at ? `시작 ${room.start_at}` : ""}
                              {room.start_at && room.reveal_at ? " ~ " : ""}
                              {room.reveal_at ? `공개 ${room.reveal_at}` : ""}
                            </span>
                          )}
                        </div>
                      </div>
                      <ArrowRight className="h-5 w-5 text-slate-400" />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* PIN Modal */}
      {selectedRoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl">
            <div className="flex items-center gap-2 text-slate-900">
              <Lock className="h-5 w-5 text-indigo-600" />
              <h3 className="text-lg font-bold">교사 비밀번호 확인</h3>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              <strong>{selectedRoom.title}</strong> 관리 페이지로 이동합니다.
            </p>
            <form onSubmit={handleVerifyPin} className="mt-4 space-y-3">
              <input
                type="password"
                autoFocus
                value={enterPin}
                onChange={(e) => setEnterPin(e.target.value)}
                placeholder="관리 비밀번호 입력"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
              {pinError && (
                <p className="text-xs font-medium text-rose-600">{pinError}</p>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedRoom(null)}
                  className="flex-1 rounded-xl border border-slate-200 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  취소
                </button>
                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-indigo-600 py-2.5 text-sm font-bold text-white hover:bg-indigo-700"
                >
                  확인
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
