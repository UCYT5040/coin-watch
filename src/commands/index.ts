import type { App } from "@slack/bolt";
import type { AppConfig } from "../config.js";
import { registerCoinInfoCommand } from "./coinInfo.js";

export function registerCommands(app: App, config: AppConfig): void {
  registerCoinInfoCommand(
    app,
    config.voyageChannelId,
    config.recommendedChannelId,
  );
}
