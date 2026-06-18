import pino from "pino";
import { createDiscordStream } from "./discord-webhook";

const isProduction = process.env.NODE_ENV === "production";
const discordUrl = process.env.DISCORD_WEBHOOK_URL;

function makeTransport(): pino.TransportSingleOptions | undefined {
  if (!isProduction) {
    return { target: "pino-pretty", options: { colorize: true } };
  }
  return undefined;
}

const baseLogger = pino(
  {
    level: process.env.LOG_LEVEL ?? "info",
    redact: [
      "req.headers.authorization",
      "req.headers.cookie",
      "res.headers['set-cookie']",
    ],
  },
  pino.multistream(
    [
      {
        stream: isProduction
          ? process.stdout
          : pino.transport(makeTransport()!),
        level: (process.env.LOG_LEVEL ?? "info") as pino.Level,
      },
      ...(discordUrl
        ? [{ stream: createDiscordStream(discordUrl, 40), level: "warn" as pino.Level }]
        : []),
    ],
    { dedupe: false },
  ),
);

export const logger = baseLogger;
