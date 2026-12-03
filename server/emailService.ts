import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import type { EmailLogEntry, EmailTemplate, EmailTemplateKey } from '../src/types.ts';

function interpolate(text: string, vars: Record<string, string>): string {
  return text.replace(/\{\{(\w+)\}\}/g, (_m, key: string) => vars[key] ?? '');
}

export function renderEmailTemplate(
  templates: EmailTemplate[],
  key: EmailTemplateKey,
  lang: string,
  vars: Record<string, string>
): { subject: string; body: string; active: boolean } | null {
  const tpl = templates.find((t) => t.key === key);
  if (!tpl) return null;
  const localized = tpl.translations?.[lang] || tpl.translations?.[lang.split('-')[0]] || null;
  const rawSubject = localized?.subject || tpl.subject;
  const rawBody = localized?.body || tpl.body;
  return {
    subject: interpolate(rawSubject, vars),
    body: interpolate(rawBody, vars),
    active: tpl.active,
  };
}

function wrapHtmlEmail(subject: string, bodyText: string): string {
  const escapedLines = bodyText
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n/g, '<br />');

  return `
    <div style="background:#FFFFFF;color:#0A0A0A;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;padding:40px 24px;max-width:600px;margin:0 auto;border:1px solid #E2E2E2;">
      <div style="border-bottom:1px solid #0A0A0A;padding-bottom:18px;margin-bottom:28px;">
        <div style="font-size:22px;letter-spacing:0.28em;font-weight:600;">GUTTIANS</div>
        <div style="font-size:10px;letter-spacing:0.22em;color:#6E6E6E;margin-top:4px;">WHERE CIVILIZATION BEGINS.</div>
      </div>
      <h2 style="font-size:18px;font-weight:500;margin:0 0 16px;">${subject}</h2>
      <p style="font-size:14px;line-height:1.7;color:#262626;margin:0 0 28px;">${escapedLines}</p>
      <div style="border-top:1px solid #E2E2E2;padding-top:16px;font-size:11px;color:#6E6E6E;line-height:1.6;">
        GUTTIANS Global Flagship · www.guttians.com · guttians@gmail.com
      </div>
    </div>
  `;
}

export async function dispatchAutomatedEmail(params: {
  templates: EmailTemplate[];
  key: EmailTemplateKey;
  to: string;
  lang: string;
  vars: Record<string, string>;
  customSubject?: string;
  customBody?: string;
}): Promise<EmailLogEntry> {
  const { templates, key, to, lang, vars, customSubject, customBody } = params;
  const rendered = customSubject && customBody
    ? { subject: interpolate(customSubject, vars), body: interpolate(customBody, vars), active: true }
    : renderEmailTemplate(templates, key, lang, vars);

  const subject = rendered?.subject || `GUTTIANS Notification (${key})`;
  const body = rendered?.body || '';
  const html = wrapHtmlEmail(subject, body);
  const id = `eml_${crypto.randomBytes(5).toString('hex')}`;
  const createdAt = new Date().toISOString();

  if (rendered && !rendered.active) {
    return {
      id,
      templateKey: key,
      to,
      lang,
      subject,
      status: 'logged_unconfigured',
      provider: 'template_paused',
      createdAt,
    };
  }

  const from = process.env.SMTP_FROM?.trim() || 'GUTTIANS <noreply@guttians.com>';
  const resendKey = process.env.RESEND_API_KEY?.trim() || '';

  if (resendKey) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ from, to: [to], subject, text: body, html }),
      });
      if (res.ok) {
        return { id, templateKey: key, to, lang, subject, status: 'sent', provider: 'resend', createdAt };
      }
      const errText = await res.text();
      return {
        id,
        templateKey: key,
        to,
        lang,
        subject,
        status: 'failed',
        provider: 'resend',
        error: errText.slice(0, 200),
        createdAt,
      };
    } catch (err) {
      return {
        id,
        templateKey: key,
        to,
        lang,
        subject,
        status: 'failed',
        provider: 'resend',
        error: err instanceof Error ? err.message : String(err),
        createdAt,
      };
    }
  }

  const smtpHost = process.env.SMTP_HOST?.trim() || '';
  const smtpUser = process.env.SMTP_USER?.trim() || '';
  const smtpPass = process.env.SMTP_PASS?.trim() || '';
  const smtpPort = Number(process.env.SMTP_PORT || 587);

  if (smtpHost && smtpUser && smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: { user: smtpUser, pass: smtpPass },
      });
      await transporter.sendMail({ from, to, subject, text: body, html });
      return { id, templateKey: key, to, lang, subject, status: 'sent', provider: 'smtp', createdAt };
    } catch (err) {
      return {
        id,
        templateKey: key,
        to,
        lang,
        subject,
        status: 'failed',
        provider: 'smtp',
        error: err instanceof Error ? err.message : String(err),
        createdAt,
      };
    }
  }

  return {
    id,
    templateKey: key,
    to,
    lang,
    subject,
    status: 'logged_unconfigured',
    provider: 'none_configured',
    error: 'Set SMTP_* or RESEND_API_KEY environment secrets for live delivery.',
    createdAt,
  };
}
