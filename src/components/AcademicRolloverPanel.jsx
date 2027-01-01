import React, { useEffect, useMemo, useState } from 'react';
import { useCampus } from '../context/CampusContext';

export function AcademicRolloverPanel() {
  const { students, activeSchool, apiRequest, refreshWorkspace, showToast } = useCampus();

  const [mode, setMode] = useState('promote');
  const [sourceGrade, setSourceGrade] = useState('all');
  const [targetGrade, setTargetGrade] = useState('XI-A');
  const [batchYear, setBatchYear] = useState(String(new Date().getFullYear()));
  const [newTermName, setNewTermName] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  const [alumni, setAlumni] = useState([]);
  const [loadingAlumni, setLoadingAlumni] = useState(false);

  const gradeOptions = useMemo(() => {
    const set = new Set();
    students.forEach((s) => {
      if (s.grade) set.add(s.grade);
    });
    return Array.from(set).sort();
  }, [students]);

  const filteredStudents = useMemo(() => {
    if (sourceGrade === 'all') return students;
    return students.filter((s) => s.grade === sourceGrade);
  }, [students, sourceGrade]);

  const loadAlumni = async () => {
    setLoadingAlumni(true);
    try {
      const data = await apiRequest('/api/academic/alumni');
      setAlumni(Array.isArray(data?.alumni) ? data.alumni : []);
    } catch {
      // silent
    } finally {
      setLoadingAlumni(false);
    }
  };

  useEffect(() => {
    loadAlumni();
  }, [activeSchool?.id]);

  const toggleId = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleAllVisible = () => {
    const visibleIds = filteredStudents.map((s) => s.id);
    const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const handleRunRollover = async (e) => {
    e.preventDefault();
    if (selectedIds.length === 0) {
      showToast('Select at least one student to promote or graduate.');
      return;
    }
    if (mode === 'promote' && !targetGrade.trim()) {
      showToast('Enter the destination class / grade.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiRequest('/api/academic/promote', {
        method: 'POST',
        body: JSON.stringify({
          mode,
          studentIds: selectedIds,
          targetGrade: targetGrade.trim(),
          batchYear: batchYear.trim(),
          newTermName: newTermName.trim(),
        }),
      });
      showToast(
        mode === 'graduate'
          ? `Archived ${res.updatedCount} student(s) into Alumni Batch ${batchYear}.`
          : `Promoted ${res.updatedCount} student(s) to Class ${targetGrade}.`
      );
      setSelectedIds([]);
      setNewTermName('');
      await Promise.all([refreshWorkspace(), loadAlumni()]);
    } catch (err) {
      showToast(err?.message || 'Rollover failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRestore = async (studentId, studentName) => {
    try {
      await apiRequest(`/api/academic/alumni/${encodeURIComponent(studentId)}/restore`, {
        method: 'POST',
      });
      showToast(`Restored ${studentName} back to the active student directory.`);
      await Promise.all([refreshWorkspace(), loadAlumni()]);
    } catch (err) {
      showToast(err?.message || 'Unable to restore student.');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
      <form
        onSubmit={handleRunRollover}
        className="lg:col-span-7 bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md"
      >
        <div>
          <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
            Year-end promotion &amp; rollover wizard
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Promote active students to the next class or safely graduate outgoing batches into the Alumni Archive. History stays preserved for Transfer Certificates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-xs">
          <button
            type="button"
            onClick={() => setMode('promote')}
            className={`px-gutter-md py-1 rounded-full font-body text-label-md cursor-pointer ${
              mode === 'promote'
                ? 'bg-light-primary text-light-on-primary'
                : 'bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface-variant'
            }`}
          >
            Promote to next class
          </button>
          <button
            type="button"
            onClick={() => setMode('graduate')}
            className={`px-gutter-md py-1 rounded-full font-body text-label-md cursor-pointer ${
              mode === 'graduate'
                ? 'bg-light-primary text-light-on-primary'
                : 'bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface-variant'
            }`}
          >
            Graduate to Alumni Archive
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
          <label className="flex flex-col gap-1">
            <span className="font-body text-label-md text-light-on-surface-variant">Filter current class</span>
            <select
              value={sourceGrade}
              onChange={(e) => setSourceGrade(e.target.value)}
              className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant px-gutter-sm py-gutter-xs font-body text-body-sm"
            >
              <option value="all">All active classes</option>
              {gradeOptions.map((g) => (
                <option key={g} value={g}>
                  Class {g}
                </option>
              ))}
            </select>
          </label>

          {mode === 'promote' ? (
            <label className="flex flex-col gap-1">
              <span className="font-body text-label-md text-light-on-surface-variant">Promote to class</span>
              <input
                type="text"
                required
                value={targetGrade}
                onChange={(e) => setTargetGrade(e.target.value)}
                placeholder="e.g. XI-A or XII-Sci"
                className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant px-gutter-sm py-gutter-xs font-body text-body-sm"
              />
            </label>
          ) : (
            <label className="flex flex-col gap-1">
              <span className="font-body text-label-md text-light-on-surface-variant">Alumni batch year</span>
              <input
                type="text"
                required
                value={batchYear}
                onChange={(e) => setBatchYear(e.target.value)}
                placeholder="2027"
                className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant px-gutter-sm py-gutter-xs font-mono text-mono-sm"
              />
            </label>
          )}

          <label className="flex flex-col gap-1">
            <span className="font-body text-label-md text-light-on-surface-variant">
              New term label (optional)
            </span>
            <input
              type="text"
              value={newTermName}
              onChange={(e) => setNewTermName(e.target.value)}
              placeholder="Term I · 2027"
              className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant px-gutter-sm py-gutter-xs font-body text-body-sm"
            />
          </label>
        </div>

        <div className="border border-light-outline-variant dark:border-dark-outline-variant rounded-md overflow-hidden">
          <div className="px-gutter-md py-gutter-xs bg-light-surface-container-low dark:bg-dark-surface-container-high flex items-center justify-between">
            <button
              type="button"
              onClick={toggleAllVisible}
              className="font-body text-label-md text-light-primary hover:underline cursor-pointer"
            >
              Toggle all ({filteredStudents.length})
            </button>
            <span className="font-mono text-[11px] text-light-on-surface-variant tabular-nums">
              {selectedIds.length} selected
            </span>
          </div>
          {filteredStudents.length === 0 ? (
            <p className="p-gutter-md text-center font-body text-body-sm text-light-on-surface-variant">
              No active students in this filter.
            </p>
          ) : (
            <div className="max-h-64 overflow-y-auto divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
              {filteredStudents.map((stu) => {
                const checked = selectedIds.includes(stu.id);
                return (
                  <label
                    key={stu.id}
                    className="px-gutter-md py-gutter-xs flex items-center justify-between gap-gutter-sm cursor-pointer hover:bg-light-surface-container-low/60"
                  >
                    <span className="flex items-center gap-gutter-sm min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleId(stu.id)}
                      />
                      <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface truncate">
                        {stu.name}
                      </span>
                    </span>
                    <span className="font-mono text-[11px] text-light-on-surface-variant shrink-0">
                      {stu.id} · Class {stu.grade}
                    </span>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting || selectedIds.length === 0}
            className="inline-flex items-center gap-1.5 px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-body text-label-lg cursor-pointer disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {mode === 'graduate' ? 'workspace_premium' : 'upgrade'}
            </span>
            <span>
              {submitting
                ? 'Processing…'
                : mode === 'graduate'
                  ? `Archive ${selectedIds.length} as Alumni`
                  : `Promote ${selectedIds.length} to ${targetGrade || 'next class'}`}
            </span>
          </button>
        </div>
      </form>

      <section
        aria-label="Alumni archive"
        className="lg:col-span-5 bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md"
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
              Alumni archive
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Graduated records kept safely for verification
            </p>
          </div>
          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
            {alumni.length}
          </span>
        </div>

        {loadingAlumni ? (
          <p className="font-body text-body-sm text-light-on-surface-variant">Loading archive…</p>
        ) : alumni.length === 0 ? (
          <p className="py-gutter-md text-center font-body text-body-sm text-light-on-surface-variant">
            No graduated alumni archived yet.
          </p>
        ) : (
          <div className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant max-h-80 overflow-y-auto">
            {alumni.map((alu) => (
              <div key={alu.id} className="py-gutter-sm flex items-center justify-between gap-gutter-sm">
                <div className="min-w-0">
                  <p className="font-body text-label-lg text-light-on-surface dark:text-dark-on-surface truncate">
                    {alu.name}
                  </p>
                  <p className="font-mono text-[11px] text-light-on-surface-variant truncate">
                    {alu.id} · Batch {alu.alumniBatchYear || '—'} · Last Class {alu.grade}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleRestore(alu.id, alu.name)}
                  className="px-gutter-sm py-1 rounded-full border border-light-outline-variant text-light-on-surface font-body text-label-md cursor-pointer shrink-0"
                >
                  Restore
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
