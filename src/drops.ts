import type { SlackHistoryCache } from "./cache.js";
import type { HistoryEntries, HistoryMessage, ThreadMessage } from "./hist.js";

const ELIGIBLE_SUBTYPES = new Set([
  undefined,
  "thread_broadcast",
  "file_share",
]);

export function isEligible(message: HistoryMessage | ThreadMessage) {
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

export function normalizeText(text: string): string {
  return text.trim().replace(NORMALIZATION_REMOVAL_PATTERN, " ").toLowerCase();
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
  cache: SlackHistoryCache,
): Promise<DropCalculation> {
  const lastFirstSeen: Map<string, number> = new Map();
  const perMinuteCounts: Map<string, number> = new Map();
  let count = 0;

  for (const eligibleMessage of cache.getEntries()) {
    const repeatKey = `${eligibleMessage.user}:${eligibleMessage.normalizedContentHash}`;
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
