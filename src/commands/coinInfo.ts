import type {
  AllMiddlewareArgs,
  App,
  SlackCommandMiddlewareArgs,
} from "@slack/bolt";
import { getHist } from "../hist.js";
import { calculateDrops, type DropCalculation } from "../drops.js";
import { slackHistoryCache } from "../cache.js";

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
    const channelHint = recommendedChannelId
      ? `Do it in <#${recommendedChannelId}>.`
      : `Do it somewhere else.`;

    await respond({
      response_type: "ephemeral",
      text: `You can't run \`${COIN_INFO_COMMAND}\` in this channel. ${ephemeralHint}`,
    });
    await respond({
      response_type: "in_channel",
      text: `:no-no: <@${command.user_id}> tried to run \`${COIN_INFO_COMMAND}\` in this channel. That's shameful! ${channelHint}`,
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

  const drops = await calculateDrops(slackHistoryCache);

  const minMessage =
    drops.minRemaining === 0
      ? "A coin could drop any moment now."
      : `At least *${drops.minRemaining}* more eligible messages must be sent before a coin can drop.`;

  const maxMessage = `A drop is guaranteed after *${drops.maxRemaining}* more eligible messages are sent.`;

  const probabilitiesText =
    Object.keys(drops.probabilities).length === 0
      ? "Run `/coin-info` again once you get closer, and I'll give you detailed probabilities."
      : "Probability of a drop if more eligible messages are sent:\n" +
        Object.entries(drops.probabilities)
          .map(([messages, probability]) => {
            const percentage = (probability * 100).toFixed(2);
            return `- *${messages} messages*: *${percentage}%* chance`;
          })
          .join("\n");

  const answer = ((drops: DropCalculation) => {
    if (drops.minRemaining === 0) {
      const p = drops.probabilities[1] ?? 0;
      if (p > 0.5) {
        return `:yesyes: A coin will drop very soon!`;
      } else if (p > 0.2) {
        return `:thinking_face: A coin might drop soon.`;
      }
      return `:shrug-1: It could.`;
    } else {
      return `:no-no: No coin dropping soon :sob:`;
    }
  })(drops);

  await respond({
    response_type: "in_channel",
    blocks: [
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `:coin: *Will a coin drop soon?* ${answer}

I counted *${drops.count}* eligible message in <#${channelId}>. ${minMessage} ${maxMessage}

${probabilitiesText}`,
        },
      },
      {
        type: "context",
        elements: [
          {
            type: "plain_text",
            text: "Eligible message are not repeats, sent by bots, or sent more than 5 times per minute by the same user. Sometimes I miscount messages if they were sent in an older thread.",
            emoji: true,
          },
        ],
      },
    ],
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
