import { LogLevel } from "@slack/bolt";

export type LogLevelName = "debug" | "info" | "warn" | "error";

interface BaseAppConfig {
  botToken: string;
  port: number;
  logLevel: LogLevelName;
  voyageChannelId: string;
  recommendedChannelId?: string;
}

export interface SocketModeConfig extends BaseAppConfig {
  socketMode: true;
  appToken: string;
}

export interface HttpModeConfig extends BaseAppConfig {
  socketMode: false;
  signingSecret: string;
}

export type AppConfig = SocketModeConfig | HttpModeConfig;

const VALID_LOG_LEVELS = new Set<LogLevelName>([
  "debug",
  "info",
  "warn",
  "error",
]);

const BOLT_LOG_LEVELS: Record<LogLevelName, LogLevel> = {
  debug: LogLevel.DEBUG,
  info: LogLevel.INFO,
  warn: LogLevel.WARN,
  error: LogLevel.ERROR,
};

function readTrimmed(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function toBoltLogLevel(level: LogLevelName): LogLevel {
  return BOLT_LOG_LEVELS[level];
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const errors: string[] = [];

  const botToken = readTrimmed(env.SLACK_BOT_TOKEN);
  const appToken = readTrimmed(env.SLACK_APP_TOKEN);
  const signingSecret = readTrimmed(env.SLACK_SIGNING_SECRET);
  const rawSocketMode = readTrimmed(env.SLACK_SOCKET_MODE);
  const rawPort = readTrimmed(env.PORT);
  const rawLogLevel = readTrimmed(env.LOG_LEVEL);
  const voyageChannelId = readTrimmed(env.VOYAGE_CHANNEL_ID);
  const recommendedChannelId = readTrimmed(env.RECOMMENDED_CHANNEL_ID);

  let socketMode: boolean | undefined;
  if (rawSocketMode !== undefined) {
    const normalized = rawSocketMode.toLowerCase();
    if (normalized === "true") {
      socketMode = true;
    } else if (normalized === "false") {
      socketMode = false;
    } else {
      errors.push(
        `SLACK_SOCKET_MODE must be "true" or "false" (received "${rawSocketMode}")`,
      );
    }
  } else if (appToken !== undefined) {
    socketMode = true;
  } else if (signingSecret !== undefined) {
    socketMode = false;
  } else {
    socketMode = true;
  }

  if (!botToken) {
    errors.push("SLACK_BOT_TOKEN is required");
  }

  if (socketMode === true && !appToken) {
    errors.push("SLACK_APP_TOKEN is required when Socket Mode is enabled");
  } else if (socketMode === false && !signingSecret) {
    errors.push(
      "SLACK_SIGNING_SECRET is required when Socket Mode is disabled (HTTP Mode)",
    );
  }

  let port = 3000;
  if (rawPort !== undefined) {
    if (!/^\d+$/.test(rawPort)) {
      errors.push(
        `PORT must be an integer between 1 and 65535 (received "${rawPort}")`,
      );
    } else {
      const parsedPort = Number(rawPort);
      if (parsedPort < 1 || parsedPort > 65535) {
        errors.push(
          `PORT must be an integer between 1 and 65535 (received "${rawPort}")`,
        );
      } else {
        port = parsedPort;
      }
    }
  }

  let logLevel: LogLevelName = "info";
  if (rawLogLevel !== undefined) {
    const normalized = rawLogLevel.toLowerCase() as LogLevelName;
    if (!VALID_LOG_LEVELS.has(normalized)) {
      errors.push(
        `LOG_LEVEL must be one of debug, info, warn, error (received "${rawLogLevel}")`,
      );
    } else {
      logLevel = normalized;
    }
  }

  if (!voyageChannelId) {
    errors.push("VOYAGE_CHANNEL_ID is required");
  }

  if (errors.length > 0) {
    throw new Error(
      `Invalid environment configuration:\n- ${errors.join("\n- ")}`,
    );
  }

  if (socketMode) {
    return {
      botToken: botToken!,
      socketMode: true,
      appToken: appToken!,
      port,
      logLevel,
      voyageChannelId: voyageChannelId!,
      ...(recommendedChannelId !== undefined ? { recommendedChannelId } : {}),
    };
  }

  return {
    botToken: botToken!,
    socketMode: false,
    signingSecret: signingSecret!,
    port,
    logLevel,
    voyageChannelId: voyageChannelId!,
    ...(recommendedChannelId !== undefined ? { recommendedChannelId } : {}),
  };
}
