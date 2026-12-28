import type { App, SlackEventMiddlewareArgs } from "@slack/bolt";
import { slackHistoryCache } from "../cache.js";
import { isVoyage, type HistoryMessage } from "../hist.js";

export async function handleMessageEvent(
  event: SlackEventMiddlewareArgs<"message">["event"],
  channelId: string,
) {
  if (event.channel !== channelId) return;

  const isReply =
    "thread_ts" in event &&
    typeof event.thread_ts === "string" &&
    event.thread_ts !== event.ts;

  if (isVoyage(event as HistoryMessage) && !isReply) {
    slackHistoryCache.clear();
    return;
  }

  slackHistoryCache.addSingleEntry(event as HistoryMessage, isReply);
}

export function registerMessageListener(app: App, channelId: string): void {
  app.event("message", async ({ event }) => {
    handleMessageEvent(event, channelId);
  });
}
