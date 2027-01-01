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

export const SUPPORTED_CHANNELS = ['in_app', 'email', 'sms', 'whatsapp', 'push'];

export function getOutboundChannelStatus() {
  return {
    in_app: { configured: true, mode: 'live' },
    email: {
      configured: Boolean(process.env.EMAIL_WEBHOOK_URL && process.env.EMAIL_WEBHOOK_URL.trim()),
      mode: process.env.EMAIL_WEBHOOK_URL?.trim() ? 'webhook' : 'not_configured',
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

export async function dispatchChannelWebhook({ channel, schoolId, title, body, audience, recipientCount }) {
  if (channel === 'in_app') {
    return {
      status: 'sent',
      providerMessage: 'Posted to in-app circulars & workspace feed.',
    };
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
