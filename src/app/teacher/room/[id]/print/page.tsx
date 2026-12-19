"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Printer, Scissors } from "lucide-react";

interface MessageItem {
  id: string;
  direction: string;
  content: string;
  is_deleted: number;
  created_at: string;
  sender_no: number;
  sender_name: string;
  sender_nickname: string | null;
  receiver_no: number;
  receiver_name: string;
  receiver_nickname: string | null;
}

interface RoomData {
  id: string;
  title: string;
  giver_role_name: string;
  receiver_role_name: string;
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

export default function TeacherPrintNotesPage() {
  const params = useParams<{ id: string }>();
  const roomId = params.id;

  const [adminPin, setAdminPin] = useState("");
  const [pinInput, setPinInput] = useState("");
  const [authError, setAuthError] = useState("");

  const [room, setRoom] = useState<RoomData | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>(getTodayKst());
  const [showAllDates, setShowAllDates] = useState(false);
  const [loading, setLoading] = useState(true);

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
        setMessages(
          (data.messages ?? []).filter((m: MessageItem) => m.is_deleted === 0)
        );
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

  if (!adminPin && !loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#faf9f6] p-4">
        <div className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-7 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">교사 인증</h1>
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

  const filtered = showAllDates
    ? messages
    : messages.filter((m) => toKstDate(m.created_at) === selectedDate);

  const giverRole = room.giver_role_name || "마니또";
  const receiverRole = room.receiver_role_name || "마니띠";

  return (
    <div className="min-h-screen bg-slate-100 p-6 print:bg-white print:p-0">
      {/* Print Controls (hidden when printing) */}
      <div className="mx-auto mb-6 flex max-w-4xl flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print:hidden">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">
            당일 비밀 쪽지 일괄 인쇄 ({room.title})
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            점선을 따라 잘라서 학생들에게 종이 쪽지로 나누어 줄 수 있습니다. (총{" "}
            {filtered.length}장)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="date"
            disabled={showAllDates}
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm disabled:opacity-40"
          />
          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={showAllDates}
              onChange={(e) => setShowAllDates(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            전체 날짜 보기
          </label>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-700"
          >
            <Printer className="h-4 w-4" />
            인쇄하기
          </button>
        </div>
      </div>

      {/* Printable Grid */}
      <div className="mx-auto max-w-4xl">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
            선택한 날짜({selectedDate})에 작성된 쪽지가 없습니다.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 print:grid-cols-2 print:gap-3">
            {filtered.map((m) => {
              const senderRoleLabel =
                m.direction === "TO_RECEIVER" ? giverRole : receiverRole;
              return (
                <div
                  key={m.id}
                  className="relative flex min-h-[175px] flex-col justify-between rounded-xl border-2 border-dashed border-slate-400 bg-white p-5 break-inside-avoid print:border-slate-500"
                >
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <span className="text-sm font-extrabold text-slate-900">
                      To. {m.receiver_no}번 {m.receiver_name}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400">
                      <Scissors className="h-3 w-3" />
                      {toKstDate(m.created_at)}
                    </span>
                  </div>

                  <p className="my-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
                    {m.content}
                  </p>

                  <div className="border-t border-slate-100 pt-2 text-right text-xs font-bold text-indigo-700">
                    From. 너의 {senderRoleLabel} ({m.sender_nickname ?? "비밀친구"})
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
