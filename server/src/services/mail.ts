import nodemailer, { type Transporter } from 'nodemailer';
import type { Env } from '../config/env';

export interface MailInput {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface MailResult {
  delivered: boolean;
  messageId?: string;
  preview?: string;
}

let transporter: Transporter | null | undefined;

export function isMailConfigured(env: Pick<Env, 'mailEnabled'>): boolean {
  return env.mailEnabled;
}

function getTransporter(env: Env): Transporter | null {
  if (!env.mailEnabled) return null;
  if (transporter === undefined) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host!,
      port: env.smtp.port,
      secure: env.smtp.port === 465,
      auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass ?? '' } : undefined,
    });
  }
  return transporter;
}

/**
 * Sends an email. When SMTP is not configured the message is logged to the
 * console instead and `delivered` is false so callers can expose a dev fallback.
 */
export async function sendMail(env: Env, mail: MailInput): Promise<MailResult> {
  const tx = getTransporter(env);
  if (!tx) {
    const preview = `[mail:dev-fallback] to=${mail.to} subject="${mail.subject}"\n${mail.text}`;
    console.info(preview);
    return { delivered: false, preview };
  }
  try {
    const info = await tx.sendMail({ from: env.smtp.from, to: mail.to, subject: mail.subject, text: mail.text, html: mail.html });
    return { delivered: true, messageId: info.messageId };
  } catch (err) {
    console.error('[mail] failed to send message:', (err as Error).message);
    return { delivered: false };
  }
}
