export type MatchType = "SINGLE_CYCLE" | "DERANGEMENT";

export interface MatchInput {
  studentIds: string[];
  matchType: MatchType;
  /** Undirected pairs [a, b] that cannot be matched in either direction */
  forbiddenPairs?: Array<[string, string]>;
  /** Directed pairs [giver, receiver] from previous rounds to exclude */
  previousMatches?: Array<[string, string]>;
}

export interface MatchPair {
  giverId: string;
  receiverId: string;
}

export type MatchResult =
  | { ok: true; pairs: MatchPair[] }
  | { ok: false; error: string };

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildBlockedSet(
  forbiddenPairs: Array<[string, string]> = [],
  previousMatches: Array<[string, string]> = []
): Set<string> {
  const blocked = new Set<string>();
  for (const [a, b] of forbiddenPairs) {
    blocked.add(`${a}->${b}`);
    blocked.add(`${b}->${a}`);
  }
  for (const [giver, receiver] of previousMatches) {
    blocked.add(`${giver}->${receiver}`);
  }
  return blocked;
}

/**
 * Finds a single Hamiltonian cycle over all students: s_0 -> s_1 -> ... -> s_{n-1} -> s_0.
 */
function solveSingleCycle(
  studentIds: string[],
  blocked: Set<string>
): MatchPair[] | null {
  const n = studentIds.length;
  const start = studentIds[0];
  const visited = new Set<string>([start]);
  const path: string[] = [start];

  const getCandidates = (from: string): string[] => {
    const list = studentIds.filter(
      (id) => !visited.has(id) && id !== from && !blocked.has(`${from}->${id}`)
    );
    return shuffle(list);
  };

  let steps = 0;
  const maxSteps = 200_000;

  function backtrack(current: string): boolean {
    if (++steps > maxSteps) return false;
    if (path.length === n) {
      return !blocked.has(`${current}->${start}`);
    }

    const candidates = getCandidates(current);
    // MRV heuristic: prefer candidates with fewer remaining outgoing edges
    candidates.sort((a, b) => {
      const degA = studentIds.filter(
        (id) => !visited.has(id) && id !== a && !blocked.has(`${a}->${id}`)
      ).length;
      const degB = studentIds.filter(
        (id) => !visited.has(id) && id !== b && !blocked.has(`${b}->${id}`)
      ).length;
      return degA - degB;
    });

    for (const next of candidates) {
      visited.add(next);
      path.push(next);
      if (backtrack(next)) return true;
      path.pop();
      visited.delete(next);
    }
    return false;
  }

  if (!backtrack(start)) return null;

  const pairs: MatchPair[] = [];
  for (let i = 0; i < n; i += 1) {
    pairs.push({
      giverId: path[i],
      receiverId: path[(i + 1) % n],
    });
  }
  return pairs;
}

/**
 * Finds a valid derangement (bijection with no fixed points) respecting constraints.
 */
function solveDerangement(
  studentIds: string[],
  blocked: Set<string>
): MatchPair[] | null {
  const n = studentIds.length;
  const givers = shuffle(studentIds);
  const usedReceivers = new Set<string>();
  const assignment = new Map<string, string>();

  // Order givers by fewest valid receivers first (MRV)
  const validOptions = new Map<string, string[]>();
  for (const g of givers) {
    const opts = shuffle(
      studentIds.filter((r) => r !== g && !blocked.has(`${g}->${r}`))
    );
    if (opts.length === 0) return null;
    validOptions.set(g, opts);
  }
  givers.sort(
    (a, b) =>
      (validOptions.get(a)?.length ?? 0) - (validOptions.get(b)?.length ?? 0)
  );

  let steps = 0;
  const maxSteps = 200_000;

  function backtrack(idx: number): boolean {
    if (++steps > maxSteps) return false;
    if (idx === n) return true;

    const giver = givers[idx];
    const options = validOptions.get(giver) ?? [];
    for (const receiver of options) {
      if (usedReceivers.has(receiver)) continue;
      usedReceivers.add(receiver);
      assignment.set(giver, receiver);
      if (backtrack(idx + 1)) return true;
      assignment.delete(giver);
      usedReceivers.delete(receiver);
    }
    return false;
  }

  if (!backtrack(0)) return null;

  return studentIds.map((giverId) => ({
    giverId,
    receiverId: assignment.get(giverId)!,
  }));
}

export function generateManittoMatching(input: MatchInput): MatchResult {
  const uniqueIds = Array.from(new Set(input.studentIds));
  if (uniqueIds.length < 2) {
    return {
      ok: false,
      error: "마니또 매칭을 진행하려면 최소 2명 이상의 활성 학생이 필요합니다.",
    };
  }

  const blocked = buildBlockedSet(input.forbiddenPairs, input.previousMatches);

  const pairs =
    input.matchType === "SINGLE_CYCLE"
      ? solveSingleCycle(uniqueIds, blocked)
      : solveDerangement(uniqueIds, blocked);

  if (!pairs) {
    return {
      ok: false,
      error:
        "설정된 제외 쌍 또는 이전 회차 중복 방지 조건이 너무 많아 유효한 매칭을 찾을 수 없습니다. 일부 제외 조건을 완화해 주세요.",
    };
  }

  return { ok: true, pairs };
}
