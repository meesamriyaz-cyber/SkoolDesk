import {
  computeBalanceSheet,
  computeProfitAndLoss,
  round2,
} from './modules/accounting/gstEngine.js';

function num(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function pct(part, total) {
  if (!total || total <= 0) return 0;
  return round2((part / total) * 100);
}

function normalizeText(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function parseFeeDate(raw, refYear) {
  const s = String(raw || '').trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    const d = new Date(s.slice(0, 10) + 'T00:00:00Z');
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const cleaned = s.replace(/^due\s+/i, '').trim();
  const parsed = Date.parse(cleaned);
  if (Number.isFinite(parsed)) {
    const d = new Date(parsed);
    if (!/\d{4}/.test(cleaned) && refYear) {
      d.setUTCFullYear(refYear);
    }
    return d;
  }
  return null;
}

function extractRouteToken(raw) {
  const s = String(raw || '').trim();
  if (!s || s === '—' || /^parent pickup$/i.test(s) || /^walker$/i.test(s) || /^self$/i.test(s) || /^none$/i.test(s)) {
    return null;
  }
  const hashMatch = s.match(/#\s*(\d+)/);
  if (hashMatch) return hashMatch[1].padStart(2, '0');
  const busMatch = s.match(/\bbus[\s-]*(\d+)\b/i);
  if (busMatch) return busMatch[1].padStart(2, '0');
  const routeMatch = s.match(/\broute[\s-]*(\d+)\b/i);
  if (routeMatch) return routeMatch[1].padStart(2, '0');
  return s.toLowerCase();
}

function parseAttendancePct(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const s = String(value || '').replace('%', '').trim();
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function computeMonthlySeriesFromLedger(accounts, vouchers, paidInvoices) {
  const accByCode = new Map((accounts || []).map((a) => [a.code, a]));
  const buckets = new Map();

  const ensureBucket = (period) => {
    if (!buckets.has(period)) {
      buckets.set(period, { period, income: 0, expenses: 0, feeCollections: 0 });
    }
    return buckets.get(period);
  };

  for (const v of vouchers || []) {
    const period = String(v.period || String(v.date || '').slice(0, 7)).slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(period)) continue;
    const b = ensureBucket(period);
    for (const line of v.lines || []) {
      const acc = accByCode.get(line.accountCode);
      if (!acc) continue;
      if (acc.type === 'Income') {
        b.income = round2(b.income + num(line.credit) - num(line.debit));
      } else if (acc.type === 'Expense') {
        b.expenses = round2(b.expenses + num(line.debit) - num(line.credit));
      }
    }
  }

  for (const inv of paidInvoices || []) {
    const rawDate = inv.paidDate || inv.updatedAt || inv.createdAt || '';
    const d = parseFeeDate(rawDate, new Date().getUTCFullYear());
    if (!d) continue;
    const period = d.toISOString().slice(0, 7);
    const b = ensureBucket(period);
    b.feeCollections = round2(b.feeCollections + num(inv.amount));
  }

  return Array.from(buckets.values())
    .sort((a, b) => a.period.localeCompare(b.period))
    .slice(-12)
    .map((b) => ({
      ...b,
      surplus: round2(b.income - b.expenses),
    }));
}

function computePayrollRunRate(payrollStructures) {
  const list = Array.isArray(payrollStructures) ? payrollStructures : [];
  let grossMonthly = 0;
  let employerPfMonthly = 0;
  let employerEsiMonthly = 0;

  for (const emp of list) {
    const basic = Math.max(0, num(emp.basic));
    const hra = Math.max(0, num(emp.hra));
    const allowances = Math.max(0, num(emp.allowances));
    const gross = basic + hra + allowances;
    grossMonthly += gross;
    if (emp.pfApplicable) {
      employerPfMonthly += Math.min(basic, 15000) * 0.12;
    }
    if (emp.esiApplicable && gross <= 21000) {
      employerEsiMonthly += gross * 0.0325;
    }
  }

  grossMonthly = round2(grossMonthly);
  employerPfMonthly = round2(employerPfMonthly);
  employerEsiMonthly = round2(employerEsiMonthly);
  const employerStatutoryMonthly = round2(employerPfMonthly + employerEsiMonthly);
  const totalMonthly = round2(grossMonthly + employerStatutoryMonthly);

  return {
    headcount: list.length,
    grossMonthly,
    employerPfMonthly,
    employerEsiMonthly,
    employerStatutoryMonthly,
    totalMonthly,
    annualRunRate: round2(totalMonthly * 12),
  };
}

export function computeSchoolEconomicsMIS({
  school,
  students = [],
  invoices = [],
  users = [],
  gradebookEntries = [],
  attendanceLogs = [],
  leaveRequests = [],
  ledger = null,
  transport = null,
  modules = {},
  now = new Date(),
}) {
  const safeSchool = school || {};
  const activeStudents = (students || []).filter((s) => s && !s.archived);
  const allInvoices = Array.isArray(invoices) ? invoices : [];
  const allUsers = Array.isArray(users) ? users : [];
  const activeUsers = allUsers.filter((u) => !u.status || u.status === 'Active');
  const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

  // --- Headline Enrollment & Capacity ---
  const liveStudentRecords = activeStudents.length;
  const baselineStudents = Math.max(0, num(safeSchool.baselineStudentCount));
  const totalActiveStudents = Math.max(liveStudentRecords, baselineStudents);
  const configuredSections = Array.isArray(safeSchool.classSections) ? safeSchool.classSections : [];
  const seatLimit = Math.max(0, num(safeSchool.billing?.seatLimit));
  const seatCapacity = seatLimit || Math.max(totalActiveStudents, configuredSections.length * 35, 100);
  const vacantSeats = Math.max(0, seatCapacity - totalActiveStudents);
  const seatOccupancyPct = pct(totalActiveStudents, seatCapacity);

  const activeFacultyCount = activeUsers.filter((u) => u.role === 'faculty').length;
  const activeLeadershipCount = activeUsers.filter((u) =>
    ['school_admin', 'admin', 'finance'].includes(u.role)
  ).length;
  const totalStaffCount = activeFacultyCount + activeLeadershipCount;
  const parentAccountsCount = activeUsers.filter((u) => u.role === 'parent').length;
  const studentTeacherRatio =
    activeFacultyCount > 0 ? round2(totalActiveStudents / activeFacultyCount) : 0;

  // --- Fees & Receivables ---
  const paidInvoices = allInvoices.filter((i) => i.status === 'Paid');
  const pendingVerificationInvoices = allInvoices.filter((i) => i.status === 'Pending Verification');
  const unpaidInvoices = allInvoices.filter((i) => i.status !== 'Paid');
  const overdueInvoices = unpaidInvoices.filter((i) => i.status === 'Overdue');

  const invoicedPaidSum = round2(paidInvoices.reduce((s, i) => s + num(i.amount), 0));
  const baselineFeesCollected = Math.max(0, num(safeSchool.baselineFeesCollected));
  const collectedAmount = round2(baselineFeesCollected + invoicedPaidSum);
  const totalBilledInvoices = round2(allInvoices.reduce((s, i) => s + num(i.amount), 0));
  const totalReceivables = round2(unpaidInvoices.reduce((s, i) => s + num(i.amount), 0));
  const pendingVerificationAmount = round2(
    pendingVerificationInvoices.reduce((s, i) => s + num(i.amount), 0)
  );
  const overdueAmount = round2(overdueInvoices.reduce((s, i) => s + num(i.amount), 0));
  const targetAmount = Math.max(
    num(safeSchool.feesTargetAmount),
    collectedAmount + totalReceivables,
    1
  );
  const collectionRatePct = pct(collectedAmount, targetAmount);
  const totalRealizableRevenue = round2(collectedAmount + totalReceivables);
  const arpuAnnualINR =
    totalActiveStudents > 0 ? round2(totalRealizableRevenue / totalActiveStudents) : 0;
  const collectedPerStudentINR =
    totalActiveStudents > 0 ? round2(collectedAmount / totalActiveStudents) : 0;

  // --- Attendance ---
  const baselineCheckedIn = Math.max(0, num(safeSchool.baselineCheckedInCount));
  let attendancePct = 0;
  if (baselineStudents > 0 && baselineCheckedIn > 0) {
    attendancePct = pct(baselineCheckedIn, totalActiveStudents);
  } else if (activeStudents.length > 0) {
    const termPcts = activeStudents
      .map((s) => parseAttendancePct(s.termAttendance))
      .filter((v) => v !== null);
    if (termPcts.length > 0) {
      attendancePct = round2(termPcts.reduce((s, v) => s + v, 0) / termPcts.length);
    } else {
      const presentCount = activeStudents.filter((s) =>
        /present|checked|in/i.test(String(s.statusToday || ''))
      ).length;
      attendancePct = pct(presentCount, activeStudents.length);
    }
  } else if (Array.isArray(attendanceLogs) && attendanceLogs.length > 0) {
    const presentTotal = attendanceLogs.reduce((s, l) => s + num(l.presentCount), 0);
    const totalMarked = attendanceLogs.reduce((s, l) => s + num(l.totalCount), 0);
    attendancePct = pct(presentTotal, totalMarked);
  }

  const scholarshipsAmount = Math.max(0, num(safeSchool.scholarshipsAmount));
  const scholarshipsFamilies = Math.max(0, num(safeSchool.scholarshipsFamilies));

  // --- Revenue Mix (Fee Heads & Payment Modes) ---
  const feeHeadMap = new Map();
  const paymentModeMap = new Map();

  for (const inv of allInvoices) {
    const head = String(inv.feeHead || 'Tuition & Term Fee').trim() || 'Tuition & Term Fee';
    const cur = feeHeadMap.get(head) || {
      feeHead: head,
      billed: 0,
      collected: 0,
      outstanding: 0,
      overdue: 0,
      count: 0,
      paidCount: 0,
    };
    const amt = Math.max(0, num(inv.amount));
    cur.billed = round2(cur.billed + amt);
    cur.count += 1;
    if (inv.status === 'Paid') {
      cur.collected = round2(cur.collected + amt);
      cur.paidCount += 1;
      const mode = String(inv.paymentMode || 'Manual / Desk').trim() || 'Manual / Desk';
      const m = paymentModeMap.get(mode) || { mode, amount: 0, count: 0 };
      m.amount = round2(m.amount + amt);
      m.count += 1;
      paymentModeMap.set(mode, m);
    } else {
      cur.outstanding = round2(cur.outstanding + amt);
      if (inv.status === 'Overdue') {
        cur.overdue = round2(cur.overdue + amt);
      }
    }
    feeHeadMap.set(head, cur);
  }

  const revenueMix = {
    byFeeHead: Array.from(feeHeadMap.values())
      .map((r) => ({ ...r, collectionPct: pct(r.collected, r.billed) }))
      .sort((a, b) => b.billed - a.billed),
    byPaymentMode: Array.from(paymentModeMap.values())
      .map((r) => ({ ...r, sharePct: pct(r.amount, invoicedPaidSum) }))
      .sort((a, b) => b.amount - a.amount),
  };

  // --- Receivables Aging & Watchlist ---
  const bucketDefs = [
    { key: 'paid', label: 'Paid (Collected)', amount: 0, count: 0, tone: 'good' },
    { key: 'pending_verification', label: 'Pending Verification', amount: 0, count: 0, tone: 'info' },
    { key: 'current_due', label: 'Due (Current)', amount: 0, count: 0, tone: 'neutral' },
    { key: 'overdue_1_30', label: 'Overdue 1–30 Days', amount: 0, count: 0, tone: 'warn' },
    { key: 'overdue_30_plus', label: 'Overdue 30+ Days', amount: 0, count: 0, tone: 'high' },
  ];
  const bucketMap = new Map(bucketDefs.map((b) => [b.key, b]));

  for (const inv of allInvoices) {
    const amt = Math.max(0, num(inv.amount));
    if (inv.status === 'Paid') {
      bucketMap.get('paid').amount = round2(bucketMap.get('paid').amount + amt);
      bucketMap.get('paid').count += 1;
    } else if (inv.status === 'Pending Verification') {
      bucketMap.get('pending_verification').amount = round2(
        bucketMap.get('pending_verification').amount + amt
      );
      bucketMap.get('pending_verification').count += 1;
    } else if (inv.status === 'Overdue') {
      const due = parseFeeDate(inv.dueDate, now.getUTCFullYear());
      const daysLate = due ? Math.floor((todayUtc.getTime() - due.getTime()) / 86400000) : 15;
      const targetKey = daysLate > 30 ? 'overdue_30_plus' : 'overdue_1_30';
      bucketMap.get(targetKey).amount = round2(bucketMap.get(targetKey).amount + amt);
      bucketMap.get(targetKey).count += 1;
    } else {
      bucketMap.get('current_due').amount = round2(bucketMap.get('current_due').amount + amt);
      bucketMap.get('current_due').count += 1;
    }
  }

  const watchlist = unpaidInvoices
    .slice()
    .sort((a, b) => {
      const rank = (st) => (st === 'Overdue' ? 0 : st === 'Pending Verification' ? 1 : 2);
      const rDiff = rank(a.status) - rank(b.status);
      if (rDiff !== 0) return rDiff;
      return num(b.amount) - num(a.amount);
    })
    .slice(0, 8)
    .map((inv) => ({
      id: inv.id,
      invoiceCode: inv.invoiceCode || inv.id,
      studentId: inv.studentId || '',
      studentName: inv.studentName || 'Student',
      grade: inv.grade || '',
      feeHead: inv.feeHead || 'Fee Invoice',
      dueDate: inv.dueDate || '—',
      amount: round2(num(inv.amount)),
      status: inv.status || 'Due',
    }));

  const receivablesAging = {
    buckets: bucketDefs.map((b) => ({
      ...b,
      sharePct: pct(b.amount, totalBilledInvoices),
    })),
    watchlist,
  };

  // --- P&L, Cash Position & Balance Sheet ---
  let pnl = {
    available: false,
    reason: modules.accountingLicensed === false
      ? 'Accounting module is not enabled on this school plan.'
      : 'Enable Accounting & GST module to track real P&L, payroll, and cash position.',
    totalIncome: 0,
    totalExpenses: 0,
    netSurplus: 0,
    operatingMarginPct: 0,
    cashBankBalance: 0,
    vendorPayablesTotal: 0,
    accountsReceivableLedger: 0,
    fixedAssetsNetBookValue: 0,
    equityTrustFund: 0,
    balanced: true,
    payrollMonthlyRunRate: 0,
    payrollGrossMonthly: 0,
    payrollStatutoryMonthly: 0,
    payrollAnnualRunRate: 0,
    payrollHeadcount: 0,
    payrollToRevenuePct: 0,
    costPerStudent: 0,
    netContributionPerStudent: 0,
    incomeBreakdown: [],
    expenseBreakdown: [],
    monthlySeries: computeMonthlySeriesFromLedger([], [], paidInvoices),
  };

  if (ledger && Array.isArray(ledger.accounts) && ledger.accounts.length > 0) {
    const vouchers = Array.isArray(ledger.vouchers) ? ledger.vouchers : [];
    const pl = computeProfitAndLoss(ledger.accounts, vouchers, '');
    const bs = computeBalanceSheet(ledger.accounts, vouchers, '');
    const payroll = computePayrollRunRate(ledger.payrollStructures);

    const cashBankBalance = round2(
      bs.assets
        .filter((a) => ['1010', '1020', '1030'].includes(a.code) || /cash|bank/i.test(a.name))
        .reduce((s, a) => s + num(a.balance), 0)
    );

    const accountsReceivableLedger = round2(
      bs.assets
        .filter((a) => a.code === '1100' || /receivable/i.test(a.name))
        .reduce((s, a) => s + num(a.balance), 0)
    );

    const fixedAssetsFromAssets = Array.isArray(ledger.assets)
      ? round2(
          ledger.assets.reduce(
            (s, a) => s + Math.max(0, num(a.cost) - num(a.accumulatedDepreciation)),
            0
          )
        )
      : 0;
    const fixedAssetsFromBs = round2(
      bs.assets
        .filter((a) => ['1500', '1510', '1590'].includes(a.code))
        .reduce((s, a) => s + num(a.balance), 0)
    );
    const fixedAssetsNetBookValue =
      fixedAssetsFromBs > 0 ? fixedAssetsFromBs : fixedAssetsFromAssets;

    const bills = Array.isArray(ledger.bills) ? ledger.bills : [];
    const vendorPayablesFromBills = round2(
      bills
        .filter((b) => b.status !== 'Paid' && b.status !== 'Void')
        .reduce((s, b) => s + Math.max(0, num(b.total) - num(b.paidAmount)), 0)
    );
    const vendorPayablesFromBs = round2(
      bs.liabilities
        .filter((l) => ['2010', '2020'].includes(l.code) || /payable/i.test(l.name))
        .reduce((s, l) => s + num(l.balance), 0)
    );
    const vendorPayablesTotal = Math.max(vendorPayablesFromBills, vendorPayablesFromBs);

    const equityTrustFund = round2(
      bs.equity
        .filter((e) => e.code !== '3999')
        .reduce((s, e) => s + num(e.balance), 0)
    );

    const revBase = pl.totalIncome > 0 ? pl.totalIncome : totalRealizableRevenue;
    const costPerStudent =
      totalActiveStudents > 0 ? round2(pl.totalExpenses / totalActiveStudents) : 0;
    const netContributionPerStudent =
      totalActiveStudents > 0 ? round2(pl.netSurplus / totalActiveStudents) : 0;

    const expenseStaffRecorded = pl.expenses
      .filter((e) => ['5010', '5020'].includes(e.code) || /salar|payroll|pf|esi/i.test(e.name))
      .reduce((s, e) => s + num(e.amount), 0);
    const payrollPctBase =
      pl.totalIncome > 0 && expenseStaffRecorded > 0
        ? pct(expenseStaffRecorded, pl.totalIncome)
        : pct(payroll.annualRunRate, Math.max(revBase, 1));

    pnl = {
      available: true,
      reason: '',
      totalIncome: pl.totalIncome,
      totalExpenses: pl.totalExpenses,
      netSurplus: pl.netSurplus,
      operatingMarginPct: pct(pl.netSurplus, pl.totalIncome),
      cashBankBalance,
      vendorPayablesTotal,
      accountsReceivableLedger,
      fixedAssetsNetBookValue,
      equityTrustFund,
      balanced: bs.balanced,
      totalAssets: bs.totalAssets,
      totalLiabilities: bs.totalLiabilities,
      payrollMonthlyRunRate: payroll.totalMonthly,
      payrollGrossMonthly: payroll.grossMonthly,
      payrollStatutoryMonthly: payroll.employerStatutoryMonthly,
      payrollAnnualRunRate: payroll.annualRunRate,
      payrollHeadcount: payroll.headcount,
      payrollExpenseRecorded: round2(expenseStaffRecorded),
      payrollToRevenuePct: payrollPctBase,
      costPerStudent,
      netContributionPerStudent,
      incomeBreakdown: pl.income.map((r) => ({ ...r, sharePct: pct(r.amount, pl.totalIncome) })),
      expenseBreakdown: pl.expenses.map((r) => ({ ...r, sharePct: pct(r.amount, pl.totalExpenses) })),
      voucherCount: vouchers.length,
      monthlySeries: computeMonthlySeriesFromLedger(ledger.accounts, vouchers, paidInvoices),
    };
  }

  // --- Class / Section Economics ---
  const studentById = new Map(activeStudents.map((s) => [s.id, s]));
  const sectionMap = new Map();

  const estimatedSectionCap =
    configuredSections.length > 0
      ? Math.max(25, Math.round(seatCapacity / configuredSections.length))
      : 35;

  for (const sec of configuredSections) {
    const label = String(sec.label || sec.name || sec.key || '').trim();
    if (!label) continue;
    const norm = normalizeText(label);
    sectionMap.set(norm, {
      key: sec.key || norm,
      label,
      capacity: Math.max(10, num(sec.capacity, estimatedSectionCap)),
      enrolled: 0,
      billed: 0,
      collected: 0,
      overdue: 0,
      pending: 0,
      scoreSum: 0,
      scoreCount: 0,
    });
  }

  const getOrCreateSection = (gradeRaw) => {
    const label = String(gradeRaw || 'Unassigned').trim() || 'Unassigned';
    const norm = normalizeText(label);
    if (sectionMap.has(norm)) return sectionMap.get(norm);
    // Partial prefix match for e.g. "Class 10" matching "Class 10 · A"
    for (const [k, row] of sectionMap.entries()) {
      if (k && norm && (k === norm || k.startsWith(norm + ' ') || norm.startsWith(k + ' '))) {
        return row;
      }
    }
    const created = {
      key: norm || 'unassigned',
      label,
      capacity: estimatedSectionCap,
      enrolled: 0,
      billed: 0,
      collected: 0,
      overdue: 0,
      pending: 0,
      scoreSum: 0,
      scoreCount: 0,
    };
    sectionMap.set(norm, created);
    return created;
  };

  for (const st of activeStudents) {
    const row = getOrCreateSection(st.grade);
    row.enrolled += 1;
    if (Array.isArray(st.examRecords) && st.examRecords.length > 0) {
      for (const rec of st.examRecords) {
        const score = num(rec.percentage ?? rec.score, NaN);
        if (Number.isFinite(score) && score >= 0 && score <= 100) {
          row.scoreSum += score;
          row.scoreCount += 1;
        }
      }
    }
  }

  for (const gb of gradebookEntries || []) {
    const avg = num(gb.termAvg, NaN);
    if (Number.isFinite(avg) && avg > 0) {
      const row = getOrCreateSection(gb.section || gb.grade);
      row.scoreSum += avg;
      row.scoreCount += 1;
    }
  }

  for (const inv of allInvoices) {
    const st = inv.studentId ? studentById.get(inv.studentId) : null;
    const row = getOrCreateSection(st?.grade || inv.grade || 'Unassigned');
    const amt = Math.max(0, num(inv.amount));
    row.billed = round2(row.billed + amt);
    if (inv.status === 'Paid') {
      row.collected = round2(row.collected + amt);
    } else if (inv.status === 'Overdue') {
      row.overdue = round2(row.overdue + amt);
    } else {
      row.pending = round2(row.pending + amt);
    }
  }

  const classEconomics = Array.from(sectionMap.values())
    .filter((r) => r.enrolled > 0 || r.billed > 0 || r.scoreCount > 0 || configuredSections.length > 0)
    .map((r) => ({
      key: r.key,
      label: r.label,
      capacity: r.capacity,
      enrolled: r.enrolled,
      fillPct: pct(r.enrolled, r.capacity),
      billed: r.billed,
      collected: r.collected,
      overdue: r.overdue,
      pending: r.pending,
      collectionPct: pct(r.collected, r.billed),
      avgScore: r.scoreCount > 0 ? round2(r.scoreSum / r.scoreCount) : null,
    }))
    .sort((a, b) => b.billed - a.billed || b.enrolled - a.enrolled || a.label.localeCompare(b.label));

  // --- Transport Economics ---
  const ridersByToken = new Map();
  let totalBusRiders = 0;
  for (const st of activeStudents) {
    const token = extractRouteToken(st.busRoute);
    if (!token) continue;
    totalBusRiders += 1;
    ridersByToken.set(token, (ridersByToken.get(token) || 0) + 1);
  }

  const transportBuses = Array.isArray(transport?.buses) ? transport.buses : [];
  const mappedBuses = transportBuses.map((bus) => {
    const codeToken = extractRouteToken(bus.busCode) || extractRouteToken(bus.routeName);
    const routeToken = extractRouteToken(bus.routeName);
    const assigned =
      (codeToken ? ridersByToken.get(codeToken) : 0) ||
      (routeToken && routeToken !== codeToken ? ridersByToken.get(routeToken) : 0) ||
      0;
    const cap = Math.max(1, num(bus.capacity, 36));
    return {
      id: bus.id,
      busCode: bus.busCode || 'BUS',
      routeName: bus.routeName || 'Campus Route',
      capacity: cap,
      assignedRiders: assigned,
      utilizationPct: pct(assigned, cap),
      status: bus.status || 'parked',
      delayMinutes: Math.max(0, num(bus.delayMinutes)),
    };
  });

  const totalBusCapacity = mappedBuses.reduce((s, b) => s + b.capacity, 0);
  const transportEconomics = {
    available: Boolean(transport && mappedBuses.length > 0),
    busCount: mappedBuses.length || Math.max(0, num(safeSchool.busFleetCount)),
    totalSeatCapacity: totalBusCapacity,
    assignedRiders: totalBusRiders,
    utilizationPct: totalBusCapacity > 0 ? pct(totalBusRiders, totalBusCapacity) : 0,
    delayedCount: mappedBuses.filter((b) => b.status === 'delayed' || b.delayMinutes > 0).length,
    buses: mappedBuses,
  };

  // --- Decision Signals (Real-Data Board Triggers) ---
  const decisionSignals = [];
  const collectionGap = round2(Math.max(0, targetAmount - collectedAmount));

  if (overdueAmount > 0) {
    decisionSignals.push({
      id: 'sig-overdue',
      severity: 'high',
      category: 'Receivables',
      title: `${overdueInvoices.length} overdue invoice${overdueInvoices.length === 1 ? '' : 's'} tying up working capital`,
      detail: `Overdue student dues represent ${pct(overdueAmount, totalRealizableRevenue)}% of recorded billings. Structured reminders can recover this cash before next payroll.`,
      impactINR: overdueAmount,
      actionView: 'fees',
      actionLabel: 'Open Fee Ledger',
    });
  }

  if (pendingVerificationAmount > 0) {
    decisionSignals.push({
      id: 'sig-pending-utr',
      severity: 'medium',
      category: 'Cash Timing',
      title: `${pendingVerificationInvoices.length} payment receipt${pendingVerificationInvoices.length === 1 ? '' : 's'} awaiting verification`,
      detail: 'Parents have submitted payment references that are not yet reflected in realized cash.',
      impactINR: pendingVerificationAmount,
      actionView: 'fees',
      actionLabel: 'Verify Receipts',
    });
  }

  if (collectionRatePct < 80 && collectionGap > 0) {
    decisionSignals.push({
      id: 'sig-collection-gap',
      severity: collectionRatePct < 60 ? 'high' : 'medium',
      category: 'Collections',
      title: `Fee collection at ${collectionRatePct}% vs target`,
      detail: `Closing the gap to 90% realization would improve immediate liquidity without raising tuition.`,
      impactINR: round2(Math.max(0, targetAmount * 0.9 - collectedAmount)),
      actionView: 'fees',
      actionLabel: 'Review Collections',
    });
  } else if (targetAmount > 1 && collectionRatePct >= 85) {
    decisionSignals.push({
      id: 'sig-collection-strong',
      severity: 'good',
      category: 'Collections',
      title: `Strong fee realization at ${collectionRatePct}%`,
      detail: 'Collections are tracking ahead of the 85% private-school benchmark for term cash stability.',
      impactINR: collectedAmount,
      actionView: 'fees',
      actionLabel: 'View Fee Ledger',
    });
  }

  if (vacantSeats > 0 && arpuAnnualINR > 0) {
    const upsideAtHalf = round2(Math.round(vacantSeats * 0.25) * arpuAnnualINR);
    decisionSignals.push({
      id: 'sig-capacity',
      severity: seatOccupancyPct < 70 ? 'medium' : 'good',
      category: 'Admissions',
      title: `${vacantSeats.toLocaleString('en-IN')} vacant seat${vacantSeats === 1 ? '' : 's'} (${seatOccupancyPct}% filled)`,
      detail: `Filling 25% of open capacity at current average realization (${Math.round(arpuAnnualINR).toLocaleString('en-IN')} INR/student) unlocks incremental top-line with minimal fixed-cost growth.`,
      impactINR: upsideAtHalf,
      actionView: 'students',
      actionLabel: 'Open Directory',
    });
  }

  if (pnl.available && pnl.payrollToRevenuePct > 0) {
    if (pnl.payrollToRevenuePct > 65) {
      decisionSignals.push({
        id: 'sig-payroll-high',
        severity: 'high',
        category: 'Cost Structure',
        title: `Staff payroll ratio is elevated at ${pnl.payrollToRevenuePct}%`,
        detail: 'Private schools typically target 45–60% of revenue for total staff cost to preserve surplus for capex and reserves.',
        impactINR: pnl.payrollAnnualRunRate,
        actionView: 'accounting',
        actionLabel: 'Open Accounts & GST',
      });
    } else if (pnl.payrollToRevenuePct >= 35 && pnl.payrollToRevenuePct <= 60) {
      decisionSignals.push({
        id: 'sig-payroll-healthy',
        severity: 'good',
        category: 'Cost Structure',
        title: `Payroll ratio well-aligned at ${pnl.payrollToRevenuePct}%`,
        detail: 'Staff cost run-rate sits inside the sustainable 45–60% operating band for private K-12 schools.',
        impactINR: pnl.payrollMonthlyRunRate,
        actionView: 'accounting',
        actionLabel: 'Inspect Payroll',
      });
    }
  }

  if (pnl.available && pnl.netSurplus < 0) {
    decisionSignals.push({
      id: 'sig-deficit',
      severity: 'high',
      category: 'Profitability',
      title: `Operating deficit of ₹${Math.round(Math.abs(pnl.netSurplus)).toLocaleString('en-IN')}`,
      detail: 'Recorded expenses exceed recognized income. Review discretionary spends and accelerate receivable recovery.',
      impactINR: Math.abs(pnl.netSurplus),
      actionView: 'accounting',
      actionLabel: 'Audit P&L Ledger',
    });
  }

  if (attendancePct > 0 && attendancePct < 88) {
    decisionSignals.push({
      id: 'sig-attendance',
      severity: 'medium',
      category: 'Retention',
      title: `Attendance at ${attendancePct}% warrants retention watch`,
      detail: 'Sustained attendance below 88% correlates with mid-term withdrawals and fee churn.',
      impactINR: 0,
      actionView: 'students',
      actionLabel: 'Check Directory',
    });
  }

  if (transportEconomics.available && transportEconomics.totalSeatCapacity > 0 && transportEconomics.utilizationPct < 55) {
    decisionSignals.push({
      id: 'sig-transport',
      severity: 'medium',
      category: 'Fleet ROI',
      title: `Fleet seat utilization at ${transportEconomics.utilizationPct}%`,
      detail: `${transportEconomics.assignedRiders} assigned riders across ${transportEconomics.totalSeatCapacity} bus seats. Consolidating under-filled routes can trim fuel & maintenance overhead.`,
      impactINR: 0,
      actionView: 'transport',
      actionLabel: 'Review Fleet GPS',
    });
  }

  const pendingLeavesCount = (leaveRequests || []).filter((l) => l.status === 'Pending').length;

  return {
    generatedAtIso: now.toISOString(),
    school: {
      id: safeSchool.id || '',
      name: safeSchool.name || 'School',
      shortName: safeSchool.shortName || safeSchool.name || 'School',
      board: safeSchool.board || '',
      district: safeSchool.district || '',
      plan: safeSchool.plan || '',
      termName: safeSchool.settings?.termName || 'Current Term',
    },
    headline: {
      totalActiveStudents,
      liveStudentRecords,
      baselineStudents,
      seatCapacity,
      seatOccupancyPct,
      vacantSeats,
      collectedAmount,
      invoicedPaidSum,
      baselineFeesCollected,
      totalBilledInvoices,
      totalRealizableRevenue,
      targetAmount,
      collectionRatePct,
      totalReceivables,
      overdueAmount,
      overdueCount: overdueInvoices.length,
      pendingVerificationAmount,
      pendingVerificationCount: pendingVerificationInvoices.length,
      arpuAnnualINR,
      collectedPerStudentINR,
      scholarshipsAmount,
      scholarshipsFamilies,
      activeFacultyCount,
      totalStaffCount,
      parentAccountsCount,
      studentTeacherRatio,
      attendancePct,
      attendanceDelta: safeSchool.attendanceDelta || '',
      busFleetCount: transportEconomics.busCount,
      pendingLeavesCount,
    },
    pnl,
    revenueMix,
    receivablesAging,
    classEconomics,
    transportEconomics,
    decisionSignals,
    dataQuality: {
      hasBaselineEnrollment: baselineStudents > 0 && baselineStudents > liveStudentRecords,
      hasBaselineFees: baselineFeesCollected > 0,
      hasLiveInvoices: allInvoices.length > 0,
      hasAccountingLedger: pnl.available,
      hasAccountingVouchers: pnl.available && (pnl.voucherCount || 0) > 0,
      hasTransportModule: transportEconomics.available,
      hasGradebookScores: (gradebookEntries || []).length > 0,
      invoiceCount: allInvoices.length,
      studentRecordCount: liveStudentRecords,
    },
  };
}
