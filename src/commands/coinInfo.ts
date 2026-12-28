import type {
  AllMiddlewareArgs,
  App,
  SlackCommandMiddlewareArgs,
} from "@slack/bolt";
import { getHist } from "../hist.js";
import { calculateDrops, type DropCalculation } from "../drops.js";
import { slackHistoryCache } from "../cache.js";
import { createDropsMessage } from "../dropsMessage.js";

export const COIN_INFO_COMMAND = "/coin-info";

type CoinInfoCommandArgs = Pick<
  SlackCommandMiddlewareArgs & AllMiddlewareArgs,
  "command" | "ack" | "respond" | "client"
>;

function isNotInChannelError(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("data" in error)) {
    return false;
  }
  const { data } = error;
  return (
    typeof data === "object" &&
    data !== null &&
    "error" in data &&
    data.error === "not_in_channel"
  );
}

export async function handleCoinInfoCommand(
  { command, ack, respond, client }: CoinInfoCommandArgs,
  channelId: string,
  recommendedChannelId?: string,
): Promise<void> {
  await ack();

  if (command.channel_id === channelId) {
    const ephemeralHint = recommendedChannelId
      ? `Run it in <#${recommendedChannelId}> instead.`
      : `Run it in any other channel.`;

    await respond({
      response_type: "ephemeral",
      text: `You can't run \`${COIN_INFO_COMMAND}\` in this channel. ${ephemeralHint}`,
    });
    return;
  }

  let hist;

  try {
    hist = await getHist(channelId, slackHistoryCache.latestTs, client);
  } catch (e) {
    if (isNotInChannelError(e)) {
      respond({
        response_type: "ephemeral",
        text: `I'm not in <#${channelId}>. Hold on... I'm joining!`,
      });

      try {
        await client.conversations.join({
          channel: channelId,
        });
      } catch (joinE) {
        console.error(e);
        respond({
          response_type: "ephemeral",
          text: `Aww man... something went wrong, and I couldn't join <#${channelId}> :/`,
          replace_original: true,
        });
        return;
      }
    } else {
      console.error(e);
    }
  }

  if (!hist) {
    await respond({
      response_type: "ephemeral",
      text: "An unknown error occured.",
    });
    return;
  }

  if (hist.voyageDropTs !== null) {
    slackHistoryCache.clearBefore(hist.voyageDropTs);
  }

  await slackHistoryCache.addHistoryEntries(hist.entries);
  slackHistoryCache.markBackfilled();

  const { blocks } = await createDropsMessage(slackHistoryCache, channelId);

  await respond({
    response_type: "in_channel",
    blocks,
  });
}

export function registerCoinInfoCommand(
  app: App,
  channelId: string,
  recommendedChannelId?: string,
): void {
  app.command(COIN_INFO_COMMAND, async (args) => {
    handleCoinInfoCommand(args, channelId, recommendedChannelId);
  });
}
