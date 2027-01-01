/**
 * Tenant-scoped outbound notification dispatch adapter.
 * Supports Email, WhatsApp, SMS, and Expo Push webhooks via server environment variables.
 * Never fabricates delivery status: if a channel provider URL is not configured,
 * messages are recorded honestly as `queued_pending_provider`.
 */

const CHANNEL_ENV_MAP = {
  email: 'EMAIL_WEBHOOK_URL',
  sms: 'SMS_WEBHOOK_URL',
  whatsapp: 'WHATSAPP_WEBHOOK_URL',
  push: 'EXPO_PUSH_ENDPOINT',
};

const DEFAULT_RESEND_FROM = 'SkoolDesk Alerts <alerts@schools.cuttingedge-enterprises.in>';
const EMAIL_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/;
const RESEND_BATCH_ENDPOINT = 'https://api.resend.com/emails/batch';
const RESEND_MAX_BATCH = 100;

export const SUPPORTED_CHANNELS = ['in_app', 'email', 'sms', 'whatsapp', 'push'];

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getCleanFromAddress(schoolName) {
  const configured = (process.env.RESEND_FROM_EMAIL || '').trim();
  if (configured) return configured;
  const safeName = String(schoolName || 'SkoolDesk')
    .replace(/[\r\n<>"]/g, ' ')
    .trim()
    .slice(0, 60);
  if (safeName) {
    return `${safeName} <alerts@schools.cuttingedge-enterprises.in>`;
  }
  return DEFAULT_RESEND_FROM;
}

function buildEmailHtml({ schoolName, title, body }) {
  const safeSchool = escapeHtml(schoolName || 'SkoolDesk');
  const safeTitle = escapeHtml(title);
  const safeBody = escapeHtml(body).replace(/\r?\n/g, '<br />');
  return [
    '<div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#1b2421;background:#f7f5f0;">',
    '<div style="background:#ffffff;border:1px solid #e2ddd4;border-radius:12px;padding:24px;">',
    `<p style="margin:0 0 8px 0;font-size:12px;letter-spacing:0.06em;text-transform:uppercase;color:#143C33;font-weight:600;">${safeSchool}</p>`,
    `<h1 style="margin:0 0 14px 0;font-size:20px;line-height:1.3;color:#1b2421;">${safeTitle}</h1>`,
    `<div style="font-size:15px;line-height:1.6;color:#2c3632;">${safeBody}</div>`,
    '<hr style="border:none;border-top:1px solid #e2ddd4;margin:24px 0 14px 0;" />',
    '<p style="margin:0;font-size:12px;color:#626b67;">Sent via SkoolDesk School Communication Portal. Please contact your school office for any questions.</p>',
    '</div>',
    '</div>',
  ].join('');
}

export function getOutboundChannelStatus() {
  const hasResend = Boolean(process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim());
  const hasEmailWebhook = Boolean(process.env.EMAIL_WEBHOOK_URL && process.env.EMAIL_WEBHOOK_URL.trim());
  return {
    in_app: { configured: true, mode: 'live' },
    email: {
      configured: hasResend || hasEmailWebhook,
      mode: hasResend ? 'resend' : hasEmailWebhook ? 'webhook' : 'not_configured',
    },
    sms: {
      configured: Boolean(process.env.SMS_WEBHOOK_URL && process.env.SMS_WEBHOOK_URL.trim()),
      mode: process.env.SMS_WEBHOOK_URL?.trim() ? 'webhook' : 'not_configured',
    },
    whatsapp: {
      configured: Boolean(process.env.WHATSAPP_WEBHOOK_URL && process.env.WHATSAPP_WEBHOOK_URL.trim()),
      mode: process.env.WHATSAPP_WEBHOOK_URL?.trim() ? 'webhook' : 'not_configured',
    },
    push: {
      configured: Boolean(process.env.EXPO_PUSH_ENDPOINT && process.env.EXPO_PUSH_ENDPOINT.trim()),
      mode: process.env.EXPO_PUSH_ENDPOINT?.trim() ? 'webhook' : 'not_configured',
    },
  };
}

export async function dispatchResendEmailBatch({
  apiKey,
  schoolName,
  title,
  body,
  recipients = [],
  replyTo = '',
  fetchImpl = fetch,
}) {
  const cleanRecipients = Array.from(
    new Set(
      (Array.isArray(recipients) ? recipients : [])
        .map((email) => String(email || '').trim().toLowerCase())
        .filter((email) => EMAIL_RE.test(email))
    )
  );

  if (cleanRecipients.length === 0) {
    return {
      status: 'failed',
      providerMessage: 'No valid recipient email addresses found for this audience.',
      deliveredCount: 0,
    };
  }

  const from = getCleanFromAddress(schoolName);
  const safeSubject = String(title || 'School Notice').replace(/[\r\n]+/g, ' ').trim().slice(0, 140);
  const safeText = `${schoolName ? `${schoolName}\n\n` : ''}${title}\n\n${body}`;
  const safeHtml = buildEmailHtml({ schoolName, title, body });
  const cleanReplyTo = EMAIL_RE.test(String(replyTo || '').trim()) ? String(replyTo).trim() : '';

  let deliveredCount = 0;
  let lastError = '';

  for (let i = 0; i < cleanRecipients.length; i += RESEND_MAX_BATCH) {
    const chunk = cleanRecipients.slice(i, i + RESEND_MAX_BATCH);
    const payload = chunk.map((toEmail) => {
      const msg = {
        from,
        to: [toEmail],
        subject: safeSubject,
        text: safeText,
        html: safeHtml,
      };
      if (cleanReplyTo) {
        msg.reply_to = cleanReplyTo;
      }
      return msg;
    });

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetchImpl(RESEND_BATCH_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        let detail = `HTTP ${res.status}`;
        try {
          const errJson = await res.json();
          if (errJson?.message) {
            detail = String(errJson.message).slice(0, 140);
          }
        } catch {
          // ignore non-JSON body
        }
        lastError = `Resend rejected batch: ${detail}`;
        break;
      }
      deliveredCount += chunk.length;
    } catch (err) {
      lastError =
        err?.name === 'AbortError'
          ? 'Resend request timed out (8s).'
          : 'Network error reaching Resend API.';
      break;
    } finally {
      clearTimeout(timer);
    }
  }

  if (deliveredCount === 0) {
    return {
      status: 'failed',
      providerMessage: lastError || 'Resend delivery failed.',
      deliveredCount: 0,
    };
  }
  if (deliveredCount < cleanRecipients.length) {
    return {
      status: 'failed',
      providerMessage: `Delivered ${deliveredCount} of ${cleanRecipients.length} email(s) via Resend before error: ${lastError}`,
      deliveredCount,
    };
  }
  return {
    status: 'sent',
    providerMessage: `Delivered privately to ${deliveredCount} recipient(s) via Resend.`,
    deliveredCount,
  };
}

export async function dispatchChannelWebhook({
  channel,
  schoolId,
  schoolName = '',
  title,
  body,
  audience,
  recipientCount,
  recipientEmails = [],
  replyTo = '',
}) {
  if (channel === 'in_app') {
    return {
      status: 'sent',
      providerMessage: 'Posted to in-app circulars & workspace feed.',
    };
  }

  // Native Resend API path for email when RESEND_API_KEY is configured
  if (channel === 'email') {
    const resendKey = (process.env.RESEND_API_KEY || '').trim();
    if (resendKey) {
      return dispatchResendEmailBatch({
        apiKey: resendKey,
        schoolName,
        title,
        body,
        recipients: recipientEmails,
        replyTo,
      });
    }
  }

  const envKey = CHANNEL_ENV_MAP[channel];
  const endpoint = envKey ? (process.env[envKey] || '').trim() : '';

  if (!endpoint) {
    return {
      status: 'queued_pending_provider',
      providerMessage: `${channel.toUpperCase()} provider is not configured on the server yet. Message saved in queue log.`,
    };
  }

  if (!/^https:\/\//i.test(endpoint)) {
    return {
      status: 'failed',
      providerMessage: `Invalid ${channel.toUpperCase()} endpoint protocol (HTTPS required).`,
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const headers = { 'Content-Type': 'application/json' };
    const authToken = (process.env[`${channel.toUpperCase()}_WEBHOOK_TOKEN`] || '').trim();
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }
    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        schoolId,
        schoolName,
        channel,
        audience,
        title,
        body,
        recipientCount,
        sentAt: new Date().toISOString(),
      }),
    });
    if (!res.ok) {
      return {
        status: 'failed',
        providerMessage: `Provider returned HTTP ${res.status}.`,
      };
    }
    return {
      status: 'sent',
      providerMessage: `Dispatched to ${channel.toUpperCase()} provider webhook.`,
    };
  } catch (err) {
    return {
      status: 'failed',
      providerMessage: err?.name === 'AbortError' ? 'Provider request timed out (5s).' : 'Network error reaching provider.',
    };
  } finally {
    clearTimeout(timer);
  }
}
