import type { webApi } from "@slack/bolt";

export async function getHist(channelId: string, client: webApi.WebClient) {
  const hist = await client.conversations.history({
    channel: channelId,
    limit: 10,
  });
}
