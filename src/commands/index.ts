import type { App } from '@slack/bolt';
import { registerCoinWatchCommand } from './coinWatch.js';

export function registerCommands(app: App): void {
  registerCoinWatchCommand(app);
}
