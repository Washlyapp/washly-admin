'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { authFetch } from '@/lib/api'
import { RefreshBar } from '@/components/ui/RefreshBar'
import { SortableHeader } from '@/components/ui/SortableHeader'

/* ═══════════════════════════════════════════════
   Constants
   ═══════════════════════════════════════════════ */

const PAGE_SIZE = 25

const STATUS_GROUPS = [
  {
    label: 'Active',
    statuses: [
      'ORDER_PLACED',
      'PICKUP_ASSIGNED',
      'DRIVER_EN_ROUTE_PICKUP',
      'PICKED_UP',
      'DELIVERED_TO_FACILITY',
      'RECEIVED_BY_FACILITY',
      'INTAKE_COMPLETE',
      'CLEANING_IN_PROGRESS',
      'CLEANING_COMPLETE',
      'DELIVERY_ASSIGNED',
      'DRIVER_EN_ROUTE_DELIVERY',
    ],
  },
  {
    label: 'Completed',
    statuses: ['DELIVERED', 'COMPLETED'],
  },
  {
    label: 'Issues',
    statuses: ['PICKUP_FAILED', 'BILLING_REVIEW', 'ISSUE_REPORTED', 'CANCELLED'],
  },
]

const ALL_STATUSES = STATUS_GROUPS.flatMap((g) => g.statuses)

const STATUS_META = {
  // 🟠 Orange — Admin must act now (assign drivers)
  ORDER_PLACED:            { label: 'Order Placed',            color: 'orange' },
  PICKUP_ASSIGNED:         { label: 'Pickup Assigned',         color: 'orange' },
  DELIVERY_ASSIGNED:       { label: 'Delivery Assigned',       color: 'orange' },
  // 🟡 Yellow — In transit / at facility intake, admin action soon
  DRIVER_EN_ROUTE_PICKUP:  { label: 'Driver En Route (P)',     color: 'yellow' },
  DELIVERED_TO_FACILITY:   { label: 'At Facility',             color: 'yellow' },
  INTAKE_COMPLETE:         { label: 'Intake Complete',         color: 'yellow' },
  DRIVER_EN_ROUTE_DELIVERY:{ label: 'Driver En Route (D)',     color: 'yellow' },
  // 🟢 Green — In good hands, nothing to do
  PICKED_UP:               { label: 'Picked Up',               color: 'green' },
  RECEIVED_BY_FACILITY:    { label: 'Received by Facility',    color: 'green' },
  CLEANING_IN_PROGRESS:    { label: 'Cleaning',                color: 'green' },
  CLEANING_COMPLETE:       { label: 'Cleaning Complete',       color: 'green' },
  DELIVERED:               { label: 'Delivered',               color: 'green' },
  COMPLETED:               { label: 'Completed',               color: 'green' },
  // 🔴 Red — Problems
  PICKUP_FAILED:           { label: 'Pickup Failed',           color: 'red' },
  BILLING_REVIEW:          { label: 'Billing Review',          color: 'red' },
  ISSUE_REPORTED:          { label: 'Issue Reported',          color: 'red' },
  CANCELLED:               { label: 'Cancelled',               color: 'red' },
}

const BADGE_COLORS = {
  orange: 'bg-orange-50 text-orange-700 ring-orange-600/20',
  yellow: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  green:  'bg-green-50 text-green-700 ring-green-600/20',
  red:    'bg-red-50 text-red-700 ring-red-600/20',
}

const FLAGGED_STATUSES = new Set(['BILLING_REVIEW', 'ISSUE_REPORTED', 'PICKUP_FAILED'])

/* ═══════════════════════════════════════════════
   Small components
   ═══════════════════════════════════════════════ */

