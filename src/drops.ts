import type { HistoryEntries, HistoryMessage, ThreadMessage } from "./hist.js";

const ELIGIBLE_SUBTYPES = new Set([
  undefined,
  "thread_broadcast",
  "file_share",
]);

function isEligible(message: HistoryMessage | ThreadMessage) {
  // TODO: Check room condition
  // TODO: Check event type
  if ("room" in message && Boolean(message.room)) return false;

  if (message.type !== "message") return false;

  const subtype =
    "subtype" in message && typeof message.subtype === "string"
      ? message.subtype
      : undefined;

  if (!ELIGIBLE_SUBTYPES.has(subtype)) return false;

  if (!message["user"] || message["bot_id"]) return false;

  return true;
}

const REPEAT_WINDOW_SECONDS = 5 * 60;
const MAX_PER_USER_PER_MINUTE = 5;
const NORMALIZATION_REMOVAL_PATTERN = /\s+/g;

const MIN_MESSAGES = 250;
const MAX_MESSAGES = 350;

export interface DropCalculation {
  possible: boolean;
  minRemaining: number;
  maxRemaining: number;
  probabilities: Record<number, number>;
  count: number;
}

const MESSAGE_COUNTS = [1, 5, 10, 50];

export async function calculateDrops(
  historyEntries: HistoryEntries,
): Promise<DropCalculation> {
  // This does not check for repeat or rate limited messages yet, and is not sorted yet.
  const combinedEligibleMessages: {
    tsSeconds: number;
    user: string;
    text: string;
  }[] = [];

  for (const entry of historyEntries) {
    if (isEligible(entry.message)) {
      combinedEligibleMessages.push({
        tsSeconds: Number(entry.message.ts),
        user: entry.message.user!,
        text: entry.message.text ?? "",
      });
    }

    for (const reply of (await entry.replies) || []) {
      if (isEligible(reply)) {
        combinedEligibleMessages.push({
          tsSeconds: Number(reply.ts),
          user: reply.user!,
          text: reply.text ?? "",
        });
      }
    }
  }

  const sortedEligibleMessages = combinedEligibleMessages.sort(
    (a, b) => a.tsSeconds - b.tsSeconds,
  );

  const lastFirstSeen: Map<string, number> = new Map();
  const perMinuteCounts: Map<string, number> = new Map();
  let count = 0;

  for (const eligibleMessage of sortedEligibleMessages) {
    const normalized = eligibleMessage.text
      .trim()
      .replace(NORMALIZATION_REMOVAL_PATTERN, " ")
      .toLowerCase();
    const repeatKey = `${eligibleMessage.user}:${normalized}`;
    const firstSeen = lastFirstSeen.get(repeatKey);

    if (
      firstSeen !== undefined &&
      eligibleMessage.tsSeconds - firstSeen < REPEAT_WINDOW_SECONDS
    )
      continue;

    lastFirstSeen.set(repeatKey, eligibleMessage.tsSeconds);

    const minute = Math.floor(eligibleMessage.tsSeconds / 60);
    const rateKey = `${eligibleMessage.user}:${minute}`;
    const nextCount = (perMinuteCounts.get(rateKey) ?? 0) + 1;

    perMinuteCounts.set(rateKey, nextCount);

    if (nextCount > MAX_PER_USER_PER_MINUTE) continue;

    count++;
  }

  const minRemaining = Math.max(0, MIN_MESSAGES - count);
  const maxRemaining = Math.max(0, MAX_MESSAGES - count);

  const probabilities: Record<number, number> = {};

  for (let messages of MESSAGE_COUNTS) {
    let probability;
    if (count + messages < MIN_MESSAGES) continue;
    if (count + messages >= MAX_MESSAGES) break;
    const base = Math.max(count, MIN_MESSAGES - 1);
    probability = (count + messages - base) / (MAX_MESSAGES - base);
    probabilities[messages] = probability;
  }

  return {
    possible: minRemaining === 0,
    minRemaining,
    maxRemaining,
    probabilities,
    count,
  };
}
