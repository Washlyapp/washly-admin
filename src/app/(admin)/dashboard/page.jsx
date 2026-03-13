'use client'

import { useAuth } from '@/context/AuthContext'
import { authFetch } from '@/lib/api'
import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { RefreshBar } from '@/components/ui/RefreshBar'

const REFRESH_MS = 60_000
const TIME_SLOTS = ['morning', 'afternoon', 'evening', 'night']
const SLOT_LABELS = { morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening', night: 'Night' }

/* ═══════════════════════════════════════════════════════
   Status labels — human-readable
   ═══════════════════════════════════════════════════════ */

const STATUS_LABELS = {
  ORDER_PLACED: 'Order Placed',
  PICKUP_ASSIGNED: 'Pickup Assigned',
  DRIVER_EN_ROUTE_PICKUP: 'Driver En Route (Pickup)',
  PICKED_UP: 'Picked Up',
  DELIVERED_TO_FACILITY: 'At Facility',
  RECEIVED_BY_FACILITY: 'Received by Facility',
  INTAKE_COMPLETE: 'Intake Complete',
  CLEANING_IN_PROGRESS: 'Cleaning',
  CLEANING_COMPLETE: 'Cleaning Done',
  DELIVERY_ASSIGNED: 'Delivery Assigned',
  DRIVER_EN_ROUTE_DELIVERY: 'Driver En Route (Delivery)',
  DELIVERED: 'Delivered',
  COMPLETED: 'Completed',
  PICKUP_FAILED: 'Pickup Failed',
  DELIVERY_FAILED: 'Delivery Failed',
  BILLING_REVIEW: 'Billing Review',
  ISSUE_REPORTED: 'Issue Reported',
  CANCELLED: 'Cancelled',
  ISSUE_OPEN: 'Issue Opened',
  ISSUE_IN_PROGRESS: 'Issue In Progress',
  ISSUE_RESOLVED: 'Issue Resolved',
}

/* ═══════════════════════════════════════════════════════
   Stat Card
   ═══════════════════════════════════════════════════════ */

function StatCard({ label, value, color, alert }) {
  return (
    <div className={`rounded-xl border p-5 ${color}`}>
      <div className="text-sm font-medium">{label}</div>
      <div className="flex items-baseline gap-2 mt-2">
        <span className="text-3xl font-bold">{value ?? '—'}</span>
        {alert && (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-red-600">
            <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.168 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 5a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 5zm0 9a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
            </svg>
            Needs attention
          </span>
        )}
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════
   Alert Card
   ═══════════════════════════════════════════════════════ */

const ALERT_ICONS = {
  unassigned: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
    </svg>
  ),
  billing: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18.75a60.07 60.07 0 0115.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 013 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 00-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 01-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 003 15h-.75M15 10.5a3 3 0 11-6 0 3 3 0 016 0zm3 0h.008v.008H18V10.5zm-12 0h.008v.008H6V10.5z" />
    </svg>
  ),
  issues: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
    </svg>
  ),
  express: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
    </svg>
  ),
  failed: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
    </svg>
  ),
}

const SEVERITY_COLORS = {
  red: 'bg-red-50 border-red-200 text-red-700',
  amber: 'bg-amber-50 border-amber-200 text-amber-700',
}

function AlertCard({ alert }) {
  return (
    <Link
      href={alert.href}
      className={`flex items-center gap-3 px-4 py-3 rounded-lg border transition-colors hover:opacity-80 ${SEVERITY_COLORS[alert.severity] || SEVERITY_COLORS.amber}`}
    >
      <span className="shrink-0">{ALERT_ICONS[alert.type] || ALERT_ICONS.issues}</span>
      <span className="text-sm font-medium flex-1">{alert.label}</span>
      <svg className="w-4 h-4 shrink-0 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
      </svg>
    </Link>
  )
}

/* ═══════════════════════════════════════════════════════
   Slot Utilization Grid
   ═══════════════════════════════════════════════════════ */

function SlotCell({ count, capacity, driverName }) {
  const pct = capacity > 0 ? count / capacity : 0
  let bg = 'bg-green-50 text-green-700 border-green-200'
  if (pct > 0.8) bg = 'bg-red-50 text-red-700 border-red-200'
  else if (pct > 0.5) bg = 'bg-amber-50 text-amber-700 border-amber-200'
  if (count === 0) bg = 'bg-gray-50 text-gray-400 border-gray-200'

  return (
    <div className={`rounded-lg border px-3 py-2 text-center ${bg}`}>
      <div className="text-lg font-bold">{count}/{capacity}</div>
      <div className="text-xs truncate">{driverName || '—'}</div>
    </div>
  )
}

