import { Writable } from "stream";

const LEVEL_COLORS: Record<number, number> = {
  10: 0x95a5a6,
  20: 0x3498db,
  30: 0x2ecc71,
  40: 0xf39c12,
  50: 0xe74c3c,
  60: 0x8e44ad,
};

const LEVEL_NAMES: Record<number, string> = {
  10: "TRACE",
  20: "DEBUG",
  30: "INFO",
  40: "WARN",
  50: "ERROR",
  60: "FATAL",
};

async function post(webhookUrl: string, body: object): Promise<void> {
  try {
    await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    // never crash the server over a logging failure
  }
}

function buildEmbed(log: Record<string, unknown>) {
  const level = (log.level as number) ?? 30;
  const msg = ((log.msg as string) ?? "").slice(0, 200);
  const time = log.time
    ? new Date(log.time as number).toISOString()
    : new Date().toISOString();

  const fields: { name: string; value: string; inline?: boolean }[] = [];

  const req = log.req as Record<string, unknown> | undefined;
  if (req?.method && req?.url) {
    fields.push({ name: "Requisição", value: `\`${req.method} ${req.url}\``, inline: true });
  }

  const res = log.res as Record<string, unknown> | undefined;
  if (res?.statusCode) {
    fields.push({ name: "Status", value: `\`${res.statusCode}\``, inline: true });
  }

  const err = log.err as Record<string, unknown> | undefined;
  if (err?.stack) {
    const stack = (err.stack as string).split("\n").slice(0, 4).join("\n").slice(0, 900);
    fields.push({ name: "Stack", value: `\`\`\`\n${stack}\n\`\`\`` });
  }

  return {
    color: LEVEL_COLORS[level] ?? 0x95a5a6,
    title: `${LEVEL_NAMES[level] ?? "LOG"} — ${msg}`,
    fields,
    footer: { text: time },
  };
}

export function createDiscordStream(webhookUrl: string, minLevel = 40): Writable {
  let buffer = "";

  const stream = new Writable({
    write(chunk: Buffer, _encoding, callback) {
      buffer += chunk.toString();
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const log = JSON.parse(line) as Record<string, unknown>;
          const level = (log.level as number) ?? 30;
          if (level >= minLevel) {
            post(webhookUrl, { embeds: [buildEmbed(log)] });
          }
        } catch {
          // not valid JSON, skip
        }
      }
      callback();
    },
  });

  return stream;
}
