import type { App } from "@slack/bolt";
import type { AppConfig } from "../config.js";
import { registerMessageListener } from "./message.js";

export function registerListeners(app: App, config: AppConfig): void {
  registerMessageListener(
    app,
    config.voyageChannelId,
    config.recommendedChannelId,
  );
}
