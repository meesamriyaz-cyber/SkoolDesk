import React, { useEffect, useState } from 'react';
import { useCampus } from '../context/CampusContext';

const DEFAULT_SECTIONS = [
  { key: '10b', label: 'Class X-B', track: 'Core Sciences', capacity: 40 },
  { key: '11a', label: 'Class XI-A', track: 'Senior Track', capacity: 40 },
];

export function ClassSectionsPanel() {
  const { activeSchool, apiRequest, refreshWorkspace, showToast } = useCampus();

  const [sections, setSections] = useState(() =>
    Array.isArray(activeSchool?.classSections) && activeSchool.classSections.length > 0
      ? activeSchool.classSections
      : DEFAULT_SECTIONS
  );
  const [newLabel, setNewLabel] = useState('');
  const [newTrack, setNewTrack] = useState('General');
  const [newCapacity, setNewCapacity] = useState(40);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (Array.isArray(activeSchool?.classSections) && activeSchool.classSections.length > 0) {
      setSections(activeSchool.classSections);
    }
  }, [activeSchool?.id, activeSchool?.classSections]);

  const handleAdd = () => {
    const label = newLabel.trim();
    if (!label) return;
    const key = label
      .toLowerCase()
      .replace(/^class\s+/i, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 24);
    if (!key || sections.some((s) => s.key === key)) {
      showToast('A section with this name already exists.');
      return;
    }
    setSections((prev) => [
      ...prev,
      {
        key,
        label,
        track: newTrack.trim() || 'General',
        capacity: Math.max(1, Math.min(200, Number(newCapacity) || 40)),
      },
    ]);
    setNewLabel('');
    setNewTrack('General');
    setNewCapacity(40);
  };

  const handleRemove = (key) => {
    if (sections.length <= 1) {
      showToast('At least one class section is required.');
      return;
    }
    setSections((prev) => prev.filter((s) => s.key !== key));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await apiRequest('/api/settings/sections', {
        method: 'PUT',
        body: JSON.stringify({ classSections: sections }),
      });
      if (Array.isArray(res?.classSections)) {
        setSections(res.classSections);
      }
      await refreshWorkspace();
      showToast('Class sections updated for this school.');
    } catch (err) {
      showToast(err?.message || 'Unable to save class sections.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      aria-label="Dynamic classes and sections"
      className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md"
    >
      <div className="flex flex-wrap items-start justify-between gap-gutter-sm">
        <div>
          <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
            Classes &amp; sections
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Define custom grades and streams for your school (e.g. Nursery-A, VIII-B, XII-Science)
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="inline-flex items-center gap-1 px-gutter-md py-gutter-xs rounded-full bg-light-primary text-light-on-primary font-body text-label-md cursor-pointer disabled:opacity-60"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            save
          </span>
          <span>{saving ? 'Saving…' : 'Save sections'}</span>
        </button>
      </div>

      <div className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
        {sections.map((sec) => (
          <div
            key={sec.key}
            className="py-gutter-xs flex items-center justify-between gap-gutter-sm"
          >
            <div className="min-w-0">
              <p className="font-body text-label-lg text-light-on-surface dark:text-dark-on-surface">
                {sec.label}
              </p>
              <p className="font-mono text-[11px] text-light-on-surface-variant">
                ID: {sec.key} · Track: {sec.track || 'General'} · Capacity: {sec.capacity || 40}
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleRemove(sec.key)}
              aria-label={`Remove ${sec.label}`}
              className="px-gutter-sm py-1 rounded-full border border-light-outline-variant text-light-on-surface-variant hover:text-light-error font-body text-[12px] cursor-pointer"
            >
              Remove
            </button>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-gutter-sm pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant">
        <input
          type="text"
          value={newLabel}
          onChange={(e) => setNewLabel(e.target.value)}
          placeholder="New section (e.g. Class IX-A)"
          className="sm:col-span-5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant px-gutter-sm py-gutter-xs font-body text-body-sm"
        />
        <input
          type="text"
          value={newTrack}
          onChange={(e) => setNewTrack(e.target.value)}
          placeholder="Track / Stream"
          className="sm:col-span-3 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant px-gutter-sm py-gutter-xs font-body text-body-sm"
        />
        <input
          type="number"
          min={1}
          max={200}
          value={newCapacity}
          onChange={(e) => setNewCapacity(e.target.value)}
          placeholder="Seats"
          className="sm:col-span-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant px-gutter-sm py-gutter-xs font-mono text-mono-sm"
        />
        <button
          type="button"
          onClick={handleAdd}
          className="sm:col-span-2 px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface font-body text-label-md cursor-pointer"
        >
          + Add
        </button>
      </div>
    </section>
  );
}
