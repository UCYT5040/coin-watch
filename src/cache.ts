import { createHash } from "node:crypto";
import type { HistoryEntry, HistoryMessage } from "./hist.js";
import { isEligible, normalizeText } from "./drops.js";

export interface CachedEntry {
  tsSeconds: number;
  normalizedContentHash: string;
  user: string;
  isReply: boolean;
}

function hash(content: string): string {
  return createHash("md5").update(content).digest("hex");
}

export class SlackHistoryCache {
  // Keyed by ts (as a string)
  private cache: Map<string, CachedEntry> = new Map();
  private _latestTs: string | null = null; // This only applies for parent messages
  private _hasBackfilled = false;

  // Run this whenever a coin is dropped, since any messages prior to that are not relevant
  public clear() {
    this.cache.clear();
  }

  public clearBefore(tsSeconds: number) {
    for (const [key, value] of this.cache.entries()) {
      if (Number(key) < tsSeconds) {
        this.cache.delete(key);
      }
    }
  }

  public async addHistoryEntry(entry: HistoryEntry) {
    const { message, replies } = entry;

    if (isEligible(message)) {
      const cachedEntry: CachedEntry = {
        tsSeconds: Number(message.ts),
        normalizedContentHash: hash(normalizeText(message.text ?? "")),
        user: message.user!,
        isReply: false,
      };
      if (
        this._latestTs === null ||
        Number(message.ts) > Number(this._latestTs)
      ) {
        this._latestTs = message.ts!;
      }
      this.cache.set(message.ts!, cachedEntry);
    }

    for (const reply of (await replies) || []) {
      if (!isEligible(reply)) continue;

      const cachedReplyEntry: CachedEntry = {
        tsSeconds: Number(reply.ts),
        normalizedContentHash: hash(normalizeText(reply.text ?? "")),
        user: reply.user!,
        isReply: true,
      };
      this.cache.set(reply.ts!, cachedReplyEntry);
    }
  }

  public async addHistoryEntries(entries: HistoryEntry[]) {
    await Promise.all(entries.map((entry) => this.addHistoryEntry(entry)));
  }

  public addSingleEntry(message: HistoryMessage, isReply: boolean) {
    if (!isEligible(message)) return;

    const cachedEntry: CachedEntry = {
      tsSeconds: Number(message.ts),
      normalizedContentHash: hash(normalizeText(message.text ?? "")),
      user: message.user!,
      isReply,
    };
    if (!isReply) {
      if (
        this._latestTs === null ||
        Number(message.ts) > Number(this._latestTs)
      ) {
        this._latestTs = message.ts!;
      }
    }
    this.cache.set(message.ts!, cachedEntry);
  }

  public getEntries(): CachedEntry[] {
    return Array.from(this.cache.values()).sort(
      (a, b) => a.tsSeconds - b.tsSeconds,
    );
  }

  public markBackfilled() {
    this._hasBackfilled = true;
  }

  public get latestTs(): string | null {
    return this._hasBackfilled ? this._latestTs : null;
  }
}

export const slackHistoryCache = new SlackHistoryCache();
