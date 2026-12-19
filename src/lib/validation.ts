/**
 * Validation, Korean nickname enforcement, roster parsing, and profanity moderation.
 */

export const NICKNAME_REGEX = /^[가-힣]{1,5}$/;

export function validateNickname(raw: string): {
  ok: boolean;
  value: string;
  error?: string;
} {
  const value = raw.trim();
  if (!value) {
    return { ok: false, value, error: "별명을 입력해 주세요." };
  }
  if (value.length > 5) {
    return { ok: false, value, error: "별명은 5자 이하로 입력해야 합니다." };
  }
  if (!NICKNAME_REGEX.test(value)) {
    return {
      ok: false,
      value,
      error: "별명은 완성형 한글(가~힣)만 입력할 수 있습니다. (공백·숫자·영문·특수문자·초성 불가)",
    };
  }
  return { ok: true, value };
}

const PROFANITY_LIST = [
  "시발",
  "씨발",
  "ㅅㅂ",
  "ㅆㅂ",
  "병신",
  "ㅂㅅ",
  "존나",
  "ㅈㄴ",
  "개새끼",
  "새끼",
  "미친놈",
  "미친년",
  "지랄",
  "ㅈㄹ",
  "꺼져",
  "죽어",
  "닥쳐",
  "찐따",
  "등신",
  "바보멍청이",
];

export function moderateMessage(raw: string): {
  flagged: boolean;
  cleaned: string;
} {
  let cleaned = raw.trim();
  let flagged = false;
  for (const word of PROFANITY_LIST) {
    if (cleaned.includes(word)) {
      flagged = true;
      cleaned = cleaned.replaceAll(word, "*".repeat(word.length));
    }
  }
  return { flagged, cleaned };
}

export interface ParsedStudentRow {
  studentNo: number;
  name: string;
}

/**
 * Parses pasted Excel/CSV/plain-text roster lines.
 * Supports:
 * - "1\t김철수" or "1, 김철수" or "1. 김철수" or "1 김철수"
 * - "김철수" (auto-increments student number)
 */
export function parseStudentRoster(raw: string): ParsedStudentRow[] {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const result: ParsedStudentRow[] = [];
  let autoNo = 1;

  for (const line of lines) {
    // Skip common header rows
    if (/^(번호|학번|no|number)[\t,.\s]+/i.test(line) && /(이름|성명|name)/i.test(line)) {
      continue;
    }

    const matchWithNo = line.match(/^(\d{1,3})[\t,.\s]+(.+)$/);
    if (matchWithNo) {
      const no = Number.parseInt(matchWithNo[1], 10);
      const name = matchWithNo[2].trim();
      if (name) {
        result.push({ studentNo: no, name });
        autoNo = Math.max(autoNo, no + 1);
      }
      continue;
    }

    result.push({ studentNo: autoNo, name: line });
    autoNo += 1;
  }

  return result;
}
