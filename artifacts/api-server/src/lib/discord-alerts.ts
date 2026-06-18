const WEBHOOK_URL = process.env.DISCORD_WEBHOOK_URL;

// Comma-separated list of enabled events. Defaults to all events.
// Example: DISCORD_ALERT_EVENTS=login,error_500
const RAW_EVENTS = process.env.DISCORD_ALERT_EVENTS;
const ENABLED: Set<string> = RAW_EVENTS
  ? new Set(RAW_EVENTS.split(",").map((e) => e.trim().toLowerCase()))
  : new Set(["login", "logout", "auth_failure", "error_500"]);

async function send(payload: object): Promise<void> {
  if (!WEBHOOK_URL) return;
  try {
    await fetch(WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    // never crash the server over an alert failure
  }
}

function isEnabled(event: string): boolean {
  return !!WEBHOOK_URL && ENABLED.has(event);
}

// ─── Event: user logged in ───────────────────────────────────────────────────
export function alertLogin(user: {
  id: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
}) {
  if (!isEnabled("login")) return;
  const name = [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email || user.id;
  send({
    embeds: [
      {
        color: 0x2ecc71,
        title: "✅ Login — novo acesso",
        fields: [
          { name: "Usuário", value: name, inline: true },
          { name: "E-mail", value: user.email ?? "—", inline: true },
        ],
        footer: { text: new Date().toISOString() },
      },
    ],
  });
}

// ─── Event: user logged out ──────────────────────────────────────────────────
export function alertLogout(userId: string) {
  if (!isEnabled("logout")) return;
  send({
    embeds: [
      {
        color: 0x3498db,
        title: "🚪 Logout",
        fields: [{ name: "User ID", value: userId, inline: true }],
        footer: { text: new Date().toISOString() },
      },
    ],
  });
}

// ─── Event: auth failure (bad callback / token) ──────────────────────────────
export function alertAuthFailure(reason: string, ip?: string) {
  if (!isEnabled("auth_failure")) return;
  send({
    embeds: [
      {
        color: 0xf39c12,
        title: "⚠️ Falha de autenticação",
        fields: [
          { name: "Motivo", value: reason, inline: false },
          ...(ip ? [{ name: "IP", value: ip, inline: true }] : []),
        ],
        footer: { text: new Date().toISOString() },
      },
    ],
  });
}

// ─── Event: HTTP 500 internal server error ───────────────────────────────────
export function alertError500(method: string, path: string, err: unknown) {
  if (!isEnabled("error_500")) return;
  const message =
    err instanceof Error ? err.message.slice(0, 300) : String(err).slice(0, 300);
  const stack =
    err instanceof Error
      ? err.stack?.split("\n").slice(0, 4).join("\n").slice(0, 900)
      : undefined;

  send({
    embeds: [
      {
        color: 0xe74c3c,
        title: `🔴 Erro 500 — ${method} ${path}`,
        fields: [
          { name: "Mensagem", value: `\`${message}\`` },
          ...(stack ? [{ name: "Stack", value: `\`\`\`\n${stack}\n\`\`\`` }] : []),
        ],
        footer: { text: new Date().toISOString() },
      },
    ],
  });
}
