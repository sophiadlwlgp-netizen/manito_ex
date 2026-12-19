"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowLeft,
  Users,
  Shuffle,
  QrCode,
  MessageSquareWarning,
  ListChecks,
  Sparkles,
  Eye,
  EyeOff,
  Trash2,
  RotateCcw,
  Copy,
  Check,
  AlertTriangle,
  Plus,
  ExternalLink,
  Printer,
  Tag,
  ClipboardCheck,
} from "lucide-react";

interface Student {
  id: string;
  student_no: number;
  name: string;
  nickname: string | null;
  access_code: string;
  profile_hint: string;
  is_active: number;
  has_pin: number;
}

interface ForbiddenPair {
  id: string;
  student_a_id: string;
  student_b_id: string;
  student_a_name: string;
  student_b_name: string;
}

interface MatchItem {
  id?: string;
  giver_id?: string;
  receiver_id?: string;
  giverId?: string;
  receiverId?: string;
  giver_no?: number;
  giverNo?: number;
  giver_name?: string;
  giverName?: string;
  giver_nickname?: string | null;
  receiver_no?: number;
  receiverNo?: number;
  receiver_name?: string;
  receiverName?: string;
  receiver_nickname?: string | null;
}

interface MissionItem {
  id: string;
  title: string;
  description: string;
  day_label: string;
  completed_count: number;
}

interface MessageItem {
  id: string;
  direction: string;
  content: string;
  is_flagged: number;
  is_deleted: number;
  created_at: string;
  sender_id: string;
  sender_no: number;
  sender_name: string;
  sender_nickname: string | null;
  receiver_id: string;
  receiver_no: number;
  receiver_name: string;
  receiver_nickname: string | null;
}

interface MissionLogItem {
  id: string;
  mission_id: string;
  student_id: string;
  memo: string;
  completed_at: string;
  mission_title: string;
  day_label: string;
}

