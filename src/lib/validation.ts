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

export interface SpellingSuggestion {
  wrong: string;
  correct: string;
  reason: string;
}

const SPELLING_RULES: Array<{
  pattern: RegExp;
  wrong: string;
  correct: string;
  reason: string;
}> = [
  {
    pattern: /되요/g,
    wrong: "되요",
    correct: "돼요",
    reason: "'되어요'의 줄임말은 '돼요'로 적어요.",
  },
  {
    pattern: /안되(?=[가-힣\s.,!?]|$)/g,
    wrong: "안되",
    correct: "안 돼",
    reason: "'안'과 '돼(되어)'는 띄어 쓰고 '돼'로 적어요.",
  },
  {
    pattern: /몇일/g,
    wrong: "몇일",
    correct: "며칠",
    reason: "날짜를 셀 때는 항상 '며칠'로 적어요.",
  },
  {
    pattern: /어떻해/g,
    wrong: "어떻해",
    correct: "어떡해",
    reason: "'어떻게 해'의 줄임말은 '어떡해'예요.",
  },
  {
    pattern: /할께/g,
    wrong: "할께",
    correct: "할게",
    reason: "의지를 나타내는 어미는 '-(으)ㄹ게'로 적어요.",
  },
  {
    pattern: /갈께/g,
    wrong: "갈께",
    correct: "갈게",
    reason: "의지를 나타내는 어미는 '-(으)ㄹ게'로 적어요.",
  },
  {
    pattern: /줄께/g,
    wrong: "줄께",
    correct: "줄게",
    reason: "의지를 나타내는 어미는 '-(으)ㄹ게'로 적어요.",
  },
  {
    pattern: /금새/g,
    wrong: "금새",
    correct: "금세",
    reason: "'금시에'의 줄임말은 '금세'예요.",
  },
  {
    pattern: /오랫만/g,
    wrong: "오랫만",
    correct: "오랜만",
    reason: "'오래간만'의 줄임말은 '오랜만'이에요.",
  },
  {
    pattern: /설레임/g,
    wrong: "설레임",
    correct: "설렘",
    reason: "'설레다'의 명사형은 '설렘'이에요.",
  },
  {
    pattern: /어의없/g,
    wrong: "어의없",
    correct: "어이없",
    reason: "'어이없다'가 바른 표현이에요.",
  },
  {
    pattern: /부딛히/g,
    wrong: "부딛히",
    correct: "부딪히",
    reason: "'부딪히다'로 적어요.",
  },
  {
    pattern: /재밋/g,
    wrong: "재밋",
    correct: "재밌",
    reason: "'재미있다'의 줄임말은 '재밌다'예요.",
  },
  {
    pattern: /할수있/g,
    wrong: "할수있",
    correct: "할 수 있",
    reason: "의존명사 '수'는 앞뒤를 띄어 써요.",
  },
  {
    pattern: /할수없/g,
    wrong: "할수없",
    correct: "할 수 없",
    reason: "의존명사 '수'는 앞뒤를 띄어 써요.",
  },
  {
    pattern: /감기\s*낳/g,
    wrong: "감기 낳",
    correct: "감기 낫",
    reason: "병이 회복되는 것은 '낫다'를 써요.",
  },
  {
    pattern: /더\s*낳/g,
    wrong: "더 낳",
    correct: "더 나",
    reason: "보다 좋다는 뜻은 '낫다(나은/나아)'를 써요.",
  },
  {
    pattern: /바래요/g,
    wrong: "바래요",
    correct: "바라요",
    reason: "소망을 뜻할 때는 '바라다 → 바라요'로 적어요.",
  },
  {
    pattern: /수고했어여|감사해여|고마워여|좋아여/g,
    wrong: "~어여",
    correct: "~어요/요",
    reason: "높임 표현은 '~여' 대신 '~요'로 적어요.",
  },
];

export function checkKoreanSpelling(text: string): {
  suggestions: SpellingSuggestion[];
  correctedText: string;
} {
  let correctedText = text;
  const suggestions: SpellingSuggestion[] = [];

  for (const rule of SPELLING_RULES) {
    if (rule.pattern.test(correctedText)) {
      suggestions.push({
        wrong: rule.wrong,
        correct: rule.correct,
        reason: rule.reason,
      });
      if (rule.wrong === "~어여") {
        correctedText = correctedText.replace(/여(?=\s|[.!?]|$)/g, "요");
      } else {
        correctedText = correctedText.replace(rule.pattern, rule.correct);
      }
    }
    rule.pattern.lastIndex = 0;
  }

  return { suggestions, correctedText };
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