function SlotGrid({ slots }) {
  if (!slots) return null

  const formatDate = (iso) => {
    if (!iso) return ''
    const d = new Date(iso + 'T12:00:00')
    return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-base font-semibold text-gray-900">Pickup Slots</h2>
        <Link href="/schedule/pickups" className="text-sm text-teal-600 hover:text-teal-700 font-medium">
          Full schedule →
        </Link>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr>
              <th className="text-left text-xs font-medium text-gray-500 pb-2 pr-3 w-24" />
              {TIME_SLOTS.map((s) => (
                <th key={s} className="text-center text-xs font-medium text-gray-500 pb-2 px-1 capitalize">
                  {SLOT_LABELS[s]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {['today', 'tomorrow'].map((key) => {
              const row = slots[key]
              if (!row) return null
              return (
                <tr key={key}>
                  <td className="text-sm font-medium text-gray-700 pr-3 py-1.5 whitespace-nowrap">
                    {formatDate(row.date)}
                  </td>
                  {TIME_SLOTS.map((s) => {
                    const cell = row[s] || { count: 0, capacity: 10, driverName: null }
                    return (
                      <td key={s} className="px-1 py-1.5">
                        <SlotCell count={cell.count} capacity={cell.capacity} driverName={cell.driverName} />
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════
   Recent Activity Feed
   ═══════════════════════════════════════════════════════ */

function ActivityFeed({ items }) {
  if (!items || items.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h2 className="text-base font-semibold text-gray-900 mb-4">Recent Activity</h2>
        <p className="text-sm text-gray-400 text-center py-6">No recent activity</p>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
      <h2 className="text-base font-semibold text-gray-900 mb-4">Recent Activity</h2>
      <div className="space-y-1">
        {items.map((item) => (
          <Link
            key={item.id}
            href={`/orders/${item.orderId}`}
            className="flex items-start gap-3 px-3 py-2.5 -mx-2 rounded-lg hover:bg-gray-50 transition-colors group"
          >
            {/* Dot */}
            <span className="mt-1.5 w-2 h-2 rounded-full bg-teal-400 shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm text-gray-900">
                <span className="font-mono font-medium">#{item.orderNumber}</span>
                {' → '}
                <span className="font-medium">{STATUS_LABELS[item.status] || item.status}</span>
                {item.triggeredBy && item.triggeredBy !== 'System' && (
                  <span className="text-gray-500"> by {item.triggeredBy}</span>
                )}
              </p>
              <p className="text-xs text-gray-400 mt-0.5">{item.timeAgo}</p>
            </div>
            <svg className="w-4 h-4 text-gray-300 group-hover:text-gray-500 mt-1 shrink-0 transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
            </svg>
          </Link>
        ))}
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════
   Skeleton
   ═══════════════════════════════════════════════════════ */

function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="rounded-xl border border-gray-200 bg-gray-50 h-24" />
        ))}
      </div>
      <div className="h-16 rounded-xl border border-gray-200 bg-gray-50" />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="h-48 rounded-xl border border-gray-200 bg-gray-50" />
        <div className="h-48 rounded-xl border border-gray-200 bg-gray-50" />
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════
   Dashboard Page
   ═══════════════════════════════════════════════════════ */

export default function DashboardPage() {
  const { user } = useAuth()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [lastUpdated, setLastUpdated] = useState(null)

  const fetchDashboard = useCallback(async () => {
    try {
      const res = await authFetch('/api/dashboard/stats')
      if (!res.ok) throw new Error('Failed to load dashboard')
      const json = await res.json()
      setData(json)
      setError(null)
      setLastUpdated(new Date())
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchDashboard()
    const interval = setInterval(fetchDashboard, REFRESH_MS)
    return () => clearInterval(interval)
  }, [fetchDashboard])

  return (
    <div className="p-6 lg:p-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-sm text-gray-500 mt-1">
            Welcome back, {user?.firstName}
          </p>
        </div>
        {!loading && (
          <RefreshBar lastUpdated={lastUpdated} onRefresh={fetchDashboard} refreshInterval={REFRESH_MS} />
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="mb-6 flex items-center gap-2 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
          <svg className="w-4 h-4 shrink-0" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
          {error}
          <button onClick={fetchDashboard} className="ml-auto text-red-600 font-medium hover:text-red-800">Retry</button>
        </div>
      )}

      {loading ? (
        <DashboardSkeleton />
      ) : data ? (
        <div className="space-y-6">
          {/* Stat cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              label="Active Orders"
              value={data.stats.activeOrders}
              color="bg-teal-50 text-teal-700 border-teal-200"
            />
            <StatCard
              label="Today's Pickups"
              value={data.stats.todayPickups}
              color="bg-amber-50 text-amber-700 border-amber-200"
            />
            <StatCard
              label="Today's Deliveries"
              value={data.stats.todayDeliveries}
              color="bg-blue-50 text-blue-700 border-blue-200"
            />
            <StatCard
              label="Open Issues"
              value={data.stats.openIssues}
              color={data.stats.openIssues > 0
                ? 'bg-red-50 text-red-700 border-red-200'
                : 'bg-gray-50 text-gray-600 border-gray-200'}
              alert={data.stats.openIssues > 0}
            />
          </div>

          {/* Alerts */}
          {data.alerts.length > 0 ? (
            <div className="space-y-2">
              <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider">Needs Attention</h2>
              <div className="space-y-2">
                {data.alerts.map((alert) => (
                  <AlertCard key={alert.type} alert={alert} />
                ))}
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3 px-4 py-3 rounded-lg bg-green-50 border border-green-200 text-green-700">
              <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span className="text-sm font-medium">All clear! No items need attention right now.</span>
            </div>
          )}

          {/* Grid: Slot Utilization + Activity Feed */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <SlotGrid slots={data.slots} />
            <ActivityFeed items={data.recentActivity} />
          </div>
        </div>
      ) : null}
    </div>
  )
}
