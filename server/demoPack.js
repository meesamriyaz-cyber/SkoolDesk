function sanitizeCode(rawCode, fallbackName = 'SC') {
  const cleaned = String(rawCode || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4);
  if (cleaned.length >= 2) return cleaned;
  const fromName = String(fallbackName || '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  return fromName.length >= 2 ? fromName : 'TR';
}

function getDomainSlug(schoolId) {
  const slug = String(schoolId || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 18);
  return slug || 'trialcampus';
}

function shortHash(value) {
  const str = String(value || '');
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36).padStart(4, '0').slice(-4);
}

/**
 * Generates a realistic, tenant-scoped Kashmir Valley sample dataset for any Trial school.
 * Preserves existing staff accounts and never embeds plaintext/hardcoded passwords.
 */
export function buildTrialDemoPack(school, existingUsers = []) {
  const schoolId = school.id;
  const code = sanitizeCode(school.code, school.name);
  const codeLower = code.toLowerCase();
  const hashTag = shortHash(schoolId);
  const tenantTag = `${codeLower}${hashTag}`;
  const studentPrefix = `${code}${hashTag.slice(0, 2).toUpperCase()}`;
  const domainSlug = getDomainSlug(schoolId);
  const schoolName = school.name || 'Trial Campus';
  const district = school.district || 'Srinagar';
  const board = String(school.board || 'CBSE').toUpperCase();
  const isJkbose = board.includes('JKBOSE');
  const subjectPrefix = isJkbose ? 'JKB' : 'CBSE';

  const nonDemoUsers = existingUsers.filter((u) => !String(u.id || '').startsWith('demo-u-'));
  const existingEmails = new Set(
    nonDemoUsers
      .map((u) => String(u.email || '').trim().toLowerCase())
      .filter(Boolean)
  );
  const existingIds = new Set(
    nonDemoUsers.map((u) => String(u.id || '').trim()).filter(Boolean)
  );

  const staffByRole = (role) => nonDemoUsers.find((u) => u.role === role) || null;

  const schoolAdminUser = staffByRole('school_admin');
  const principalUser = staffByRole('admin');
  const facultyUser = staffByRole('faculty');
  const financeUser = staffByRole('finance');

  const schoolAdminId = schoolAdminUser?.id || `u-${tenantTag}-school-admin`;
  const principalId = principalUser?.id || `u-${tenantTag}-principal`;
  const principalName = principalUser?.name || school.principalName || 'Principal Desk';
  const facultyId = facultyUser?.id || `u-${tenantTag}-faculty`;
  const facultyName = facultyUser?.name || school.facultyName || 'Ms. Mehvish Jan';
  const financeId = financeUser?.id || `u-${tenantTag}-finance`;
  const financeName = financeUser?.name || school.financeName || 'Accounts Office';
  const schoolAdminName = schoolAdminUser?.name || school.schoolAdminName || 'School Admin Desk';

  const s1Id = `${studentPrefix}-1042`;
  const s2Id = `${studentPrefix}-1189`;
  const s3Id = `${studentPrefix}-1190`;
  const s4Id = `${studentPrefix}-1204`;

  const candidateDemoUsers = [
    {
      schoolId,
      id: `demo-u-${tenantTag}-faculty-2`,
      email: `s.wani.${tenantTag}@${domainSlug}.edu.in`,
      name: 'Mr. Shabir Wani',
      role: 'faculty',
      title: 'Mathematics & Class XI-A Advisor',
      passwordHash: '',
      linkedStudentIds: [],
      assignedSections: ['11a'],
      status: 'Active',
    },
    {
      schoolId,
      id: `demo-u-${tenantTag}-s-1042`,
      email: `ayaan.mir.${tenantTag}@${domainSlug}.edu.in`,
      name: 'Ayaan Mir',
      role: 'student',
      title: `Student · Class X-B · ${s1Id}`,
      passwordHash: '',
      linkedStudentIds: [s1Id],
      assignedSections: [],
      status: 'Active',
    },
    {
      schoolId,
      id: `demo-u-${tenantTag}-s-1189`,
      email: `zoya.dar.${tenantTag}@${domainSlug}.edu.in`,
      name: 'Zoya Dar',
      role: 'student',
      title: `Student · Class XI-A · ${s2Id}`,
      passwordHash: '',
      linkedStudentIds: [s2Id],
      assignedSections: [],
      status: 'Active',
    },
    {
      schoolId,
      id: `demo-u-${tenantTag}-s-1190`,
      email: `rehan.rather.${tenantTag}@${domainSlug}.edu.in`,
      name: 'Rehan Rather',
      role: 'student',
      title: `Student · Class X-B · ${s3Id}`,
      passwordHash: '',
      linkedStudentIds: [s3Id],
      assignedSections: [],
      status: 'Active',
    },
    {
      schoolId,
      id: `demo-u-${tenantTag}-s-1204`,
      email: `hadiya.lone.${tenantTag}@${domainSlug}.edu.in`,
      name: 'Hadiya Lone',
      role: 'student',
      title: `Student · Class X-B · ${s4Id}`,
      passwordHash: '',
      linkedStudentIds: [s4Id],
      assignedSections: [],
      status: 'Active',
    },
    {
      schoolId,
      id: `demo-u-${tenantTag}-p-1042`,
      email: `nusrat.mir.${tenantTag}@kashmirmail.in`,
      name: 'Mrs. Nusrat Mir',
      role: 'parent',
      title: 'Parent of Ayaan Mir',
      passwordHash: '',
      linkedStudentIds: [s1Id],
      assignedSections: [],
      status: 'Active',
    },
    {
      schoolId,
      id: `demo-u-${tenantTag}-p-1189`,
      email: `altaf.dar.${tenantTag}@kashmirmail.in`,
      name: 'Dr. Altaf Hussain Dar',
      role: 'parent',
      title: 'Parent of Zoya Dar',
      passwordHash: '',
      linkedStudentIds: [s2Id],
      assignedSections: [],
      status: 'Active',
    },
    {
      schoolId,
      id: `demo-u-${tenantTag}-p-1190`,
      email: `showkat.rather.${tenantTag}@kashmirmail.in`,
      name: 'Mr. Showkat Ali Rather',
      role: 'parent',
      title: 'Parent of Rehan Rather',
      passwordHash: '',
      linkedStudentIds: [s3Id],
      assignedSections: [],
      status: 'Active',
    },
  ];

  const demoUsers = candidateDemoUsers.filter(
    (u) => !existingEmails.has(u.email) && !existingIds.has(u.id)
  );
  const faculty2User =
    demoUsers.find((u) => u.id === `demo-u-${tenantTag}-faculty-2`) || facultyUser;
  const student1User = demoUsers.find((u) => u.id === `demo-u-${tenantTag}-s-1042`) || null;
  const parent1User = demoUsers.find((u) => u.id === `demo-u-${tenantTag}-p-1042`) || null;
  const parent3User = demoUsers.find((u) => u.id === `demo-u-${tenantTag}-p-1190`) || null;

  const triageItems = [
    {
      schoolId,
      id: `tr-${tenantTag}-10b`,
      section: `Class X-B · ${facultyName}`,
      teacher: facultyName,
      campusLabel: `Bio Lab 204 · 28/30`,
      checkedIn: '28/30',
      nudged: false,
    },
    {
      schoolId,
      id: `tr-${tenantTag}-11a`,
      section: `Class XI-A · ${faculty2User?.name || 'Mr. Shabir Wani'}`,
      teacher: faculty2User?.name || 'Mr. Shabir Wani',
      campusLabel: `Room 301 · 26/29`,
      checkedIn: '26/29',
      nudged: false,
    },
  ];

  const students = [
    {
      schoolId,
      id: s1Id,
      initials: 'AM',
      name: 'Ayaan Mir',
      grade: 'X-B',
      campusName: schoolName,
      advisor: facultyName,
      statusToday: 'Present',
      statusBadgeText: 'Present',
      termAttendance: '97.4%',
      gpa: isJkbose ? '94.0%' : '9.4 CGPA',
      busRoute: '#04 Lal Chowk',
      feeStatus: 'Paid',
      guardianSummary: 'Mrs. Nusrat Mir · +91 94190 48210',
      careNote: `Bus Route #04 (Lal Chowk) · No medical alerts`,
      clinicStatus: 'Cleared',
      allergies: 'None reported',
      afternoonBus: 'Route #04 · 3:35 PM',
      guardians: [
        { name: 'Mrs. Nusrat Mir', relation: 'Mother · Primary pickup', phone: '+91 94190 48210' },
        { name: 'Mr. Mushtaq Ahmad Mir', relation: 'Father · Emergency contact', phone: '+91 94190 48214' },
      ],
      courses: [
        {
          course: `Science & Biology · ${subjectPrefix}-086`,
          code: `${subjectPrefix}-086`,
          teacher: facultyName,
          room: 'Bio Lab 204',
          period: 'Period 1',
          score: 96,
          letter: 'A1',
          remark: 'Excellent practical work on plant physiology',
        },
        {
          course: `Mathematics Standard · ${subjectPrefix}-041`,
          code: `${subjectPrefix}-041`,
          teacher: faculty2User?.name || 'Mr. Shabir Wani',
          room: 'Room 302',
          period: 'Period 2',
          score: 91,
          letter: 'A1',
          remark: 'Consistent accuracy in trigonometry & quadratics',
        },
        {
          course: 'Urdu & Kashmiri Literature · KSH-102',
          code: 'KSH-102',
          teacher: 'Prof. Ghulam Nabi',
          room: 'Room 118',
          period: 'Period 3',
          score: 94,
          letter: 'A1',
          remark: 'Thoughtful recitation of Lal Ded & Habba Khatoon verse',
        },
      ],
      examRecords: [
        {
          id: `ex-${tenantTag}-1042-ut1`,
          term: 'Term I',
          examName: 'Unit Test 1',
          subject: 'Science & Biology',
          marksObtained: 47,
          maxMarks: 50,
          grade: 'A1',
          remark: 'Strong diagram labeling',
          recordedAt: '2026-09-18',
        },
        {
          id: `ex-${tenantTag}-1042-hy`,
          term: 'Term I',
          examName: 'Half-Yearly',
          subject: 'Mathematics Standard',
          marksObtained: 91,
          maxMarks: 100,
          grade: 'A1',
          remark: 'Clear step-wise proofs',
          recordedAt: '2026-10-22',
        },
      ],
      attendanceHistory: [
        { date: `Wed, Dec 17 · ${district} Gate`, gate: 'Bus #04', detail: 'Checked in at 8:14 AM via Lal Chowk Bus #04', status: 'Present' },
        { date: `Tue, Dec 16 · ${district} Gate`, gate: 'Bus #04', detail: 'Checked in at 8:11 AM via Lal Chowk Bus #04', status: 'Present' },
        { date: 'Fri, Dec 12 · Gate B', gate: 'Gate B', detail: 'Arrived 8:38 AM · Morning fog delay (Parent drop)', status: 'Late' },
      ],
      advisorNotes: [],
    },
    {
      schoolId,
      id: s2Id,
      initials: 'ZD',
      name: 'Zoya Dar',
      grade: 'XI-A',
      campusName: schoolName,
      advisor: faculty2User?.name || 'Mr. Shabir Wani',
      statusToday: 'Late',
      statusBadgeText: 'Late 8:38 AM',
      termAttendance: '91.2%',
      gpa: isJkbose ? '87.5%' : '8.8 CGPA',
      busRoute: 'Parent Drop',
      feeStatus: '₹18,500 due',
      guardianSummary: 'Dr. Altaf Hussain Dar · +91 99065 22419',
      careNote: 'Parent drop-off (Sonwar) · Girls Badminton Team',
      clinicStatus: 'Cleared',
      allergies: 'None reported',
      afternoonBus: 'Parent pickup · 4:00 PM',
      guardians: [
        { name: 'Dr. Altaf Hussain Dar', relation: 'Father · Primary pickup', phone: '+91 99065 22419' },
        { name: 'Mrs. Shahnaz Dar', relation: 'Mother · Emergency contact', phone: '+91 99065 22425' },
      ],
      courses: [
        {
          course: `Biology (XI) · ${subjectPrefix}-044`,
          code: `${subjectPrefix}-044`,
          teacher: facultyName,
          room: 'Bio Lab 204',
          period: 'Period 1',
          score: 84,
          letter: 'A2',
          remark: 'Consistent botany lab participation',
        },
        {
          course: `Mathematics Core · ${subjectPrefix}-041`,
          code: `${subjectPrefix}-041`,
          teacher: faculty2User?.name || 'Mr. Shabir Wani',
          room: 'Room 301',
          period: 'Period 2',
          score: 89,
          letter: 'A2',
          remark: 'Strong progress in calculus fundamentals',
        },
      ],
      examRecords: [
        {
          id: `ex-${tenantTag}-1189-ut1`,
          term: 'Term I',
          examName: 'Unit Test 1',
          subject: 'Mathematics Core',
          marksObtained: 44,
          maxMarks: 50,
          grade: 'A2',
          remark: 'Good grasp of limits',
          recordedAt: '2026-09-19',
        },
      ],
      attendanceHistory: [
        { date: 'Wed, Dec 17 · Gate B', gate: 'Gate B', detail: 'Arrived 8:38 AM · Morning frost delay', status: 'Late' },
        { date: 'Tue, Dec 16 · Gate B', gate: 'Gate B', detail: 'Checked in at 8:18 AM', status: 'Present' },
      ],
      advisorNotes: [],
    },
    {
      schoolId,
      id: s3Id,
      initials: 'RR',
      name: 'Rehan Rather',
      grade: 'X-B',
      campusName: schoolName,
      advisor: facultyName,
      statusToday: 'Present',
      statusBadgeText: 'Present',
      termAttendance: '93.5%',
      gpa: isJkbose ? '80.0%' : '8.1 CGPA',
      busRoute: '#06 Karan Nagar',
      feeStatus: 'Due',
      guardianSummary: 'Mr. Showkat Ali Rather · +91 94190 61820',
      careNote: 'Bus Route #06 (Karan Nagar) · Robotics Club',
      clinicStatus: 'Cleared',
      allergies: 'None reported',
      afternoonBus: 'Route #06 · 3:40 PM',
      guardians: [
        { name: 'Mr. Showkat Ali Rather', relation: 'Father · Primary pickup', phone: '+91 94190 61820' },
      ],
      courses: [
        {
          course: `Science & Biology · ${subjectPrefix}-086`,
          code: `${subjectPrefix}-086`,
          teacher: facultyName,
          room: 'Bio Lab 204',
          period: 'Period 1',
          score: 79,
          letter: 'B1',
          remark: 'Review Unit 4 practical rubric before pre-boards',
        },
      ],
      examRecords: [],
      attendanceHistory: [
        { date: `Wed, Dec 17 · ${district} Gate`, gate: 'Bus #06', detail: 'Checked in at 8:16 AM via Karan Nagar Bus #06', status: 'Present' },
      ],
      advisorNotes: [],
    },
    {
      schoolId,
      id: s4Id,
      initials: 'HL',
      name: 'Hadiya Lone',
      grade: 'X-B',
      campusName: schoolName,
      advisor: facultyName,
      statusToday: 'Present',
      statusBadgeText: 'Present',
      termAttendance: '96.1%',
      gpa: isJkbose ? '92.0%' : '9.2 CGPA',
      busRoute: '#09 Hazratbal',
      feeStatus: 'Paid',
      guardianSummary: 'Mr. Irshad Ahmad Lone · +91 94194 77301',
      careNote: 'MI Room Allergy Action Plan verified (Walnut/Peanut)',
      clinicStatus: 'Cleared',
      allergies: 'Walnut & peanut',
      afternoonBus: 'Route #09 · 3:45 PM',
      guardians: [
        { name: 'Mr. Irshad Ahmad Lone', relation: 'Father · Primary pickup', phone: '+91 94194 77301' },
      ],
      courses: [
        {
          course: `Science & Biology · ${subjectPrefix}-086`,
          code: `${subjectPrefix}-086`,
          teacher: facultyName,
          room: 'Bio Lab 204',
          period: 'Period 1',
          score: 93,
          letter: 'A1',
          remark: 'Consistent honours standard in lab work',
        },
      ],
      examRecords: [],
      attendanceHistory: [
        { date: `Wed, Dec 17 · ${district} Gate`, gate: 'Bus #09', detail: 'Checked in at 8:08 AM via Hazratbal Bus #09', status: 'Present' },
      ],
      advisorNotes: [],
    },
  ];

  const rollStudents = [
    { schoolId, id: `${tenantTag}-r1`, initials: 'AM', name: 'Ayaan Mir', code: `${s1Id} · Bus #04 Lal Chowk · 8:14 AM`, gateDetail: '8:14 AM', status: 'present' },
    { schoolId, id: `${tenantTag}-r2`, initials: 'ZD', name: 'Zoya Dar', code: `${s2Id} · Gate B · 8:36 AM`, gateDetail: '8:36 AM', status: 'late' },
    { schoolId, id: `${tenantTag}-r3`, initials: 'RR', name: 'Rehan Rather', code: `${s3Id} · Bus #06 Karan Nagar · 8:16 AM`, gateDetail: '8:16 AM', status: 'present' },
    { schoolId, id: `${tenantTag}-r4`, initials: 'HL', name: 'Hadiya Lone', code: `${s4Id} · Bus #09 Hazratbal · 8:08 AM`, gateDetail: '8:08 AM', status: 'present' },
    { schoolId, id: `${tenantTag}-r5`, initials: 'SW', name: 'Sanaullah Wani', code: `${code}-1211 · Main Gate · 8:12 AM`, gateDetail: '8:12 AM', status: 'present' },
    { schoolId, id: `${tenantTag}-r6`, initials: 'FB', name: 'Fatima Bhat', code: `${code}-1224 · Parent excused`, gateDetail: 'Excused', status: 'absent' },
  ];

  const gradebookEntries = [
    { schoolId, section: '10b', studentId: s1Id, name: 'Ayaan Mir', code: s1Id, unit4Lab: 98, midterm: 94, termAvg: 96, letter: 'A1', remark: 'Strong plant physiology practical record' },
    { schoolId, section: '10b', studentId: s3Id, name: 'Rehan Rather', code: s3Id, unit4Lab: 76, midterm: 81, termAvg: 79, letter: 'B1', remark: 'Review Unit 4 practical rubric' },
    { schoolId, section: '10b', studentId: s4Id, name: 'Hadiya Lone', code: s4Id, unit4Lab: 95, midterm: 91, termAvg: 93, letter: 'A1', remark: 'Clear experimental write-ups' },
    { schoolId, section: '11a', studentId: s2Id, name: 'Zoya Dar', code: s2Id, unit4Lab: 88, midterm: 90, termAvg: 89, letter: 'A2', remark: 'Strong genetics lab modeling' },
    { schoolId, section: '11a', studentId: s1Id, name: 'Ayaan Mir', code: s1Id, unit4Lab: 94, midterm: 96, termAvg: 95, letter: 'A1', remark: 'Insightful peer lab leadership' },
  ];

  const invoices = [
    {
      schoolId,
      id: `inv-${tenantTag}-2041`,
      studentId: s2Id,
      studentName: 'Zoya Dar',
      invoiceCode: '#INV-2041',
      campusName: schoolName,
      feeHead: 'Term II Tuition & Lab Fee',
      dueDate: 'Dec 12, 2026',
      amount: 18500,
      status: 'Overdue',
      paymentMode: '',
      paymentRef: '',
      receiptNo: '',
      reminded: false,
    },
    {
      schoolId,
      id: `inv-${tenantTag}-1988`,
      studentId: s1Id,
      studentName: 'Ayaan Mir',
      invoiceCode: '#INV-1988',
      campusName: schoolName,
      feeHead: 'Term II Tuition & Bus Route #04',
      dueDate: 'Dec 05, 2026',
      amount: 21000,
      status: 'Paid',
      paidDate: 'Dec 02',
      paymentMode: 'UPI',
      paymentRef: `UPI${code}1988201`,
      receiptNo: `RCP-${code}-1988`,
      reminded: false,
    },
    {
      schoolId,
      id: `inv-${tenantTag}-2075`,
      studentId: s3Id,
      studentName: 'Rehan Rather',
      invoiceCode: '#INV-2075',
      campusName: schoolName,
      feeHead: 'Term II Tuition & Bus Route #06',
      dueDate: 'Dec 18, 2026',
      amount: 16200,
      status: 'Due',
      paymentMode: '',
      paymentRef: '',
      receiptNo: '',
      reminded: false,
    },
    {
      schoolId,
      id: `inv-${tenantTag}-2088`,
      studentId: s1Id,
      studentName: 'Ayaan Mir',
      invoiceCode: '#INV-2088',
      campusName: schoolName,
      feeHead: 'Winter Heating & Practical Kit',
      dueDate: 'Dec 22, 2026',
      amount: 3200,
      status: 'Due',
      paymentMode: '',
      paymentRef: '',
      receiptNo: '',
      reminded: false,
    },
  ];

  const assignments = [
    {
      schoolId,
      id: `asg-${tenantTag}-bio-10b`,
      section: '10b',
      subject: `Biology · ${subjectPrefix}-086`,
      title: 'Plant Physiology Stomata Lab Sheet',
      instructions:
        'Summarize your microscope observations of leaf epidermis stomata and answer Unit 4 exercise questions 1–4.',
      dueDate: 'Dec 19, 2026',
      maxMarks: 20,
      createdById: facultyId,
      createdByName: facultyName,
      submissions: [
        {
          studentId: s1Id,
          studentName: 'Ayaan Mir',
          text: 'Completed stomata diagram observations (density ~240/mm² on lower epidermis) and answered Q1–Q4 in full.',
          submittedAt: 'Dec 17 · 6:40 PM',
          status: 'Submitted',
          marks: null,
          feedback: '',
        },
        {
          studentId: s3Id,
          studentName: 'Rehan Rather',
          text: 'Submitted draft observations on transpiration rate and guard cell turgidity.',
          submittedAt: 'Dec 17 · 7:15 PM',
          status: 'Graded',
          marks: 17,
          feedback: 'Good effort Rehan — label guard cells clearly before final practical viva.',
        },
      ],
    },
    {
      schoolId,
      id: `asg-${tenantTag}-math-10b`,
      section: '10b',
      subject: `Mathematics · ${subjectPrefix}-041`,
      title: 'Quadratic Equations Word Problems',
      instructions:
        'Solve Exercise 4.3 problems 6 to 10 showing complete discriminant steps. Due before morning assembly.',
      dueDate: 'Dec 21, 2026',
      maxMarks: 25,
      createdById: facultyId,
      createdByName: facultyName,
      submissions: [],
    },
    {
      schoolId,
      id: `asg-${tenantTag}-math-11a`,
      section: '11a',
      subject: `Mathematics Core · ${subjectPrefix}-041`,
      title: 'Limits & Derivatives Practice Set',
      instructions:
        'Complete first-principles differentiation for sin(x), cos(x), and algebraic quotients from Chapter 13.',
      dueDate: 'Dec 20, 2026',
      maxMarks: 20,
      createdById: faculty2User?.id || facultyId,
      createdByName: faculty2User?.name || facultyName,
      submissions: [
        {
          studentId: s2Id,
          studentName: 'Zoya Dar',
          text: 'Solved all 8 derivative proofs using first principles and verified graphically.',
          submittedAt: 'Dec 16 · 8:05 PM',
          status: 'Graded',
          marks: 18,
          feedback: 'Clean derivation steps. Watch sign changes on question 7.',
        },
      ],
    },
  ];

  const leaveRequests = [
    {
      schoolId,
      id: `lv-${tenantTag}-101`,
      type: 'student',
      applicantId: parent1User?.id || principalId,
      applicantName: 'Ayaan Mir',
      studentId: s1Id,
      section: '10b',
      category: 'Early Pickup',
      dateRange: 'Dec 19 · 1:45 PM',
      reason: `Family dental appointment near ${district}; mother Mrs. Nusrat Mir will collect from Gate B.`,
      status: 'Pending',
      reviewedBy: '',
      decisionNote: '',
      createdLabel: 'Today · 8:20 AM',
    },
    {
      schoolId,
      id: `lv-${tenantTag}-102`,
      type: 'staff',
      applicantId: facultyId,
      applicantName: facultyName,
      studentId: '',
      section: '10b',
      category: 'Duty Leave',
      dateRange: 'Dec 22, 2026',
      reason: `Attending ${board} Regional Science Practical Workshop at Srinagar Cluster Office.`,
      status: 'Pending',
      reviewedBy: '',
      decisionNote: '',
      createdLabel: 'Yesterday',
    },
    {
      schoolId,
      id: `lv-${tenantTag}-103`,
      type: 'student',
      applicantId: parent3User?.id || principalId,
      applicantName: 'Rehan Rather',
      studentId: s3Id,
      section: '10b',
      category: 'Sick Leave',
      dateRange: 'Dec 12, 2026',
      reason: 'Seasonal cold and fever; rest advised by family physician.',
      status: 'Approved',
      reviewedBy: facultyName,
      decisionNote: 'Excused — practical notes shared on portal.',
      createdLabel: 'Dec 12',
    },
  ];

  const notices = [
    {
      schoolId,
      id: `nt-${tenantTag}-1`,
      title: 'Winter Morning Timings & Heated Assembly',
      body: 'Effective Monday, morning roll call moves to 8:45 AM with buses departing stops 15 minutes later. Students may wear navy thermal jackets and warm footwear.',
      audience: 'all',
      section: 'all',
      priority: 'Holiday',
      authorId: principalId,
      authorName: principalName,
      authorRole: 'admin',
      dateLabel: 'Dec 18',
    },
    {
      schoolId,
      id: `nt-${tenantTag}-2`,
      title: 'Class X-B Pre-Board Bio Practical Viva',
      body: `Bring completed Plant Physiology lab records signed by ${facultyName} on Saturday at 10:00 AM in Bio Lab 204.`,
      audience: 'students',
      section: '10b',
      priority: 'Urgent',
      authorId: facultyId,
      authorName: facultyName,
      authorRole: 'faculty',
      dateLabel: 'Dec 17',
    },
    {
      schoolId,
      id: `nt-${tenantTag}-3`,
      title: 'Snowfall Contingency & Bus Alert Protocol',
      body: 'All homeroom teachers should confirm parent contact numbers before Friday dismissal. Route delays are broadcast on the Parent Portal by 7:15 AM.',
      audience: 'staff',
      section: 'all',
      priority: 'Normal',
      authorId: schoolAdminId,
      authorName: schoolAdminName,
      authorRole: 'school_admin',
      dateLabel: 'Dec 16',
    },
    {
      schoolId,
      id: `nt-${tenantTag}-4`,
      title: 'Term II Fee Challan & PTM Schedule',
      body: 'Parents with pending Term II challans can transfer via UPI and submit the 12-digit UTR number in the portal for receipt generation. PTM runs Dec 20, 10 AM – 1 PM.',
      audience: 'parents',
      section: 'all',
      priority: 'Normal',
      authorId: financeId,
      authorName: financeName,
      authorRole: 'finance',
      dateLabel: 'Dec 15',
    },
  ];

  const careItems = [
    {
      schoolId,
      id: `care-${tenantTag}-1`,
      category: 'Bus',
      title: 'Bus Fleet Route #04 (Lal Chowk) & #06 (Karan Nagar)',
      subtitle: '6/6 winter-ready buses arrived within 2 min window',
      campusName: schoolName,
      timestamp: '8:02 AM',
      status: 'On Schedule',
    },
    {
      schoolId,
      id: `care-${tenantTag}-2`,
      category: 'Note',
      title: `${facultyName} · Bio Lab Note Shared`,
      subtitle: 'Commended Ayaan Mir on plant physiology practical',
      campusName: schoolName,
      timestamp: '8:29 AM',
      status: 'Verified',
    },
    {
      schoolId,
      id: `care-${tenantTag}-3`,
      category: 'Gate',
      title: 'Digital Gate Release #482-910',
      subtitle: 'Afternoon release pass active for Ayaan Mir until 4:30 PM',
      campusName: schoolName,
      timestamp: '8:35 AM',
      status: 'Open',
    },
  ];

  const staffGroupParticipants = Array.from(
    new Set(
      [schoolAdminId, principalId, facultyId, faculty2User?.id, financeId].filter(Boolean)
    )
  );

  const conversations = [
    {
      schoolId,
      id: `conv-${tenantTag}-staff`,
      type: 'group',
      title: 'Leadership & Faculty Coordination',
      participantIds: staffGroupParticipants,
      lastMessageText: 'Morning roll cutoff stays 8:30 AM tomorrow due to frost.',
      lastMessageAt: '2026-12-18T08:15:00.000Z',
      lastSenderName: principalName,
    },
  ];

  const messages = [
    {
      schoolId,
      id: `msg-${tenantTag}-1`,
      conversationId: `conv-${tenantTag}-staff`,
      clientMsgId: `seed-${tenantTag}-1`,
      senderId: principalId,
      senderName: principalName,
      senderRole: 'admin',
      body: 'Morning roll cutoff stays 8:30 AM tomorrow due to frost. Please log bus delays under Care Desk.',
      createdAtIso: '2026-12-18T08:15:00.000Z',
      readBy: [principalId, schoolAdminId].filter(Boolean),
    },
  ];

  if (parent1User) {
    conversations.push({
      schoolId,
      id: `conv-${tenantTag}-parent-faculty`,
      type: 'direct',
      title: '',
      participantIds: [parent1User.id, facultyId],
      lastMessageText: 'Ayaan has completed his Plant Physiology diagram lab book.',
      lastMessageAt: '2026-12-18T09:10:00.000Z',
      lastSenderName: parent1User.name,
    });
    messages.push(
      {
        schoolId,
        id: `msg-${tenantTag}-2`,
        conversationId: `conv-${tenantTag}-parent-faculty`,
        clientMsgId: `seed-${tenantTag}-2`,
        senderId: facultyId,
        senderName: facultyName,
        senderRole: 'faculty',
        body: 'Assalam-o-Alaikum Mrs. Mir, just a quick reminder that Ayaan’s Biology practical viva is this Saturday at 10 AM.',
        createdAtIso: '2026-12-18T08:50:00.000Z',
        readBy: [facultyId, parent1User.id],
      },
      {
        schoolId,
        id: `msg-${tenantTag}-3`,
        conversationId: `conv-${tenantTag}-parent-faculty`,
        clientMsgId: `seed-${tenantTag}-3`,
        senderId: parent1User.id,
        senderName: parent1User.name,
        senderRole: 'parent',
        body: 'Walaikum Assalam, thank you! Ayaan has completed his Plant Physiology diagram lab book.',
        createdAtIso: '2026-12-18T09:10:00.000Z',
        readBy: [parent1User.id],
      }
    );
  }

  if (student1User) {
    conversations.push({
      schoolId,
      id: `conv-${tenantTag}-student-faculty`,
      type: 'direct',
      title: '',
      participantIds: [student1User.id, facultyId],
      lastMessageText: 'Should we label xylem and phloem cross-sections in pencil?',
      lastMessageAt: '2026-12-18T09:45:00.000Z',
      lastSenderName: student1User.name,
    });
    messages.push({
      schoolId,
      id: `msg-${tenantTag}-4`,
      conversationId: `conv-${tenantTag}-student-faculty`,
      clientMsgId: `seed-${tenantTag}-4`,
      senderId: student1User.id,
      senderName: student1User.name,
      senderRole: 'student',
      body: 'Should we label xylem and phloem cross-sections in pencil?',
      createdAtIso: '2026-12-18T09:45:00.000Z',
      readBy: [student1User.id],
    });
  }

  const schoolPatch = {
    baselineStudentCount: 486,
    baselineCheckedInCount: 454,
    attendanceDelta: '+0.6% vs Tue',
    baselineFeesCollected: 312000,
    feesTargetAmount: Math.max(380000, Number(school.feesTargetAmount) || 0),
    busFleetCount: Math.max(6, Number(school.busFleetCount) || 0),
    scholarshipsAmount: 54000,
    scholarshipsFamilies: 9,
    rollSectionLabel: 'Class X-B',
    rollTeacherRoom: `${facultyName} · Period 1 · Bio Lab 204`,
    rollClassSize: 30,
    rollSubmitted: false,
    rollSubmittedAt: '',
    rollSubmissions: {},
    timetable: null,
    publishedSections: { '10b': true, '11a': false },
    parentLabFeePaid: false,
    parentSlipSigned: false,
  };

  return {
    schoolPatch,
    demoUsers,
    triageItems,
    students,
    rollStudents,
    gradebookEntries,
    invoices,
    assignments,
    leaveRequests,
    notices,
    careItems,
    conversations,
    messages,
    counts: {
      demoUsers: demoUsers.length,
      students: students.length,
      invoices: invoices.length,
      gradebookEntries: gradebookEntries.length,
      assignments: assignments.length,
      leaveRequests: leaveRequests.length,
      notices: notices.length,
      careItems: careItems.length,
      conversations: conversations.length,
    },
  };
}
