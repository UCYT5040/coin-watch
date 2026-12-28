import type { webApi } from "@slack/bolt";

const DEBOUNCE_TIME = 5000; // 5 sec

export class ChannelMessageHandler {
  private client: webApi.WebClient;
  private channelId: string;
  private _initialized: boolean = false;
  private initializePromise: Promise<void>;
  private coinLikely: boolean = false;
  private lastMessageTs: string | null = null;
  private botId: string | null = null;
  private userId: string | null = null;
  private resendMessage: boolean = false;
  private lastUpdateLocal: number | null = null;
  private debouncePromise: Promise<void> | null = null;
  private blocks: any[] | null = [
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: "Initializing...",
      },
    },
  ];

  constructor(client: webApi.WebClient, channelId: string) {
    this.client = client;
    this.channelId = channelId;

    this.initializePromise = this.initialize();
  }

  public get initialized(): boolean {
    return this._initialized;
  }

  private isOwnMessage(message: { bot_id?: string; user?: string }): boolean {
    return (
      (this.botId !== null && message.bot_id === this.botId) ||
      (this.userId !== null && message.user === this.userId)
    );
  }

  private async initialize() {
    const auth = await this.client.auth.test();
    this.botId = auth.bot_id ?? null;
    this.userId = auth.user_id ?? null;

    const history = await this.client.conversations.history({
      channel: this.channelId,
      limit: 10,
    });

    for (const [idx, message] of (history.messages ?? []).entries()) {
      if (this.isOwnMessage(message)) {
        this.lastMessageTs = message.ts ?? null;
        this.resendMessage = idx !== 0;
        break;
      }
    }

    this._initialized = true;
  }

  private async sendMessage(blocks: any[]) {
    if (!this._initialized) await this.initializePromise;

    if (this.resendMessage || this.lastMessageTs === null) {
      const oldTs = this.lastMessageTs;
      const posted = await this.client.chat.postMessage({
        channel: this.channelId,
        blocks: blocks,
      });

      this.lastMessageTs = posted.ts ?? null;
      this.resendMessage = false;

      if (oldTs) {
        try {
          await this.client.chat.delete({
            channel: this.channelId,
            ts: oldTs,
          });
        } catch (error) {
          console.error("Failed to delete previous status message:", error);
        }
      }
    } else {
      await this.client.chat.update({
        channel: this.channelId,
        ts: this.lastMessageTs,
        blocks: blocks,
      });
    }
  }

  public async postMessage(blocks: any[], coinLikely: boolean) {
    this.blocks = blocks;

    if (!this.coinLikely && coinLikely) {
      this.resendMessage = true;
    }
    this.coinLikely = coinLikely;

    const now = Date.now();

    if (
      this.lastUpdateLocal === null ||
      now - this.lastUpdateLocal > DEBOUNCE_TIME
    ) {
      this.lastUpdateLocal = now;
      await this.sendMessage(blocks);
    } else {
      if (this.debouncePromise === null) {
        this.debouncePromise = new Promise<void>((resolve) => {
          setTimeout(
            async () => {
              await this.sendMessage(this.blocks ?? []);
              this.debouncePromise = null;
              this.lastUpdateLocal = Date.now();
              resolve();
            },
            DEBOUNCE_TIME - (now - this.lastUpdateLocal!),
          );
        });
      }
    }
  }

  public async markChannelDirty() {
    this.resendMessage = true;
    if (this.blocks) await this.postMessage(this.blocks, this.coinLikely);
  }
}

export let channelMessageHandler: ChannelMessageHandler | null = null;

export function setupChannelMessageHandler(
  client: webApi.WebClient,
  channelId: string,
) {
  channelMessageHandler = new ChannelMessageHandler(client, channelId);
}
