import build from "pino-abstract-transport";

const LEVEL_COLORS: Record<number, number> = {
  10: 0x95a5a6, // trace — cinza
  20: 0x3498db, // debug — azul
  30: 0x2ecc71, // info  — verde
  40: 0xf39c12, // warn  — amarelo
  50: 0xe74c3c, // error — vermelho
  60: 0x8e44ad, // fatal — roxo
};

const LEVEL_NAMES: Record<number, string> = {
  10: "TRACE",
  20: "DEBUG",
  30: "INFO",
  40: "WARN",
  50: "ERROR",
  60: "FATAL",
};

async function sendToDiscord(webhookUrl: string, payload: object): Promise<void> {
  try {
    await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    // silently ignore — we never want logging to crash the server
  }
}

function buildEmbed(log: Record<string, unknown>) {
  const level = (log.level as number) ?? 30;
  const msg = (log.msg as string) ?? "";
  const time = log.time ? new Date(log.time as number).toISOString() : new Date().toISOString();

  const fields: { name: string; value: string; inline?: boolean }[] = [];

  if (log.req) {
    const req = log.req as Record<string, unknown>;
    if (req.method && req.url) {
      fields.push({ name: "Requisição", value: `\`${req.method} ${req.url}\``, inline: true });
    }
  }
  if (log.res) {
    const res = log.res as Record<string, unknown>;
    if (res.statusCode) {
      fields.push({ name: "Status", value: `\`${res.statusCode}\``, inline: true });
    }
  }
  if (log.err) {
    const err = log.err as Record<string, unknown>;
    const stack = (err.stack as string)?.split("\n").slice(0, 4).join("\n");
    if (stack) {
      fields.push({ name: "Stack", value: `\`\`\`\n${stack.slice(0, 900)}\n\`\`\`` });
    }
  }

  return {
    color: LEVEL_COLORS[level] ?? 0x95a5a6,
    title: `${LEVEL_NAMES[level] ?? "LOG"} — ${msg.slice(0, 200)}`,
    fields,
    footer: { text: time },
  };
}

export default async function discordTransport(
  opts: Record<string, unknown>,
) {
  const webhookUrl = (opts.webhookUrl as string | undefined) ?? process.env.DISCORD_WEBHOOK_URL;

  if (!webhookUrl) {
    // transport loaded but no URL configured — just drain and discard
    return build(async (source) => {
      for await (const _log of source) { /* discard */ }
    });
  }

  const MIN_LEVEL: number = typeof opts.minLevel === "number" ? opts.minLevel : 40; // warn+

  return build(async (source) => {
    for await (const log of source as AsyncIterable<Record<string, unknown>>) {
      const level = (log.level as number) ?? 30;
      if (level < MIN_LEVEL) continue;
      const embed = buildEmbed(log);
      await sendToDiscord(webhookUrl, { embeds: [embed] });
    }
  });
}
