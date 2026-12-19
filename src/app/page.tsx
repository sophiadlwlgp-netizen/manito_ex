"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Sparkles,
  GraduationCap,
  Users,
  ShieldCheck,
  MessageCircleHeart,
  EyeOff,
  ArrowRight,
} from "lucide-react";

export default function HomePage() {
  const router = useRouter();
  const [joinCode, setJoinCode] = useState("");
  const [error, setError] = useState("");

  const handleStudentJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase();
    if (!cleaned) {
      setError("선생님께 안내받은 학급 코드를 입력해 주세요.");
      return;
    }
    router.push(`/play/${encodeURIComponent(cleaned)}`);
  };

  return (
    <main className="min-h-screen bg-gradient-to-b from-amber-50/70 via-[#faf9f6] to-indigo-50/60">
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:py-20">
        {/* Hero */}
        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3.5 py-1 text-sm font-semibold text-amber-800">
            <Sparkles className="h-4 w-4" />
            우리 반 비밀 친구 프로젝트
          </span>
          <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
            따뜻하고 안전한 <span className="text-indigo-600">학급 마니또</span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-slate-600 sm:text-lg">
            복잡한 회원가입 없이 학급 코드와 나만의 한글 별명만으로 바로 참여해요.
            스마트 매칭부터 익명 응원 쪽지, 전자칠판 공개 이벤트까지 한 번에!
          </p>
        </div>

        {/* Two Entry Cards */}
        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {/* Student Card */}
          <div className="rounded-3xl border border-indigo-100 bg-white p-7 shadow-sm transition hover:shadow-md">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <Users className="h-6 w-6" />
            </div>
            <h2 className="mt-5 text-2xl font-bold text-slate-900">
              학생으로 참여하기
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              선생님께 받은 학급 입장 코드를 입력하고 내 마니또를 확인하세요.
            </p>

            <form onSubmit={handleStudentJoin} className="mt-6 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-500">
                  학급 코드 (6자리)
                </label>
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => {
                    setJoinCode(e.target.value.toUpperCase());
                    setError("");
                  }}
                  placeholder="예: A7K9P2"
                  maxLength={10}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-3 text-center text-lg font-bold tracking-widest text-slate-900 uppercase focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                />
              </div>
              {error && <p className="text-xs font-medium text-rose-600">{error}</p>}
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3.5 text-base font-bold text-white transition hover:bg-indigo-700"
              >
                입장하기
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>

          {/* Teacher Card */}
          <div className="flex flex-col justify-between rounded-3xl border border-amber-100 bg-white p-7 shadow-sm transition hover:shadow-md">
            <div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
                <GraduationCap className="h-6 w-6" />
              </div>
              <h2 className="mt-5 text-2xl font-bold text-slate-900">
                선생님으로 시작하기
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                학급 마니또 방을 만들고, 학생 명단 등록부터 매칭·쪽지 모니터링·결과
                공개까지 간편하게 관리하세요.
              </p>
              <ul className="mt-5 space-y-2 text-sm text-slate-600">
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                  엑셀·CSV 명단 복사/붙여넣기 일괄 등록
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                  갈등 학생 제외 및 단일 순환(꼬리물기) 매칭
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                  학생 실명·별명 동시 확인 및 쪽지 안전 관리
                </li>
              </ul>
            </div>

            <Link
              href="/teacher/dashboard"
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3.5 text-base font-bold text-white transition hover:bg-slate-800"
            >
              교사 대시보드 열기
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Features */}
        <div className="mt-14 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200/80 bg-white/80 p-5">
            <EyeOff className="h-5 w-5 text-indigo-600" />
            <h3 className="mt-3 font-bold text-slate-900">엿보기 방지 UI</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              평소엔 마니또 이름이 가려져 있어 교실에서 옆 친구가 화면을 봐도 안심할 수
              있어요.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white/80 p-5">
            <MessageCircleHeart className="h-5 w-5 text-rose-500" />
            <h3 className="mt-3 font-bold text-slate-900">한글 별명 익명 쪽지</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              5자 이하 한글 별명으로 설레는 익명 대화를 나누고, 비속어는 자동으로
              걸러져요.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white/80 p-5">
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
            <h3 className="mt-3 font-bold text-slate-900">교사 안심 모니터링</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              선생님 화면에서는 실명과 별명을 함께 확인해 건전한 학급 문화를 지킬 수
              있어요.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