function StatusBadge({ status }) {
  const meta = STATUS_META[status] || { label: status, color: 'blue' }
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${BADGE_COLORS[meta.color]}`}>
      {meta.label}
    </span>
  )
}

function ServiceIcon({ type }) {
  if (type === 'WET') {
    return (
      <span title="Wet cleaning" className="inline-flex items-center gap-1 text-blue-500">
        {/* water droplet */}
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.69l5.66 5.66a8 8 0 11-11.31 0L12 2.69z"/></svg>
        <span className="text-xs text-gray-600">Wet</span>
      </span>
    )
  }
  if (type === 'DRY') {
    return (
      <span title="Dry cleaning" className="inline-flex items-center gap-1 text-purple-500">
        {/* hanger */}
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M12 3a1 1 0 011 1v1"/><path d="M18.4 12.8L12 7l-6.4 5.8A2 2 0 007 16h10a2 2 0 001.4-3.2z"/></svg>
        <span className="text-xs text-gray-600">Dry</span>
      </span>
    )
  }
  // BOTH
  return (
    <span title="Wet + Dry" className="inline-flex items-center gap-1">
      <svg className="w-4 h-4 text-blue-500" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.69l5.66 5.66a8 8 0 11-11.31 0L12 2.69z"/></svg>
      <svg className="w-4 h-4 text-purple-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M12 3a1 1 0 011 1v1"/><path d="M18.4 12.8L12 7l-6.4 5.8A2 2 0 007 16h10a2 2 0 001.4-3.2z"/></svg>
      <span className="text-xs text-gray-600">Both</span>
    </span>
  )
}

function ExpressBadge() {
  return (
    <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-600/20">
      <svg className="w-3 h-3" viewBox="0 0 20 20" fill="currentColor"><path d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.381z"/></svg>
      Express
    </span>
  )
}

function AlertIcon() {
  return (
    <span title="Needs attention" className="text-red-500">
      <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
        <path fillRule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 6a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 6zm0 9a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd"/>
      </svg>
    </span>
  )
}

function fmtDate(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric',
  })
}

function fmtSlot(slot) {
  if (!slot) return ''
  return slot
}

/* ═══════════════════════════════════════════════
   Skeleton loader
   ═══════════════════════════════════════════════ */

function SkeletonRow() {
  return (
    <tr className="animate-pulse">
      {Array.from({ length: 8 }).map((_, i) => (
        <td key={i} className="px-5 py-4">
          <div className="h-4 bg-gray-100 rounded w-full max-w-[120px]" />
        </td>
      ))}
    </tr>
  )
}

/* ═══════════════════════════════════════════════
   Multi-select Status Dropdown
   ═══════════════════════════════════════════════ */

function StatusFilter({ selected, onChange }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  // Close on outside click
  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const toggle = (status) => {
    const next = new Set(selected)
    if (next.has(status)) next.delete(status)
    else next.add(status)
    onChange(next)
  }

  const toggleGroup = (statuses) => {
    const allSelected = statuses.every((s) => selected.has(s))
    const next = new Set(selected)
    statuses.forEach((s) => (allSelected ? next.delete(s) : next.add(s)))
    onChange(next)
  }

  const label = selected.size === 0
    ? 'All statuses'
    : selected.size === 1
      ? STATUS_META[[...selected][0]]?.label || [...selected][0]
      : `${selected.size} statuses`

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 h-9 px-3 text-sm border border-gray-300 rounded-lg bg-white hover:bg-gray-50 transition-colors min-w-[150px]"
      >
        <span className="truncate flex-1 text-left">{label}</span>
        <svg className="w-4 h-4 text-gray-400 shrink-0" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clipRule="evenodd"/></svg>
      </button>

      {open && (
        <div className="absolute z-30 mt-1 w-64 bg-white rounded-lg border border-gray-200 shadow-lg py-1 max-h-80 overflow-y-auto">
          {/* Clear button */}
          {selected.size > 0 && (
            <button
              onClick={() => onChange(new Set())}
              className="w-full text-left px-3 py-1.5 text-xs text-teal-600 hover:bg-gray-50 font-medium"
            >
              Clear all
            </button>
          )}

          {STATUS_GROUPS.map((group) => {
            const allSelected = group.statuses.every((s) => selected.has(s))
            return (
              <div key={group.label}>
                {/* Group header */}
                <button
                  onClick={() => toggleGroup(group.statuses)}
                  className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-gray-500 uppercase tracking-wider hover:bg-gray-50"
                >
                  <input type="checkbox" readOnly checked={allSelected} className="rounded border-gray-300 text-teal-500 focus:ring-teal-500 h-3.5 w-3.5" />
                  {group.label}
                </button>

                {/* Individual statuses */}
                {group.statuses.map((s) => {
                  const meta = STATUS_META[s]
                  return (
                    <label
                      key={s}
                      className="flex items-center gap-2 px-3 pl-7 py-1.5 text-sm text-gray-700 hover:bg-gray-50 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={selected.has(s)}
                        onChange={() => toggle(s)}
                        className="rounded border-gray-300 text-teal-500 focus:ring-teal-500 h-3.5 w-3.5"
                      />
                      <StatusBadge status={s} />
                    </label>
                  )
                })}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

/* ═══════════════════════════════════════════════
   Pagination
   ═══════════════════════════════════════════════ */

function Pagination({ page, totalPages, total, onPageChange }) {
  if (totalPages <= 1) return null

  // Build page number window
  const pages = []
  const start = Math.max(1, page - 2)
  const end = Math.min(totalPages, page + 2)
  for (let i = start; i <= end; i++) pages.push(i)

  return (
    <div className="flex items-center justify-between border-t border-gray-200 bg-white px-5 py-3">
      <p className="text-sm text-gray-500">
        Showing <span className="font-medium">{(page - 1) * PAGE_SIZE + 1}</span>–
        <span className="font-medium">{Math.min(page * PAGE_SIZE, total)}</span> of{' '}
        <span className="font-medium">{total}</span> orders
      </p>

      <nav className="flex items-center gap-1">
        <button
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          className="px-2.5 py-1.5 text-sm rounded-md border border-gray-300 text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Prev
        </button>

        {start > 1 && (
          <>
            <button onClick={() => onPageChange(1)} className="px-2.5 py-1.5 text-sm rounded-md border border-gray-300 text-gray-600 hover:bg-gray-50">1</button>
            {start > 2 && <span className="px-1 text-gray-400">…</span>}
          </>
        )}

        {pages.map((p) => (
          <button
            key={p}
            onClick={() => onPageChange(p)}
            className={`px-2.5 py-1.5 text-sm rounded-md border ${
              p === page
                ? 'border-teal-500 bg-teal-50 text-teal-700 font-medium'
                : 'border-gray-300 text-gray-600 hover:bg-gray-50'
            }`}
          >
            {p}
          </button>
        ))}

        {end < totalPages && (
          <>
            {end < totalPages - 1 && <span className="px-1 text-gray-400">…</span>}
            <button onClick={() => onPageChange(totalPages)} className="px-2.5 py-1.5 text-sm rounded-md border border-gray-300 text-gray-600 hover:bg-gray-50">{totalPages}</button>
          </>
        )}

        <button
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          className="px-2.5 py-1.5 text-sm rounded-md border border-gray-300 text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Next
        </button>
      </nav>
    </div>
  )
}

/* ═══════════════════════════════════════════════
   Main Page
   ═══════════════════════════════════════════════ */

export default function OrdersPage() {
  const router = useRouter()

  // Filters
  const [selectedStatuses, setSelectedStatuses] = useState(new Set())
  const [serviceType, setServiceType] = useState('')
  const [expressOnly, setExpressOnly] = useState(false)
  const [flaggedOnly, setFlaggedOnly] = useState(false)
  const [search, setSearch] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  // Sorting
  const [sort, setSort] = useState('created_at')
  const [sortDir, setSortDir] = useState('desc')

  // Data
  const [orders, setOrders] = useState([])
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [lastUpdated, setLastUpdated] = useState(null)
  const REFRESH_MS = 30_000
  const refreshRef = useRef(null)

  // Debounce search
  const [debouncedSearch, setDebouncedSearch] = useState('')
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 350)
    return () => clearTimeout(t)
  }, [search])

  // Reset to page 1 when filters change
  useEffect(() => {
    setPage(1)
  }, [selectedStatuses, serviceType, expressOnly, flaggedOnly, debouncedSearch, dateFrom, dateTo, sort, sortDir])

  // Fetch orders
  const fetchOrders = useCallback(async () => {
    setLoading(true)
    setError(null)

    try {
      const qp = new URLSearchParams()
      qp.set('page', String(page))
      qp.set('limit', String(PAGE_SIZE))
      qp.set('sort', sort)
      qp.set('dir', sortDir)

      if (flaggedOnly) {
        qp.set('flagged', 'true')
      } else if (selectedStatuses.size > 0) {
        qp.set('statuses', [...selectedStatuses].join(','))
      }

      if (serviceType) qp.set('service', serviceType)
      if (expressOnly) qp.set('express', 'true')
      if (debouncedSearch) qp.set('search', debouncedSearch)
      if (dateFrom) qp.set('from', dateFrom)
      if (dateTo) qp.set('to', dateTo)

      const res = await authFetch(`/api/orders?${qp.toString()}`)
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error || 'Failed to load orders')
      }

      const data = await res.json()
      setOrders(data.orders)
      setTotal(data.total)
      setTotalPages(data.totalPages)
      setLastUpdated(new Date())
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [page, selectedStatuses, serviceType, expressOnly, flaggedOnly, debouncedSearch, dateFrom, dateTo, sort, sortDir])

  useEffect(() => {
    fetchOrders()
    clearInterval(refreshRef.current)
    refreshRef.current = setInterval(fetchOrders, REFRESH_MS)
    return () => clearInterval(refreshRef.current)
  }, [fetchOrders])

  const handleSort = (field, dir) => {
    setSort(field)
    setSortDir(dir)
  }

  const activeFilterCount =
    (selectedStatuses.size > 0 ? 1 : 0) +
    (serviceType ? 1 : 0) +
    (expressOnly ? 1 : 0) +
    (flaggedOnly ? 1 : 0) +
    (dateFrom || dateTo ? 1 : 0) +
    (debouncedSearch ? 1 : 0)

  const clearFilters = () => {
    setSelectedStatuses(new Set())
    setServiceType('')
    setExpressOnly(false)
    setFlaggedOnly(false)
    setSearch('')
    setDateFrom('')
    setDateTo('')
  }

  return (
    <div className="p-6 lg:p-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Orders</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {loading ? 'Loading…' : `${total} order${total !== 1 ? 's' : ''}`}
          </p>
        </div>
        {!loading && (
          <RefreshBar lastUpdated={lastUpdated} onRefresh={fetchOrders} refreshInterval={REFRESH_MS} />
        )}
      </div>

      {/* ── Filter Bar ── */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm mb-6">
        <div className="p-4 flex flex-wrap items-center gap-3">
          {/* Search */}
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.329a.75.75 0 11-1.06 1.06l-3.329-3.328A7 7 0 012 9z" clipRule="evenodd"/>
            </svg>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search order # or name…"
              className="w-full h-9 pl-9 pr-3 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent placeholder:text-gray-400"
            />
          </div>

          {/* Status multi-select */}
          <StatusFilter selected={selectedStatuses} onChange={setSelectedStatuses} />

          {/* Service type */}
          <select
            value={serviceType}
            onChange={(e) => setServiceType(e.target.value)}
            className="h-9 px-3 text-sm border border-gray-300 rounded-lg bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-teal-500"
          >
            <option value="">All services</option>
            <option value="WET">Wet</option>
            <option value="DRY">Dry</option>
            <option value="BOTH">Both</option>
          </select>

          {/* Express toggle */}
          <label className="flex items-center gap-1.5 h-9 px-3 text-sm border border-gray-300 rounded-lg bg-white hover:bg-gray-50 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={expressOnly}
              onChange={(e) => setExpressOnly(e.target.checked)}
              className="rounded border-gray-300 text-teal-500 focus:ring-teal-500 h-3.5 w-3.5"
            />
            <svg className="w-3.5 h-3.5 text-amber-500" viewBox="0 0 20 20" fill="currentColor"><path d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.381z"/></svg>
            Express
          </label>

          {/* Flagged toggle */}
          <label className={`flex items-center gap-1.5 h-9 px-3 text-sm border rounded-lg cursor-pointer select-none transition-colors ${
            flaggedOnly ? 'border-red-300 bg-red-50 text-red-700' : 'border-gray-300 bg-white hover:bg-gray-50 text-gray-700'
          }`}>
            <input
              type="checkbox"
              checked={flaggedOnly}
              onChange={(e) => setFlaggedOnly(e.target.checked)}
              className="rounded border-gray-300 text-red-500 focus:ring-red-500 h-3.5 w-3.5"
            />
            <svg className="w-3.5 h-3.5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 6a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 6zm0 9a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd"/>
            </svg>
            Flagged
          </label>

          {/* Date range */}
          <div className="flex items-center gap-1.5">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="h-9 px-2 text-sm border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              title="Pickup from date"
            />
            <span className="text-gray-400 text-xs">to</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="h-9 px-2 text-sm border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              title="Pickup to date"
            />
          </div>

          {/* Clear filters */}
          {activeFilterCount > 0 && (
            <button
              onClick={clearFilters}
              className="h-9 px-3 text-sm text-teal-600 hover:text-teal-800 font-medium transition-colors"
            >
              Clear filters ({activeFilterCount})
            </button>
          )}
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="mb-4 flex items-center gap-2 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
          <svg className="w-4 h-4 shrink-0" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
          {error}
          <button onClick={fetchOrders} className="ml-auto text-red-800 underline text-xs">Retry</button>
        </div>
      )}

      {/* ── Table ── */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-100">
            <thead>
              <tr className="bg-gray-50">
                <SortableHeader label="Order" field="order_number" currentSort={sort} currentDir={sortDir} onSort={handleSort} />
                <th className="px-5 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Customer</th>
                <SortableHeader label="Service" field="service_type" currentSort={sort} currentDir={sortDir} onSort={handleSort} />
                <SortableHeader label="Status" field="status" currentSort={sort} currentDir={sortDir} onSort={handleSort} />
                <SortableHeader label="Pickup" field="pickup_date" currentSort={sort} currentDir={sortDir} onSort={handleSort} />
                <th className="px-5 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider w-[130px]">Delivery</th>
                <th className="px-5 py-3 text-center text-xs font-semibold text-gray-500 uppercase tracking-wider w-[60px]"></th>
                <th className="px-5 py-3 text-center text-xs font-semibold text-gray-500 uppercase tracking-wider w-[40px]"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                // Skeleton
                Array.from({ length: 8 }).map((_, i) => <SkeletonRow key={i} />)
              ) : orders.length === 0 ? (
                // Empty state
                <tr>
                  <td colSpan={8} className="px-5 py-16 text-center">
                    <div className="text-gray-400">
                      <svg className="w-10 h-10 mx-auto mb-3 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15a2.25 2.25 0 012.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25z" />
                      </svg>
                      <p className="text-sm font-medium text-gray-500 mb-1">No orders found</p>
                      <p className="text-xs text-gray-400">
                        {activeFilterCount > 0 ? 'Try adjusting your filters.' : 'Orders will appear here once customers place them.'}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                orders.map((order) => (
                  <tr
                    key={order.id}
                    onClick={() => router.push(`/orders/${order.id}`)}
                    className="hover:bg-gray-50/60 cursor-pointer transition-colors"
                  >
                    {/* Order # */}
                    <td className="px-5 py-4 text-sm font-mono font-semibold text-gray-900 whitespace-nowrap">
                      #{order.orderNumber}
                    </td>

                    {/* Customer */}
                    <td className="px-5 py-4">
                      <div className="text-sm font-medium text-gray-900 whitespace-nowrap">{order.customer.name}</div>
                      <div className="text-xs text-gray-400 mt-0.5">{order.customer.email}</div>
                    </td>

                    {/* Service */}
                    <td className="px-5 py-4 whitespace-nowrap">
                      <ServiceIcon type={order.serviceType} />
                    </td>

                    {/* Status */}
                    <td className="px-5 py-4 whitespace-nowrap">
                      <StatusBadge status={order.status} />
                    </td>

                    {/* Pickup */}
                    <td className="px-5 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-700">{fmtDate(order.pickupDate)}</div>
                      {order.pickupSlot && (
                        <div className="text-[11px] text-gray-400 mt-0.5">{fmtSlot(order.pickupSlot)}</div>
                      )}
                    </td>

                    {/* Delivery */}
                    <td className="px-5 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-700">{fmtDate(order.deliveryDate)}</div>
                      {order.deliverySlot && (
                        <div className="text-[11px] text-gray-400 mt-0.5">{fmtSlot(order.deliverySlot)}</div>
                      )}
                    </td>

                    {/* Express */}
                    <td className="px-5 py-4 text-center whitespace-nowrap">
                      {order.isExpress && <ExpressBadge />}
                    </td>

                    {/* Alert */}
                    <td className="px-5 py-4 text-center">
                      {FLAGGED_STATUSES.has(order.status) && <AlertIcon />}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {!loading && (
          <Pagination
            page={page}
            totalPages={totalPages}
            total={total}
            onPageChange={setPage}
          />
        )}
      </div>
    </div>
  )
}
