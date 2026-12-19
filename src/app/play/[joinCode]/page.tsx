"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  Eye,
  EyeOff,
  Send,
  CheckCircle2,
  Circle,
  Sparkles,
  HeartHandshake,
  ShieldAlert,
  LogOut,
  ArrowLeft,
  RefreshCw,
  Lock,
} from "lucide-react";
import { validateNickname } from "@/lib/validation";

interface PublicStudent {
  id: string;
  student_no: number;
  name: string;
  has_nickname: number;
  has_pin: number;
}

interface PlaySession {
  room: {
    id: string;
    title: string;
    join_code: string;
    status: "DRAFT" | "ACTIVE" | "REVEALED" | "CLOSED";
    round_no: number;
    hint_stage: number;
    giver_role_name: string;
    receiver_role_name: string;
  };
  canViewReceived: boolean;
  student: {
    id: string;
    student_no: number;
    name: string;
    nickname: string;
    profile_hint: string;
  };
  myReceiver: {
    id: string;
    student_no: number;
    name: string;
    nickname: string | null;
    profile_hint: string;
  } | null;
  myGiver: {
    id: string;
    nickname: string;
    profile_hint: string;
    revealedName: string | null;
    revealedNo: number | null;
  } | null;
  missions: Array<{
    id: string;
    title: string;
    description: string;
    day_label: string;
    completed: number;
    memo: string;
  }>;
  toReceiverMessages: Array<{
    id: string;
    content: string;
    created_at: string;
    author_role: "ME" | "OTHER";
    author_nickname: string;
  }>;
  toGiverMessages: Array<{
    id: string;
    content: string;
    created_at: string;
    author_role: "ME" | "OTHER";
    author_nickname: string;
  }>;
}

