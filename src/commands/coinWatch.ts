import type { App, SlackCommandMiddlewareArgs } from "@slack/bolt";

export const COIN_WATCH_COMMAND = "/coin-watch";

type CoinWatchCommandArgs = Pick<
  SlackCommandMiddlewareArgs,
  "command" | "ack" | "respond"
>;

export async function handleCoinWatchCommand({
  command,
  ack,
  respond,
}: CoinWatchCommandArgs): Promise<void> {
  await ack();

  await respond({
    response_type: "ephemeral",
    text: `Coin Watch is up and running. Request received from <@${command.user_id}>.`,
  });
}

export function registerCoinWatchCommand(app: App): void {
  app.command(COIN_WATCH_COMMAND, handleCoinWatchCommand);
}
