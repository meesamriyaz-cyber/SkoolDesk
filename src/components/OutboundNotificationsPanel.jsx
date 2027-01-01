import React, { useEffect, useState } from 'react';
import { useCampus } from '../context/CampusContext';

const CHANNEL_META = [
  { key: 'in_app', label: 'In-App Circular', icon: 'campaign' },
  { key: 'email', label: 'Email', icon: 'mail' },
  { key: 'sms', label: 'SMS', icon: 'sms' },
  { key: 'whatsapp', label: 'WhatsApp', icon: 'chat' },
  { key: 'push', label: 'Mobile Push', icon: 'notifications_active' },
];

export function OutboundNotificationsPanel() {
  const { activeSchool, apiRequest, showToast } = useCampus();

  const [channelStatus, setChannelStatus] = useState({});
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);

  const [audience, setAudience] = useState('parents');
  const [selectedChannels, setSelectedChannels] = useState(['in_app', 'whatsapp']);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [statusRes, logsRes] = await Promise.all([
        apiRequest('/api/notifications/status'),
        apiRequest('/api/notifications/logs?limit=40'),
      ]);
      setChannelStatus(statusRes?.channels || {});
      setLogs(Array.isArray(logsRes?.logs) ? logsRes.logs : []);
    } catch {
      // ignore initial error
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [activeSchool?.id]);

  const toggleChannel = (key) => {
    setSelectedChannels((prev) =>
      prev.includes(key) ? prev.filter((c) => c !== key) : [...prev, key]
    );
  };

  const handleDispatch = async (e) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      showToast('Enter both a title and message body.');
      return;
    }
    if (selectedChannels.length === 0) {
      showToast('Choose at least one delivery channel.');
      return;
    }
    setSending(true);
    try {
      const res = await apiRequest('/api/notifications/send', {
        method: 'POST',
        body: JSON.stringify({
          audience,
          channels: selectedChannels,
          title: title.trim(),
          body: body.trim(),
        }),
      });
      const sentCount = (res?.results || []).filter((r) => r.status === 'sent').length;
      const queuedCount = (res?.results || []).filter((r) => r.status === 'queued_pending_provider').length;
      showToast(
        queuedCount > 0
          ? `Processed: ${sentCount} sent live, ${queuedCount} queued (external provider pending setup).`
          : `Notification dispatched across ${sentCount} channel(s).`
      );
      setTitle('');
      setBody('');
      await loadData();
    } catch (err) {
      showToast(err?.message || 'Failed to dispatch notification.');
    } finally {
      setSending(false);
    }
  };

  const statusBadge = (status) => {
    if (status === 'sent') {
      return 'bg-success-container text-on-success-container';
    }
    if (status === 'failed') {
      return 'bg-light-error-container text-light-on-error-container';
    }
    return 'bg-warning-container text-on-warning-container';
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
      <form
        onSubmit={handleDispatch}
        className="lg:col-span-6 bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md"
      >
        <div>
          <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
            Outbound notification dispatch
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Send alerts across in-app circulars and connected Email, SMS, WhatsApp, or Push providers. Channels awaiting provider keys on the server are safely logged as queued.
          </p>
        </div>

        <div className="flex flex-wrap gap-gutter-xs">
          {CHANNEL_META.map((ch) => {
            const info = channelStatus[ch.key];
            const configured = ch.key === 'in_app' || Boolean(info?.configured);
            const active = selectedChannels.includes(ch.key);
            return (
              <button
                key={ch.key}
                type="button"
                onClick={() => toggleChannel(ch.key)}
                className={`inline-flex items-center gap-1.5 px-gutter-md py-1 rounded-full font-body text-label-md border cursor-pointer transition-colors ${
                  active
                    ? 'bg-light-primary text-light-on-primary border-transparent'
                    : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-light-outline-variant text-light-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  {ch.icon}
                </span>
                <span>{ch.label}</span>
                <span className="font-mono text-[10px] opacity-80">
                  {configured ? 'Live' : 'Queue'}
                </span>
              </button>
            );
          })}
        </div>

        <label className="flex flex-col gap-1">
          <span className="font-body text-label-md text-light-on-surface-variant">Audience</span>
          <select
            value={audience}
            onChange={(e) => setAudience(e.target.value)}
            className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant px-gutter-sm py-gutter-xs font-body text-body-sm"
          >
            <option value="parents">Parents / Guardians</option>
            <option value="students">Students</option>
            <option value="staff">Staff &amp; Faculty</option>
            <option value="all">Whole School</option>
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-body text-label-md text-light-on-surface-variant">Headline</span>
          <input
            type="text"
            required
            maxLength={120}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Heavy snow delay — buses depart 9:30 AM"
            className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant px-gutter-md py-gutter-xs font-body text-body-md"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-body text-label-md text-light-on-surface-variant">Message</span>
          <textarea
            required
            rows={4}
            maxLength={600}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write the alert text clearly for recipients..."
            className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant px-gutter-md py-gutter-xs font-body text-body-md resize-none"
          />
        </label>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={sending || selectedChannels.length === 0}
            className="inline-flex items-center gap-1.5 px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-body text-label-lg cursor-pointer disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              send
            </span>
            <span>{sending ? 'Dispatching…' : 'Send / Queue Alert'}</span>
          </button>
        </div>
      </form>

      <section
        aria-label="Notification delivery log"
        className="lg:col-span-6 bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md"
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
              Delivery queue &amp; log
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Recent dispatch outcomes across channels
            </p>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={loadData}
            className="px-gutter-sm py-1 rounded-full border border-light-outline-variant font-body text-label-md cursor-pointer"
          >
            {loading ? 'Loading…' : 'Refresh'}
          </button>
        </div>

        {logs.length === 0 ? (
          <p className="py-gutter-lg text-center font-body text-body-sm text-light-on-surface-variant">
            No outbound alerts dispatched yet.
          </p>
        ) : (
          <div className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant max-h-96 overflow-y-auto">
            {logs.map((entry) => (
              <div key={entry.id} className="py-gutter-sm flex flex-col gap-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-gutter-xs min-w-0">
                    <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded-full bg-light-surface-container text-light-on-surface-variant">
                      {entry.channel}
                    </span>
                    <p className="font-body text-label-lg text-light-on-surface dark:text-dark-on-surface truncate">
                      {entry.title}
                    </p>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full font-body text-[11px] ${statusBadge(entry.status)}`}>
                    {entry.status === 'queued_pending_provider'
                      ? 'Queued (Provider Pending)'
                      : entry.status === 'sent'
                        ? 'Sent'
                        : 'Failed'}
                  </span>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {entry.providerMessage || entry.body}
                </p>
                <p className="font-mono text-[10px] text-light-on-surface-variant tabular-nums">
                  Audience: {entry.audience} · {entry.recipientCount || 0} recipient(s) ·{' '}
                  {entry.createdAtIso
                    ? new Date(entry.createdAtIso).toLocaleString('en-IN', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })
                    : ''}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
