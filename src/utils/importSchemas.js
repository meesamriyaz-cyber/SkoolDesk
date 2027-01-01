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
};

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
