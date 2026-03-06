'use client';

import { useState, useEffect, useCallback } from 'react';
import Navbar from '@/components/Navbar';

const REFRESH_MS = 30_000;

const STATUS_META = {
  PENDING:     { label: 'Pending',     bg: 'bg-amber-50',   text: 'text-amber-700',   ring: 'ring-amber-200'  },
  CONFIRMED:   { label: 'Confirmed',   bg: 'bg-blue-50',    text: 'text-blue-700',    ring: 'ring-blue-200'   },
  IN_PROGRESS: { label: 'In Progress', bg: 'bg-indigo-50',  text: 'text-indigo-700',  ring: 'ring-indigo-200' },
  COMPLETED:   { label: 'Completed',   bg: 'bg-green-50',   text: 'text-green-700',   ring: 'ring-green-200'  },
  CANCELLED:   { label: 'Cancelled',   bg: 'bg-gray-100',   text: 'text-gray-500',    ring: 'ring-gray-200'   },
};

const ALL_STATUSES = Object.keys(STATUS_META);

function StatusBadge({ status }) {
  const meta = STATUS_META[status] ?? STATUS_META.PENDING;
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium
                  ring-1 ring-inset ${meta.bg} ${meta.text} ${meta.ring}`}
    >
      {meta.label}
    </span>
  );
}

function StatusSelect({ pickupId, currentStatus, onSuccess }) {
  const [status,   setStatus]   = useState(currentStatus);
  const [saving,   setSaving]   = useState(false);
  const [flashErr, setFlashErr] = useState(false);

  const handleChange = async (newStatus) => {
    if (newStatus === status) return;
    const prev = status;
    setStatus(newStatus);   // optimistic update
    setSaving(true);
    setFlashErr(false);

    try {
      const res = await fetch(`/api/pickups/${pickupId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) throw new Error('Update failed');
      onSuccess(); // tell parent to re-fetch
    } catch {
      setStatus(prev); // revert on failure
      setFlashErr(true);
      setTimeout(() => setFlashErr(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex items-center gap-2">
      <select
        value={status}
        onChange={(e) => handleChange(e.target.value)}
        disabled={saving}
        className={`text-xs font-medium rounded-full px-2.5 py-1 border
                    focus:outline-none focus:ring-2 focus:ring-blue-400 focus:ring-offset-1
                    disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer
                    transition-colors
                    ${STATUS_META[status]?.bg ?? ''} ${STATUS_META[status]?.text ?? ''}
                    border-transparent`}
      >
        {ALL_STATUSES.map((s) => (
          <option key={s} value={s}>{STATUS_META[s].label}</option>
        ))}
      </select>

      {saving && (
        <div className="w-3.5 h-3.5 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
      )}
      {flashErr && (
        <span className="text-xs text-red-500">Failed</span>
      )}
    </div>
  );
}

function fmtScheduled(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function RefreshBar({ lastUpdated, countdown, onRefresh }) {
  return (
    <div className="flex items-center gap-3 text-xs text-gray-400">
      {lastUpdated && <span>Updated {lastUpdated.toLocaleTimeString()}</span>}
      <div className="flex items-center gap-1.5">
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

const COL_HEADERS = ['User', 'Scheduled', 'Pickup Address', 'Status'];

export default function PickupsPage() {
  const [pickups,     setPickups]     = useState([]);
  const [loading,     setLoading]     = useState(true);
  const [error,       setError]       = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [countdown,   setCountdown]   = useState(REFRESH_MS / 1000);

  const fetchPickups = useCallback(async () => {
    try {
      const res = await fetch('/api/pickups');
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to load pickups');
      }
      const data = await res.json();
      setPickups(data);
      setLastUpdated(new Date());
      setCountdown(REFRESH_MS / 1000);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  // Auto-refresh
  useEffect(() => {
    fetchPickups();
    const interval = setInterval(fetchPickups, REFRESH_MS);
    return () => clearInterval(interval);
  }, [fetchPickups]);

  // Countdown ticker
  useEffect(() => {
    const tick = setInterval(
      () => setCountdown((c) => (c <= 1 ? REFRESH_MS / 1000 : c - 1)),
      1000
    );
    return () => clearInterval(tick);
  }, []);

  // Status breakdown for the summary bar
  const counts = pickups.reduce((acc, p) => {
    acc[p.status] = (acc[p.status] || 0) + 1;
    return acc;
  }, {});

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      <main className="max-w-7xl mx-auto px-6 py-8">
        {/* Page header */}
        <div className="flex items-end justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Pickup Requests</h1>
            <p className="text-sm text-gray-500 mt-0.5">
              {loading
                ? 'Loading…'
                : `${pickups.length} total — ${counts.PENDING || 0} pending`}
            </p>
          </div>
          <RefreshBar
            lastUpdated={lastUpdated}
            countdown={countdown}
            onRefresh={fetchPickups}
          />
        </div>

        {/* Status summary pills */}
        {!loading && pickups.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-6">
            {ALL_STATUSES.map((s) => (
              <div
                key={s}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium
                            ring-1 ring-inset ${STATUS_META[s].bg} ${STATUS_META[s].text} ${STATUS_META[s].ring}`}
              >
                {STATUS_META[s].label}
                <span className="font-bold">{counts[s] || 0}</span>
              </div>
            ))}
          </div>
        )}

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
              <p className="mt-3 text-sm text-gray-400">Loading pickup requests…</p>
            </div>
          ) : pickups.length === 0 ? (
            <div className="p-16 text-center text-gray-400 text-sm">
              No pickup requests yet.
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
                  {pickups.map((pickup) => (
                    <tr key={pickup.id} className="hover:bg-gray-50/60 transition-colors">
                      {/* User */}
                      <td className="px-5 py-4">
                        <div className="text-sm font-medium text-gray-900 whitespace-nowrap">
                          {pickup.user?.name ?? '—'}
                        </div>
                        <div className="text-xs text-gray-400 mt-0.5">
                          {pickup.user?.email ?? ''}
                        </div>
                      </td>

                      {/* Scheduled */}
                      <td className="px-5 py-4 text-sm text-gray-600 whitespace-nowrap">
                        {fmtScheduled(pickup.scheduledFor)}
                      </td>

                      {/* Address */}
                      <td
                        className="px-5 py-4 text-sm text-gray-600 max-w-xs truncate"
                        title={pickup.address}
                      >
                        {pickup.address}
                      </td>

                      {/* Status — editable */}
                      <td className="px-5 py-4">
                        <StatusSelect
                          pickupId={pickup.id}
                          currentStatus={pickup.status}
                          onSuccess={fetchPickups}
                        />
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