function getTodayKst(): string {
  const now = new Date();
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

function toKstDate(iso: string): string {
  const d = new Date(iso);
  const kst = new Date(d.getTime() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

interface RoomData {
  id: string;
  title: string;
  join_code: string;
  status: "DRAFT" | "ACTIVE" | "REVEALED" | "CLOSED";
  match_type: "SINGLE_CYCLE" | "DERANGEMENT";
  round_no: number;
  hint_stage: number;
  giver_role_name: string;
  receiver_role_name: string;
  start_at: string | null;
  reveal_at: string | null;
}

type TabKey = "students" | "status" | "roles" | "matching" | "qr" | "missions" | "messages";

export default function TeacherManagePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const roomId = params.id;

  const [adminPin, setAdminPin] = useState<string>("");
  const [pinInput, setPinInput] = useState("");
  const [authError, setAuthError] = useState("");

  const [tab, setTab] = useState<TabKey>("students");
  const [room, setRoom] = useState<RoomData | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [forbiddenPairs, setForbiddenPairs] = useState<ForbiddenPair[]>([]);
  const [matches, setMatches] = useState<MatchItem[]>([]);
  const [missions, setMissions] = useState<MissionItem[]>([]);
  const [missionLogs, setMissionLogs] = useState<MissionLogItem[]>([]);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [statusDate, setStatusDate] = useState<string>(getTodayKst());
  const [loading, setLoading] = useState(true);

  // Forms
  const [rosterText, setRosterText] = useState("");
  const [forbidA, setForbidA] = useState("");
  const [forbidB, setForbidB] = useState("");
  const [matchType, setMatchType] = useState<"SINGLE_CYCLE" | "DERANGEMENT">(
    "SINGLE_CYCLE"
  );
  const [excludePrev, setExcludePrev] = useState(true);
  const [previewPairs, setPreviewPairs] = useState<MatchItem[] | null>(null);
  const [showMatches, setShowMatches] = useState(false);
  const [matchError, setMatchError] = useState("");
  const [copied, setCopied] = useState(false);

  // Mission form
  const [missionDay, setMissionDay] = useState("Day 5");
  const [missionTitle, setMissionTitle] = useState("");
  const [missionDesc, setMissionDesc] = useState("");

  // Role names form
  const [giverRoleInput, setGiverRoleInput] = useState("마니또");
  const [receiverRoleInput, setReceiverRoleInput] = useState("마니띠");
  const [roleSaved, setRoleSaved] = useState(false);

  const loadRoom = useCallback(
    async (pin: string) => {
      setLoading(true);
      try {
        const res = await fetch(`/api/rooms/${roomId}`, {
          headers: { "x-admin-pin": pin },
        });
        if (res.status === 401) {
          setAdminPin("");
          sessionStorage.removeItem(`teacher_pin_${roomId}`);
          setLoading(false);
          return;
        }
        const data = await res.json();
        setRoom(data.room);
        setMatchType(data.room.match_type);
        setGiverRoleInput(data.room.giver_role_name || "마니또");
        setReceiverRoleInput(data.room.receiver_role_name || "마니띠");
        setStudents(data.students ?? []);
        setForbiddenPairs(data.forbiddenPairs ?? []);
        setMatches(data.matches ?? []);
        setMissions(data.missions ?? []);
        setMissionLogs(data.missionLogs ?? []);
        setMessages(data.messages ?? []);
      } finally {
        setLoading(false);
      }
    },
    [roomId]
  );

  useEffect(() => {
    const saved = sessionStorage.getItem(`teacher_pin_${roomId}`);
    if (saved) {
      setAdminPin(saved);
      loadRoom(saved);
    } else {
      setLoading(false);
    }
  }, [roomId, loadRoom]);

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
    loadRoom(pinInput);
  };

  const apiHeaders = {
    "Content-Type": "application/json",
    "x-admin-pin": adminPin,
  };

  const handleAddStudents = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rosterText.trim()) return;
    const res = await fetch(`/api/rooms/${roomId}/students`, {
      method: "POST",
      headers: apiHeaders,
      body: JSON.stringify({ rosterText }),
    });
    if (res.ok) {
      setRosterText("");
      loadRoom(adminPin);
    }
  };

  const handleStudentAction = async (
    studentId: string,
    payload: Record<string, unknown>
  ) => {
    await fetch(`/api/rooms/${roomId}/students`, {
      method: "PATCH",
      headers: apiHeaders,
      body: JSON.stringify({ studentId, ...payload }),
    });
    loadRoom(adminPin);
  };

  const handleDeleteStudent = async (studentId: string) => {
    await fetch(`/api/rooms/${roomId}/students?studentId=${studentId}`, {
      method: "DELETE",
      headers: apiHeaders,
    });
    loadRoom(adminPin);
  };

  const handleAddForbidden = async () => {
    if (!forbidA || !forbidB || forbidA === forbidB) return;
    await fetch(`/api/rooms/${roomId}/forbidden`, {
      method: "POST",
      headers: apiHeaders,
      body: JSON.stringify({ studentAId: forbidA, studentBId: forbidB }),
    });
    setForbidA("");
    setForbidB("");
    loadRoom(adminPin);
  };

  const handleDeleteForbidden = async (pairId: string) => {
    await fetch(`/api/rooms/${roomId}/forbidden?pairId=${pairId}`, {
      method: "DELETE",
      headers: apiHeaders,
    });
    loadRoom(adminPin);
  };

  const handleMatchPreview = async () => {
    setMatchError("");
    const res = await fetch(`/api/rooms/${roomId}/match`, {
      method: "POST",
      headers: apiHeaders,
      body: JSON.stringify({
        action: "preview",
        matchType,
        excludePreviousRound: excludePrev,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMatchError(data.error ?? "매칭 생성 실패");
      return;
    }
    setPreviewPairs(data.pairs);
  };

  const handleMatchConfirm = async () => {
    setMatchError("");
    const res = await fetch(`/api/rooms/${roomId}/match`, {
      method: "POST",
      headers: apiHeaders,
      body: JSON.stringify({
        action: "confirm",
        matchType,
        excludePreviousRound: excludePrev,
        pairs: previewPairs?.map((p) => ({
          giverId: p.giverId,
          receiverId: p.receiverId,
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMatchError(data.error ?? "매칭 확정 실패");
      return;
    }
    setPreviewPairs(null);
    loadRoom(adminPin);
  };

  const handleSaveRoles = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch(`/api/rooms/${roomId}`, {
      method: "PATCH",
      headers: apiHeaders,
      body: JSON.stringify({
        giver_role_name: giverRoleInput.trim() || "마니또",
        receiver_role_name: receiverRoleInput.trim() || "마니띠",
      }),
    });
    setRoleSaved(true);
    setTimeout(() => setRoleSaved(false), 2000);
    loadRoom(adminPin);
  };

  const handleToggleHintStage = async () => {
    if (!room) return;
    const nextStage = room.hint_stage >= 1 ? 0 : 1;
    await fetch(`/api/rooms/${roomId}`, {
      method: "PATCH",
      headers: apiHeaders,
      body: JSON.stringify({ hint_stage: nextStage }),
    });
    loadRoom(adminPin);
  };

  const handleAddMission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!missionTitle.trim()) return;
    await fetch(`/api/rooms/${roomId}/missions`, {
      method: "POST",
      headers: apiHeaders,
      body: JSON.stringify({
        dayLabel: missionDay,
        title: missionTitle,
        description: missionDesc,
      }),
    });
    setMissionTitle("");
    setMissionDesc("");
    loadRoom(adminPin);
  };

  const handleDeleteMission = async (missionId: string) => {
    await fetch(`/api/rooms/${roomId}/missions?missionId=${missionId}`, {
      method: "DELETE",
      headers: apiHeaders,
    });
    loadRoom(adminPin);
  };

  const handleToggleMessageDelete = async (msg: MessageItem) => {
    await fetch(`/api/rooms/${roomId}/messages`, {
      method: "PATCH",
      headers: apiHeaders,
      body: JSON.stringify({
        messageId: msg.id,
        is_deleted: msg.is_deleted === 0,
      }),
    });
    loadRoom(adminPin);
  };

  const handleDeleteRoom = async () => {
    if (!confirm("정말 이 마니또 방과 모든 학생·쪽지 기록을 영구 삭제할까요?")) {
      return;
    }
    await fetch(`/api/rooms/${roomId}`, {
      method: "DELETE",
      headers: apiHeaders,
    });
    sessionStorage.removeItem(`teacher_pin_${roomId}`);
    router.push("/teacher/dashboard");
  };

  if (!adminPin && !loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#faf9f6] p-4">
        <div className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-7 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">교사 인증</h1>
          <p className="mt-1 text-xs text-slate-600">
            방 생성 시 설정한 관리 비밀번호를 입력해 주세요.
          </p>
          <form onSubmit={handlePinSubmit} className="mt-5 space-y-3">
            <input
              type="password"
              autoFocus
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="관리 비밀번호"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
            {authError && (
              <p className="text-xs font-medium text-rose-600">{authError}</p>
            )}
            <button
              type="submit"
              className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-bold text-white hover:bg-indigo-700"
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
        방 정보를 불러오는 중입니다...
      </div>
    );
  }

  const joinUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/play/${room.join_code}`
      : `/play/${room.join_code}`;

  const activeStudents = students.filter((s) => s.is_active === 1);
  const flaggedCount = messages.filter((m) => m.is_flagged === 1 && m.is_deleted === 0).length;

  return (
    <div className="min-h-screen bg-[#faf9f6] px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-6xl">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              href="/teacher/dashboard"
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              대시보드로 돌아가기
            </Link>
            <div className="mt-1 flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
                {room.title}
              </h1>
              <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-bold text-indigo-700">
                학급 코드: {room.join_code}
              </span>
              <span className="rounded-full bg-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700">
                {room.round_no}회차 · {room.status}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() =>
                window.open(
                  `/teacher/room/${room.id}/draw`,
                  "_blank",
                  "noopener,noreferrer"
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700"
            >
              <ExternalLink className="h-4 w-4" />
              매칭 · 뽑기 창 열기
            </button>
            <Link
              href={`/teacher/room/${room.id}/reveal`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-amber-600"
            >
              <Sparkles className="h-4 w-4" />
              전자칠판 공개 모드
            </Link>
            <button
              onClick={handleDeleteRoom}
              title="방 영구 삭제"
              className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
            >
              <Trash2 className="h-4 w-4" />
              방 삭제
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="mt-6 flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          {(
            [
              { key: "students", label: `학생 명단 (${activeStudents.length})`, icon: Users },
              { key: "status", label: "날짜별 참여 현황", icon: ClipboardCheck },
              { key: "roles", label: "역할 이름 설정", icon: Tag },
              { key: "matching", label: "매칭 & 제외 설정", icon: Shuffle },
              { key: "qr", label: "QR & 입장 안내", icon: QrCode },
              { key: "missions", label: "미션 & 힌트", icon: ListChecks },
              {
                key: "messages",
                label: `쪽지 모니터링${flaggedCount > 0 ? ` (주의 ${flaggedCount})` : ""}`,
                icon: MessageSquareWarning,
              },
            ] as const
          ).map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold transition ${
                tab === key
                  ? "bg-slate-900 text-white"
                  : "bg-white text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>

        {/* Tab 1: Students */}
        {tab === "students" && (
          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-bold text-slate-900">
                학생 명단 일괄 등록
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                엑셀에서 번호·이름을 복사해 붙여넣거나 한 줄에 한 명씩 입력하세요.
              </p>
              <form onSubmit={handleAddStudents} className="mt-4 space-y-3">
                <textarea
                  rows={8}
                  value={rosterText}
                  onChange={(e) => setRosterText(e.target.value)}
                  placeholder={"1\t김민준\n2\t이서연\n3\t박도윤\n또는 이름만 줄바꿈 입력"}
                  className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-bold text-white hover:bg-indigo-700"
                >
                  명단 추가하기
                </button>
              </form>
            </div>

            <div className="lg:col-span-2 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    등록된 학생 및 별명 현황
                  </h2>
                  <p className="text-xs text-slate-500">
                    학생이 최초 로그인 시 한글 5자 이하 별명을 설정하면 실명과 함께
                    표시됩니다.
                  </p>
                </div>
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500">
                      <th className="py-2 pr-3">번호</th>
                      <th className="py-2 pr-3">실명</th>
                      <th className="py-2 pr-3">익명 별명</th>
                      <th className="py-2 pr-3">개인 코드</th>
                      <th className="py-2 pr-3">관리</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {students.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="py-8 text-center text-xs text-slate-400"
                        >
                          등록된 학생이 없습니다. 왼쪽에서 명단을 추가해 주세요.
                        </td>
                      </tr>
                    ) : (
                      students.map((s) => (
                        <tr
                          key={s.id}
                          className={s.is_active ? "" : "bg-slate-50 opacity-50"}
                        >
                          <td className="py-2.5 pr-3 font-semibold text-slate-700">
                            {s.student_no}
                          </td>
                          <td className="py-2.5 pr-3 font-bold text-slate-900">
                            {s.name}
                          </td>
                          <td className="py-2.5 pr-3">
                            {s.nickname ? (
                              <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700">
                                {s.nickname}
                              </span>
                            ) : (
                              <span className="text-xs text-slate-400">미설정</span>
                            )}
                          </td>
                          <td className="py-2.5 pr-3 font-mono text-xs font-bold text-slate-700">
                            {s.access_code}
                          </td>
                          <td className="py-2.5 pr-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {s.nickname && (
                                <button
                                  onClick={() =>
                                    handleStudentAction(s.id, { resetNickname: true })
                                  }
                                  className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                                >
                                  별명 초기화
                                </button>
                              )}
                              {s.has_pin === 1 && (
                                <button
                                  onClick={() =>
                                    handleStudentAction(s.id, { resetPin: true })
                                  }
                                  className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                                >
                                  PIN 초기화
                                </button>
                              )}
                              <button
                                onClick={() =>
                                  handleStudentAction(s.id, {
                                    is_active: s.is_active === 0,
                                  })
                                }
                                className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                              >
                                {s.is_active ? "비활성" : "활성"}
                              </button>
                              {room.status === "DRAFT" && (
                                <button
                                  onClick={() => handleDeleteStudent(s.id)}
                                  className="rounded-lg border border-rose-200 px-2 py-1 text-[11px] font-medium text-rose-600 hover:bg-rose-50"
                                >
                                  삭제
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Tab: Daily Status Overview */}
        {tab === "status" && (
          <div className="mt-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  전체 학생 날짜별 활동 현황
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  날짜를 선택해 학생들이 당일 쪽지를 보냈는지, 미션을 수행
                  체크했는지 한눈에 확인하세요.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={statusDate}
                  onChange={(e) => setStatusDate(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-semibold text-slate-800"
                />
                <button
                  onClick={() => loadRoom(adminPin)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  새로고침
                </button>
              </div>
            </div>

            {(() => {
              const dateMsgs = messages.filter(
                (m) => m.is_deleted === 0 && toKstDate(m.created_at) === statusDate
              );
              const dateLogs = missionLogs.filter(
                (l) => toKstDate(l.completed_at) === statusDate
              );
              const msgSentStudentCount = activeStudents.filter((s) =>
                dateMsgs.some((m) => m.sender_id === s.id)
              ).length;
              const missionDoneStudentCount = activeStudents.filter((s) =>
                dateLogs.some((l) => l.student_id === s.id)
              ).length;

              return (
                <>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                      <p className="text-xs font-semibold text-slate-500">
                        전체 활성 학생
                      </p>
                      <p className="mt-1 text-2xl font-black text-slate-900">
                        {activeStudents.length}명
                      </p>
                    </div>
                    <div className="rounded-2xl border border-indigo-100 bg-white p-4 shadow-sm">
                      <p className="text-xs font-semibold text-indigo-600">
                        {statusDate} 쪽지 작성 학생
                      </p>
                      <p className="mt-1 text-2xl font-black text-indigo-700">
                        {msgSentStudentCount} / {activeStudents.length}명
                      </p>
                    </div>
                    <div className="rounded-2xl border border-emerald-100 bg-white p-4 shadow-sm">
                      <p className="text-xs font-semibold text-emerald-600">
                        {statusDate} 미션 수행 학생
                      </p>
                      <p className="mt-1 text-2xl font-black text-emerald-700">
                        {missionDoneStudentCount} / {activeStudents.length}명
                      </p>
                    </div>
                  </div>

                  <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 text-xs text-slate-500">
                            <th className="py-2.5 pr-3">번호</th>
                            <th className="py-2.5 pr-3">학생 (별명)</th>
                            <th className="py-2.5 pr-3">오늘 쪽지 작성</th>
                            <th className="py-2.5 pr-3">오늘 미션 수행</th>
                            <th className="py-2.5 pr-3">전체 누적</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {activeStudents.length === 0 ? (
                            <tr>
                              <td
                                colSpan={5}
                                className="py-8 text-center text-xs text-slate-400"
                              >
                                등록된 활성 학생이 없습니다.
                              </td>
                            </tr>
                          ) : (
                            activeStudents.map((s) => {
                              const myDateMsgs = dateMsgs.filter(
                                (m) => m.sender_id === s.id
                              );
                              const myDateLogs = dateLogs.filter(
                                (l) => l.student_id === s.id
                              );
                              const totalMsgs = messages.filter(
                                (m) => m.is_deleted === 0 && m.sender_id === s.id
                              ).length;
                              const totalLogs = missionLogs.filter(
                                (l) => l.student_id === s.id
                              ).length;

                              return (
                                <tr key={s.id}>
                                  <td className="py-3 pr-3 font-semibold text-slate-700">
                                    {s.student_no}
                                  </td>
                                  <td className="py-3 pr-3">
                                    <span className="font-bold text-slate-900">
                                      {s.name}
                                    </span>
                                    {s.nickname && (
                                      <span className="ml-1.5 rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700">
                                        {s.nickname}
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-3 pr-3">
                                    {myDateMsgs.length > 0 ? (
                                      <span className="inline-flex items-center rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-bold text-indigo-700">
                                        보냄 ({myDateMsgs.length}통)
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-500">
                                        미작성
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-3 pr-3">
                                    {myDateLogs.length > 0 ? (
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                                          완료 ({myDateLogs.length}개)
                                        </span>
                                        <span className="text-xs text-slate-500">
                                          {myDateLogs
                                            .map((l) => l.day_label)
                                            .join(", ")}
                                        </span>
                                      </div>
                                    ) : (
                                      <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-500">
                                        미수행
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-3 pr-3 text-xs text-slate-500">
                                    쪽지 {totalMsgs} · 미션 {totalLogs}
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        )}

        {/* Tab: Roles */}
        {tab === "roles" && (
          <div className="mt-6 max-w-xl rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">
              학생 역할 이름 설정
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              입력하신 역할 이름은 학생 화면, 뽑기 창, 쪽지 인쇄물, 공개 화면 등
              프로그램 전체에 즉시 반영됩니다.
            </p>

            <form onSubmit={handleSaveRoles} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600">
                  챙기는 역할 이름
                </label>
                <input
                  type="text"
                  required
                  maxLength={20}
                  value={giverRoleInput}
                  onChange={(e) => setGiverRoleInput(e.target.value)}
                  placeholder="예: 마니또, 수호천사, 비밀친구"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-bold text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600">
                  챙김을 받는 역할 이름
                </label>
                <input
                  type="text"
                  required
                  maxLength={20}
                  value={receiverRoleInput}
                  onChange={(e) => setReceiverRoleInput(e.target.value)}
                  placeholder="예: 마니띠, 아기천사, 짝꿍"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-bold text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="rounded-2xl bg-slate-50 p-4 text-xs text-slate-600">
                미리보기: <strong>{giverRoleInput || "마니또"}</strong>가{" "}
                <strong>{receiverRoleInput || "마니띠"}</strong>를 몰래
                챙겨줍니다.
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-bold text-white hover:bg-indigo-700"
              >
                {roleSaved ? "저장되었습니다!" : "역할 이름 저장하기"}
              </button>
            </form>
          </div>
        )}

        {/* Tab 2: Matching */}
        {tab === "matching" && (
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <div className="space-y-6">
              {/* Forbidden Pairs */}
              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-base font-bold text-slate-900">
                  매칭 제외 쌍 설정 (선택)
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  서로 마니또로 연결되지 않아야 하는 학생 쌍을 지정합니다.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <select
                    value={forbidA}
                    onChange={(e) => setForbidA(e.target.value)}
                    className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="">학생 A 선택</option>
                    {activeStudents.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.student_no}번 {s.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={forbidB}
                    onChange={(e) => setForbidB(e.target.value)}
                    className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="">학생 B 선택</option>
                    {activeStudents.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.student_no}번 {s.name}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={handleAddForbidden}
                    className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white hover:bg-slate-800"
                  >
                    추가
                  </button>
                </div>

                {forbiddenPairs.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {forbiddenPairs.map((fp) => (
                      <span
                        key={fp.id}
                        className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700"
                      >
                        {fp.student_a_name} ↔ {fp.student_b_name}
                        <button
                          onClick={() => handleDeleteForbidden(fp.id)}
                          className="text-rose-500 hover:text-rose-800"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Match Engine Controls */}
              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-slate-900">
                    스마트 매칭 및 별도 뽑기 창
                  </h2>
                  <button
                    onClick={() =>
                      window.open(
                        `/teacher/room/${room.id}/draw`,
                        "_blank",
                        "noopener,noreferrer"
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    뽑기 전용 창 열기
                  </button>
                </div>
                <div className="mt-4 space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600">
                      매칭 알고리즘
                    </label>
                    <select
                      value={matchType}
                      onChange={(e) =>
                        setMatchType(e.target.value as "SINGLE_CYCLE" | "DERANGEMENT")
                      }
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                    >
                      <option value="SINGLE_CYCLE">
                        단일 순환 고리 (꼬리물기: A→B→C→...→A)
                      </option>
                      <option value="DERANGEMENT">
                        완전 순열 (무작위 1:1 매칭)
                      </option>
                    </select>
                  </div>

                  <label className="flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={excludePrev}
                      onChange={(e) => setExcludePrev(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                    />
                    이전 회차와 동일한 짝 제외하기
                  </label>

                  {matchError && (
                    <p className="rounded-xl bg-rose-50 p-3 text-xs font-medium text-rose-700">
                      {matchError}
                    </p>
                  )}

                  <div className="flex gap-2 pt-2">
                    <button
                      onClick={handleMatchPreview}
                      className="flex-1 rounded-xl border border-indigo-200 bg-indigo-50 py-2.5 text-sm font-bold text-indigo-700 hover:bg-indigo-100"
                    >
                      매칭 미리보기 생성
                    </button>
                    <button
                      onClick={handleMatchConfirm}
                      className="flex-1 rounded-xl bg-indigo-600 py-2.5 text-sm font-bold text-white hover:bg-indigo-700"
                    >
                      {room.status === "DRAFT"
                        ? "매칭 확정 & 시작"
                        : "새 회차 매칭 확정"}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Preview / Confirmed Matches */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">
                  {previewPairs ? "매칭 미리보기 (확정 전)" : "확정된 매칭 현황"}
                </h2>
                <button
                  onClick={() => setShowMatches((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {showMatches ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" /> 가리기
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" /> 결과 보기
                    </>
                  )}
                </button>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                교실 전자칠판에 화면이 띄워져 있다면 가리기 상태를 유지하세요.
              </p>

              {!showMatches ? (
                <div className="mt-8 rounded-2xl bg-slate-100 p-10 text-center">
                  <EyeOff className="mx-auto h-7 w-7 text-slate-400" />
                  <p className="mt-2 text-xs font-medium text-slate-500">
                    스포일러 방지를 위해 매칭 결과가 가려져 있습니다.
                  </p>
                </div>
              ) : (
                <div className="mt-4 max-h-96 space-y-2 overflow-y-auto pr-1">
                  {(previewPairs ?? matches).length === 0 ? (
                    <p className="py-8 text-center text-xs text-slate-400">
                      아직 생성된 매칭이 없습니다.
                    </p>
                  ) : (
                    (previewPairs ?? matches).map((m, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-4 py-2.5 text-sm"
                      >
                        <span className="font-bold text-slate-900">
                          {m.giver_no ?? m.giverNo}번 {m.giver_name ?? m.giverName}
                          {m.giver_nickname ? ` (${m.giver_nickname})` : ""}
                        </span>
                        <span className="text-xs font-bold text-indigo-600">
                          ──▶ {room.receiver_role_name || "마니띠"}
                        </span>
                        <span className="font-bold text-slate-900">
                          {m.receiver_no ?? m.receiverNo}번{" "}
                          {m.receiver_name ?? m.receiverName}
                          {m.receiver_nickname ? ` (${m.receiver_nickname})` : ""}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 3: QR & Join */}
        {tab === "qr" && (
          <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <h2 className="text-xl font-bold text-slate-900">
              학생 입장 QR코드 및 학급 코드
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              학생들이 스마트폰이나 태블릿으로 스캔하여 바로 접속할 수 있습니다.
            </p>
            <div className="mx-auto mt-6 inline-block rounded-3xl border-4 border-indigo-100 bg-white p-6">
              <QRCodeSVG value={joinUrl} size={200} />
            </div>
            <p className="mt-4 text-3xl font-black tracking-widest text-indigo-600">
              {room.join_code}
            </p>
            <div className="mt-4 flex items-center justify-center gap-2">
              <code className="rounded-xl bg-slate-100 px-4 py-2 text-xs text-slate-700">
                {joinUrl}
              </code>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(joinUrl);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "복사됨" : "링크 복사"}
              </button>
            </div>
          </div>
        )}

        {/* Tab 4: Missions & Hints */}
        {tab === "missions" && (
          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <div className="space-y-6">
              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-base font-bold text-slate-900">
                  힌트 공개 단계 설정
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  힌트를 공개하면 학생들이 작성한 '나의 취미/TMI'가 마니띠에게
                  보입니다.
                </p>
                <button
                  onClick={handleToggleHintStage}
                  className={`mt-4 w-full rounded-xl py-2.5 text-sm font-bold transition ${
                    room.hint_stage >= 1
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-900 text-white"
                  }`}
                >
                  {room.hint_stage >= 1
                    ? "1차 힌트 공개 중 (클릭 시 비공개)"
                    : "1차 힌트 공개하기"}
                </button>
              </div>

              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="flex items-center gap-1.5 text-base font-bold text-slate-900">
                  <Plus className="h-4 w-4 text-indigo-600" />
                  커스텀 미션 추가
                </h2>
                <form onSubmit={handleAddMission} className="mt-4 space-y-3">
                  <input
                    type="text"
                    value={missionDay}
                    onChange={(e) => setMissionDay(e.target.value)}
                    placeholder="예: Day 5"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    required
                    value={missionTitle}
                    onChange={(e) => setMissionTitle(e.target.value)}
                    placeholder="미션 제목"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                  <textarea
                    rows={3}
                    value={missionDesc}
                    onChange={(e) => setMissionDesc(e.target.value)}
                    placeholder="미션 설명"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-bold text-white hover:bg-indigo-700"
                  >
                    미션 추가
                  </button>
                </form>
              </div>
            </div>

            <div className="lg:col-span-2 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-bold text-slate-900">학급 미션 목록</h2>
              <div className="mt-4 space-y-3">
                {missions.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-start justify-between gap-4 rounded-2xl border border-slate-100 bg-slate-50 p-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                          {m.day_label}
                        </span>
                        <span className="text-xs font-semibold text-emerald-700">
                          완료 {m.completed_count}명
                        </span>
                      </div>
                      <h3 className="mt-1 font-bold text-slate-900">{m.title}</h3>
                      <p className="mt-0.5 text-xs text-slate-600">{m.description}</p>
                    </div>
                    <button
                      onClick={() => handleDeleteMission(m.id)}
                      className="text-xs font-semibold text-rose-500 hover:text-rose-700"
                    >
                      삭제
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tab 5: Messages Monitoring */}
        {tab === "messages" && (
          <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  익명 쪽지 안전 모니터링 (교사 전용)
                </h2>
                <p className="text-xs text-slate-500">
                  학생들의 실명과 별명을 함께 확인하고, 부적절한 쪽지는 즉시 가릴 수
                  있습니다.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() =>
                    window.open(
                      `/teacher/room/${room.id}/print`,
                      "_blank",
                      "noopener,noreferrer"
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                >
                  <Printer className="h-3.5 w-3.5" />
                  당일 쪽지 일괄 인쇄
                </button>
                <button
                  onClick={() => loadRoom(adminPin)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  새로고침
                </button>
              </div>
            </div>

            <div className="mt-4 space-y-2.5">
              {messages.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-400">
                  아직 주고받은 익명 쪽지가 없습니다.
                </p>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 ${
                      msg.is_flagged
                        ? "border-rose-300 bg-rose-50/70"
                        : "border-slate-100 bg-slate-50"
                    } ${msg.is_deleted ? "opacity-50" : ""}`}
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-slate-900">
                          {msg.sender_no}번 {msg.sender_name} (
                          {msg.sender_nickname ?? "별명없음"})
                        </span>
                        <span className="text-slate-400">→</span>
                        <span className="font-bold text-indigo-700">
                          {msg.receiver_no}번 {msg.receiver_name} (
                          {msg.receiver_nickname ?? "별명없음"})
                        </span>
                        {msg.is_flagged === 1 && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">
                            <AlertTriangle className="h-3 w-3" /> 금칙어 감지
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-slate-800">{msg.content}</p>
                    </div>
                    <button
                      onClick={() => handleToggleMessageDelete(msg)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                        msg.is_deleted
                          ? "bg-slate-200 text-slate-700"
                          : "bg-rose-100 text-rose-700 hover:bg-rose-200"
                      }`}
                    >
                      {msg.is_deleted ? "복구하기" : "쪽지 가리기"}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
