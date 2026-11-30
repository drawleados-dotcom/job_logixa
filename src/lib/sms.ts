import "server-only";
import { db } from "./db";

/**
 * SMS delivery (OTP codes, optional alerts).
 *
 *   SMS_PROVIDER unset / "log"  → stored in the outbox (channel SMS, status LOGGED); nothing is sent.
 *   SMS_PROVIDER=twilio         → TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM
 *   SMS_PROVIDER=webhook        → POST {to, body} as JSON to SMS_WEBHOOK_URL (adapter for any Indian
 *                                 gateway such as MSG91 / Gupshup), optional SMS_WEBHOOK_TOKEN bearer.
 *
 * Every message is recorded in EmailOutbox (channel "SMS") with its delivery status.
 */
export const smsProvider = () => (process.env.SMS_PROVIDER || "log") as "log" | "twilio" | "webhook"; // empty = not configured
/** Show the OTP to the signed-in user when no SMS gateway is set: development, or SHOW_UNSENT_MESSAGES=true. */
export const smsIsSimulated = () => smsProvider() === "log" && (process.env.NODE_ENV !== "production" || process.env.SHOW_UNSENT_MESSAGES === "true");

export async function sendSms(to: string, body: string) {
  const row = await db.emailOutbox.create({ data: { channel: "SMS", to, subject: "SMS", html: body, status: "QUEUED" } });
  const provider = smsProvider();
  if (provider === "log") {
    if (process.env.NODE_ENV !== "test") console.info(`[sms:logged] to=${to} body="${body}"`);
    await db.emailOutbox.update({ where: { id: row.id }, data: { status: "LOGGED" } });
    return { delivered: false };
  }
  try {
    if (provider === "twilio") {
      const sid = process.env.TWILIO_ACCOUNT_SID ?? "";
      const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
        method: "POST",
        headers: { Authorization: `Basic ${Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN ?? ""}`).toString("base64")}`, "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ To: to, From: process.env.TWILIO_FROM ?? "", Body: body }),
      });
      if (!res.ok) throw new Error(`Twilio responded ${res.status}`);
    } else {
      const res = await fetch(process.env.SMS_WEBHOOK_URL ?? "", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(process.env.SMS_WEBHOOK_TOKEN ? { Authorization: `Bearer ${process.env.SMS_WEBHOOK_TOKEN}` } : {}) },
        body: JSON.stringify({ to, body }),
      });
      if (!res.ok) throw new Error(`SMS webhook responded ${res.status}`);
    }
    await db.emailOutbox.update({ where: { id: row.id }, data: { status: "SENT", sentAt: new Date() } });
    return { delivered: true };
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    console.error(`[sms:failed] to=${to}: ${error}`);
    await db.emailOutbox.update({ where: { id: row.id }, data: { status: "FAILED", error } });
    return { delivered: false, error };
  }
}
