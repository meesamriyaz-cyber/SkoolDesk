import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useCampus } from '../context/CampusContext';
import { formatINR } from '../data/campusData';
import { downloadSafeCsv } from '../utils/csv';

const TABS = [
  { id: 'summary', label: 'Executive Summary' },
  { id: 'pnl', label: 'P&L & Cash Position' },
  { id: 'fees', label: 'Fees & Receivables' },
  { id: 'capacity', label: 'Capacity & Class Econ' },
  { id: 'simulator', label: 'Decision Simulator' },
];

function formatCompactINR(amount) {
  const n = Number(amount || 0);
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (abs >= 10000000) return `${sign}₹${(abs / 10000000).toFixed(2)}Cr`;
  if (abs >= 100000) return `${sign}₹${(abs / 100000).toFixed(2)}L`;
  if (abs >= 1000) return `${sign}₹${(abs / 1000).toFixed(1)}k`;
  return `${sign}₹${Math.round(abs).toLocaleString('en-IN')}`;
}

function formatPeriodLabel(period) {
  const [y, m] = String(period || '').split('-');
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const idx = Number(m) - 1;
  if (idx >= 0 && idx < 12 && y) return `${names[idx]} '${y.slice(2)}`;
  return period || '';
}

function toneTextClass(severity) {
  if (severity === 'high') return 'text-[#B44318] dark:text-[#F09A76]';
  if (severity === 'medium') return 'text-[#9A6208] dark:text-[#E5B85A]';
  return 'text-[#146C55] dark:text-[#7ED3BC]';
}

function toneDotClass(severity) {
  if (severity === 'high') return 'bg-[#B44318] dark:bg-[#F09A76]';
  if (severity === 'medium') return 'bg-[#B7791F] dark:bg-[#E5B85A]';
  return 'bg-[#146C55] dark:bg-[#7ED3BC]';
}

