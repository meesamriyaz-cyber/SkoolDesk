import React, { useEffect, useState } from 'react';
import { PROVIDER_EMAIL, PROVIDER_NAME } from '../data/providerConfig';

const TABS = [
  { id: 'privacy', label: 'Privacy Policy' },
  { id: 'terms', label: 'Terms of Service' },
  { id: 'refund', label: 'Fee & Refund Policy' },
];

export function LegalPoliciesModal({ open, initialTab = 'privacy', onClose }) {
  const [tab, setTab] = useState(initialTab);

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-policies-title"
      className="no-print fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-gutter-md"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant shadow-xl overflow-hidden"
      >
        <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant flex items-start justify-between gap-gutter-sm">
          <div>
            <span className="font-mono text-mono-sm text-light-on-surface-variant">
              {PROVIDER_NAME.toUpperCase()} · COMPLIANCE &amp; TRUST
            </span>
            <h2
              id="legal-policies-title"
              className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface mt-0.5"
            >
              Platform Policies
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close policies dialog"
            className="w-8 h-8 rounded-full flex items-center justify-center border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <div className="px-gutter-lg pt-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center gap-gutter-xs overflow-x-auto">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-gutter-md py-gutter-sm font-body text-label-md border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                tab === item.id
                  ? 'border-light-primary text-light-primary dark:border-dark-primary dark:text-dark-primary'
                  : 'border-transparent text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto px-gutter-lg py-gutter-lg flex flex-col gap-gutter-md font-body text-body-sm text-light-on-surface-variant leading-relaxed">
          {tab === 'privacy' && (
            <>
              <p className="text-light-on-surface dark:text-dark-on-surface font-medium">
                Your school owns its student, staff, academic, and financial records at all times.
              </p>
              <section className="flex flex-col gap-1">
                <h3 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                  1. Data We Process
                </h3>
                <p>
                  SkoolDesk stores only information entered or imported by your authorized school administrators, such as student profiles, guardian contact details, attendance rolls, academic grades, fee challans, notices, and messages.
                </p>
              </section>
              <section className="flex flex-col gap-1">
                <h3 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                  2. Strict School Isolation &amp; Security
                </h3>
                <p>
                  Each school workspace is strictly isolated from every other school. Passwords are stored using salted cryptographic hashing, and session access is verified on the server for every request and live message connection.
                </p>
              </section>
              <section className="flex flex-col gap-1">
                <h3 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                  3. No Data Resale &amp; Export Rights
                </h3>
                <p>
                  We never sell, rent, or advertise using student or parent data. Authorized School Admins may export records or contact{' '}
                  <a href={`mailto:${PROVIDER_EMAIL}`} className="text-light-primary underline">
                    {PROVIDER_EMAIL}
                  </a>{' '}
                  for data correction or deletion requests.
                </p>
              </section>
            </>
          )}

          {tab === 'terms' && (
            <>
              <section className="flex flex-col gap-1">
                <h3 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                  1. Authorized Accounts
                </h3>
                <p>
                  Accounts are issued solely by the subscribing school&apos;s administration. Users must keep their personal passwords confidential and notify their School Admin immediately if unauthorized access is suspected.
                </p>
              </section>
              <section className="flex flex-col gap-1">
                <h3 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                  2. School Responsibility for Content
                </h3>
                <p>
                  Subscribing schools remain responsible for the accuracy of imported rosters, attendance records, fee structures, academic evaluations, and parent communications published through their portal.
                </p>
              </section>
              <section className="flex flex-col gap-1">
                <h3 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                  3. Service Availability
                </h3>
                <p>
                  We strive for continuous uptime across web, desktop, and mobile apps, with built-in offline queueing for temporary connectivity drops. Scheduled maintenance windows are communicated in advance.
                </p>
              </section>
            </>
          )}

          {tab === 'refund' && (
            <>
              <section className="flex flex-col gap-1">
                <h3 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                  1. School Fee Payments (Parents &amp; Students)
                </h3>
                <p>
                  Tuition, lab, transport, and other school fees paid online via SkoolDesk go directly toward the subscribing school&apos;s fee challans. Refund eligibility, adjustments, or fee waivers are governed solely by your school&apos;s written fee policy.
                </p>
              </section>
              <section className="flex flex-col gap-1">
                <h3 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                  2. Duplicate or Failed Online Transactions
                </h3>
                <p>
                  If an amount is debited twice or fails to reflect on a receipt, share the payment reference (UTR / Razorpay ID) with your school&apos;s Accounts Desk. Verified duplicate or failed captures are refunded to the original payment method within 5–7 business days.
                </p>
              </section>
              <section className="flex flex-col gap-1">
                <h3 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                  3. Platform Subscriptions (Schools)
                </h3>
                <p>
                  SaaS subscription renewals, add-on module changes, and cancellations follow your school&apos;s signed service agreement with {PROVIDER_NAME}. Support:{' '}
                  <a href={`mailto:${PROVIDER_EMAIL}`} className="text-light-primary underline">
                    {PROVIDER_EMAIL}
                  </a>
                  .
                </p>
              </section>
            </>
          )}
        </div>

        <div className="px-gutter-lg py-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-gutter-lg py-gutter-xs rounded-full bg-light-primary text-light-on-primary font-body text-label-md cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
