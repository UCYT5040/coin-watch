import type { App, SlackEventMiddlewareArgs } from "@slack/bolt";
import { slackHistoryCache } from "../cache.js";
import { isVoyage, type HistoryMessage } from "../hist.js";
import { channelMessageHandler } from "../message.js";
import { createDropsMessage } from "../dropsMessage.js";

export async function handleMessageEvent(
  event: SlackEventMiddlewareArgs<"message">["event"],
  channelId: string,
  recommendedChannelId?: string,
) {
  const isReply =
    "thread_ts" in event &&
    typeof event.thread_ts === "string" &&
    event.thread_ts !== event.ts;

  if (recommendedChannelId && event.channel === recommendedChannelId) {
    // Only top-level non-bot messages push the status message off the bottom
    if (
      !isReply &&
      !("bot_id" in event && typeof event.bot_id === "string") &&
      event.subtype === undefined
    ) {
      if (channelMessageHandler) {
        await channelMessageHandler.markChannelDirty();
      }
    }
  }
  if (event.channel !== channelId) return;

  if (isVoyage(event as HistoryMessage) && !isReply) {
    slackHistoryCache.clear();
    return;
  }

  slackHistoryCache.addSingleEntry(event as HistoryMessage, isReply);

  if (channelMessageHandler) {
    const { blocks, coinLikely } = await createDropsMessage(
      slackHistoryCache,
      channelId,
    );
    await channelMessageHandler.postMessage(blocks, coinLikely);
  }
}

export function registerMessageListener(
  app: App,
  channelId: string,
  recommendedChannelId?: string,
): void {
  app.event("message", async ({ event }) => {
    handleMessageEvent(event, channelId, recommendedChannelId);
  });
}