function IncomeExpenseChart({ series = [], hasLedger = false }) {
  if (!series || series.length === 0) {
    return (
      <div className="h-52 flex flex-col items-center justify-center text-center px-gutter-md border border-dashed border-light-outline-variant dark:border-dark-outline-variant rounded-lg">
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          No monthly trend periods recorded yet.
        </p>
        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
          Post vouchers in Accounts &amp; GST or settle student fee invoices to populate monthly comparisons.
        </p>
      </div>
    );
  }

  const maxVal = Math.max(
    ...series.map((d) => Math.max(d.income || 0, d.expenses || 0, d.feeCollections || 0)),
    1
  );
  const w = 640;
  const h = 210;
  const padL = 56;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const groupW = plotW / Math.max(series.length, 1);
  const barW = Math.min(24, Math.max(8, (groupW - 14) / (hasLedger ? 2 : 1)));

  const yTicks = [0, 0.5, 1];

  return (
    <div className="flex flex-col gap-gutter-sm">
      <div className="flex flex-wrap items-center gap-gutter-md font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
        {hasLedger ? (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#143C33] dark:bg-[#7ED3BC]" />
              Income
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#B44318] dark:bg-[#E58E69]" />
              Expenses
            </span>
          </>
        ) : (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#143C33] dark:bg-[#7ED3BC]" />
            Fee Collections
          </span>
        )}
      </div>
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${w} ${h}`}
          className="w-full min-w-[420px] h-[220px]"
          role="img"
          aria-label="Monthly income and expense bar chart"
        >
          {yTicks.map((t) => {
            const y = padT + plotH - t * plotH;
            return (
              <g key={t}>
                <line
                  x1={padL}
                  y1={y}
                  x2={w - padR}
                  y2={y}
                  stroke="currentColor"
                  className="text-light-outline-variant dark:text-dark-outline-variant"
                  strokeWidth="1"
                  strokeDasharray={t === 0 ? undefined : '3 3'}
                />
                <text
                  x={padL - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-light-on-surface-variant dark:fill-dark-on-surface-variant font-mono text-[10px]"
                >
                  {formatCompactINR(t * maxVal)}
                </text>
              </g>
            );
          })}

          {series.map((d, i) => {
            const cx = padL + i * groupW + groupW / 2;
            if (hasLedger) {
              const incH = Math.max(2, ((d.income || 0) / maxVal) * plotH);
              const expH = Math.max(2, ((d.expenses || 0) / maxVal) * plotH);
              return (
                <g key={d.period}>
                  <rect
                    x={cx - barW - 2}
                    y={padT + plotH - incH}
                    width={barW}
                    height={incH}
                    rx="3"
                    className="fill-[#143C33] dark:fill-[#7ED3BC]"
                  >
                    <title>{`${formatPeriodLabel(d.period)} Income: ${formatINR(d.income)}`}</title>
                  </rect>
                  <rect
                    x={cx + 2}
                    y={padT + plotH - expH}
                    width={barW}
                    height={expH}
                    rx="3"
                    className="fill-[#B44318] dark:fill-[#E58E69]"
                  >
                    <title>{`${formatPeriodLabel(d.period)} Expenses: ${formatINR(d.expenses)}`}</title>
                  </rect>
                  <text
                    x={cx}
                    y={h - 12}
                    textAnchor="middle"
                    className="fill-light-on-surface-variant dark:fill-dark-on-surface-variant font-mono text-[10px]"
                  >
                    {formatPeriodLabel(d.period)}
                  </text>
                </g>
              );
            }
            const colH = Math.max(2, ((d.feeCollections || 0) / maxVal) * plotH);
            return (
              <g key={d.period}>
                <rect
                  x={cx - barW / 2}
                  y={padT + plotH - colH}
                  width={barW}
                  height={colH}
                  rx="3"
                  className="fill-[#143C33] dark:fill-[#7ED3BC]"
                >
                  <title>{`${formatPeriodLabel(d.period)} Fees Collected: ${formatINR(d.feeCollections)}`}</title>
                </rect>
                <text
                  x={cx}
                  y={h - 12}
                  textAnchor="middle"
                  className="fill-light-on-surface-variant dark:fill-dark-on-surface-variant font-mono text-[10px]"
                >
                  {formatPeriodLabel(d.period)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

function SimulatorComparisonChart({ currentRev, projRev, currentExp, projExp, currentSurplus, projSurplus }) {
  const maxVal = Math.max(currentRev, projRev, currentExp, projExp, Math.abs(currentSurplus), Math.abs(projSurplus), 1);
  const items = [
    { label: 'Revenue', cur: currentRev, proj: projRev },
    { label: 'Operating Cost', cur: currentExp, proj: projExp },
    { label: 'Operating Surplus', cur: Math.max(0, currentSurplus), proj: Math.max(0, projSurplus) },
  ];

  const w = 520;
  const h = 190;
  const padL = 56;
  const padR = 16;
  const padT = 16;
  const padB = 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const groupW = plotW / items.length;
  const barW = 32;

  return (
    <div className="flex flex-col gap-gutter-sm">
      <div className="flex items-center gap-gutter-md font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-light-outline dark:bg-dark-outline" />
          Actual Baseline
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#143C33] dark:bg-[#7ED3BC]" />
          Projected Scenario
        </span>
      </div>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="w-full h-[196px]"
        role="img"
        aria-label="Actual versus projected financial comparison"
      >
        {[0, 0.5, 1].map((t) => {
          const y = padT + plotH - t * plotH;
          return (
            <g key={t}>
              <line
                x1={padL}
                y1={y}
                x2={w - padR}
                y2={y}
                stroke="currentColor"
                className="text-light-outline-variant dark:text-dark-outline-variant"
                strokeDasharray={t === 0 ? undefined : '3 3'}
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-light-on-surface-variant dark:fill-dark-on-surface-variant font-mono text-[10px]"
              >
                {formatCompactINR(t * maxVal)}
              </text>
            </g>
          );
        })}
        {items.map((it, idx) => {
          const cx = padL + idx * groupW + groupW / 2;
          const hCur = Math.max(2, (it.cur / maxVal) * plotH);
          const hProj = Math.max(2, (it.proj / maxVal) * plotH);
          return (
            <g key={it.label}>
              <rect
                x={cx - barW - 4}
                y={padT + plotH - hCur}
                width={barW}
                height={hCur}
                rx="3"
                className="fill-light-outline dark:fill-dark-outline"
              >
                <title>{`${it.label} Actual: ${formatINR(it.cur)}`}</title>
              </rect>
              <rect
                x={cx + 4}
                y={padT + plotH - hProj}
                width={barW}
                height={hProj}
                rx="3"
                className="fill-[#143C33] dark:fill-[#7ED3BC]"
              >
                <title>{`${it.label} Projected: ${formatINR(it.proj)}`}</title>
              </rect>
              <text
                x={cx}
                y={h - 12}
                textAnchor="middle"
                className="fill-light-on-surface-variant dark:fill-dark-on-surface-variant font-body text-[11px]"
              >
                {it.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function EconomicsMISView() {
  const { activeSchool, role, setView, apiRequest, showToast } = useCampus();
  const [activeTab, setActiveTab] = useState('summary');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Simulator controls
  const [feeRevisionPct, setFeeRevisionPct] = useState(0);
  const [addedSeats, setAddedSeats] = useState(0);
  const [targetCollectionPct, setTargetCollectionPct] = useState(90);
  const [opexChangePct, setOpexChangePct] = useState(0);
  const [overdueRecoveryPct, setOverdueRecoveryPct] = useState(50);

  const allowed = role === 'director' || role === 'admin' || role === 'finance';
  const canDrillDown = role === 'admin' || role === 'finance';

  const loadMis = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/api/workspace/mis');
      setReport(data);
      const actualCol = Number(data?.headline?.collectionRatePct || 85);
      setTargetCollectionPct(Math.min(100, Math.max(50, Math.round(actualCol))));
    } catch (err) {
      setError(err?.message || 'Unable to load school economics report.');
    } finally {
      setLoading(false);
    }
  }, [allowed, apiRequest]);

  useEffect(() => {
    loadMis();
  }, [loadMis, activeSchool?.id]);

  const handleResetSimulator = () => {
    setFeeRevisionPct(0);
    setAddedSeats(0);
    setTargetCollectionPct(
      Math.min(100, Math.max(50, Math.round(Number(report?.headline?.collectionRatePct || 85))))
    );
    setOpexChangePct(0);
    setOverdueRecoveryPct(50);
  };

  const handleExportCsv = () => {
    if (!report) return;
    const h = report.headline;
    const p = report.pnl;
    const headers = ['Section', 'Metric / Line Item', 'Value', 'Notes'];
    const rows = [
      ['School', 'Institution', report.school?.name || '', `${report.school?.board || ''} · ${report.school?.district || ''}`],
      ['Headline', 'Active Students', h.totalActiveStudents, `Seat capacity ${h.seatCapacity} (${h.seatOccupancyPct}%)`],
      ['Headline', 'Realizable Revenue (INR)', h.totalRealizableRevenue, `Target ${h.targetAmount}`],
      ['Headline', 'Collected Amount (INR)', h.collectedAmount, `Collection rate ${h.collectionRatePct}%`],
      ['Headline', 'Total Receivables (INR)', h.totalReceivables, `${h.overdueCount} overdue invoices`],
      ['Headline', 'Overdue Amount (INR)', h.overdueAmount, 'Working capital tied up'],
      ['Headline', 'Revenue per Student (INR)', h.arpuAnnualINR, 'Billed / realized basis'],
      ['Headline', 'Student-Teacher Ratio', h.studentTeacherRatio, `${h.activeFacultyCount} active teachers`],
      ['Headline', 'Attendance %', `${h.attendancePct}%`, h.attendanceDelta || ''],
    ];

    if (p?.available) {
      rows.push(
        ['P&L', 'Total Income (INR)', p.totalIncome, 'From accounting ledger'],
        ['P&L', 'Total Expenses (INR)', p.totalExpenses, 'From accounting ledger'],
        ['P&L', 'Net Operating Surplus (INR)', p.netSurplus, `Margin ${p.operatingMarginPct}%`],
        ['P&L', 'Cash & Bank Balance (INR)', p.cashBankBalance, 'Liquid reserves'],
        ['P&L', 'Vendor Payables (INR)', p.vendorPayablesTotal, 'Unpaid obligations'],
        ['P&L', 'Monthly Payroll Run-Rate (INR)', p.payrollMonthlyRunRate, `${p.payrollHeadcount} staff structures`],
        ['P&L', 'Payroll % of Revenue', `${p.payrollToRevenuePct}%`, 'Benchmark 45-60%']
      );
    }

    for (const row of report.classEconomics || []) {
      rows.push([
        'Class Economics',
        row.label,
        row.collected,
        `Enrolled ${row.enrolled}/${row.capacity} (${row.fillPct}%) | Billed ${row.billed} | Overdue ${row.overdue} | Avg Score ${row.avgScore ?? 'N/A'}`,
      ]);
    }

    for (const inv of report.receivablesAging?.watchlist || []) {
      rows.push([
        'Overdue Watchlist',
        `${inv.invoiceCode} - ${inv.studentName}`,
        inv.amount,
        `${inv.status} | ${inv.feeHead} | Due ${inv.dueDate}`,
      ]);
    }

    const safeSlug = String(report.school?.id || 'school').replace(/[^a-z0-9-]/gi, '-');
    downloadSafeCsv(`board-mis-${safeSlug}-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
    if (showToast) showToast('Board MIS report exported as CSV.');
  };

  const simulation = useMemo(() => {
    if (!report) return null;
    const h = report.headline;
    const p = report.pnl;

    const baseStudents = Math.max(0, h.totalActiveStudents);
    const unitRevenue = h.arpuAnnualINR > 0 ? h.arpuAnnualINR : baseStudents > 0 ? h.totalRealizableRevenue / baseStudents : 0;
    const currentRealizedRev = p?.available && p.totalIncome > 0 ? p.totalIncome : h.collectedAmount;
    const currentExpenses = p?.available ? p.totalExpenses : 0;
    const baseBilled = Math.max(h.totalRealizableRevenue, currentRealizedRev);

    const revisedUnitRev = unitRevenue * (1 + feeRevisionPct / 100);
    const projectedStudents = baseStudents + addedSeats;
    const projectedBilled =
      revisedUnitRev > 0
        ? projectedStudents * revisedUnitRev
        : baseBilled * (1 + feeRevisionPct / 100);

    const projectedFeeCash = projectedBilled * (targetCollectionPct / 100);
    const overdueRecoveredCash = h.overdueAmount * (overdueRecoveryPct / 100);
    const projectedExpenses = currentExpenses * (1 + opexChangePct / 100);
    const currentSurplus = currentRealizedRev - currentExpenses;
    const projectedSurplus = projectedFeeCash - projectedExpenses;
    const surplusDelta = projectedSurplus - currentSurplus;
    const projectedMarginPct = projectedFeeCash > 0 ? (projectedSurplus / projectedFeeCash) * 100 : 0;
    const breakEvenStudents =
      projectedExpenses > 0 && revisedUnitRev > 0 && targetCollectionPct > 0
        ? Math.ceil(projectedExpenses / (revisedUnitRev * (targetCollectionPct / 100)))
        : null;

    return {
      currentRealizedRev,
      currentExpenses,
      currentSurplus,
      projectedStudents,
      projectedBilled,
      projectedFeeCash,
      overdueRecoveredCash,
      projectedExpenses,
      projectedSurplus,
      surplusDelta,
      projectedMarginPct,
      breakEvenStudents,
    };
  }, [report, feeRevisionPct, addedSeats, targetCollectionPct, opexChangePct, overdueRecoveryPct]);

  if (!allowed) {
    return (
      <main className="flex-1 max-w-[1240px] w-full mx-auto px-gutter-md md:px-gutter-xl py-gutter-xl">
        <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-gutter-xl text-center">
          <h1 className="font-display text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Restricted Access
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-2">
            The School Economics &amp; Board MIS report is restricted strictly to the Director / Founder, Principal, and Accounts Desk.
          </p>
        </div>
      </main>
    );
  }

  if (loading && !report) {
    return (
      <main className="flex-1 max-w-[1240px] w-full mx-auto px-gutter-md md:px-gutter-xl py-gutter-xl flex flex-col gap-gutter-lg">
        <div className="h-12 w-72 rounded-lg bg-light-surface-container dark:bg-dark-surface-container animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-32 rounded-xl bg-light-surface-container dark:bg-dark-surface-container animate-pulse"
            />
          ))}
        </div>
        <div className="h-72 rounded-xl bg-light-surface-container dark:bg-dark-surface-container animate-pulse" />
      </main>
    );
  }

  if (error) {
    return (
      <main className="flex-1 max-w-[1240px] w-full mx-auto px-gutter-md md:px-gutter-xl py-gutter-xl">
        <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-gutter-xl flex flex-col items-start gap-gutter-md">
          <h1 className="font-display text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Unable to load Board MIS
          </h1>
          <p className="font-body text-body-md text-[#B44318] dark:text-[#F09A76]">{error}</p>
          <button
            type="button"
            onClick={loadMis}
            className="px-gutter-lg py-gutter-sm rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-lg cursor-pointer"
          >
            Try again
          </button>
        </div>
      </main>
    );
  }

  const h = report?.headline || {};
  const p = report?.pnl || {};
  const dq = report?.dataQuality || {};
  const signals = report?.decisionSignals || [];
  const generatedLabel = report?.generatedAtIso
    ? new Date(report.generatedAtIso).toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : '';

  const maxSeatUpside = Math.max(h.vacantSeats || 0, 60);

  return (
    <main className="print-surface flex-1 max-w-[1240px] w-full mx-auto px-gutter-md md:px-gutter-xl py-gutter-md md:py-gutter-xl flex flex-col gap-gutter-lg">
      {/* Editorial Header */}
      <header className="flex flex-wrap items-end justify-between gap-gutter-md pb-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant">
        <div className="flex flex-col gap-1 min-w-0">
          <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase tracking-wide">
            {report.school?.name} · {report.school?.board} · {report.school?.termName}
          </p>
          <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface dark:text-dark-on-surface">
            School Economics &amp; Board Review
          </h1>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Prepared {generatedLabel} · Live figures from student directory, fee ledger
            {p.available ? ', and accounting books' : ''}
            {report.transportEconomics?.available ? ', and fleet routes' : ''}.
          </p>
        </div>
        <div className="no-print flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={loadMis}
            className="inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low font-body text-label-md cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              refresh
            </span>
            Refresh
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low font-body text-label-md cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              download
            </span>
            Export Board CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-gutter-lg py-gutter-xs rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              print
            </span>
            Print Board Report
          </button>
        </div>
      </header>

      {/* Functional Segmented Tabs */}
      <div
        role="tablist"
        aria-label="Board MIS sections"
        className="no-print flex items-center gap-1 overflow-x-auto pb-1 border-b border-light-outline-variant dark:border-dark-outline-variant"
      >
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`px-gutter-md py-gutter-sm whitespace-nowrap shrink-0 font-body text-label-lg border-b-2 transition-colors cursor-pointer ${
                active
                  ? 'border-light-primary dark:border-dark-primary text-light-primary dark:text-dark-primary'
                  : 'border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Empty Data Guidance */}
      {!dq.hasLiveInvoices && !dq.hasAccountingVouchers && h.totalActiveStudents === 0 && (
        <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md">
          <div>
            <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
              Your school ledger is still empty
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
              Add students, generate fee invoices, or record vouchers in Accounts &amp; GST to unlock real unit economics and cash flow projections.
            </p>
          </div>
          {canDrillDown && (
            <div className="no-print flex items-center gap-gutter-sm">
              <button
                type="button"
                onClick={() => setView('students')}
                className="px-gutter-md py-gutter-xs rounded-full border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-md text-light-on-surface dark:text-dark-on-surface cursor-pointer"
              >
                Open Directory
              </button>
              <button
                type="button"
                onClick={() => setView('fees')}
                className="px-gutter-md py-gutter-xs rounded-full bg-light-primary dark:bg-dark-primary font-body text-label-md text-light-on-primary dark:text-dark-on-primary cursor-pointer"
              >
                Open Fee Ledger
              </button>
            </div>
          )}
        </section>
      )}

      {/* TAB 1: EXECUTIVE SUMMARY */}
      {activeTab === 'summary' && (
        <div className="flex flex-col gap-gutter-lg">
          {/* 4-Column Board KPI Strip */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
            <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-gutter-lg flex flex-col gap-1.5">
              <span className="font-body text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Realizable Revenue
              </span>
              <p className="font-display text-display-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {formatCompactINR(h.totalRealizableRevenue)}
              </p>
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {formatINR(h.arpuAnnualINR)} / student · target {formatCompactINR(h.targetAmount)}
              </span>
            </article>

            <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-gutter-lg flex flex-col gap-1.5">
              <span className="font-body text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Fee Collection Rate
              </span>
              <p className="font-display text-display-md text-light-primary dark:text-dark-primary tabular-nums">
                {h.collectionRatePct}%
              </p>
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {formatCompactINR(h.collectedAmount)} collected · {formatCompactINR(h.overdueAmount)} overdue
              </span>
            </article>

            <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-gutter-lg flex flex-col gap-1.5">
              <span className="font-body text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {p.available ? 'Operating Surplus' : 'Pending Receivables'}
              </span>
              <p
                className={`font-display text-display-md tabular-nums ${
                  p.available && p.netSurplus < 0
                    ? 'text-[#B44318] dark:text-[#F09A76]'
                    : 'text-light-on-surface dark:text-dark-on-surface'
                }`}
              >
                {p.available ? formatCompactINR(p.netSurplus) : formatCompactINR(h.totalReceivables)}
              </p>
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {p.available
                  ? `${p.operatingMarginPct}% margin · Cash ${formatCompactINR(p.cashBankBalance)}`
                  : `${h.overdueCount} overdue · ${h.pendingVerificationCount} awaiting verify`}
              </span>
            </article>

            <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-gutter-lg flex flex-col gap-1.5">
              <span className="font-body text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Seat Occupancy
              </span>
              <p className="font-display text-display-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {h.seatOccupancyPct}%
              </p>
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {h.totalActiveStudents.toLocaleString('en-IN')} / {h.seatCapacity.toLocaleString('en-IN')} seats ·{' '}
                {h.vacantSeats.toLocaleString('en-IN')} open
              </span>
            </article>
          </section>

          {/* Two-Column Trend & Revenue Mix */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
            <article className="lg:col-span-7 bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                  {p.available ? 'Monthly Income vs Operating Expense' : 'Monthly Fee Collections'}
                </h2>
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Last 12 active months
                </span>
              </div>
              <IncomeExpenseChart series={p.monthlySeries} hasLedger={Boolean(p.available && p.voucherCount > 0)} />
            </article>

            <article className="lg:col-span-5 bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                  Revenue Mix by Fee Head
                </h2>
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {formatCompactINR(h.totalBilledInvoices)}
                </span>
              </div>
              {report.revenueMix?.byFeeHead?.length > 0 ? (
                <div className="flex flex-col gap-gutter-sm">
                  {report.revenueMix.byFeeHead.slice(0, 6).map((row) => {
                    const share = h.totalBilledInvoices > 0 ? (row.billed / h.totalBilledInvoices) * 100 : 0;
                    return (
                      <div key={row.feeHead} className="flex flex-col gap-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface truncate">
                            {row.feeHead}
                          </span>
                          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0">
                            {formatCompactINR(row.billed)} · {row.collectionPct}%
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-light-surface-container dark:bg-dark-surface-container-high overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#143C33] dark:bg-[#7ED3BC]"
                            style={{ width: `${Math.max(2, Math.min(100, share))}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant py-gutter-md">
                  No fee invoices recorded yet. Issue term invoices in Fee Ledger to analyze revenue mix.
                </p>
              )}

              <div className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant grid grid-cols-3 gap-gutter-sm">
                <div>
                  <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant block">
                    Ratio
                  </span>
                  <span className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {h.studentTeacherRatio ? `${h.studentTeacherRatio}:1` : '—'}
                  </span>
                </div>
                <div>
                  <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant block">
                    Attendance
                  </span>
                  <span className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {h.attendancePct ? `${h.attendancePct}%` : '—'}
                  </span>
                </div>
                <div>
                  <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant block">
                    Scholarships
                  </span>
                  <span className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {h.scholarshipsAmount > 0 ? formatCompactINR(h.scholarshipsAmount) : '₹0'}
                  </span>
                </div>
              </div>
            </article>
          </section>

          {/* Board Action Signals */}
          <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-xl overflow-hidden">
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant flex items-baseline justify-between gap-2">
              <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                Board Action Signals
              </h2>
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Derived strictly from live school records
              </span>
            </div>
            {signals.length === 0 ? (
              <p className="p-gutter-lg font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                No threshold alerts triggered right now. Add live fee and accounting records to unlock continuous business checks.
              </p>
            ) : (
              <div className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                {signals.map((sig) => (
                  <div
                    key={sig.id}
                    className="px-gutter-lg py-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md"
                  >
                    <div className="flex items-start gap-gutter-sm min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full mt-2 shrink-0 ${toneDotClass(sig.severity)}`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="font-mono text-[11px] uppercase tracking-wide text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {sig.category}
                          {sig.impactINR > 0 ? ` · ${formatINR(sig.impactINR)}` : ''}
                        </p>
                        <h3 className={`font-headline text-title-md ${toneTextClass(sig.severity)}`}>
                          {sig.title}
                        </h3>
                        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                          {sig.detail}
                        </p>
                      </div>
                    </div>
                    {canDrillDown && sig.actionView && (
                      <button
                        type="button"
                        onClick={() => setView(sig.actionView)}
                        className="no-print shrink-0 self-start sm:self-center px-gutter-md py-gutter-xs rounded-full border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low cursor-pointer"
                      >
                        {sig.actionLabel || 'Inspect'}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: P&L & CASH POSITION */}
      {activeTab === 'pnl' && (
        <div className="flex flex-col gap-gutter-lg">
          {!p.available ? (
            <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-gutter-xl flex flex-col items-start gap-gutter-md">
              <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                Double-entry P&amp;L is not active yet
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-2xl">
                {p.reason} Once activated, this tab pulls live Profit &amp; Loss, cash reserves, vendor payables, fixed asset book value, and staff payroll run-rate automatically.
              </p>
              {canDrillDown && (
                <button
                  type="button"
                  onClick={() => setView('accounting')}
                  className="no-print px-gutter-lg py-gutter-sm rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-lg cursor-pointer"
                >
                  Go to Accounts &amp; GST
                </button>
              )}
            </section>
          ) : (
            <>
              <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
                <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-gutter-lg">
                  <span className="font-body text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Cash &amp; Bank Reserves
                  </span>
                  <p className="font-display text-display-md text-light-on-surface dark:text-dark-on-surface tabular-nums mt-1">
                    {formatCompactINR(p.cashBankBalance)}
                  </p>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    Exact: {formatINR(p.cashBankBalance)}
                  </span>
                </article>
                <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-gutter-lg">
                  <span className="font-body text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Vendor Payables
                  </span>
                  <p className="font-display text-display-md text-[#B44318] dark:text-[#F09A76] tabular-nums mt-1">
                    {formatCompactINR(p.vendorPayablesTotal)}
                  </p>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    Exact: {formatINR(p.vendorPayablesTotal)}
                  </span>
                </article>
                <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-gutter-lg">
                  <span className="font-body text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Fixed Assets (Net)
                  </span>
                  <p className="font-display text-display-md text-light-on-surface dark:text-dark-on-surface tabular-nums mt-1">
                    {formatCompactINR(p.fixedAssetsNetBookValue)}
                  </p>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    After depreciation
                  </span>
                </article>
                <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-gutter-lg">
                  <span className="font-body text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Trust / Capital Fund
                  </span>
                  <p className="font-display text-display-md text-light-on-surface dark:text-dark-on-surface tabular-nums mt-1">
                    {formatCompactINR(p.equityTrustFund)}
                  </p>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {p.balanced ? 'Balance sheet reconciled' : 'Check trial balance'}
                  </span>
                </article>
              </section>

              <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
                <article className="lg:col-span-7 bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                      Profit &amp; Loss Breakdown
                    </h2>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      {p.voucherCount} posted voucher{p.voucherCount === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant font-mono text-[11px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          <th className="py-2 pr-3">Account</th>
                          <th className="py-2 px-2">Group</th>
                          <th className="py-2 px-2 text-right">Share</th>
                          <th className="py-2 pl-3 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60 font-body text-body-sm">
                        {p.incomeBreakdown.map((row) => (
                          <tr key={row.code}>
                            <td className="py-2 pr-3 text-light-on-surface dark:text-dark-on-surface">
                              <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant mr-2">
                                {row.code}
                              </span>
                              {row.name}
                            </td>
                            <td className="py-2 px-2 text-[#146C55] dark:text-[#7ED3BC]">Income</td>
                            <td className="py-2 px-2 text-right font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              {row.sharePct}%
                            </td>
                            <td className="py-2 pl-3 text-right font-mono tabular-nums text-light-on-surface dark:text-dark-on-surface">
                              {formatINR(row.amount)}
                            </td>
                          </tr>
                        ))}
                        {p.expenseBreakdown.map((row) => (
                          <tr key={row.code}>
                            <td className="py-2 pr-3 text-light-on-surface dark:text-dark-on-surface">
                              <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant mr-2">
                                {row.code}
                              </span>
                              {row.name}
                            </td>
                            <td className="py-2 px-2 text-[#B44318] dark:text-[#F09A76]">Expense</td>
                            <td className="py-2 px-2 text-right font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              {row.sharePct}%
                            </td>
                            <td className="py-2 pl-3 text-right font-mono tabular-nums text-light-on-surface dark:text-dark-on-surface">
                              {formatINR(row.amount)}
                            </td>
                          </tr>
                        ))}
                        {p.incomeBreakdown.length === 0 && p.expenseBreakdown.length === 0 && (
                          <tr>
                            <td colSpan={4} className="py-6 text-center text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              No income or expense vouchers posted yet.
                            </td>
                          </tr>
                        )}
                      </tbody>
                      <tfoot>
                        <tr className="border-t-2 border-light-outline-variant dark:border-dark-outline-variant font-headline text-title-md">
                          <td colSpan={3} className="py-3 text-light-on-surface dark:text-dark-on-surface">
                            Net Operating Surplus / (Deficit)
                          </td>
                          <td
                            className={`py-3 pl-3 text-right font-mono tabular-nums ${
                              p.netSurplus < 0
                                ? 'text-[#B44318] dark:text-[#F09A76]'
                                : 'text-[#146C55] dark:text-[#7ED3BC]'
                            }`}
                          >
                            {formatINR(p.netSurplus)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </article>

                <article className="lg:col-span-5 bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                      Payroll Run-Rate
                    </h2>
                    {canDrillDown && (
                      <button
                        type="button"
                        onClick={() => setView('accounting')}
                        className="no-print font-body text-label-md text-light-primary dark:text-dark-primary underline cursor-pointer"
                      >
                        Open ledger
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-gutter-md">
                    <div>
                      <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant block">
                        Monthly CTC Run-Rate
                      </span>
                      <p className="font-display text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                        {formatCompactINR(p.payrollMonthlyRunRate)}
                      </p>
                      <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {p.payrollHeadcount} configured staff
                      </span>
                    </div>
                    <div>
                      <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant block">
                        Annualized Payroll
                      </span>
                      <p className="font-display text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                        {formatCompactINR(p.payrollAnnualRunRate)}
                      </p>
                      <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Gross + employer PF/ESI
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5 pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
                    <div className="flex items-baseline justify-between">
                      <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                        Payroll to Revenue Ratio
                      </span>
                      <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                        {p.payrollToRevenuePct}%
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container-high overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          p.payrollToRevenuePct > 65
                            ? 'bg-[#B44318] dark:bg-[#F09A76]'
                            : 'bg-[#143C33] dark:bg-[#7ED3BC]'
                        }`}
                        style={{ width: `${Math.min(100, Math.max(2, p.payrollToRevenuePct))}%` }}
                      />
                    </div>
                    <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Sustainable private-school benchmark: 45% – 60% of total revenue
                    </span>
                  </div>
                  <div className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant grid grid-cols-2 gap-gutter-sm font-body text-body-sm">
                    <div>
                      <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant block">
                        Cost / Student
                      </span>
                      <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                        {formatINR(p.costPerStudent)}
                      </span>
                    </div>
                    <div>
                      <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant block">
                        Net Contribution / Student
                      </span>
                      <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                        {formatINR(p.netContributionPerStudent)}
                      </span>
                    </div>
                  </div>
                </article>
              </section>
            </>
          )}
        </div>
      )}

      {/* TAB 3: FEES & RECEIVABLES */}
      {activeTab === 'fees' && (
        <div className="flex flex-col gap-gutter-lg">
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
            <article className="lg:col-span-7 bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                  Receivables Aging Schedule
                </h2>
                {canDrillDown && (
                  <button
                    type="button"
                    onClick={() => setView('fees')}
                    className="no-print font-body text-label-md text-light-primary dark:text-dark-primary underline cursor-pointer"
                  >
                    Open Fee Ledger
                  </button>
                )}
              </div>
              <div className="flex flex-col gap-gutter-md">
                {(report.receivablesAging?.buckets || []).map((b) => {
                  const barClass =
                    b.tone === 'good'
                      ? 'bg-[#146C55] dark:bg-[#7ED3BC]'
                      : b.tone === 'high'
                      ? 'bg-[#B44318] dark:bg-[#F09A76]'
                      : b.tone === 'warn'
                      ? 'bg-[#C07A16] dark:bg-[#E5B85A]'
                      : b.tone === 'info'
                      ? 'bg-[#2C6485] dark:bg-[#7BB7DA]'
                      : 'bg-light-outline dark:bg-dark-outline';
                  return (
                    <div key={b.key} className="flex flex-col gap-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                          {b.label}{' '}
                          <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            ({b.count} inv)
                          </span>
                        </span>
                        <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
                          {formatINR(b.amount)} · {b.sharePct}%
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container-high overflow-hidden">
                        <div
                          className={`h-full rounded-full ${barClass}`}
                          style={{ width: `${b.amount > 0 ? Math.max(2, Math.min(100, b.sharePct)) : 0}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </article>

            <article className="lg:col-span-5 bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
              <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                Payment Mode Mix
              </h2>
              {report.revenueMix?.byPaymentMode?.length > 0 ? (
                <div className="flex flex-col gap-gutter-sm">
                  {report.revenueMix.byPaymentMode.map((m) => (
                    <div key={m.mode} className="flex items-center justify-between py-1.5 border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60 last:border-b-0">
                      <div>
                        <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                          {m.mode}
                        </p>
                        <p className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {m.count} paid invoice{m.count === 1 ? '' : 's'} · {m.sharePct}%
                        </p>
                      </div>
                      <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                        {formatINR(m.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  No paid invoices recorded yet to display payment mode distribution.
                </p>
              )}
            </article>
          </section>

          <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-xl overflow-hidden">
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant flex items-baseline justify-between gap-2">
              <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                Fee Head Collection Efficiency
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant font-mono text-[11px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    <th className="px-gutter-lg py-2.5">Fee Head</th>
                    <th className="px-3 py-2.5 text-right">Invoices</th>
                    <th className="px-3 py-2.5 text-right">Billed</th>
                    <th className="px-3 py-2.5 text-right">Collected</th>
                    <th className="px-3 py-2.5 text-right">Outstanding</th>
                    <th className="px-gutter-lg py-2.5 text-right">Collection %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60 font-body text-body-sm">
                  {(report.revenueMix?.byFeeHead || []).map((row) => (
                    <tr key={row.feeHead}>
                      <td className="px-gutter-lg py-2.5 text-light-on-surface dark:text-dark-on-surface">
                        {row.feeHead}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {row.count}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-light-on-surface dark:text-dark-on-surface">
                        {formatINR(row.billed)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#146C55] dark:text-[#7ED3BC]">
                        {formatINR(row.collected)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#B44318] dark:text-[#F09A76]">
                        {formatINR(row.outstanding)}
                      </td>
                      <td className="px-gutter-lg py-2.5 text-right font-mono tabular-nums text-light-on-surface dark:text-dark-on-surface">
                        {row.collectionPct}%
                      </td>
                    </tr>
                  ))}
                  {(!report.revenueMix?.byFeeHead || report.revenueMix.byFeeHead.length === 0) && (
                    <tr>
                      <td colSpan={6} className="px-gutter-lg py-6 text-center text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        No fee invoices created yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-xl overflow-hidden">
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant flex items-baseline justify-between gap-2">
              <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                Top Outstanding Watchlist
              </h2>
              {canDrillDown && (
                <button
                  type="button"
                  onClick={() => setView('fees')}
                  className="no-print font-body text-label-md text-light-primary dark:text-dark-primary underline cursor-pointer"
                >
                  Follow up in Fee Ledger
                </button>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant font-mono text-[11px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    <th className="px-gutter-lg py-2.5">Invoice</th>
                    <th className="px-3 py-2.5">Student</th>
                    <th className="px-3 py-2.5">Fee Head</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5">Due</th>
                    <th className="px-gutter-lg py-2.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60 font-body text-body-sm">
                  {(report.receivablesAging?.watchlist || []).map((inv) => (
                    <tr key={inv.id}>
                      <td className="px-gutter-lg py-2.5 font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {inv.invoiceCode}
                      </td>
                      <td className="px-3 py-2.5 text-light-on-surface dark:text-dark-on-surface">
                        {inv.studentName}
                        {inv.grade ? (
                          <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {' '}· {inv.grade}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-2.5 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {inv.feeHead}
                      </td>
                      <td className={`px-3 py-2.5 font-mono text-[12px] ${inv.status === 'Overdue' ? 'text-[#B44318] dark:text-[#F09A76]' : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'}`}>
                        {inv.status}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {inv.dueDate}
                      </td>
                      <td className="px-gutter-lg py-2.5 text-right font-mono tabular-nums text-light-on-surface dark:text-dark-on-surface">
                        {formatINR(inv.amount)}
                      </td>
                    </tr>
                  ))}
                  {(!report.receivablesAging?.watchlist || report.receivablesAging.watchlist.length === 0) && (
                    <tr>
                      <td colSpan={6} className="px-gutter-lg py-6 text-center text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Zero overdue or unpaid invoices on record.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: CAPACITY & CLASS ECONOMICS */}
      {activeTab === 'capacity' && (
        <div className="flex flex-col gap-gutter-lg">
          <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-xl overflow-hidden">
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                Class &amp; Section Unit Economics
              </h2>
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {h.liveStudentRecords} live student records · {h.seatCapacity} total capacity
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant font-mono text-[11px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    <th className="px-gutter-lg py-2.5">Class / Section</th>
                    <th className="px-3 py-2.5 text-right">Enrolled</th>
                    <th className="px-3 py-2.5 text-right">Est. Fill %</th>
                    <th className="px-3 py-2.5 text-right">Billed</th>
                    <th className="px-3 py-2.5 text-right">Collected</th>
                    <th className="px-3 py-2.5 text-right">Overdue</th>
                    <th className="px-gutter-lg py-2.5 text-right">Avg Marks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60 font-body text-body-sm">
                  {(report.classEconomics || []).map((row) => (
                    <tr key={row.key}>
                      <td className="px-gutter-lg py-2.5 text-light-on-surface dark:text-dark-on-surface">
                        {row.label}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-light-on-surface dark:text-dark-on-surface">
                        {row.enrolled} / {row.capacity}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {row.fillPct}%
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-light-on-surface dark:text-dark-on-surface">
                        {formatINR(row.billed)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#146C55] dark:text-[#7ED3BC]">
                        {formatINR(row.collected)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#B44318] dark:text-[#F09A76]">
                        {formatINR(row.overdue)}
                      </td>
                      <td className="px-gutter-lg py-2.5 text-right font-mono tabular-nums text-light-on-surface dark:text-dark-on-surface">
                        {row.avgScore !== null ? `${row.avgScore}%` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-xl overflow-hidden">
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                Fleet Seat Utilization
              </h2>
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {report.transportEconomics?.assignedRiders || 0} riders · {report.transportEconomics?.busCount || 0} buses
                {report.transportEconomics?.totalSeatCapacity
                  ? ` · ${report.transportEconomics.utilizationPct}% utilized`
                  : ''}
              </span>
            </div>
            {report.transportEconomics?.available ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant font-mono text-[11px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      <th className="px-gutter-lg py-2.5">Bus</th>
                      <th className="px-3 py-2.5">Route</th>
                      <th className="px-3 py-2.5 text-right">Riders / Cap</th>
                      <th className="px-3 py-2.5 text-right">Utilization</th>
                      <th className="px-gutter-lg py-2.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60 font-body text-body-sm">
                    {report.transportEconomics.buses.map((bus) => (
                      <tr key={bus.id}>
                        <td className="px-gutter-lg py-2.5 font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface">
                          {bus.busCode}
                        </td>
                        <td className="px-3 py-2.5 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {bus.routeName}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-light-on-surface dark:text-dark-on-surface">
                          {bus.assignedRiders} / {bus.capacity}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-light-on-surface dark:text-dark-on-surface">
                          {bus.utilizationPct}%
                        </td>
                        <td className={`px-gutter-lg py-2.5 text-right font-mono text-[12px] capitalize ${bus.delayMinutes > 0 || bus.status === 'delayed' ? 'text-[#B44318] dark:text-[#F09A76]' : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'}`}>
                          {bus.delayMinutes > 0 ? `Delayed ${bus.delayMinutes}m` : bus.status.replace(/_/g, ' ')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md">
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Fleet GPS transport telemetry is not active for this school. Enable Fleet GPS to monitor route-by-route seat economics.
                </p>
                {canDrillDown && (
                  <button
                    type="button"
                    onClick={() => setView('transport')}
                    className="no-print px-gutter-md py-gutter-xs rounded-full border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-md text-light-on-surface dark:text-dark-on-surface cursor-pointer"
                  >
                    Open Fleet GPS
                  </button>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 5: DECISION SIMULATOR */}
      {activeTab === 'simulator' && simulation && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
          <article className="lg:col-span-5 bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                Board Scenario Levers
              </h2>
              <button
                type="button"
                onClick={handleResetSimulator}
                className="font-body text-label-md text-light-primary dark:text-dark-primary underline cursor-pointer"
              >
                Reset to Actuals
              </button>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Model tuition revisions, new admissions, collection discipline, and cost changes before presenting to the Board.
            </p>

            <label className="flex flex-col gap-1">
              <div className="flex justify-between font-body text-label-md text-light-on-surface dark:text-dark-on-surface">
                <span>Annual Fee Revision</span>
                <span className="font-mono tabular-nums">{feeRevisionPct > 0 ? `+${feeRevisionPct}` : feeRevisionPct}%</span>
              </div>
              <input
                type="range"
                min={-10}
                max={25}
                step={1}
                value={feeRevisionPct}
                onChange={(e) => setFeeRevisionPct(Number(e.target.value))}
                className="accent-[#143C33] dark:accent-[#7ED3BC] cursor-pointer"
              />
            </label>

            <label className="flex flex-col gap-1">
              <div className="flex justify-between font-body text-label-md text-light-on-surface dark:text-dark-on-surface">
                <span>Additional Seats Filled</span>
                <span className="font-mono tabular-nums">+{addedSeats} students</span>
              </div>
              <input
                type="range"
                min={0}
                max={maxSeatUpside}
                step={1}
                value={addedSeats}
                onChange={(e) => setAddedSeats(Number(e.target.value))}
                className="accent-[#143C33] dark:accent-[#7ED3BC] cursor-pointer"
              />
            </label>

            <label className="flex flex-col gap-1">
              <div className="flex justify-between font-body text-label-md text-light-on-surface dark:text-dark-on-surface">
                <span>Target Fee Collection Rate</span>
                <span className="font-mono tabular-nums">{targetCollectionPct}%</span>
              </div>
              <input
                type="range"
                min={50}
                max={100}
                step={1}
                value={targetCollectionPct}
                onChange={(e) => setTargetCollectionPct(Number(e.target.value))}
                className="accent-[#143C33] dark:accent-[#7ED3BC] cursor-pointer"
              />
            </label>

            <label className="flex flex-col gap-1">
              <div className="flex justify-between font-body text-label-md text-light-on-surface dark:text-dark-on-surface">
                <span>Staff &amp; Operating Cost Change</span>
                <span className="font-mono tabular-nums">{opexChangePct > 0 ? `+${opexChangePct}` : opexChangePct}%</span>
              </div>
              <input
                type="range"
                min={-15}
                max={30}
                step={1}
                value={opexChangePct}
                onChange={(e) => setOpexChangePct(Number(e.target.value))}
                className="accent-[#B44318] dark:accent-[#F09A76] cursor-pointer"
              />
            </label>

            <label className="flex flex-col gap-1">
              <div className="flex justify-between font-body text-label-md text-light-on-surface dark:text-dark-on-surface">
                <span>Overdue Dues Recovery</span>
                <span className="font-mono tabular-nums">
                  {overdueRecoveryPct}% ({formatCompactINR(simulation.overdueRecoveredCash)})
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={overdueRecoveryPct}
                onChange={(e) => setOverdueRecoveryPct(Number(e.target.value))}
                className="accent-[#143C33] dark:accent-[#7ED3BC] cursor-pointer"
              />
            </label>
          </article>

          <article className="lg:col-span-7 bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-lg">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md pb-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant">
              <div>
                <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant block">
                  Projected Revenue
                </span>
                <p className="font-display text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {formatCompactINR(simulation.projectedFeeCash)}
                </p>
              </div>
              <div>
                <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant block">
                  Projected Surplus
                </span>
                <p
                  className={`font-display text-headline-lg tabular-nums ${
                    simulation.projectedSurplus < 0
                      ? 'text-[#B44318] dark:text-[#F09A76]'
                      : 'text-[#146C55] dark:text-[#7ED3BC]'
                  }`}
                >
                  {formatCompactINR(simulation.projectedSurplus)}
                </p>
              </div>
              <div>
                <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant block">
                  Surplus Delta
                </span>
                <p
                  className={`font-display text-headline-lg tabular-nums ${
                    simulation.surplusDelta < 0
                      ? 'text-[#B44318] dark:text-[#F09A76]'
                      : 'text-[#146C55] dark:text-[#7ED3BC]'
                  }`}
                >
                  {simulation.surplusDelta >= 0 ? '+' : ''}
                  {formatCompactINR(simulation.surplusDelta)}
                </p>
              </div>
              <div>
                <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant block">
                  Projected Margin
                </span>
                <p className="font-display text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {simulation.projectedMarginPct.toFixed(1)}%
                </p>
              </div>
            </div>

            <SimulatorComparisonChart
              currentRev={simulation.currentRealizedRev}
              projRev={simulation.projectedFeeCash}
              currentExp={simulation.currentExpenses}
              projExp={simulation.projectedExpenses}
              currentSurplus={simulation.currentSurplus}
              projSurplus={simulation.projectedSurplus}
            />

            <div className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <span>
                Projected enrollment: <strong className="text-light-on-surface dark:text-dark-on-surface tabular-nums">{simulation.projectedStudents}</strong> students · Immediate overdue cash boost: <strong className="text-light-on-surface dark:text-dark-on-surface tabular-nums">{formatINR(simulation.overdueRecoveredCash)}</strong>
              </span>
              {simulation.breakEvenStudents !== null && (
                <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  Break-even: {simulation.breakEvenStudents.toLocaleString('en-IN')} students
                </span>
              )}
            </div>
          </article>
        </section>
      )}
    </main>
  );
}
