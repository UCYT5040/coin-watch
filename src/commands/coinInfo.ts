import type {
  AllMiddlewareArgs,
  App,
  SlackCommandMiddlewareArgs,
} from "@slack/bolt";

export const COIN_INFO_COMMAND = "/coin-info";

type CoinInfoCommandArgs = Pick<
  SlackCommandMiddlewareArgs & AllMiddlewareArgs,
  "command" | "ack" | "respond" | "client"
>;

export async function handleCoinInfoCommand(
  { command, ack, respond, client }: CoinInfoCommandArgs,
  channelId: string,
): Promise<void> {
  await ack();

  try {
    const hist = await client.conversations.history({
      channel: channelId,
      limit: 10,
    });

    await respond({
      response_type: "ephemeral",
      text: `Coin Watch is up and running. Request received from <@${command.user_id}>.`,
    });
  } catch (e) {
    if (e?.data?.error == "not_in_channel") {
      await respond({
        response_type: "ephemeral",
        text: `I'm not in the Voyage channel.`,
      });
    } else {
      console.error(e);
      await respond({
        response_type: "ephemeral",
        text: "An unknown error occured.",
      });
    }
  }
}

export function registerCoinInfoCommand(app: App, channelId: string): void {
  app.command(COIN_INFO_COMMAND, async (args) => {
    handleCoinInfoCommand(args, channelId);
  });
}
