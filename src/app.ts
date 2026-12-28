import { App, type AppOptions } from "@slack/bolt";
import { registerCommands } from "./commands/index.js";
import { type AppConfig, toBoltLogLevel } from "./config.js";
import { registerListeners } from "./listeners/index.js";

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

  return app;
}
