import { env } from "../env";
import { smsProvider } from "../sms";

/** The outside services the platform can use, as set up in the server's environment. Never the secrets themselves. */
export function integrations(): { name: string; on: boolean; detail: string }[] {
  const sms = smsProvider();
  return [
    { name: "Email", on: !!env.smtpHost, detail: env.smtpHost ? `SMTP ${env.smtpHost}` : "Not set up: emails are only logged" },
    { name: "SMS", on: sms !== "log", detail: sms === "log" ? "Not set up: messages are only logged" : sms },
    { name: "Claude AI", on: !!env.anthropicApiKey, detail: env.anthropicApiKey ? "API key set" : "Not set up: AI resume tools are off" },
    { name: "Malware scanning", on: !!process.env.CLAMAV_HOST, detail: process.env.CLAMAV_HOST ? `ClamAV ${process.env.CLAMAV_HOST}` : "Built-in signature check only" },
  ];
}
