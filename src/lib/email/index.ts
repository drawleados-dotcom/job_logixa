import "server-only";
import { db } from "../db";
import { env } from "../env";

export type EmailMessage = { to: string; subject: string; html: string };

/**
 * Sends email via SMTP when SMTP_HOST is configured. Otherwise the message is stored in
 * EmailOutbox with status LOGGED (and printed to the server log) so flows such as email
 * verification remain testable in development. Super Admin can view the outbox.
 */
export async function sendEmail(msg: EmailMessage) {
  const row = await db.emailOutbox.create({ data: { ...msg, status: "QUEUED" } });
  if (!env.smtpHost) {
    if (process.env.NODE_ENV !== "test") console.info(`[email:logged] to=${msg.to} subject="${msg.subject}"`);
    await db.emailOutbox.update({ where: { id: row.id }, data: { status: "LOGGED" } });
    return { delivered: false, id: row.id };
  }
  try {
    const nodemailer = await import("nodemailer");
    const transport = nodemailer.createTransport({
      host: env.smtpHost,
      port: Number(process.env.SMTP_PORT ?? 587),
      secure: process.env.SMTP_SECURE === "true",
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
    await transport.sendMail({ from: env.emailFrom, ...msg });
    await db.emailOutbox.update({ where: { id: row.id }, data: { status: "SENT", sentAt: new Date() } });
    return { delivered: true, id: row.id };
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    console.error(`[email:failed] to=${msg.to}: ${error}`);
    await db.emailOutbox.update({ where: { id: row.id }, data: { status: "FAILED", error } });
    return { delivered: false, id: row.id, error };
  }
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export function emailLayout(title: string, body: string, cta?: { label: string; url: string }) {
  return `<!doctype html><html><body style="margin:0;background:#f4f6fb;font-family:Inter,Arial,sans-serif;color:#0f172a">
  <div style="max-width:560px;margin:24px auto;background:#fff;border-radius:12px;border:1px solid #e2e8f0;overflow:hidden">
    <div style="background:#012070;background:linear-gradient(90deg,#012070,#023495 60%,#029583);color:#fff;padding:16px 24px;font-weight:800;font-size:18px;letter-spacing:.5px">LOGI<span style="color:#5eead4">X</span>A</div>
    <div style="padding:24px">
      <h2 style="margin:0 0 12px;font-size:18px">${esc(title)}</h2>
      <div style="font-size:14px;line-height:1.6;color:#334155">${body}</div>
      ${cta ? `<p style="margin:24px 0 0"><a href="${cta.url}" style="background:#023495;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600;display:inline-block">${esc(cta.label)}</a></p>
      <p style="font-size:12px;color:#64748b;word-break:break-all">${esc(cta.url)}</p>` : ""}
    </div>
    <div style="padding:12px 24px;border-top:1px solid #e2e8f0;font-size:11px;color:#94a3b8">Logixa · Campus recruitment, employment &amp; career readiness</div>
  </div></body></html>`;
}

export { esc as escapeHtml };
