import React, { useMemo, useState } from 'react';
import { SchoolLogo } from './SchoolLogo';

const DOC_TYPES = [
  { id: 'tc', label: 'Transfer Cert (TC)', icon: 'assignment_return', adminOnly: true },
  { id: 'bonafide', label: 'Bonafide Cert', icon: 'verified', adminOnly: false },
  { id: 'idcard', label: 'ID Card', icon: 'badge', adminOnly: false },
  { id: 'admit', label: 'Admit Card', icon: 'confirmation_number', adminOnly: false },
];

function formatIssueDate() {
  return new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function makeSerialNo(prefix, schoolCode, studentId) {
  const yr = new Date().getFullYear();
  const tail = String(studentId || '000').replace(/[^A-Za-z0-9]/g, '').slice(-4).toUpperCase() || '0001';
  return `${prefix}/${(schoolCode || 'SC').toUpperCase()}/${yr}/${tail}`;
}

export function OfficialDocumentsModal({
  open,
  onClose,
  school,
  student = null,
  batchStudents = null,
  initialDoc = 'bonafide',
  role = 'student',
}) {
  const isAdmin = role === 'school_admin' || role === 'admin';
  const isBatchMode = Array.isArray(batchStudents) && batchStudents.length > 0 && !student;

  const availableTabs = useMemo(() => {
    if (isBatchMode) {
      return DOC_TYPES.filter((t) => t.id === 'idcard' || t.id === 'admit');
    }
    return DOC_TYPES.filter((t) => !t.adminOnly || isAdmin);
  }, [isAdmin, isBatchMode]);

  const fallbackDoc = availableTabs.some((t) => t.id === initialDoc)
    ? initialDoc
    : availableTabs[0]?.id || 'idcard';

  const [docType, setDocType] = useState(fallbackDoc);
  const [purpose, setPurpose] = useState('Scholarship / General Verification');
  const [tcReason, setTcReason] = useState('Family relocation / Higher studies');
  const [tcConduct, setTcConduct] = useState('Good');
  const [academicYear, setAcademicYear] = useState('2026–27');
  const [examTitle, setExamTitle] = useState('Term II Examination 2026–27');
  const [examCenter, setExamCenter] = useState('Main Campus Hall');

  if (!open) return null;

  const activeDoc = availableTabs.some((t) => t.id === docType) ? docType : fallbackDoc;
  const targets = isBatchMode ? batchStudents : student ? [student] : [];
  const branding = school?.branding || {};
  const issueDate = formatIssueDate();

  const renderSchoolLetterhead = (subtitle) => (
    <div className="flex items-start justify-between gap-gutter-md border-b-2 border-light-primary pb-gutter-sm">
      <div className="flex items-center gap-gutter-sm min-w-0">
        <SchoolLogo
          logoUrl={branding.logoUrl}
          primaryColor={branding.primaryColor}
          logoShape={branding.logoShape}
          logoFit={branding.logoFit}
          schoolName={school?.name}
          size="md"
        />
        <div className="min-w-0">
          <h3 className="font-headline text-title-lg text-light-on-surface leading-tight">
            {school?.name || 'School Campus'}
          </h3>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            {school?.district || 'Srinagar'}, Jammu &amp; Kashmir · Affiliated to {school?.board || 'CBSE'}
            {school?.code ? ` · Code: ${school.code}` : ''}
          </p>
          {branding.tagline && (
            <p className="font-body text-[11px] italic text-light-on-surface-variant">
              {branding.tagline}
            </p>
          )}
        </div>
      </div>
      <div className="text-right shrink-0">
        <span className="inline-block px-gutter-sm py-0.5 rounded-full bg-light-surface-container text-light-primary font-mono text-[10px] uppercase tracking-wider font-semibold">
          {subtitle}
        </span>
        <p className="font-mono text-[11px] text-light-on-surface-variant mt-1">
          Date: {issueDate}
        </p>
      </div>
    </div>
  );

  const renderSignatureStrip = (leftLabel, rightLabel) => (
    <div className="grid grid-cols-2 gap-gutter-lg pt-10 mt-gutter-sm">
      <div className="border-t border-light-outline-variant pt-1.5 text-center">
        <p className="font-body text-label-md text-light-on-surface">{leftLabel}</p>
        <p className="font-mono text-[10px] text-light-on-surface-variant">Signature &amp; Date</p>
      </div>
      <div className="border-t border-light-outline-variant pt-1.5 text-center">
        <p className="font-body text-label-md text-light-on-surface">{rightLabel}</p>
        <p className="font-mono text-[10px] text-light-on-surface-variant">Signature &amp; School Seal</p>
      </div>
    </div>
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Official school documents and certificates"
      className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center p-gutter-sm md:p-gutter-lg overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-xl shadow-xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Toolbar (Hidden on print) */}
        <div className="no-print px-gutter-lg py-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-high flex flex-wrap items-center justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
              {isBatchMode
                ? `Batch Print · ${targets.length} student${targets.length === 1 ? '' : 's'}`
                : `Official Documents · ${student?.name || ''}`}
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Preview, customize fields, and print or save as PDF
            </p>
          </div>
          <div className="flex items-center gap-gutter-xs">
            <button
              type="button"
              onClick={() => window.print()}
              disabled={targets.length === 0}
              className="inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs rounded-full bg-light-primary text-light-on-primary font-body text-label-md cursor-pointer disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                print
              </span>
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close document preview"
              className="w-8 h-8 rounded-full bg-light-surface-container dark:bg-dark-surface-container flex items-center justify-center cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                close
              </span>
            </button>
          </div>
        </div>

        {/* Document Type Switcher + Options (Hidden on print) */}
        <div className="no-print px-gutter-lg py-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-center gap-gutter-xs" role="tablist" aria-label="Document type">
            {availableTabs.map((tab) => {
              const active = activeDoc === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setDocType(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-gutter-md py-1 rounded-full font-body text-label-md cursor-pointer transition-colors ${
                    active
                      ? 'bg-light-primary text-light-on-primary'
                      : 'bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface-variant'
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    {tab.icon}
                  </span>
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
            <label className="flex flex-col gap-0.5">
              <span className="font-body text-[11px] text-light-on-surface-variant">Academic Session</span>
              <input
                type="text"
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant px-gutter-sm py-1 font-body text-body-sm"
              />
            </label>

            {activeDoc === 'bonafide' && (
              <label className="flex flex-col gap-0.5 sm:col-span-2">
                <span className="font-body text-[11px] text-light-on-surface-variant">Issued For / Purpose</span>
                <input
                  type="text"
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant px-gutter-sm py-1 font-body text-body-sm"
                />
              </label>
            )}

            {activeDoc === 'tc' && (
              <>
                <label className="flex flex-col gap-0.5">
                  <span className="font-body text-[11px] text-light-on-surface-variant">Reason for Leaving</span>
                  <input
                    type="text"
                    value={tcReason}
                    onChange={(e) => setTcReason(e.target.value)}
                    className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant px-gutter-sm py-1 font-body text-body-sm"
                  />
                </label>
                <label className="flex flex-col gap-0.5">
                  <span className="font-body text-[11px] text-light-on-surface-variant">General Conduct</span>
                  <select
                    value={tcConduct}
                    onChange={(e) => setTcConduct(e.target.value)}
                    className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant px-gutter-sm py-1 font-body text-body-sm"
                  >
                    <option value="Exemplary">Exemplary</option>
                    <option value="Good">Good</option>
                    <option value="Satisfactory">Satisfactory</option>
                  </select>
                </label>
              </>
            )}

            {activeDoc === 'admit' && (
              <>
                <label className="flex flex-col gap-0.5">
                  <span className="font-body text-[11px] text-light-on-surface-variant">Examination Title</span>
                  <input
                    type="text"
                    value={examTitle}
                    onChange={(e) => setExamTitle(e.target.value)}
                    className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant px-gutter-sm py-1 font-body text-body-sm"
                  />
                </label>
                <label className="flex flex-col gap-0.5">
                  <span className="font-body text-[11px] text-light-on-surface-variant">Exam Centre / Hall</span>
                  <input
                    type="text"
                    value={examCenter}
                    onChange={(e) => setExamCenter(e.target.value)}
                    className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant px-gutter-sm py-1 font-body text-body-sm"
                  />
                </label>
              </>
            )}
          </div>
        </div>

        {/* Printable Document Surface */}
        <div className="print-surface p-gutter-lg bg-white text-light-on-surface max-h-[68vh] overflow-y-auto">
          {targets.length === 0 ? (
            <p className="text-center py-gutter-xl font-body text-body-md text-light-on-surface-variant">
              No student records available to print.
            </p>
          ) : activeDoc === 'bonafide' && student ? (
            <article className="border border-light-outline-variant rounded-lg p-gutter-xl flex flex-col gap-gutter-lg bg-white">
              {renderSchoolLetterhead('Bonafide Certificate')}
              <div className="flex items-center justify-between font-mono text-[11px] text-light-on-surface-variant">
                <span>Ref No: {makeSerialNo('BF', school?.code, student.id)}</span>
                <span>Session: {academicYear}</span>
              </div>
              <div className="text-center">
                <h4 className="font-display text-headline-lg uppercase tracking-wide text-light-primary">
                  Bonafide &amp; Character Certificate
                </h4>
              </div>
              <div className="font-body text-body-md leading-relaxed text-light-on-surface flex flex-col gap-gutter-md">
                <p>
                  This is to certify that <strong>{student.name}</strong> (Admission / Scholar ID:{' '}
                  <strong className="font-mono">{student.id}</strong>), ward of{' '}
                  <strong>{student.guardians?.[0]?.name || 'Parent / Guardian'}</strong>, is a bonafide
                  student of <strong>{school?.name}</strong>, currently enrolled in{' '}
                  <strong>Class {student.grade}</strong> for the academic session{' '}
                  <strong>{academicYear}</strong>.
                </p>
                <p>
                  As per school records, the student maintains an attendance record of{' '}
                  <strong>{student.termAttendance || '—'}</strong> and bears a <strong>good</strong> moral
                  character. No disciplinary objection is recorded against the student.
                </p>
                <p>
                  This certificate is issued on request for <strong>{purpose}</strong>.
                </p>
              </div>
              {renderSignatureStrip('Class Teacher / Clerk', 'Principal')}
            </article>
          ) : activeDoc === 'tc' && student ? (
            <article className="border border-light-outline-variant rounded-lg p-gutter-xl flex flex-col gap-gutter-md bg-white">
              {renderSchoolLetterhead('Transfer Certificate')}
              <div className="flex items-center justify-between font-mono text-[11px] text-light-on-surface-variant">
                <span>TC No: {makeSerialNo('TC', school?.code, student.id)}</span>
                <span>Session: {academicYear}</span>
              </div>
              <h4 className="text-center font-display text-headline-lg uppercase tracking-wide text-light-primary">
                School Leaving / Transfer Certificate
              </h4>
              <div className="divide-y divide-light-outline-variant border border-light-outline-variant rounded-md font-body text-body-sm">
                {[
                  ['1. Name of Student', student.name],
                  ['2. Admission / Scholar ID', student.id],
                  ['3. Parent / Guardian Name', student.guardians?.[0]?.name || '—'],
                  ['4. Contact Number', student.guardians?.[0]?.phone || '—'],
                  ['5. Class & Section Last Studied', `Class ${student.grade}`],
                  ['6. School / Board', `${school?.name || '—'} (${school?.board || 'CBSE'})`],
                  ['7. Attendance Record', student.termAttendance || '—'],
                  ['8. Fee Clearance Status', student.feeStatus || 'Checked with Accounts'],
                  ['9. General Conduct & Character', tcConduct],
                  ['10. Reason for Leaving', tcReason],
                  ['11. Date of Issue', issueDate],
                ].map(([label, val]) => (
                  <div key={label} className="grid grid-cols-12 px-gutter-md py-2 gap-2">
                    <span className="col-span-5 text-light-on-surface-variant">{label}</span>
                    <span className="col-span-7 font-medium text-light-on-surface">{val}</span>
                  </div>
                ))}
              </div>
              <p className="font-body text-[11px] text-light-on-surface-variant">
                Note: Certified that the above particulars have been verified against the School Admission Register.
              </p>
              {renderSignatureStrip('Admission Clerk', 'Principal')}
            </article>
          ) : activeDoc === 'idcard' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              {targets.map((stu) => (
                <article
                  key={stu.id}
                  className="border-2 border-light-primary rounded-xl overflow-hidden bg-white break-inside-avoid flex flex-col"
                >
                  <div
                    className="px-gutter-md py-gutter-sm text-white flex items-center gap-gutter-sm"
                    style={{ backgroundColor: branding.primaryColor || '#143C33' }}
                  >
                    <SchoolLogo
                      logoUrl={branding.logoUrl}
                      primaryColor={branding.primaryColor}
                      logoShape={branding.logoShape}
                      logoFit={branding.logoFit}
                      schoolName={school?.name}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="font-headline text-label-lg leading-tight truncate text-white">
                        {school?.name || 'School Campus'}
                      </p>
                      <p className="font-mono text-[10px] text-white/85 truncate">
                        STUDENT ID CARD · {academicYear}
                      </p>
                    </div>
                  </div>
                  <div className="p-gutter-md flex items-center gap-gutter-md">
                    <div className="w-14 h-16 rounded-md bg-light-surface-container border border-light-outline-variant flex items-center justify-center shrink-0">
                      <span className="font-headline text-headline-md text-light-primary">
                        {stu.initials || 'ST'}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1 font-body text-[12px] flex flex-col gap-0.5">
                      <p className="font-headline text-title-md text-light-on-surface truncate">
                        {stu.name}
                      </p>
                      <p className="font-mono text-[11px] text-light-primary font-semibold">
                        ID: {stu.id} · Class {stu.grade}
                      </p>
                      <p className="text-light-on-surface-variant truncate">
                        Guardian: {stu.guardians?.[0]?.name || stu.guardianSummary?.split(' · ')[0] || '—'}
                      </p>
                      <p className="font-mono text-[11px] text-light-on-surface-variant truncate">
                        Tel: {stu.guardians?.[0]?.phone || '—'}
                      </p>
                    </div>
                  </div>
                  <div className="px-gutter-md py-1.5 bg-light-surface-container-low border-t border-light-outline-variant flex items-center justify-between font-mono text-[10px] text-light-on-surface-variant">
                    <span>Bus: {stu.busRoute || 'Self / Walk'}</span>
                    <span>{school?.district || 'Srinagar'} · {school?.board || 'CBSE'}</span>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="flex flex-col gap-gutter-lg">
              {targets.map((stu) => {
                const subjects =
                  Array.isArray(stu.courses) && stu.courses.length > 0
                    ? stu.courses.map((c) => c.course)
                    : ['English', 'Mathematics', 'Science', 'Social Studies', 'Computer / Optional'];
                return (
                  <article
                    key={stu.id}
                    className="border border-light-outline-variant rounded-lg p-gutter-lg bg-white break-inside-avoid flex flex-col gap-gutter-md"
                  >
                    {renderSchoolLetterhead('Admit Card')}
                    <div className="text-center">
                      <h4 className="font-headline text-title-lg text-light-primary">
                        {examTitle}
                      </h4>
                      <p className="font-mono text-[11px] text-light-on-surface-variant">
                        Centre: {examCenter} · Session: {academicYear}
                      </p>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-sm p-gutter-sm rounded-md bg-light-surface-container-low font-body text-body-sm">
                      <div>
                        <span className="text-[11px] text-light-on-surface-variant block">Student Name</span>
                        <strong>{stu.name}</strong>
                      </div>
                      <div>
                        <span className="text-[11px] text-light-on-surface-variant block">Roll / Scholar ID</span>
                        <strong className="font-mono">{stu.id}</strong>
                      </div>
                      <div>
                        <span className="text-[11px] text-light-on-surface-variant block">Class &amp; Section</span>
                        <strong>Class {stu.grade}</strong>
                      </div>
                      <div>
                        <span className="text-[11px] text-light-on-surface-variant block">Guardian</span>
                        <strong>{stu.guardians?.[0]?.name || '—'}</strong>
                      </div>
                    </div>
                    <table className="w-full border-collapse border border-light-outline-variant font-body text-[12px]">
                      <thead>
                        <tr className="bg-light-surface-container-low text-left">
                          <th className="border border-light-outline-variant px-2 py-1">#</th>
                          <th className="border border-light-outline-variant px-2 py-1">Subject</th>
                          <th className="border border-light-outline-variant px-2 py-1">Date / Shift</th>
                          <th className="border border-light-outline-variant px-2 py-1">Invigilator Sign</th>
                        </tr>
                      </thead>
                      <tbody>
                        {subjects.slice(0, 6).map((subj, idx) => (
                          <tr key={`${stu.id}-${subj}`}>
                            <td className="border border-light-outline-variant px-2 py-1.5 font-mono">{idx + 1}</td>
                            <td className="border border-light-outline-variant px-2 py-1.5">{subj}</td>
                            <td className="border border-light-outline-variant px-2 py-1.5 text-light-on-surface-variant">As per Date Sheet</td>
                            <td className="border border-light-outline-variant px-2 py-1.5">&nbsp;</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {renderSignatureStrip('Class Teacher / Invigilator', 'Controller of Exams / Principal')}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
