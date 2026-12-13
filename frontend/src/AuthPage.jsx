import React, { useState } from 'react';
import { api } from './api';
import { Button, Field, inputCls } from './ui';

export default function AuthPage({ onLogin, notify }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '', adminCode: '' });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === 'register') {
        const body = { name: form.name, email: form.email, password: form.password };
        if (form.adminCode) body.adminCode = form.adminCode;
        await api.register(body);
        notify('Account created. Signing you in…');
      }
      onLogin(await api.login({ email: form.email, password: form.password }));
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-5xl items-center gap-10 px-4 py-10 md:grid-cols-2">
      <div>
        <h1 className="text-5xl font-extrabold leading-[1.02] md:text-6xl">
          Your seat is<br />waiting.
        </h1>
        <p className="mt-4 max-w-sm text-lg text-mute">
          Find concerts, conferences, matches and plays. Pick how many tickets, and they are yours.
        </p>
      </div>
      <form onSubmit={submit} className="rounded-2xl border border-line bg-card p-6 shadow-sm">
        <div className="mb-5 flex gap-1 rounded-lg bg-paper p-1" role="tablist">
          {['login', 'register'].map((m) => (
            <button
              type="button"
              key={m}
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={`flex-1 rounded-md py-2 text-sm font-semibold ${mode === m ? 'bg-ink text-white' : 'text-mute'}`}
            >
              {m === 'login' ? 'Log in' : 'Create account'}
            </button>
          ))}
        </div>
        <div className="space-y-4">
          {mode === 'register' && (
            <Field label="Name">
              <input className={inputCls} required value={form.name} onChange={set('name')} autoComplete="name" />
            </Field>
          )}
          <Field label="Email">
            <input className={inputCls} type="email" required value={form.email} onChange={set('email')} autoComplete="email" />
          </Field>
          <Field label="Password">
            <input
              className={inputCls}
              type="password"
              required
              minLength={6}
              value={form.password}
              onChange={set('password')}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            />
          </Field>
          {mode === 'register' && (
            <Field label="Admin code (optional)">
              <input className={inputCls} value={form.adminCode} onChange={set('adminCode')} placeholder="Only if you manage events" />
            </Field>
          )}
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}
          </Button>
        </div>
      </form>
    </div>
  );
}
