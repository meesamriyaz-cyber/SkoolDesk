import React, { useMemo, useState } from 'react';
import { useCampus } from '../context/CampusContext';

const EXAM_PRESETS = ['Unit Test 1', 'Midterm', 'Unit Test 2', 'Pre-Board', 'Final Exam'];
const SUBJECT_PRESETS = ['Mathematics', 'Science', 'Physics', 'Chemistry', 'English', 'Social Studies', 'Urdu', 'Computer Science'];

export function MultiExamMarksPanel() {
  const { students, role, apiRequest, refreshWorkspace, showToast } = useCampus();
  const canEdit = role === 'school_admin' || role === 'admin' || role === 'faculty';

  const [selectedStudentId, setSelectedStudentId] = useState(students[0]?.id || '');
  const [examFilter, setExamFilter] = useState('All');
  const [examName, setExamName] = useState('Unit Test 1');
  const [subject, setSubject] = useState('Mathematics');
  const [marksObtained, setMarksObtained] = useState('');
  const [maxMarks, setMaxMarks] = useState('100');
  const [remark, setRemark] = useState('');
  const [saving, setSaving] = useState(false);

  const activeStudent = students.find((s) => s.id === selectedStudentId) || students[0] || null;
  const records = Array.isArray(activeStudent?.examRecords) ? activeStudent.examRecords : [];

  const availableExams = useMemo(() => {
    const set = new Set();
    records.forEach((r) => {
      if (r.examName) set.add(r.examName);
    });
    return ['All', ...Array.from(set)];
  }, [records]);

  const visibleRecords =
    examFilter === 'All' ? records : records.filter((r) => r.examName === examFilter);

  const avgPercent =
    visibleRecords.length > 0
      ? (
          visibleRecords.reduce((sum, r) => sum + Number(r.percent || 0), 0) /
          visibleRecords.length
        ).toFixed(1)
      : '—';

  const handleSaveMark = async (e) => {
    e.preventDefault();
    if (!activeStudent) return;
    if (!examName.trim() || !subject.trim() || marksObtained === '') {
      showToast('Exam name, subject, and marks obtained are required.');
      return;
    }
    setSaving(true);
    try {
      await apiRequest('/api/gradebook/exams', {
        method: 'POST',
        body: JSON.stringify({
          studentId: activeStudent.id,
          examName: examName.trim(),
          subject: subject.trim(),
          marksObtained: Number(marksObtained),
          maxMarks: Number(maxMarks) || 100,
          remark: remark.trim(),
        }),
      });
      setMarksObtained('');
      setRemark('');
      await refreshWorkspace();
      showToast(`Saved ${subject} (${examName}) marks for ${activeStudent.name}.`);
    } catch (err) {
      showToast(err?.message || 'Unable to save exam mark.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (recordId) => {
    if (!activeStudent) return;
    try {
      await apiRequest(
        `/api/gradebook/exams/${encodeURIComponent(activeStudent.id)}/${encodeURIComponent(recordId)}`,
        { method: 'DELETE' }
      );
      await refreshWorkspace();
      showToast('Removed exam mark entry.');
    } catch (err) {
      showToast(err?.message || 'Unable to remove entry.');
    }
  };

  if (!activeStudent) {
    return (
      <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant rounded-lg p-gutter-xl text-center">
        <p className="font-body text-body-md text-light-on-surface-variant">
          No students enrolled yet for subject-wise exam marks.
        </p>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      {canEdit && (
        <form
          onSubmit={handleSaveMark}
          className="no-print bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md"
        >
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div>
              <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                Add or update subject-wise exam mark
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Supports Unit Tests, Midterms, Pre-Boards, and Finals across any subject
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-gutter-sm">
            <label className="flex flex-col gap-1 lg:col-span-2">
              <span className="font-body text-[11px] text-light-on-surface-variant">Student</span>
              <select
                value={activeStudent.id}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant px-gutter-sm py-gutter-xs font-body text-body-sm"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.id} · Class {s.grade})
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-body text-[11px] text-light-on-surface-variant">Exam</span>
              <input
                list="exam-presets"
                value={examName}
                onChange={(e) => setExamName(e.target.value)}
                className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant px-gutter-sm py-gutter-xs font-body text-body-sm"
              />
              <datalist id="exam-presets">
                {EXAM_PRESETS.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-body text-[11px] text-light-on-surface-variant">Subject</span>
              <input
                list="subject-presets"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant px-gutter-sm py-gutter-xs font-body text-body-sm"
              />
              <datalist id="subject-presets">
                {SUBJECT_PRESETS.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-body text-[11px] text-light-on-surface-variant">Marks</span>
              <input
                type="number"
                required
                min={0}
                max={Number(maxMarks) || 100}
                value={marksObtained}
                onChange={(e) => setMarksObtained(e.target.value)}
                placeholder="86"
                className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant px-gutter-sm py-gutter-xs font-mono text-mono-sm"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-body text-[11px] text-light-on-surface-variant">Out of</span>
              <input
                type="number"
                required
                min={1}
                max={500}
                value={maxMarks}
                onChange={(e) => setMaxMarks(e.target.value)}
                className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant px-gutter-sm py-gutter-xs font-mono text-mono-sm"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <input
              type="text"
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              placeholder="Optional teacher remark (e.g. Strong analytical improvement)"
              className="flex-1 min-w-[220px] rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant px-gutter-sm py-gutter-xs font-body text-body-sm"
            />
            <button
              type="submit"
              disabled={saving}
              className="px-gutter-lg py-gutter-xs rounded-full bg-light-primary text-light-on-primary font-body text-label-md cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving…' : 'Save mark'}
            </button>
          </div>
        </form>
      )}

      <section className="print-surface bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg overflow-hidden">
        <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-high flex flex-wrap items-center justify-between gap-gutter-sm">
          <div>
            <h3 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
              {activeStudent.name} · Subject-wise marks ({avgPercent === '—' ? 'No entries' : `${avgPercent}% avg`})
            </h3>
            <p className="font-mono text-[11px] text-light-on-surface-variant">
              {activeStudent.id} · Class {activeStudent.grade}
            </p>
          </div>
          <div className="no-print flex flex-wrap items-center gap-gutter-xs">
            {availableExams.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => setExamFilter(ex)}
                className={`px-gutter-sm py-0.5 rounded-full font-body text-[12px] cursor-pointer ${
                  examFilter === ex
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant'
                }`}
              >
                {ex}
              </button>
            ))}
          </div>
        </div>

        {visibleRecords.length === 0 ? (
          <p className="p-gutter-xl text-center font-body text-body-sm text-light-on-surface-variant">
            No subject-wise exam marks recorded yet for {activeStudent.name}.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left font-body text-body-sm">
              <thead className="bg-light-surface-container-low/60 dark:bg-dark-surface-container-high/60 border-b border-light-outline-variant text-light-on-surface-variant font-mono text-[11px] uppercase">
                <tr>
                  <th className="px-gutter-md py-gutter-sm">Exam</th>
                  <th className="px-gutter-md py-gutter-sm">Subject</th>
                  <th className="px-gutter-md py-gutter-sm text-right">Marks</th>
                  <th className="px-gutter-md py-gutter-sm text-right">%</th>
                  <th className="px-gutter-md py-gutter-sm">Grade</th>
                  <th className="px-gutter-md py-gutter-sm">Remark</th>
                  {canEdit && <th className="no-print px-gutter-md py-gutter-sm text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                {visibleRecords.map((rec) => (
                  <tr key={rec.id}>
                    <td className="px-gutter-md py-gutter-sm font-medium">{rec.examName}</td>
                    <td className="px-gutter-md py-gutter-sm">{rec.subject}</td>
                    <td className="px-gutter-md py-gutter-sm text-right font-mono tabular-nums">
                      {rec.marksObtained} / {rec.maxMarks}
                    </td>
                    <td className="px-gutter-md py-gutter-sm text-right font-mono tabular-nums">
                      {rec.percent}%
                    </td>
                    <td className="px-gutter-md py-gutter-sm">
                      <span className="px-gutter-sm py-0.5 rounded-full bg-success-container text-on-success-container font-body text-[11px]">
                        {rec.grade}
                      </span>
                    </td>
                    <td className="px-gutter-md py-gutter-sm text-light-on-surface-variant">
                      {rec.remark || '—'}
                    </td>
                    {canEdit && (
                      <td className="no-print px-gutter-md py-gutter-sm text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(rec.id)}
                          className="font-body text-[12px] text-light-error hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
