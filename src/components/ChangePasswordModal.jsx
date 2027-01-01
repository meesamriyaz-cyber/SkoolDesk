import React, { useEffect, useState } from 'react';
import { useCampus } from '../context/CampusContext';

export function ChangePasswordModal({ open, onClose }) {
  const { changeMyPassword, showToast } = useCampus();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setShowPasswords(false);
    setSubmitting(false);
    setErrorMsg('');
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!currentPassword) {
      setErrorMsg('Enter your current password.');
      return;
    }
    if (newPassword.trim().length < 6) {
      setErrorMsg('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('New password and confirmation do not match.');
      return;
    }
    if (currentPassword === newPassword) {
      setErrorMsg('Choose a password different from your current password.');
      return;
    }

    setSubmitting(true);
    try {
      await changeMyPassword({
        currentPassword,
        newPassword: newPassword.trim(),
      });
      showToast('Password updated successfully.');
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || 'Could not update password. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="change-password-title"
      className="no-print fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-gutter-md"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl shadow-xl flex flex-col gap-gutter-md"
      >
        <div className="flex items-start justify-between gap-gutter-sm">
          <div>
            <span className="font-mono text-mono-sm text-light-on-surface-variant">
              ACCOUNT SECURITY
            </span>
            <h2
              id="change-password-title"
              className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface mt-0.5"
            >
              Change password
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close change password dialog"
            className="w-8 h-8 rounded-full flex items-center justify-center border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <label className="flex flex-col gap-1">
          <span className="font-body text-label-md text-light-on-surface-variant">
            Current password
          </span>
          <input
            type={showPasswords ? 'text' : 'password'}
            required
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-body text-label-md text-light-on-surface-variant">
            New password (min 6 characters)
          </span>
          <input
            type={showPasswords ? 'text' : 'password'}
            required
            minLength={6}
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-body text-label-md text-light-on-surface-variant">
            Confirm new password
          </span>
          <input
            type={showPasswords ? 'text' : 'password'}
            required
            minLength={6}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
          />
        </label>

        <label className="inline-flex items-center gap-2 font-body text-body-sm text-light-on-surface-variant cursor-pointer select-none">
          <input
            type="checkbox"
            checked={showPasswords}
            onChange={(e) => setShowPasswords(e.target.checked)}
            className="rounded border-light-outline-variant"
          />
          <span>Show passwords</span>
        </label>

        {errorMsg && (
          <p role="alert" className="font-body text-body-sm text-light-error dark:text-dark-error">
            {errorMsg}
          </p>
        )}

        <div className="flex items-center justify-end gap-gutter-sm pt-gutter-xs">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="px-gutter-lg py-gutter-xs rounded-full border border-light-outline-variant font-body text-label-md text-light-on-surface dark:text-dark-on-surface cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-gutter-lg py-gutter-xs rounded-full bg-light-primary text-light-on-primary font-body text-label-md cursor-pointer disabled:opacity-50"
          >
            {submitting ? 'Updating...' : 'Update password'}
          </button>
        </div>
      </form>
    </div>
  );
}
