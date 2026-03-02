'use client';

import { useState, useEffect, useCallback } from 'react';
import Navbar from '@/components/Navbar';

const REFRESH_MS = 30_000;

function fmtDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function RefreshBar({ lastUpdated, countdown, onRefresh }) {
  return (
    <div className="flex items-center gap-3 text-xs text-gray-400">
      {lastUpdated && <span>Updated {lastUpdated.toLocaleTimeString()}</span>}
      <div className="flex items-center gap-1.5">
        {/* Mini animated ring */}
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500" />
        </span>
        Refreshing in {countdown}s
      </div>
      <button
        onClick={onRefresh}
        className="text-blue-500 hover:text-blue-700 font-medium transition-colors"
      >
        Refresh now
      </button>
    </div>
  );
}

const COL_HEADERS = ['Name', 'Email', 'Phone', 'Address', 'Signed Up'];

export default function UsersPage() {
  const [users,       setUsers]       = useState([]);
  const [loading,     setLoading]     = useState(true);
  const [error,       setError]       = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [countdown,   setCountdown]   = useState(REFRESH_MS / 1000);

  const fetchUsers = useCallback(async () => {
    try {
      const res = await fetch('/api/users');
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to load users');
      }
      const data = await res.json();
      setUsers(data);
      setLastUpdated(new Date());
      setCountdown(REFRESH_MS / 1000);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  // Auto-refresh every 30 s
  useEffect(() => {
    fetchUsers();
    const interval = setInterval(fetchUsers, REFRESH_MS);
    return () => clearInterval(interval);
  }, [fetchUsers]);

  // Countdown ticker
  useEffect(() => {
    const tick = setInterval(
      () => setCountdown((c) => (c <= 1 ? REFRESH_MS / 1000 : c - 1)),
      1000
    );
    return () => clearInterval(tick);
  }, []);

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      <main className="max-w-7xl mx-auto px-6 py-8">
        {/* Page header */}
        <div className="flex items-end justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Users</h1>
            <p className="text-sm text-gray-500 mt-0.5">
              {loading ? 'Loading…' : `${users.length} registered user${users.length !== 1 ? 's' : ''}`}
            </p>
          </div>
          <RefreshBar
            lastUpdated={lastUpdated}
            countdown={countdown}
            onRefresh={fetchUsers}
          />
        </div>

        {/* Error banner */}
        {error && (
          <div className="mb-4 flex items-center gap-2 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
            <svg className="w-4 h-4 shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
            {error}
          </div>
        )}

        {/* Table card */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          {loading ? (
            <div className="p-16 text-center">
              <div className="inline-block w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
              <p className="mt-3 text-sm text-gray-400">Loading users…</p>
            </div>
          ) : users.length === 0 ? (
            <div className="p-16 text-center text-gray-400 text-sm">
              No users have signed up yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-100">
                <thead>
                  <tr className="bg-gray-50">
                    {COL_HEADERS.map((col) => (
                      <th
                        key={col}
                        className="px-5 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider"
                      >
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {users.map((user) => (
                    <tr key={user.id} className="hover:bg-gray-50/60 transition-colors">
                      <td className="px-5 py-4 text-sm font-medium text-gray-900 whitespace-nowrap">
                        {user.name}
                      </td>
                      <td className="px-5 py-4 text-sm text-gray-600">
                        {user.email}
                      </td>
                      <td className="px-5 py-4 text-sm text-gray-600 whitespace-nowrap">
                        {user.phone || <span className="text-gray-300">—</span>}
                      </td>
                      <td className="px-5 py-4 text-sm text-gray-600 max-w-xs truncate" title={user.address}>
                        {user.address || <span className="text-gray-300">—</span>}
                      </td>
                      <td className="px-5 py-4 text-sm text-gray-500 whitespace-nowrap">
                        {fmtDate(user.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
