import React, { useCallback, useState } from 'react';
import { setToken } from './api';
import AdminPage from './AdminPage';
import AuthPage from './AuthPage';
import BookingsPage from './BookingsPage';
import EventsPage from './EventsPage';
import { Toast } from './ui';

const loadUser = () => {
  try { return JSON.parse(sessionStorage.getItem('user')); } catch { return null; }
};

export default function App() {
  const [user, setUser] = useState(loadUser);
  const [page, setPage] = useState('events');
  const [toast, setToast] = useState(null);
  const notify = useCallback((text, type = 'ok') => setToast({ text, type, id: Date.now() }), []);
  const clearToast = useCallback(() => setToast(null), []);

  const login = ({ token, user }) => {
    setToken(token);
    sessionStorage.setItem('user', JSON.stringify(user));
    setUser(user);
    setPage('events');
  };
  const logout = () => {
    setToken(null);
    sessionStorage.removeItem('user');
    setUser(null);
  };

  const tabs = [['events', "What's on"], ['bookings', 'My bookings'], ...(user?.role === 'admin' ? [['admin', 'Manage']] : [])];

  return (
    <>
      {user && (
        <header className="sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4">
            <span className="font-display text-2xl font-extrabold tracking-tight">Stubbs</span>
            <nav className="flex gap-1" aria-label="Main">
              {tabs.map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setPage(key)}
                  aria-current={page === key ? 'page' : undefined}
                  className={`rounded-lg px-3 py-2 text-sm font-semibold ${page === key ? 'bg-ink text-white' : 'text-mute hover:text-ink'}`}
                >
                  {label}
                </button>
              ))}
            </nav>
            <button onClick={logout} className="text-sm font-semibold text-mute hover:text-ink">
              Log out
            </button>
          </div>
        </header>
      )}
      <main>
        {!user && <AuthPage onLogin={login} notify={notify} />}
        {user && page === 'events' && <EventsPage notify={notify} />}
        {user && page === 'bookings' && <BookingsPage notify={notify} />}
        {user && page === 'admin' && user.role === 'admin' && <AdminPage notify={notify} />}
      </main>
      <Toast toast={toast} onDone={clearToast} />
    </>
  );
}
