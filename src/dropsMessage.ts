import { SlackHistoryCache, slackHistoryCache } from "./cache.js";
import { calculateDrops, type DropCalculation } from "./drops.js";

export interface DropsMessage {
  blocks: any[];
  coinLikely: boolean;
}

export async function createDropsMessage(
  cache: SlackHistoryCache,
  channelId: string,
): Promise<DropsMessage> {
  const drops = await calculateDrops(slackHistoryCache);

  const minMessage =
    drops.minRemaining === 0
      ? "A coin could drop any moment now."
      : `At least *${drops.minRemaining}* more eligible messages must be sent before a coin can drop.`;

  const maxMessage = `A drop is guaranteed after *${drops.maxRemaining}* more eligible messages are sent.`;

  const probabilitiesText =
    Object.keys(drops.probabilities).length === 0
      ? "Run `/coin-info` again once you get closer, and I'll give you detailed probabilities."
      : "Probability of a drop if more eligible messages are sent:\n" +
        Object.entries(drops.probabilities)
          .map(([messages, probability]) => {
            const percentage = (probability * 100).toFixed(2);
            return `- *${messages} messages*: *${percentage}%* chance`;
          })
          .join("\n");

  const answer = ((drops: DropCalculation) => {
    if (drops.minRemaining > 0) {
      return `:no-no: No coin dropping soon :sob:`;
    }
    if (drops.maxRemaining <= 20) {
      return `:yesyes: A coin will drop very soon!`;
    }
    if (drops.maxRemaining <= 50) {
      return `:thinking_face: A coin might drop soon.`;
    }
    return `:shrug-1: It could.`;
  })(drops);

  return {
    coinLikely: drops.possible,
    blocks: [
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `:coin: *Will a coin drop soon?* ${answer}
    
    I counted *${drops.count}* eligible message in <#${channelId}>. ${minMessage} ${maxMessage}
    
    ${probabilitiesText}`,
        },
      },
      {
        type: "context",
        elements: [
          {
            type: "plain_text",
            text: "Eligible message are not repeats, sent by bots, or sent more than 5 times per minute by the same user. Sometimes I miscount messages if they were sent in an older thread.",
            emoji: true,
          },
        ],
      },
    ],
  };
}
