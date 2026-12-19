import test from "node:test";
import assert from "node:assert/strict";
import { generateManittoMatching } from "./matching.ts";
import { validateNickname, moderateMessage, parseStudentRoster, checkKoreanSpelling } from "./validation.ts";

test("SINGLE_CYCLE forms one complete Hamiltonian cycle with no self-matches", () => {
  const ids = ["s1", "s2", "s3", "s4", "s5", "s6"];
  const res = generateManittoMatching({
    studentIds: ids,
    matchType: "SINGLE_CYCLE",
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.pairs.length, ids.length);
  const nextMap = new Map(res.pairs.map((p) => [p.giverId, p.receiverId]));

  // Check no self match & full cycle
  let curr = ids[0];
  const visited = new Set<string>();
  for (let i = 0; i < ids.length; i += 1) {
    const next = nextMap.get(curr);
    assert.ok(next, "Every student must have a receiver");
    assert.notEqual(next, curr, "Cannot match to self");
    visited.add(curr);
    curr = next;
  }
  assert.equal(visited.size, ids.length);
  assert.equal(curr, ids[0], "Must return to start in a single cycle");
});

test("DERANGEMENT respects forbidden pairs and previous matches", () => {
  const ids = ["a", "b", "c", "d"];
  const res = generateManittoMatching({
    studentIds: ids,
    matchType: "DERANGEMENT",
    forbiddenPairs: [["a", "b"]],
    previousMatches: [["a", "c"]],
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;

  for (const p of res.pairs) {
    assert.notEqual(p.giverId, p.receiverId);
    assert.ok(!(p.giverId === "a" && p.receiverId === "b"));
    assert.ok(!(p.giverId === "b" && p.receiverId === "a"));
    assert.ok(!(p.giverId === "a" && p.receiverId === "c"));
  }
});

test("validateNickname enforces Hangul-only and max 5 characters", () => {
  assert.equal(validateNickname("별빛소녀").ok, true);
  assert.equal(validateNickname("가나다라마").ok, true);
  assert.equal(validateNickname("가나다라마바").ok, false);
  assert.equal(validateNickname("별빛1").ok, false);
  assert.equal(validateNickname("angel").ok, false);
  assert.equal(validateNickname("별 빛").ok, false);
  assert.equal(validateNickname("ㅋㅋㅋ").ok, false);
  assert.equal(validateNickname("").ok, false);
});

test("moderateMessage flags and masks profanity", () => {
  const clean = moderateMessage("오늘도 화이팅!");
  assert.equal(clean.flagged, false);
  assert.equal(clean.cleaned, "오늘도 화이팅!");

  const bad = moderateMessage("너 진짜 ㅅㅂ 바보니");
  assert.equal(bad.flagged, true);
  assert.ok(!bad.cleaned.includes("ㅅㅂ"));
});

test("parseStudentRoster parses tab/comma/plain lines", () => {
  const rows = parseStudentRoster("번호\t이름\n1\t김민준\n2, 이서연\n박도윤");
  assert.deepEqual(rows, [
    { studentNo: 1, name: "김민준" },
    { studentNo: 2, name: "이서연" },
    { studentNo: 3, name: "박도윤" },
  ]);
});

test("checkKoreanSpelling suggests fixes for common spelling mistakes", () => {
  const res = checkKoreanSpelling("몇일 뒤에 꼭 갈께! 감기 낳으면 되요.");
  assert.ok(res.suggestions.length >= 3);
  assert.equal(res.correctedText, "며칠 뒤에 꼭 갈게! 감기 낫으면 돼요.");
});
