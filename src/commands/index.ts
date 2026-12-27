import type { App } from "@slack/bolt";
import { registerCoinInfoCommand } from "./coinInfo.js";

export function registerCommands(app: App, config): void {
  registerCoinInfoCommand(app, config.voyageChannelId);
}
