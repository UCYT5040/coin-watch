import type { SlackCommandMiddlewareArgs } from "@slack/bolt";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";
import {
  COIN_WATCH_COMMAND,
  handleCoinWatchCommand,
} from "../src/commands/coinInfo.js";

function createCommandArgs(text: string): {
  command: SlackCommandMiddlewareArgs["command"];
  ack: ReturnType<typeof vi.fn<SlackCommandMiddlewareArgs["ack"]>>;
  respond: ReturnType<typeof vi.fn<SlackCommandMiddlewareArgs["respond"]>>;
} {
  return {
    command: {
      token: "verification-token",
      command: COIN_WATCH_COMMAND,
      text,
      response_url: "https://hooks.slack.com/commands/T123/456/secret",
      trigger_id: "trigger-123",
      user_id: "U123456",
      user_name: "testuser",
      team_id: "T123456",
      team_domain: "example",
      channel_id: "C123456",
      channel_name: "general",
      api_app_id: "A123456",
    },
    ack: vi
      .fn<SlackCommandMiddlewareArgs["ack"]>()
      .mockResolvedValue(undefined),
    respond: vi
      .fn<SlackCommandMiddlewareArgs["respond"]>()
      .mockResolvedValue(new Response(null, { status: 200 })),
  };
}

describe("handleCoinWatchCommand", () => {
  it("acks and returns ephemeral usage text for empty input", async () => {
    const args = createCommandArgs("   ");

    await handleCoinWatchCommand(args);

    expect(args.ack).toHaveBeenCalledTimes(1);
    expect(args.respond).toHaveBeenCalledTimes(1);
    expect(args.respond).toHaveBeenCalledWith({
      response_type: "ephemeral",
      text: expect.stringContaining("/coin-watch [help | status]"),
    });
  });

  it("acks and returns ephemeral usage text for help", async () => {
    const args = createCommandArgs("help");

    await handleCoinWatchCommand(args);

    expect(args.ack).toHaveBeenCalledTimes(1);
    expect(args.respond).toHaveBeenCalledWith({
      response_type: "ephemeral",
      text: expect.stringContaining("Show available subcommands"),
    });
  });

  it("acks and returns ephemeral status message for status", async () => {
    const args = createCommandArgs("STATUS");

    await handleCoinWatchCommand(args);

    expect(args.ack).toHaveBeenCalledTimes(1);
    expect(args.respond).toHaveBeenCalledWith({
      response_type: "ephemeral",
      text: expect.stringContaining("Coin Watch is up and running."),
    });
    expect(args.respond).toHaveBeenCalledWith({
      response_type: "ephemeral",
      text: expect.stringContaining("<@U123456>"),
    });
  });

  it("acks and returns ephemeral error message for unknown subcommands", async () => {
    const args = createCommandArgs("price BTC");

    await handleCoinWatchCommand(args);

    expect(args.ack).toHaveBeenCalledTimes(1);
    expect(args.respond).toHaveBeenCalledWith({
      response_type: "ephemeral",
      text: expect.stringContaining("Unknown subcommand: `price BTC`"),
    });
  });
});

describe("createApp", () => {
  it("creates a Bolt App instance in Socket Mode", () => {
    const app = createApp(
      {
        botToken: "xoxb-test-token",
        socketMode: true,
        appToken: "xapp-test-token",
        port: 3000,
        logLevel: "info",
      },
      { tokenVerificationEnabled: false },
    );

    expect(typeof app.command).toBe("function");
    expect(typeof app.start).toBe("function");
    expect(typeof app.stop).toBe("function");
  });

  it("creates a Bolt App instance in HTTP Mode", () => {
    const app = createApp(
      {
        botToken: "xoxb-test-token",
        socketMode: false,
        signingSecret: "test-signing-secret",
        port: 3000,
        logLevel: "info",
      },
      { tokenVerificationEnabled: false },
    );

    expect(typeof app.command).toBe("function");
    expect(typeof app.start).toBe("function");
    expect(typeof app.stop).toBe("function");
  });
});
