import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';

describe('loadConfig', () => {
  it('loads Socket Mode configuration with default port and logLevel', () => {
    const config = loadConfig({
      SLACK_BOT_TOKEN: 'xoxb-test-token',
      SLACK_SOCKET_MODE: 'true',
      SLACK_APP_TOKEN: 'xapp-test-token',
    });

    expect(config).toEqual({
      botToken: 'xoxb-test-token',
      socketMode: true,
      appToken: 'xapp-test-token',
      port: 3000,
      logLevel: 'info',
    });
  });

  it('infers Socket Mode when SLACK_APP_TOKEN is provided without SLACK_SOCKET_MODE', () => {
    const config = loadConfig({
      SLACK_BOT_TOKEN: 'xoxb-test-token',
      SLACK_APP_TOKEN: 'xapp-test-token',
    });

    expect(config.socketMode).toBe(true);
    if (config.socketMode) {
      expect(config.appToken).toBe('xapp-test-token');
    }
  });

  it('loads HTTP Mode configuration and custom port and logLevel', () => {
    const config = loadConfig({
      SLACK_BOT_TOKEN: 'xoxb-test-token',
      SLACK_SOCKET_MODE: 'false',
      SLACK_SIGNING_SECRET: 'test-signing-secret',
      PORT: '4100',
      LOG_LEVEL: 'DEBUG',
    });

    expect(config).toEqual({
      botToken: 'xoxb-test-token',
      socketMode: false,
      signingSecret: 'test-signing-secret',
      port: 4100,
      logLevel: 'debug',
    });
  });

  it('infers HTTP Mode when only SLACK_SIGNING_SECRET is provided', () => {
    const config = loadConfig({
      SLACK_BOT_TOKEN: 'xoxb-test-token',
      SLACK_SIGNING_SECRET: 'test-signing-secret',
    });

    expect(config.socketMode).toBe(false);
    if (!config.socketMode) {
      expect(config.signingSecret).toBe('test-signing-secret');
    }
  });

  it('throws when required Socket Mode tokens are missing', () => {
    expect(() => loadConfig({})).toThrow(/SLACK_BOT_TOKEN is required/);
    expect(() => loadConfig({})).toThrow(/SLACK_APP_TOKEN is required/);
  });

  it('throws when SLACK_SIGNING_SECRET is missing in HTTP Mode', () => {
    expect(() =>
      loadConfig({
        SLACK_BOT_TOKEN: 'xoxb-test-token',
        SLACK_SOCKET_MODE: 'false',
      }),
    ).toThrow(/SLACK_SIGNING_SECRET is required/);
  });

  it('throws on invalid SLACK_SOCKET_MODE', () => {
    expect(() =>
      loadConfig({
        SLACK_BOT_TOKEN: 'xoxb-test-token',
        SLACK_APP_TOKEN: 'xapp-test-token',
        SLACK_SOCKET_MODE: 'maybe',
      }),
    ).toThrow(/SLACK_SOCKET_MODE must be "true" or "false"/);
  });

  it('throws on invalid PORT values', () => {
    for (const invalidPort of ['0', '65536', 'abc', '3000.5']) {
      expect(() =>
        loadConfig({
          SLACK_BOT_TOKEN: 'xoxb-test-token',
          SLACK_APP_TOKEN: 'xapp-test-token',
          PORT: invalidPort,
        }),
      ).toThrow(/PORT must be an integer between 1 and 65535/);
    }
  });

  it('throws on invalid LOG_LEVEL', () => {
    expect(() =>
      loadConfig({
        SLACK_BOT_TOKEN: 'xoxb-test-token',
        SLACK_APP_TOKEN: 'xapp-test-token',
        LOG_LEVEL: 'verbose',
      }),
    ).toThrow(/LOG_LEVEL must be one of debug, info, warn, error/);
  });
});
