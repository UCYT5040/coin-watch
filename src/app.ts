import { App, type AppOptions } from "@slack/bolt";
import { slackHistoryCache } from "./cache.js";
import { registerCommands } from "./commands/index.js";
import { type AppConfig, toBoltLogLevel } from "./config.js";
import { createDropsMessage } from "./dropsMessage.js";
import { getHist } from "./hist.js";
import { registerListeners } from "./listeners/index.js";
import {
  channelMessageHandler,
  setupChannelMessageHandler,
} from "./message.js";

async function seedDropsHistory(
  client: App["client"],
  voyageChannelId: string,
): Promise<void> {
  try {
    const hist = await getHist(
      voyageChannelId,
      slackHistoryCache.latestTs,
      client,
    );
    if (hist.voyageDropTs !== null) {
      slackHistoryCache.clearBefore(hist.voyageDropTs);
    }
    await slackHistoryCache.addHistoryEntries(hist.entries);
    slackHistoryCache.markBackfilled();

    if (channelMessageHandler) {
      const { blocks, coinLikely } = await createDropsMessage(
        slackHistoryCache,
        voyageChannelId,
      );
      await channelMessageHandler.postMessage(blocks, coinLikely);
    }
  } catch (error) {
    console.error("Failed to seed initial Voyage history:", error);
  }
}

export function createApp(
  config: AppConfig,
  options?: Pick<AppOptions, "tokenVerificationEnabled">,
): App {
  const baseOptions = {
    token: config.botToken,
    logLevel: toBoltLogLevel(config.logLevel),
    ...(options?.tokenVerificationEnabled !== undefined
      ? { tokenVerificationEnabled: options.tokenVerificationEnabled }
      : {}),
  };

  const app = config.socketMode
    ? new App({
        ...baseOptions,
        socketMode: true,
        appToken: config.appToken,
      })
    : new App({
        ...baseOptions,
        signingSecret: config.signingSecret,
      });

  registerCommands(app, config);
  registerListeners(app, config);

  if (config.recommendedChannelId) {
    setupChannelMessageHandler(app.client, config.recommendedChannelId);
    void seedDropsHistory(app.client, config.voyageChannelId);
  }

  return app;
}
