"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import confetti from "canvas-confetti";
import { ArrowLeft, Sparkles, PartyPopper, CheckCircle2, Eye } from "lucide-react";

interface MatchRow {
  giver_id: string;
  receiver_id: string;
  giver_no: number;
  giver_name: string;
  giver_nickname: string | null;
  receiver_no: number;
  receiver_name: string;
  receiver_nickname: string | null;
}

export default function TeacherRevealPage() {
  const params = useParams<{ id: string }>();
  const roomId = params.id;

  const [adminPin, setAdminPin] = useState("");
  const [roomTitle, setRoomTitle] = useState("");
  const [roomStatus, setRoomStatus] = useState("");
  const [giverRole, setGiverRole] = useState("마니또");
  const [receiverRole, setReceiverRole] = useState("마니띠");
  const [matches, setMatches] = useState<MatchRow[]>([]);
  const [revealedIds, setRevealedIds] = useState<Set<string>>(new Set());
  const [spotlight, setSpotlight] = useState<MatchRow | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);

  const load = useCallback(
    async (pin: string) => {
      const res = await fetch(`/api/rooms/${roomId}`, {
        headers: { "x-admin-pin": pin },
      });
      if (!res.ok) return;
      const data = await res.json();
      setRoomTitle(data.room.title);
      setRoomStatus(data.room.status);
      setGiverRole(data.room.giver_role_name || "마니또");
      setReceiverRole(data.room.receiver_role_name || "마니띠");
      setMatches(data.matches ?? []);
    },
    [roomId]
  );

  useEffect(() => {
    const saved = sessionStorage.getItem(`teacher_pin_${roomId}`) ?? "";
    setAdminPin(saved);
    if (saved) load(saved);
  }, [roomId, load]);

  const triggerReveal = (m: MatchRow) => {
    if (countdown !== null) return;
    setSpotlight(m);
    setCountdown(3);
    let c = 3;
    const timer = setInterval(() => {
      c -= 1;
      if (c > 0) {
        setCountdown(c);
      } else {
        clearInterval(timer);
        setCountdown(null);
        setRevealedIds((prev) => new Set(prev).add(m.giver_id));
        confetti({
          particleCount: 90,
          spread: 75,
          origin: { y: 0.6 },
        });
      }
    }, 650);
  };

  const handleRevealAll = () => {
    setRevealedIds(new Set(matches.map((m) => m.giver_id)));
    confetti({ particleCount: 140, spread: 100, origin: { y: 0.6 } });
  };

  const handlePublishToStudents = async () => {
    if (!adminPin) return;
    await fetch(`/api/rooms/${roomId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-admin-pin": adminPin,
      },
      body: JSON.stringify({ status: "REVEALED" }),
    });
    setRoomStatus("REVEALED");
    confetti({ particleCount: 120, spread: 90 });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 px-6 py-8 text-white">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link
            href={`/teacher/room/${roomId}/manage`}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-200 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            관리 화면으로 돌아가기
          </Link>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleRevealAll}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-4 py-2 text-sm font-bold text-white hover:bg-white/20"
            >
              <Eye className="h-4 w-4" />
              화면 전체 공개
            </button>
            <button
              onClick={handlePublishToStudents}
              disabled={roomStatus === "REVEALED"}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4" />
              {roomStatus === "REVEALED"
                ? "학생 화면에도 공개됨"
                : "학생 화면에도 결과 공개하기"}
            </button>
          </div>
        </div>

        <div className="mt-8 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-4 py-1 text-sm font-bold text-amber-300">
            <PartyPopper className="h-4 w-4" />
            두근두근 {giverRole} 공개 타임
          </span>
          <h1 className="mt-3 text-4xl font-black tracking-tight sm:text-5xl">
            {roomTitle}
          </h1>
          <p className="mt-2 text-sm text-indigo-200">
            학생 카드를 클릭하면 카운트다운 후 {receiverRole}가 공개됩니다!
          </p>
        </div>

        {/* Spotlight Banner */}
        {spotlight && (
          <div className="mx-auto mt-8 max-w-2xl rounded-3xl border border-amber-300/40 bg-white/10 p-8 text-center backdrop-blur-md">
            <p className="text-lg font-bold text-indigo-200">
              {spotlight.giver_no}번 {spotlight.giver_name}
              {spotlight.giver_nickname ? ` (${spotlight.giver_nickname})` : ""}
              님이 챙겨준 {receiverRole}는...
            </p>
            {countdown !== null ? (
              <div className="mt-4 text-7xl font-black text-amber-300 animate-pulse">
                {countdown}
              </div>
            ) : (
              <div className="mt-4">
                <p className="text-4xl font-black text-amber-300 sm:text-5xl">
                  🎉 {spotlight.receiver_no}번 {spotlight.receiver_name} 🎉
                </p>
                {spotlight.receiver_nickname && (
                  <p className="mt-2 text-base font-semibold text-indigo-200">
                    별명: {spotlight.receiver_nickname}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Student Cards Grid */}
        <div className="mt-10 grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {matches.map((m) => {
            const isRevealed = revealedIds.has(m.giver_id);
            return (
              <button
                key={m.giver_id}
                onClick={() => triggerReveal(m)}
                className={`rounded-2xl border p-5 text-left transition ${
                  isRevealed
                    ? "border-amber-400/60 bg-indigo-900/60"
                    : "border-white/15 bg-white/5 hover:border-amber-300/50 hover:bg-white/10"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-indigo-300">
                    {m.giver_no}번
                  </span>
                  <Sparkles
                    className={`h-4 w-4 ${
                      isRevealed ? "text-amber-300" : "text-white/30"
                    }`}
                  />
                </div>
                <p className="mt-1 text-xl font-extrabold text-white">
                  {m.giver_name}
                </p>
                {m.giver_nickname && (
                  <p className="text-xs font-medium text-indigo-200">
                    별명: {m.giver_nickname}
                  </p>
                )}

                <div className="mt-4 border-t border-white/10 pt-3">
                  {isRevealed ? (
                    <p className="text-sm font-bold text-amber-300">
                      → {m.receiver_no}번 {m.receiver_name}
                    </p>
                  ) : (
                    <p className="text-xs font-semibold text-white/50">
                      클릭해서 {receiverRole} 공개하기
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
