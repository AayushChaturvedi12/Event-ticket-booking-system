import React, { useEffect } from 'react';

export const Field = ({ label, children }) => (
  <label className="block text-sm font-medium text-ink">
    {label}
    <div className="mt-1">{children}</div>
  </label>
);

export const inputCls =
  'w-full rounded-lg border border-line bg-white px-3 py-2 text-ink placeholder:text-mute/70 focus:border-ink';

export const Button = ({ variant = 'primary', className = '', ...p }) => {
  const styles = {
    primary: 'bg-signal text-white hover:bg-signal-dark disabled:bg-line disabled:text-mute',
    dark: 'bg-ink text-white hover:bg-ink/85 disabled:bg-line disabled:text-mute',
    ghost: 'border border-line bg-white text-ink hover:border-ink disabled:text-mute',
    danger: 'border border-signal/40 bg-white text-signal-dark hover:bg-signal/10',
  };
  return (
    <button
      {...p}
      className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed ${styles[variant]} ${className}`}
    />
  );
};

export function Toast({ toast, onDone }) {
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(onDone, 4000);
    return () => clearTimeout(t);
  }, [toast, onDone]);
  if (!toast) return null;
  return (
    <div
      role="status"
      className={`fixed bottom-4 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-xl px-4 py-3 text-sm font-medium text-white shadow-lg ${
        toast.type === 'error' ? 'bg-signal-dark' : 'bg-mint'
      }`}
    >
      {toast.text}
    </div>
  );
}

export function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-ink/60 p-4 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="mb-4 text-xl font-extrabold">{title}</h2>
        {children}
      </div>
    </div>
  );
}
