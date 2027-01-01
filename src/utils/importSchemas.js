/**
 * Phase-1 Bulk Onboarding Import Schemas (Students, Staff/Users, Opening Fee Balances)
 */

export const IMPORT_SCHEMAS = {
  students: {
    key: 'students',
    label: 'Students & Guardians',
    shortLabel: 'Students',
    icon: 'group_add',
    description:
      'Enroll students in bulk with automatic Roll, Gradebook, optional student/parent login accounts, and optional opening fee balances.',
    allowedRoles: ['school_admin', 'admin'],
    templateFileName: 'skooldesk-students-template.csv',
    fields: [
      {
        key: 'admissionNo',
        label: 'Admission / Roll No',
        required: false,
        aliases: ['admission no', 'admission number', 'adm no', 'student id', 'id', 'roll no', 'scholar id'],
      },
      {
        key: 'name',
        label: 'Student Name',
        required: true,
        aliases: ['student name', 'full name', 'name', 'scholar name'],
      },
      {
        key: 'grade',
        label: 'Class / Section',
        required: false,
        aliases: ['class', 'grade', 'section', 'class section', 'standard', 'class/section'],
      },
      {
        key: 'guardianName',
        label: 'Guardian Name',
        required: true,
        aliases: ['guardian name', 'parent name', 'father name', 'mother name', 'guardian', 'parent'],
      },
      {
        key: 'guardianPhone',
        label: 'Guardian Phone',
        required: false,
        aliases: ['guardian phone', 'parent phone', 'phone', 'mobile', 'contact', 'phone number', 'mobile number'],
      },
      {
        key: 'studentEmail',
        label: 'Student Email',
        required: false,
        aliases: ['student email', 'scholar email'],
      },
      {
        key: 'parentEmail',
        label: 'Parent Email',
        required: false,
        aliases: ['parent email', 'guardian email', 'email'],
      },
      {
        key: 'busRoute',
        label: 'Bus Route',
        required: false,
        aliases: ['bus route', 'route', 'transport', 'bus'],
      },
      {
        key: 'allergies',
        label: 'Allergies / Health',
        required: false,
        aliases: ['allergies', 'allergy', 'medical', 'health note'],
      },
      {
        key: 'openingFeeAmount',
        label: 'Opening Fee (INR)',
        required: false,
        aliases: ['opening fee', 'opening balance', 'fee amount', 'amount', 'opening fee amount', 'opening fee inr', 'due amount'],
      },
      {
        key: 'openingFeeHead',
        label: 'Opening Fee Head',
        required: false,
        aliases: ['fee head', 'opening fee head', 'fee label'],
      },
    ],
    sampleRows: [
      [
        'CV-2101',
        'Aarav Bhat',
        'X-B',
        'Mr. Rajesh Bhat',
        '+91 94190 55101',
        'aarav.bhat@chinarvalley.edu.in',
        'rajesh.bhat@kashmirmail.in',
        '#04 Lal Chowk',
        'None reported',
        '14500',
        'Opening Tuition Balance',
      ],
      [
        'CV-2102',
        'Sana Wani',
        'XI-A',
        'Mrs. Shabnam Wani',
        '+91 94190 55102',
        'sana.wani@chinarvalley.edu.in',
        'shabnam.wani@kashmirmail.in',
        'Parent Pickup',
        'Dust allergy',
        '0',
        '',
      ],
    ],
  },
  users: {
    key: 'users',
    label: 'Staff & User Accounts',
    shortLabel: 'Staff & Users',
    icon: 'manage_accounts',
    description:
      'Create accounts for teachers, accountants, admins, students, or parents. Blank passwords trigger first-time self-setup on sign-in.',
    allowedRoles: ['school_admin'],
    templateFileName: 'skooldesk-users-template.csv',
    fields: [
      {
        key: 'name',
        label: 'Full Name',
        required: true,
        aliases: ['name', 'full name', 'staff name', 'teacher name', 'user name'],
      },
      {
        key: 'email',
        label: 'Email',
        required: true,
        aliases: ['email', 'school email', 'email address', 'username'],
      },
      {
        key: 'role',
        label: 'Role',
        required: true,
        aliases: ['role', 'account role', 'user type', 'type'],
      },
      {
        key: 'title',
        label: 'Designation / Title',
        required: false,
        aliases: ['title', 'designation', 'department', 'position'],
      },
      {
        key: 'assignedSections',
        label: 'Assigned Sections',
        required: false,
        aliases: ['assigned sections', 'sections', 'classes', 'class sections'],
      },
      {
        key: 'linkedStudentIds',
        label: 'Linked Student IDs',
        required: false,
        aliases: ['linked student ids', 'student ids', 'admission no', 'child id'],
      },
      {
        key: 'status',
        label: 'Status',
        required: false,
        aliases: ['status', 'account status'],
      },
    ],
    sampleRows: [
      ['Ms. Rukhsana Nabi', 'r.nabi@school.edu.in', 'faculty', 'Biology Teacher', '10b,11a', '', 'Active'],
      ['Mr. Tariq Ahmad', 'tariq.accounts@school.edu.in', 'finance', 'Accounts Officer', '', '', 'Active'],
      ['Mrs. Nusrat Mir', 'nusrat.mir@kashmirmail.in', 'parent', 'Parent', '', 'CV-2101', 'Active'],
    ],
  },
  invoices: {
    key: 'invoices',
    label: 'Opening Fee Balances',
    shortLabel: 'Fee Balances',
    icon: 'receipt_long',
    description:
      'Import custom per-student opening dues, arrears, or previously paid receipts. Rows automatically link to existing students by Admission ID or name.',
    allowedRoles: ['school_admin', 'admin', 'finance'],
    templateFileName: 'skooldesk-fees-template.csv',
    fields: [
      {
        key: 'studentId',
        label: 'Student / Admission ID',
        required: false,
        aliases: ['student id', 'admission no', 'admission number', 'adm no', 'id', 'scholar id'],
      },
      {
        key: 'studentName',
        label: 'Student Name',
        required: true,
        aliases: ['student name', 'name', 'scholar name', 'full name'],
      },
      {
        key: 'feeHead',
        label: 'Fee Head',
        required: false,
        aliases: ['fee head', 'particulars', 'description', 'fee type', 'head'],
      },
      {
        key: 'amount',
        label: 'Amount (INR)',
        required: true,
        aliases: ['amount', 'amount inr', 'fee amount', 'due amount', 'balance', 'total'],
      },
      {
        key: 'dueDate',
        label: 'Due Date',
        required: false,
        aliases: ['due date', 'deadline', 'date'],
      },
      {
        key: 'status',
        label: 'Status (Due/Overdue/Paid)',
        required: false,
        aliases: ['status', 'payment status'],
      },
      {
        key: 'invoiceCode',
        label: 'Invoice Code',
        required: false,
        aliases: ['invoice code', 'invoice no', 'challan no', 'bill no', 'ref code'],
      },
      {
        key: 'paymentMode',
        label: 'Payment Mode (if Paid)',
        required: false,
        aliases: ['payment mode', 'mode', 'method'],
      },
      {
        key: 'paymentRef',
        label: 'UTR / Reference',
        required: false,
        aliases: ['payment ref', 'utr', 'reference', 'utr / ref', 'receipt ref'],
      },
    ],
    sampleRows: [
      ['CV-2101', 'Aarav Bhat', 'Arrears · Academic Year 2025-26', '8500', 'Apr 15, 2026', 'Overdue', '#INV-9001', '', ''],
      ['CV-2102', 'Sana Wani', 'Annual Lab & Library Fee', '4200', 'Apr 20, 2026', 'Paid', '#INV-9002', 'Bank Transfer', 'UTR982104451'],
    ],
  },
  vendors: {
    key: 'vendors',
    group: 'accounting',
    apiBasePath: '/api/accounting/import/vendors',
    label: 'Vendors & Suppliers',
    shortLabel: 'Vendors',
    icon: 'storefront',
    description:
      'Import supplier master records with GSTIN, state code (for CGST/SGST vs IGST split), category, and contact details.',
    allowedRoles: ['school_admin', 'admin', 'finance'],
    templateFileName: 'skooldesk-vendors-template.csv',
    fields: [
      { key: 'name', label: 'Vendor Name', required: true, aliases: ['vendor name', 'supplier name', 'name', 'party name', 'vendor'] },
      { key: 'gstin', label: 'GSTIN', required: false, aliases: ['gstin', 'gst no', 'gst number', 'tax id'] },
      { key: 'stateCode', label: 'State Code (2 digits)', required: false, aliases: ['state code', 'state', 'pos'] },
      { key: 'category', label: 'Category', required: false, aliases: ['category', 'type', 'supplier type'] },
      { key: 'phone', label: 'Phone', required: false, aliases: ['phone', 'mobile', 'contact'] },
      { key: 'email', label: 'Email', required: false, aliases: ['email', 'email address'] },
    ],
    sampleRows: [
      ['Chinar Stationery Mart', '01AABCC1234F1Z5', '01', 'Books & Stationery', '+91 94190 40111', 'sales@chinarstationery.in'],
      ['Valley Fuel & Transport Co', '', '01', 'Diesel & Maintenance', '+91 94190 40222', 'billing@valleyfuel.in'],
    ],
  },
  accounts: {
    key: 'accounts',
    group: 'accounting',
    apiBasePath: '/api/accounting/import/accounts',
    label: 'Chart of Accounts',
    shortLabel: 'Ledger Accounts',
    icon: 'account_tree',
    description:
      'Import custom ledger accounts with opening balances, account groups, and default GST/SAC rules. System accounts are protected from overwrite.',
    allowedRoles: ['school_admin', 'admin', 'finance'],
    templateFileName: 'skooldesk-accounts-template.csv',
    fields: [
      { key: 'code', label: 'Account Code', required: true, aliases: ['code', 'account code', 'ledger code', 'ac code'] },
      { key: 'name', label: 'Account Name', required: true, aliases: ['name', 'account name', 'ledger name'] },
      { key: 'type', label: 'Type (Asset/Liability/Equity/Income/Expense)', required: true, aliases: ['type', 'account type', 'category'] },
      { key: 'group', label: 'Group / Sub-head', required: false, aliases: ['group', 'sub group', 'head', 'parent group'] },
      { key: 'openingBalance', label: 'Opening Balance (INR)', required: false, aliases: ['opening balance', 'opening', 'balance', 'amount'] },
      { key: 'defaultSac', label: 'Default SAC / HSN', required: false, aliases: ['sac', 'hsn', 'hsn sac', 'default sac'] },
      { key: 'defaultGstRate', label: 'Default GST %', required: false, aliases: ['gst rate', 'gst', 'default gst rate', 'tax rate'] },
      { key: 'taxExempt', label: 'Tax Exempt (Yes/No)', required: false, aliases: ['tax exempt', 'exempt'] },
    ],
    sampleRows: [
      ['4150', 'Hostel Boarding Fees', 'Income', 'Auxiliary Income', '0', '9992', '0', 'Yes'],
      ['5350', 'Winter Heating & Fuel', 'Expense', 'Campus Utilities', '25000', '9987', '18', 'No'],
    ],
  },
  payroll: {
    key: 'payroll',
    group: 'accounting',
    apiBasePath: '/api/accounting/import/payroll',
    label: 'Staff Salary Structures',
    shortLabel: 'Payroll Staff',
    icon: 'badge',
    description:
      'Import monthly salary structures for faculty and non-teaching staff with Basic, HRA, Allowances, PF/ESI applicability, PT, and TDS.',
    allowedRoles: ['school_admin', 'admin', 'finance'],
    templateFileName: 'skooldesk-payroll-template.csv',
    fields: [
      { key: 'employeeName', label: 'Employee Name', required: true, aliases: ['employee name', 'staff name', 'name', 'employee'] },
      { key: 'designation', label: 'Designation', required: false, aliases: ['designation', 'role', 'title', 'position'] },
      { key: 'basic', label: 'Basic Pay (INR)', required: true, aliases: ['basic', 'basic pay', 'basic salary'] },
      { key: 'hra', label: 'HRA (INR)', required: false, aliases: ['hra', 'house rent allowance'] },
      { key: 'allowances', label: 'Other Allowances (INR)', required: false, aliases: ['allowances', 'allowance', 'other allowances', 'da'] },
      { key: 'pfApplicable', label: 'PF Applicable (Yes/No)', required: false, aliases: ['pf applicable', 'pf', 'epf'] },
      { key: 'esiApplicable', label: 'ESI Applicable (Yes/No)', required: false, aliases: ['esi applicable', 'esi', 'esic'] },
      { key: 'ptMonthly', label: 'Monthly PT (INR)', required: false, aliases: ['pt', 'pt monthly', 'professional tax'] },
      { key: 'tdsMonthly', label: 'Monthly TDS (INR)', required: false, aliases: ['tds', 'tds monthly', 'income tax'] },
    ],
    sampleRows: [
      ['Mr. Bilal Ahmad', 'Senior Physics Teacher', '32000', '9600', '4400', 'Yes', 'No', '0', '1500'],
      ['Mr. Ghulam Rasool', 'Bus Driver', '14000', '2800', '1200', 'Yes', 'Yes', '0', '0'],
    ],
  },
  assets: {
    key: 'assets',
    group: 'accounting',
    apiBasePath: '/api/accounting/import/assets',
    label: 'Fixed Assets Register',
    shortLabel: 'Fixed Assets',
    icon: 'inventory_2',
    description:
      'Import school buses, lab equipment, furniture, and smart boards with purchase dates, cost, SLM/WDV method, and opening accumulated depreciation.',
    allowedRoles: ['school_admin', 'admin', 'finance'],
    templateFileName: 'skooldesk-assets-template.csv',
    fields: [
      { key: 'name', label: 'Asset Name', required: true, aliases: ['asset name', 'name', 'item', 'description'] },
      { key: 'category', label: 'Category', required: false, aliases: ['category', 'asset class', 'type'] },
      { key: 'accountCode', label: 'Ledger Account Code', required: false, aliases: ['account code', 'ledger code', 'code'] },
      { key: 'purchaseDate', label: 'Purchase Date (YYYY-MM-DD)', required: false, aliases: ['purchase date', 'date', 'acquired date', 'invoice date'] },
      { key: 'cost', label: 'Original Cost (INR)', required: true, aliases: ['cost', 'original cost', 'purchase cost', 'amount', 'value'] },
      { key: 'salvageValue', label: 'Salvage Value (INR)', required: false, aliases: ['salvage value', 'residual value', 'salvage'] },
      { key: 'usefulLifeYears', label: 'Useful Life (Years)', required: false, aliases: ['useful life', 'life years', 'years', 'life'] },
      { key: 'method', label: 'Method (SLM/WDV)', required: false, aliases: ['method', 'depreciation method'] },
      { key: 'wdvRatePct', label: 'WDV Rate %', required: false, aliases: ['wdv rate', 'rate pct', 'depreciation rate', 'wdv %'] },
      { key: 'accumulatedDepreciation', label: 'Opening Accum. Dep. (INR)', required: false, aliases: ['accumulated depreciation', 'accum dep', 'opening depreciation'] },
    ],
    sampleRows: [
      ['Smart Board Room 10-B', 'IT Equipment', '1510', '2025-04-10', '145000', '15000', '5', 'SLM', '20', '26000'],
      ['Tata Starbus JK-01-AB-2214', 'Vehicles', '1520', '2024-06-15', '1850000', '250000', '10', 'WDV', '15', '277500'],
    ],
  },
  buses: {
    key: 'buses',
    group: 'transport',
    apiBasePath: '/api/transport/import/buses',
    label: 'Fleet Buses & Routes',
    shortLabel: 'Buses & Routes',
    icon: 'directions_bus',
    description:
      'Import school buses, driver contacts, seating capacity, and route stops. Separate stops with semicolons (e.g. Lal Chowk @ 07:40 AM; Dalgate @ 07:55 AM).',
    allowedRoles: ['school_admin', 'admin'],
    templateFileName: 'skooldesk-buses-template.csv',
    fields: [
      { key: 'busCode', label: 'Bus Code', required: true, aliases: ['bus code', 'bus id', 'code', 'fleet no', 'bus no'] },
      { key: 'routeName', label: 'Route Name', required: true, aliases: ['route name', 'route', 'line'] },
      { key: 'regNo', label: 'Registration No', required: false, aliases: ['reg no', 'registration', 'registration no', 'vehicle no', 'plate'] },
      { key: 'driverName', label: 'Driver Name', required: true, aliases: ['driver name', 'driver'] },
      { key: 'driverPhone', label: 'Driver Phone', required: false, aliases: ['driver phone', 'phone', 'mobile', 'contact'] },
      { key: 'attendantName', label: 'Attendant / Conductor', required: false, aliases: ['attendant', 'attendant name', 'conductor', 'helper'] },
      { key: 'capacity', label: 'Capacity (Seats)', required: false, aliases: ['capacity', 'seats', 'seating capacity'] },
      { key: 'status', label: 'Status (parked/on_route/delayed)', required: false, aliases: ['status', 'bus status'] },
      { key: 'stops', label: 'Stops (Name @ Time; ...)', required: false, aliases: ['stops', 'route stops', 'pickup points', 'schedule'] },
    ],
    sampleRows: [
      [
        'BUS-05',
        '#05 Hazratbal Express',
        'JK-01-CD-4410',
        'Farooq Ahmad',
        '+91 94190 77801',
        'Bashir Dar',
        '40',
        'parked',
        'Hazratbal @ 07:35 AM; Nigeen @ 07:50 AM; Campus Main Gate @ 08:15 AM',
      ],
      [
        'BUS-06',
        '#06 Hyderpora Loop',
        'JK-01-CD-4422',
        'Showkat Ali',
        '+91 94190 77802',
        'Nazir Khan',
        '36',
        'parked',
        'Hyderpora @ 07:30 AM; Sanat Nagar @ 07:48 AM; Campus Main Gate @ 08:15 AM',
      ],
    ],
  },
  gradebook: {
    key: 'gradebook',
    group: 'academic',
    apiBasePath: '/api/import/gradebook',
    label: 'Gradebook Scores',
    shortLabel: 'Gradebook',
    icon: 'grading',
    description:
      'Bulk upload Term II Unit 4 Lab and Midterm marks (0–100) plus advisor remarks. Term averages and CBSE letter grades calculate automatically.',
    allowedRoles: ['school_admin', 'admin', 'faculty'],
    templateFileName: 'skooldesk-gradebook-template.csv',
    fields: [
      { key: 'studentId', label: 'Student / Admission ID', required: false, aliases: ['student id', 'admission no', 'adm no', 'roll no', 'id'] },
      { key: 'name', label: 'Student Name', required: true, aliases: ['student name', 'name', 'full name', 'scholar name'] },
      { key: 'section', label: 'Section (X-B / XI-A)', required: false, aliases: ['section', 'class', 'grade', 'class section'] },
      { key: 'unit4Lab', label: 'Unit 4 Lab (0-100)', required: false, aliases: ['unit 4 lab', 'unit4lab', 'lab', 'lab score', 'practical', 'internal'] },
      { key: 'midterm', label: 'Midterm (0-100)', required: false, aliases: ['midterm', 'mid term', 'exam', 'theory', 'term exam'] },
      { key: 'remark', label: 'Advisor Remark', required: false, aliases: ['remark', 'remarks', 'comment', 'teacher remark', 'feedback'] },
    ],
    sampleRows: [
      ['CV-2101', 'Aarav Bhat', 'X-B', '88', '92', 'Strong conceptual grasp in Physics lab.'],
      ['CV-2102', 'Sana Wani', 'XI-A', '95', '91', 'Consistent excellence across assessments.'],
    ],
  },
  timetable: {
    key: 'timetable',
    group: 'academic',
    apiBasePath: '/api/import/timetable',
    label: 'Master Timetable',
    shortLabel: 'Timetable',
    icon: 'calendar_month',
    description:
      'Bulk import weekday periods (Mon–Fri) with times, class/subject titles, room/teacher details, and optional badges (Regular/Sub/Cover/Cancelled).',
    allowedRoles: ['school_admin', 'admin'],
    templateFileName: 'skooldesk-timetable-template.csv',
    fields: [
      { key: 'day', label: 'Day (Mon–Fri)', required: true, aliases: ['day', 'weekday', 'day of week'] },
      { key: 'period', label: 'Period', required: true, aliases: ['period', 'slot', 'period name'] },
      { key: 'time', label: 'Time Range', required: false, aliases: ['time', 'timing', 'time slot', 'schedule time'] },
      { key: 'title', label: 'Class & Subject', required: true, aliases: ['title', 'subject', 'class', 'class subject', 'course'] },
      { key: 'detail', label: 'Room · Teacher', required: false, aliases: ['detail', 'room', 'teacher', 'room teacher', 'notes'] },
      { key: 'badge', label: 'Status Badge', required: false, aliases: ['badge', 'status', 'tag'] },
    ],
    sampleRows: [
      ['Mon', 'Period 1', '8:30 – 9:15', 'X-B Physics', 'Lab 2 · Mr. Bilal', ''],
      ['Mon', 'Period 2', '9:20 – 10:05', 'XI-A Mathematics', 'Room 208 · Ms. Saima', 'Sub'],
    ],
  },
};

export const CORE_IMPORT_KEYS = ['students', 'users', 'invoices'];
export const ACCOUNTING_IMPORT_KEYS = ['vendors', 'accounts', 'payroll', 'assets'];
export const TRANSPORT_IMPORT_KEYS = ['buses'];
export const ACADEMIC_IMPORT_KEYS = ['gradebook', 'timetable'];

export function normalizeHeaderName(raw) {
  return String(raw || '')
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/[()]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function autoMapHeaders(schema, headers) {
  const mapping = {};
  const used = new Set();
  for (const field of schema.fields) {
    const candidates = [field.key, field.label, ...(field.aliases || [])].map(normalizeHeaderName);
    let matched = headers.find(
      (h) => !used.has(h) && candidates.includes(normalizeHeaderName(h))
    );
    if (!matched) {
      matched = headers.find((h) => {
        if (used.has(h)) return false;
        const nh = normalizeHeaderName(h);
        return candidates.some((c) => c.length >= 4 && (nh.includes(c) || c.includes(nh)));
      });
    }
    if (matched) {
      mapping[field.key] = matched;
      used.add(matched);
    } else {
      mapping[field.key] = '';
    }
  }
  return mapping;
}