export default function StudentPlayPage() {
  const params = useParams<{ joinCode: string }>();
  const joinCode = decodeURIComponent(params.joinCode);

  const [roomInfo, setRoomInfo] = useState<{ title: string; join_code: string } | null>(
    null
  );
  const [studentList, setStudentList] = useState<PublicStudent[]>([]);
  const [loadError, setLoadError] = useState("");

  // Auth form
  const [authMode, setAuthMode] = useState<"pin" | "code">("pin");
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [pin, setPin] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const [nickname, setNickname] = useState("");
  const [needsNickname, setNeedsNickname] = useState(false);
  const [authError, setAuthError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  // Active session
  const [session, setSession] = useState<PlaySession | null>(null);
  const [revealTarget, setRevealTarget] = useState(false);
  const [msgTab, setMsgTab] = useState<"TO_RECEIVER" | "TO_GIVER">("TO_RECEIVER");
  const [msgInput, setMsgInput] = useState("");
  const [msgError, setMsgError] = useState("");
  const [hintInput, setHintInput] = useState("");
  const [hintSaved, setHintSaved] = useState(false);

  const fetchRoomPublic = useCallback(async () => {
    try {
      const res = await fetch(`/api/play/${encodeURIComponent(joinCode)}`);
      const data = await res.json();
      if (!res.ok) {
        setLoadError(data.error ?? "학급 방을 찾을 수 없습니다.");
        return;
      }
      setRoomInfo(data.room);
      setStudentList(data.students ?? []);
    } catch {
      setLoadError("서버에 연결할 수 없습니다.");
    }
  }, [joinCode]);

  const performLogin = useCallback(
    async (creds: {
      studentId?: string;
      pin?: string;
      accessCode?: string;
      nickname?: string;
    }) => {
      setLoggingIn(true);
      setAuthError("");
      try {
        const res = await fetch(`/api/play/${encodeURIComponent(joinCode)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(creds),
        });
        const data = await res.json();
        if (!res.ok) {
          if (data.needsNickname) {
            setNeedsNickname(true);
          }
          setAuthError(data.error ?? "입장에 실패했습니다.");
          return;
        }
        sessionStorage.setItem(
          `student_creds_${joinCode}`,
          JSON.stringify({
            studentId: creds.studentId,
            pin: creds.pin,
            accessCode: creds.accessCode,
          })
        );
        setSession(data);
        setHintInput(data.student.profile_hint ?? "");
        setNeedsNickname(false);
      } catch {
        setAuthError("네트워크 오류가 발생했습니다.");
      } finally {
        setLoggingIn(false);
      }
    },
    [joinCode]
  );

  useEffect(() => {
    fetchRoomPublic();
    const saved = sessionStorage.getItem(`student_creds_${joinCode}`);
    if (saved) {
      try {
        performLogin(JSON.parse(saved));
      } catch {
        // ignore invalid cache
      }
    }
  }, [fetchRoomPublic, joinCode, performLogin]);

  const selectedStudentObj = studentList.find((s) => s.id === selectedStudentId);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (needsNickname) {
      const check = validateNickname(nickname);
      if (!check.ok) {
        setAuthError(check.error ?? "올바른 한글 별명을 입력해 주세요.");
        return;
      }
    }

    await performLogin(
      authMode === "code"
        ? { accessCode, nickname: nickname || undefined }
        : {
            studentId: selectedStudentId,
            pin,
            nickname: nickname || undefined,
          }
    );
  };

  const refreshSession = async () => {
    const saved = sessionStorage.getItem(`student_creds_${joinCode}`);
    if (saved) {
      await performLogin(JSON.parse(saved));
    }
  };

  const getSavedCreds = () => {
    const saved = sessionStorage.getItem(`student_creds_${joinCode}`);
    return saved ? JSON.parse(saved) : {};
  };

  const handleToggleMission = async (missionId: string) => {
    const creds = getSavedCreds();
    await fetch(`/api/play/${encodeURIComponent(joinCode)}/actions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...creds, action: "complete_mission", missionId }),
    });
    refreshSession();
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsgError("");
    if (!msgInput.trim()) return;
    const creds = getSavedCreds();
    const res = await fetch(`/api/play/${encodeURIComponent(joinCode)}/actions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...creds,
        action: "send_message",
        direction: msgTab,
        content: msgInput,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsgError(data.error ?? "전송 실패");
      return;
    }
    setMsgInput("");
    refreshSession();
  };

  const handleSaveHint = async () => {
    const creds = getSavedCreds();
    await fetch(`/api/play/${encodeURIComponent(joinCode)}/actions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...creds,
        action: "update_hint",
        profileHint: hintInput,
      }),
    });
    setHintSaved(true);
    setTimeout(() => setHintSaved(false), 2000);
  };

  const handleLogout = () => {
    sessionStorage.removeItem(`student_creds_${joinCode}`);
    setSession(null);
    setPin("");
    setAccessCode("");
    setNickname("");
    setNeedsNickname(false);
  };

  if (loadError) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#faf9f6] p-6 text-center">
        <p className="text-base font-bold text-rose-600">{loadError}</p>
        <Link
          href="/"
          className="mt-4 inline-flex items-center gap-1 rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          홈으로 돌아가기
        </Link>
      </div>
    );
  }

  // Login screen
  if (!session) {
    const showNicknameField =
      needsNickname || (authMode === "pin" && selectedStudentObj?.has_nickname === 0);

    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-indigo-50/70 to-[#faf9f6] p-4">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-7 shadow-sm">
          <Link
            href="/"
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            홈으로
          </Link>

          <div className="mt-3">
            <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-bold text-indigo-700">
              코드 {joinCode}
            </span>
            <h1 className="mt-2 text-2xl font-extrabold text-slate-900">
              {roomInfo?.title ?? "우리 반 마니또"}
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              본인을 선택하고 입장하면 내 마니또를 확인할 수 있어요.
            </p>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setAuthMode("pin");
                setAuthError("");
              }}
              className={`rounded-lg py-2 text-xs font-bold transition ${
                authMode === "pin"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500"
              }`}
            >
              이름 + PIN 입장
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode("code");
                setAuthError("");
              }}
              className={`rounded-lg py-2 text-xs font-bold transition ${
                authMode === "code"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500"
              }`}
            >
              개인 코드로 입장
            </button>
          </div>

          <form onSubmit={handleLoginSubmit} className="mt-5 space-y-4">
            {authMode === "pin" ? (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-600">
                    내 이름 선택
                  </label>
                  <select
                    required
                    value={selectedStudentId}
                    onChange={(e) => {
                      setSelectedStudentId(e.target.value);
                      setAuthError("");
                    }}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                  >
                    <option value="">이름을 선택하세요</option>
                    {studentList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.student_no}번 {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600">
                    {selectedStudentObj && selectedStudentObj.has_pin === 0
                      ? "새 개인 PIN 설정 (4자리 이상)"
                      : "개인 PIN 입력"}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={4}
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="숫자 4자리 이상 (예: 1234)"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-600">
                  선생님께 받은 개인 입장 코드 (5자리)
                </label>
                <input
                  type="text"
                  required
                  value={accessCode}
                  onChange={(e) => setAccessCode(e.target.value.toUpperCase())}
                  placeholder="예: 7K2MP"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-center font-mono text-base font-bold uppercase tracking-widest"
                />
              </div>
            )}

            {showNicknameField && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
                <label className="block text-xs font-bold text-amber-900">
                  익명 소통용 나만의 별명 만들기 (필수)
                </label>
                <p className="mt-0.5 text-[11px] text-amber-800">
                  <strong>한글만</strong> 입력할 수 있으며 <strong>5자 이하</strong>여야
                  합니다. (선생님께는 실명과 함께 표시됩니다)
                </p>
                <input
                  type="text"
                  required
                  maxLength={5}
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="예: 반짝별 (한글 1~5자)"
                  className="mt-2 w-full rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-sm font-bold text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            )}

            {authError && (
              <p className="rounded-xl bg-rose-50 p-3 text-xs font-semibold text-rose-600">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-bold text-white transition hover:bg-indigo-700 disabled:opacity-50"
            >
              {loggingIn ? "확인 중..." : "마니또 시작하기"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const activeMessages =
    msgTab === "TO_RECEIVER" ? session.toReceiverMessages : session.toGiverMessages;
  const giverRole = session.room.giver_role_name || "마니또";
  const receiverRole = session.room.receiver_role_name || "마니띠";
  const sentMessagesOnly = activeMessages.filter((m) => m.author_role === "ME");
  const receivedMessagesOnly = activeMessages.filter(
    (m) => m.author_role === "OTHER"
  );

  return (
    <div className="min-h-screen bg-[#faf9f6] pb-16">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white px-4 py-4">
        <div className="mx-auto flex max-w-2xl items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-indigo-600">
              {session.room.title} · {session.room.round_no}회차
            </p>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-extrabold text-slate-900">
                {session.student.student_no}번 {session.student.name}
              </h1>
              <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-bold text-indigo-700">
                별명: {session.student.nickname}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={refreshSession}
              title="새로고침"
              className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
            <button
              onClick={handleLogout}
              title="나가기"
              className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto mt-6 max-w-2xl space-y-6 px-4">
        {/* Revealed banner if REVEALED */}
        {session.room.status === "REVEALED" && session.myGiver?.revealedName && (
          <div className="rounded-3xl bg-gradient-to-r from-amber-400 to-rose-400 p-6 text-white shadow-md">
            <p className="text-xs font-bold uppercase tracking-wider text-white/90">
              🎉 {giverRole} 최종 공개
            </p>
            <h2 className="mt-1 text-2xl font-black">
              나를 챙겨준 {giverRole}는 {session.myGiver.revealedNo}번{" "}
              {session.myGiver.revealedName} ({session.myGiver.nickname})님이었어요!
            </h2>
          </div>
        )}

        {/* Anti-spy Manito Card */}
        <section className="rounded-3xl border border-indigo-100 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <HeartHandshake className="h-5 w-5 text-indigo-600" />
              내가 몰래 챙겨줄 {receiverRole}
            </h2>
            {session.myReceiver && (
              <button
                onMouseDown={() => setRevealTarget(true)}
                onMouseUp={() => setRevealTarget(false)}
                onMouseLeave={() => setRevealTarget(false)}
                onTouchStart={() => setRevealTarget(true)}
                onTouchEnd={() => setRevealTarget(false)}
                onClick={() => setRevealTarget((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
              >
                {revealTarget ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5" /> 가리기
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" /> 눌러서 확인
                  </>
                )}
              </button>
            )}
          </div>

          {!session.myReceiver ? (
            <div className="mt-4 rounded-2xl bg-slate-50 p-6 text-center text-sm text-slate-500">
              선생님 컴퓨터에서 {receiverRole} 뽑기/배정이 완료되면 여기에서
              확인할 수 있습니다.
            </div>
          ) : revealTarget ? (
            <div className="mt-4 rounded-2xl bg-indigo-600 p-6 text-center text-white">
              <p className="text-xs font-semibold text-indigo-200">
                주변 친구가 보지 않게 조심하세요!
              </p>
              <p className="mt-2 text-3xl font-black">
                {session.myReceiver.student_no}번 {session.myReceiver.name}
              </p>
              {session.myReceiver.nickname && (
                <p className="mt-1 text-sm font-medium text-indigo-100">
                  별명: {session.myReceiver.nickname}
                </p>
              )}
              {session.myReceiver.profile_hint && (
                <p className="mt-3 rounded-xl bg-white/15 px-3 py-2 text-xs">
                  💡 힌트: {session.myReceiver.profile_hint}
                </p>
              )}
            </div>
          ) : (
            <div className="mt-4 rounded-2xl bg-slate-100 p-6 text-center">
              <EyeOff className="mx-auto h-7 w-7 text-slate-400" />
              <p className="mt-2 text-sm font-bold text-slate-700">
                엿보기 방지 중입니다
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                오른쪽 위 <strong>[눌러서 확인]</strong> 버튼을 누르면 이름이
                표시됩니다.
              </p>
            </div>
          )}

          {/* My Giver Hint if stage >= 1 */}
          {session.room.hint_stage >= 1 && session.myGiver?.profile_hint && (
            <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              <span className="font-bold">✨ 1차 힌트 공개!</span> 나를 챙겨주는{" "}
              {giverRole}({session.myGiver.nickname})의 TMI:{" "}
              <strong>{session.myGiver.profile_hint}</strong>
            </div>
          )}
        </section>

        {/* Anonymous Messaging */}
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">익명 쪽지함</h2>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
              <ShieldAlert className="h-3.5 w-3.5 text-amber-500" />
              선생님이 안전을 위해 확인할 수 있어요
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1">
            <button
              onClick={() => setMsgTab("TO_RECEIVER")}
              className={`rounded-xl py-2.5 text-xs font-bold transition ${
                msgTab === "TO_RECEIVER"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-600"
              }`}
            >
              나의 {receiverRole}에게
            </button>
            <button
              onClick={() => setMsgTab("TO_GIVER")}
              className={`rounded-xl py-2.5 text-xs font-bold transition ${
                msgTab === "TO_GIVER"
                  ? "bg-rose-500 text-white shadow-sm"
                  : "text-slate-600"
              }`}
            >
              나의 {giverRole}에게
            </button>
          </div>

          {/* Write & Submit Note */}
          <form onSubmit={handleSendMessage} className="mt-4 flex gap-2">
            <input
              type="text"
              value={msgInput}
              onChange={(e) => setMsgInput(e.target.value)}
              maxLength={300}
              placeholder={
                msgTab === "TO_RECEIVER"
                  ? `${session.student.nickname}(으)로 ${receiverRole}에게 쪽지 쓰기...`
                  : `${session.student.nickname}(으)로 ${giverRole}에게 쪽지 쓰기...`
              }
              className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-800"
            >
              <Send className="h-4 w-4" />
              제출
            </button>
          </form>
          {msgError && (
            <p className="mt-2 text-xs font-medium text-rose-600">{msgError}</p>
          )}

          {/* Sent Messages */}
          <div className="mt-4 rounded-2xl bg-slate-50 p-4">
            <p className="mb-2 text-xs font-bold text-slate-500">
              내가 보낸 쪽지 ({sentMessagesOnly.length})
            </p>
            {sentMessagesOnly.length === 0 ? (
              <p className="py-3 text-center text-xs text-slate-400">
                아직 작성해 제출한 쪽지가 없습니다.
              </p>
            ) : (
              <div className="max-h-40 space-y-2 overflow-y-auto">
                {sentMessagesOnly.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-xl px-3.5 py-2 text-sm text-white ${
                      msgTab === "TO_RECEIVER" ? "bg-indigo-600" : "bg-rose-500"
                    }`}
                  >
                    {m.content}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Received Messages (Locked until REVEALED) */}
          <div className="mt-3 rounded-2xl border border-slate-200 bg-white p-4">
            <p className="mb-2 text-xs font-bold text-slate-700">
              내가 받은 쪽지함
            </p>
            {!session.canViewReceived ? (
              <div className="flex flex-col items-center justify-center rounded-xl bg-slate-100 p-5 text-center">
                <Lock className="h-6 w-6 text-slate-400" />
                <p className="mt-2 text-xs font-bold text-slate-700">
                  아직 받은 쪽지를 열어볼 수 없어요
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {giverRole}가 모두 밝혀진 후에 한꺼번에 확인할 수 있습니다!
                </p>
              </div>
            ) : receivedMessagesOnly.length === 0 ? (
              <p className="py-3 text-center text-xs text-slate-400">
                받은 쪽지가 없습니다.
              </p>
            ) : (
              <div className="max-h-56 space-y-2 overflow-y-auto">
                {receivedMessagesOnly.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-sm text-slate-800"
                  >
                    <p className="text-[11px] font-bold text-amber-800">
                      From. {m.author_nickname}
                    </p>
                    <p className="mt-0.5">{m.content}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Missions */}
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Sparkles className="h-5 w-5 text-amber-500" />
            오늘의 마니또 미션
          </h2>
          <div className="mt-4 space-y-2.5">
            {session.missions.map((m) => (
              <button
                key={m.id}
                onClick={() => handleToggleMission(m.id)}
                className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition ${
                  m.completed
                    ? "border-emerald-200 bg-emerald-50/70"
                    : "border-slate-100 bg-slate-50 hover:bg-slate-100"
                }`}
              >
                {m.completed ? (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                ) : (
                  <Circle className="mt-0.5 h-5 w-5 shrink-0 text-slate-400" />
                )}
                <div>
                  <span className="text-[11px] font-bold text-amber-700">
                    {m.day_label}
                  </span>
                  <h3
                    className={`text-sm font-bold ${
                      m.completed ? "text-emerald-900 line-through" : "text-slate-900"
                    }`}
                  >
                    {m.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-600">{m.description}</p>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* My Profile Hint / TMI */}
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900">
            나의 힌트 (좋아하는 것 / TMI)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            선생님이 힌트를 공개하면 내 {receiverRole}에게 아래 내용이 힌트로 보여져요.
          </p>
          <div className="mt-3 flex gap-2">
            <input
              type="text"
              value={hintInput}
              onChange={(e) => setHintInput(e.target.value)}
              maxLength={120}
              placeholder="예: 민트초코 좋아함, 안경 씀, 축구 좋아함"
              className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
            <button
              onClick={handleSaveHint}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
            >
              {hintSaved ? "저장됨!" : "저장"}
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
