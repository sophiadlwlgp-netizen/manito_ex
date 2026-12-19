"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import confetti from "canvas-confetti";
import {
  Sparkles,
  CheckCircle2,
  EyeOff,
  Shuffle,
  UserCheck,
  RotateCcw,
} from "lucide-react";

interface Student {
  id: string;
  student_no: number;
  name: string;
  nickname: string | null;
  has_drawn: number;
  is_active: number;
}

interface MatchRow {
  giver_id: string;
  receiver_id: string;
  giver_no: number;
  giver_name: string;
  receiver_no: number;
  receiver_name: string;
  receiver_nickname: string | null;
}

interface RoomData {
  id: string;
  title: string;
  status: string;
  match_type: "SINGLE_CYCLE" | "DERANGEMENT";
  round_no: number;
  giver_role_name: string;
  receiver_role_name: string;
}

export default function TeacherDrawWindowPage() {
  const params = useParams<{ id: string }>();
  const roomId = params.id;

  const [adminPin, setAdminPin] = useState("");
  const [pinInput, setPinInput] = useState("");
  const [authError, setAuthError] = useState("");

  const [room, setRoom] = useState<RoomData | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [matches, setMatches] = useState<MatchRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [matchType, setMatchType] = useState<"SINGLE_CYCLE" | "DERANGEMENT">(
    "SINGLE_CYCLE"
  );
  const [excludePrev, setExcludePrev] = useState(true);
  const [matchError, setMatchError] = useState("");

  // Kiosk draw state
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [isRevealed, setIsRevealed] = useState(false);

  const loadData = useCallback(
    async (pin: string) => {
      setLoading(true);
      try {
        const res = await fetch(`/api/rooms/${roomId}`, {
          headers: { "x-admin-pin": pin },
        });
        if (!res.ok) {
          setAdminPin("");
          setLoading(false);
          return;
        }
        const data = await res.json();
        setRoom(data.room);
        setMatchType(data.room.match_type);
        setStudents(
          (data.students ?? []).filter((s: Student) => s.is_active === 1)
        );
        setMatches(data.matches ?? []);
      } finally {
        setLoading(false);
      }
    },
    [roomId]
  );

  useEffect(() => {
    const saved = sessionStorage.getItem(`teacher_pin_${roomId}`) ?? "";
    if (saved) {
      setAdminPin(saved);
      loadData(saved);
    } else {
      setLoading(false);
    }
  }, [roomId, loadData]);

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    const res = await fetch(`/api/rooms/${roomId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ adminPin: pinInput }),
    });
    if (!res.ok) {
      setAuthError("관리 비밀번호가 올바르지 않습니다.");
      return;
    }
    sessionStorage.setItem(`teacher_pin_${roomId}`, pinInput);
    setAdminPin(pinInput);
    loadData(pinInput);
  };

  const handleRunMatch = async () => {
    setMatchError("");
    const res = await fetch(`/api/rooms/${roomId}/match`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-admin-pin": adminPin,
      },
      body: JSON.stringify({
        action: "confirm",
        matchType,
        excludePreviousRound: excludePrev,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMatchError(data.error ?? "매칭 생성 실패");
      return;
    }
    loadData(adminPin);
  };

  const handleRevealTarget = () => {
    setIsRevealed(true);
    confetti({ particleCount: 70, spread: 65, origin: { y: 0.6 } });
  };

  const handleDoneAndHide = async () => {
    if (!selectedStudent) return;
    await fetch(`/api/rooms/${roomId}/students`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-admin-pin": adminPin,
      },
      body: JSON.stringify({ studentId: selectedStudent.id, has_drawn: true }),
    });
    setIsRevealed(false);
    setSelectedStudent(null);
    loadData(adminPin);
  };

  const handleResetDraw = async (studentId: string) => {
    await fetch(`/api/rooms/${roomId}/students`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-admin-pin": adminPin,
      },
      body: JSON.stringify({ studentId, has_drawn: false }),
    });
    loadData(adminPin);
  };

  if (!adminPin && !loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#faf9f6] p-4">
        <div className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-7 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">교사 인증</h1>
          <p className="mt-1 text-xs text-slate-600">
            매칭 · 뽑기 창을 열려면 관리 비밀번호를 입력해 주세요.
          </p>
          <form onSubmit={handlePinSubmit} className="mt-4 space-y-3">
            <input
              type="password"
              autoFocus
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="관리 비밀번호"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
            {authError && (
              <p className="text-xs font-medium text-rose-600">{authError}</p>
            )}
            <button
              type="submit"
              className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-bold text-white"
            >
              확인
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (loading || !room) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
        불러오는 중...
      </div>
    );
  }

  const giverRole = room.giver_role_name || "마니또";
  const receiverRole = room.receiver_role_name || "마니띠";
  const drawnCount = students.filter((s) => s.has_drawn === 1).length;
  const targetMatch = selectedStudent
    ? matches.find((m) => m.giver_id === selectedStudent.id)
    : null;

  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-50/80 via-[#faf9f6] to-amber-50/60 px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-5xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-3 py-1 text-xs font-bold text-indigo-700">
              <Sparkles className="h-3.5 w-3.5" />
              {room.title} · {room.round_no}회차
            </span>
            <h1 className="mt-2 text-2xl font-black text-slate-900 sm:text-3xl">
              내 {receiverRole} 뽑기 & 확인 창
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              학생이 한 명씩 교사 컴퓨터 앞으로 나와 본인 이름을 누르고 자신이
              챙겨줄 <strong>{receiverRole}</strong>를 확인합니다.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-xl bg-white px-4 py-2 text-sm font-bold text-slate-700 shadow-sm border border-slate-200">
              확인 완료 {drawnCount} / {students.length}명
            </span>
            <button
              onClick={() => window.close()}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              창 닫기
            </button>
          </div>
        </div>

        {/* Step 1: If no matching yet, teacher sets up matching */}
        {matches.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <Shuffle className="h-5 w-5 text-indigo-600" />
              아직 매칭이 생성되지 않았습니다
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              먼저 매칭을 생성하면 학생들이 한 명씩 나와 자신의 {receiverRole}를
              뽑아 확인할 수 있습니다. (등록된 활성 학생: {students.length}명)
            </p>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-600">
                  매칭 방식
                </label>
                <select
                  value={matchType}
                  onChange={(e) =>
                    setMatchType(e.target.value as "SINGLE_CYCLE" | "DERANGEMENT")
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                >
                  <option value="SINGLE_CYCLE">
                    단일 순환 고리 (꼬리물기 추천)
                  </option>
                  <option value="DERANGEMENT">완전 순열 (무작위 1:1)</option>
                </select>
              </div>
              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={excludePrev}
                    onChange={(e) => setExcludePrev(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                  />
                  이전 회차 동일 짝 제외
                </label>
              </div>
            </div>

            {matchError && (
              <p className="mt-3 rounded-xl bg-rose-50 p-3 text-xs font-semibold text-rose-600">
                {matchError}
              </p>
            )}

            <button
              onClick={handleRunMatch}
              className="mt-5 w-full rounded-2xl bg-indigo-600 py-3.5 text-base font-bold text-white hover:bg-indigo-700"
            >
              매칭 시작하기 (비밀 배정)
            </button>
          </div>
        ) : selectedStudent ? (
          /* Student Draw / Reveal Kiosk Card */
          <div className="mx-auto mt-10 max-w-lg rounded-3xl border-2 border-indigo-200 bg-white p-8 text-center shadow-lg">
            <span className="rounded-full bg-indigo-50 px-3.5 py-1 text-xs font-bold text-indigo-700">
              {selectedStudent.student_no}번 {selectedStudent.name} ({giverRole})
            </span>

            {!isRevealed ? (
              <div className="mt-6">
                <h2 className="text-2xl font-extrabold text-slate-900">
                  주변 친구가 화면을 보지 않게 해주세요!
                </h2>
                <p className="mt-2 text-sm text-slate-500">
                  준비되었으면 아래 버튼을 눌러 내가 챙겨줄{" "}
                  <strong>{receiverRole}</strong>를 확인하세요.
                </p>

                <button
                  onClick={handleRevealTarget}
                  className="mt-7 w-full rounded-2xl bg-indigo-600 py-4 text-lg font-extrabold text-white shadow-md transition hover:bg-indigo-700"
                >
                  🎲 내 {receiverRole} 뽑기!
                </button>
                <button
                  onClick={() => setSelectedStudent(null)}
                  className="mt-3 w-full rounded-xl py-2.5 text-sm font-semibold text-slate-500 hover:bg-slate-100"
                >
                  취소하고 돌아가기
                </button>
              </div>
            ) : (
              <div className="mt-6">
                <p className="text-sm font-bold text-slate-500">
                  내가 몰래 챙겨줄 {receiverRole}는 바로...
                </p>
                <div className="mt-4 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 p-7 text-white shadow-inner">
                  <p className="text-4xl font-black">
                    {targetMatch?.receiver_no}번 {targetMatch?.receiver_name}
                  </p>
                  <p className="mt-2 text-xs text-indigo-100">
                    이름을 꼭 기억하고 다른 친구에게는 비밀로 해 주세요!
                  </p>
                </div>

                <button
                  onClick={handleDoneAndHide}
                  className="mt-7 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 py-4 text-base font-extrabold text-white hover:bg-slate-800"
                >
                  <EyeOff className="h-5 w-5" />
                  확인 완료 · 화면 가리기 (다음 친구 차례)
                </button>
              </div>
            )}
          </div>
        ) : (
          /* Student Selection Grid */
          <div className="mt-8">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                <UserCheck className="h-5 w-5 text-indigo-600" />
                본인 이름을 선택하세요
              </h2>
              <button
                onClick={handleRunMatch}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                새 회차로 다시 매칭하기
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 md:grid-cols-4">
              {students.map((s) => {
                const done = s.has_drawn === 1;
                return (
                  <div
                    key={s.id}
                    className={`rounded-2xl border p-4 transition ${
                      done
                        ? "border-emerald-200 bg-emerald-50/70"
                        : "border-slate-200 bg-white shadow-sm hover:border-indigo-400 hover:shadow-md"
                    }`}
                  >
                    <button
                      onClick={() => {
                        setSelectedStudent(s);
                        setIsRevealed(false);
                      }}
                      className="w-full text-left"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-500">
                          {s.student_no}번
                        </span>
                        {done && (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        )}
                      </div>
                      <p className="mt-1 text-lg font-extrabold text-slate-900">
                        {s.name}
                      </p>
                      <p className="mt-2 text-xs font-semibold text-indigo-600">
                        {done ? "확인 완료 (다시 보기)" : `${receiverRole} 뽑기 →`}
                      </p>
                    </button>
                    {done && (
                      <button
                        onClick={() => handleResetDraw(s.id)}
                        className="mt-2 text-[11px] font-medium text-slate-400 hover:text-slate-700"
                      >
                        미확인으로 되돌리기
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
