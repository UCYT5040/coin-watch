import type {
  AllMiddlewareArgs,
  App,
  SlackCommandMiddlewareArgs,
} from "@slack/bolt";
import { getHist } from "../hist.js";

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
): Promise<void> {
  await ack();

  let hist;

  try {
    hist = await getHist(channelId, client);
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
      }
    } else {
      console.error(e);
      await respond({
        response_type: "ephemeral",
        text: "An unknown error occured.",
      });
      return;
    }
  }

  await respond({
    response_type: "ephemeral",
    text: `Coin Watch is up and running. Request received from <@${command.user_id}>.`,
  });
}

export function registerCoinInfoCommand(app: App, channelId: string): void {
  app.command(COIN_INFO_COMMAND, async (args) => {
    handleCoinInfoCommand(args, channelId);
  });
}
