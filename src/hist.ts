import type { webApi } from "@slack/bolt";

export type HistoryMessage = NonNullable<
  webApi.ConversationsHistoryResponse["messages"]
>[number];
export type ThreadMessage = NonNullable<
  webApi.ConversationsRepliesResponse["messages"]
>[number];

export function isVoyage(message: HistoryMessage) {
  return message.bot_profile && message.bot_profile.name == "Voyage";
}

async function getRepliesIfAny(
  channelId: string,
  message: HistoryMessage,
  client: webApi.WebClient,
) {
  if (!message.reply_count) return null;

  const replies: ThreadMessage[] = [];
  let cursor: string | undefined;

  while (true) {
    const replyHist = await client.conversations.replies({
      channel: channelId,
      ts: message.ts!,
      limit: 200,
      cursor,
    });

    if (!replyHist.messages) break;

    for (const reply of replyHist.messages) {
      if (reply.ts !== message.ts) {
        replies.push(reply);
      }
    }

    cursor = replyHist.response_metadata?.next_cursor || undefined;
    if (!cursor) break;
  }

  return replies;
}

export interface HistoryEntry {
  message: HistoryMessage;
  replies: Promise<null | ThreadMessage[]>;
}

export type HistoryEntries = HistoryEntry[];

export interface HistoryResult {
  entries: HistoryEntries;
  voyageDropTs: number | null;
}

export async function getHist(
  channelId: string,
  latestTs: string | null,
  client: webApi.WebClient,
): Promise<HistoryResult> {
  const entireHistory: HistoryEntries = [];
  let cursor: string | undefined;

  while (true) {
    const hist = await client.conversations.history({
      channel: channelId,
      limit: 200,
      cursor,
      oldest: latestTs || undefined,
    });

    if (!hist.messages) break;

    for (const message of hist.messages) {
      if (isVoyage(message)) {
        return {
          entries: entireHistory,
          voyageDropTs: Number(message.ts),
        };
      } else {
        entireHistory.push({
          message,
          replies: getRepliesIfAny(channelId, message, client),
        });
      }
    }

    cursor = hist.response_metadata?.next_cursor || undefined;
    if (!cursor) break;
  }

  return {
    entries: entireHistory,
    voyageDropTs: null,
  };
}
