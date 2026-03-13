'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { authFetch } from '@/lib/api'
import Link from 'next/link'
import { RefreshBar } from '@/components/ui/RefreshBar'
import { SortableHeader } from '@/components/ui/SortableHeader'

const PAGE_SIZE = 25
const DEBOUNCE_MS = 300

/* ═══════════════════════════════════════════════════════
   Status badge
   ═══════════════════════════════════════════════════════ */

const BADGE_COLORS = {
  ORDER_PLACED: 'bg-blue-50 text-blue-700 ring-blue-600/20',
  PICKUP_ASSIGNED: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  DRIVER_EN_ROUTE_PICKUP: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  PICKED_UP: 'bg-violet-50 text-violet-700 ring-violet-600/20',
  DELIVERED_TO_FACILITY: 'bg-purple-50 text-purple-700 ring-purple-600/20',
  RECEIVED_BY_FACILITY: 'bg-purple-50 text-purple-700 ring-purple-600/20',
  INTAKE_COMPLETE: 'bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-600/20',
  CLEANING_IN_PROGRESS: 'bg-cyan-50 text-cyan-700 ring-cyan-600/20',
  CLEANING_COMPLETE: 'bg-teal-50 text-teal-700 ring-teal-600/20',
  DELIVERY_ASSIGNED: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  DRIVER_EN_ROUTE_DELIVERY: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  DELIVERED: 'bg-green-50 text-green-700 ring-green-600/20',
  COMPLETED: 'bg-green-50 text-green-700 ring-green-600/20',
  PICKUP_FAILED: 'bg-red-50 text-red-700 ring-red-600/20',
  DELIVERY_FAILED: 'bg-red-50 text-red-700 ring-red-600/20',
  BILLING_REVIEW: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  ISSUE_REPORTED: 'bg-orange-50 text-orange-700 ring-orange-600/20',
  CANCELLED: 'bg-gray-50 text-gray-600 ring-gray-500/20',
}

const STATUS_LABELS = {
  ORDER_PLACED: 'Placed',
  PICKUP_ASSIGNED: 'Pickup Assigned',
  DRIVER_EN_ROUTE_PICKUP: 'En Route (P)',
  PICKED_UP: 'Picked Up',
  DELIVERED_TO_FACILITY: 'At Facility',
  RECEIVED_BY_FACILITY: 'Received',
  INTAKE_COMPLETE: 'Intake Done',
  CLEANING_IN_PROGRESS: 'Cleaning',
  CLEANING_COMPLETE: 'Clean Done',
  DELIVERY_ASSIGNED: 'Delivery Assigned',
  DRIVER_EN_ROUTE_DELIVERY: 'En Route (D)',
  DELIVERED: 'Delivered',
  COMPLETED: 'Completed',
  PICKUP_FAILED: 'Pickup Failed',
  DELIVERY_FAILED: 'Delivery Failed',
  BILLING_REVIEW: 'Billing Review',
  ISSUE_REPORTED: 'Issue',
  CANCELLED: 'Cancelled',
}

function StatusBadge({ status }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${BADGE_COLORS[status] || 'bg-gray-50 text-gray-600 ring-gray-500/20'}`}>
      {STATUS_LABELS[status] || status}
    </span>
  )
}

/* ═══════════════════════════════════════════════════════
   Issue status badge
   ═══════════════════════════════════════════════════════ */

const ISSUE_BADGE = {
  OPEN: 'bg-red-50 text-red-700 ring-red-600/20',
  IN_PROGRESS: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  RESOLVED: 'bg-green-50 text-green-700 ring-green-600/20',
}

/* ═══════════════════════════════════════════════════════
   Helpers
   ═══════════════════════════════════════════════════════ */

function fmtDate(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function fmtCurrency(val) {
  if (val === null || val === undefined || val === 0) return '—'
  return `${Number(val).toLocaleString('ro-RO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })} RON`
}

function timeAgo(iso) {
  if (!iso) return ''
  const diff = Date.now() - new Date(iso).getTime()
  const days = Math.floor(diff / 86400000)
  if (days > 365) return `${Math.floor(days / 365)}y ago`
  if (days > 30) return `${Math.floor(days / 30)}mo ago`
  if (days > 0) return `${days}d ago`
  const hrs = Math.floor(diff / 3600000)
  if (hrs > 0) return `${hrs}h ago`
  return 'today'
}

/* ═══════════════════════════════════════════════════════
   Customer Detail Slide-Over
   ═══════════════════════════════════════════════════════ */

function CustomerSlideOver({ customerId, onClose }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Escape to close
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  useEffect(() => {
    if (!customerId) return
    setLoading(true)
    setError(null)
    authFetch(`/api/users/${customerId}`)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load customer')
        return res.json()
      })
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [customerId])

  if (!customerId) return null

  const c = data?.customer
  const whatsappLink = c?.phone
    ? `https://wa.me/${c.phone.replace(/[^0-9+]/g, '')}?text=Hi%20${encodeURIComponent(c.firstName || c.name)},%20this%20is%20Washly%20support.`
    : null

  return (
    <>
      {/* Overlay */}
      <div className="fixed inset-0 bg-black/30 z-40" onClick={onClose} />

      {/* Panel */}
      <div className="fixed inset-y-0 right-0 z-50 w-full max-w-xl bg-white shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 bg-gray-50">
          <h2 className="text-lg font-semibold text-gray-900">Customer Detail</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-200 transition-colors">
            <svg className="w-5 h-5 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <div className="w-6 h-6 border-2 border-teal-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : error ? (
            <div className="text-center py-8">
              <p className="text-red-600 text-sm">{error}</p>
            </div>
          ) : data ? (
            <>
              {/* Customer info */}
              <div>
                <h3 className="text-xl font-bold text-gray-900">{c.name}</h3>
                <div className="mt-2 space-y-1">
                  {c.email && <p className="text-sm text-gray-600">{c.email}</p>}
                  {c.phone && <p className="text-sm text-gray-600">{c.phone}</p>}
                  {c.washlyPlus && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 text-xs font-semibold">
                      <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10.868 2.884c-.321-.772-1.415-.772-1.736 0l-1.83 4.401-4.753.381c-.833.067-1.171 1.107-.536 1.651l3.62 3.102-1.106 4.637c-.194.813.691 1.456 1.405 1.02L10 15.591l4.069 2.485c.713.436 1.598-.207 1.404-1.02l-1.106-4.637 3.62-3.102c.635-.544.297-1.584-.536-1.65l-4.752-.382-1.831-4.401z" clipRule="evenodd" />
                      </svg>
                      Washly+
                    </span>
                  )}
                </div>
                {whatsappLink && (
                  <a
                    href={whatsappLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 mt-3 px-4 py-2 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 transition-colors"
                  >
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z" />
                      <path d="M12 0C5.373 0 0 5.373 0 12c0 2.125.553 4.12 1.522 5.857L0 24l6.335-1.652A11.95 11.95 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 21.75c-1.97 0-3.834-.53-5.445-1.477l-.39-.232-3.758.98.998-3.648-.255-.404A9.71 9.71 0 012.25 12C2.25 6.615 6.615 2.25 12 2.25S21.75 6.615 21.75 12 17.385 21.75 12 21.75z" />
                    </svg>
                    WhatsApp
                  </a>
                )}
              </div>

              {/* Stats */}
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-gray-50 rounded-lg p-3 text-center">
                  <div className="text-2xl font-bold text-gray-900">{data.stats.totalOrders}</div>
                  <div className="text-xs text-gray-500 mt-0.5">Total Orders</div>
                </div>
                <div className="bg-gray-50 rounded-lg p-3 text-center">
                  <div className="text-2xl font-bold text-gray-900">{fmtCurrency(data.stats.totalSpent)}</div>
                  <div className="text-xs text-gray-500 mt-0.5">Lifetime Value</div>
                </div>
                <div className="bg-gray-50 rounded-lg p-3 text-center">
                  <div className="text-2xl font-bold text-gray-900">{timeAgo(c.createdAt)}</div>
                  <div className="text-xs text-gray-500 mt-0.5">Member Since</div>
                </div>
              </div>

              {/* Addresses */}
              {data.addresses.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold text-gray-700 mb-2">Addresses</h4>
                  <div className="space-y-1.5">
                    {data.addresses.map((addr, i) => (
                      <div key={i} className="text-sm text-gray-600 bg-gray-50 rounded-lg px-3 py-2">
                        {addr}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Order History */}
              <div>
                <h4 className="text-sm font-semibold text-gray-700 mb-2">
                  Order History ({data.orders.length})
                </h4>
                {data.orders.length > 0 ? (
                  <div className="space-y-1">
                    {data.orders.map((o) => (
                      <Link
                        key={o.id}
                        href={`/orders/${o.id}`}
                        className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-gray-50 transition-colors group"
                      >
                        <span className="text-sm font-mono font-medium text-gray-900">#{o.orderNumber}</span>
                        <StatusBadge status={o.status} />
                        <span className="text-xs text-gray-400 ml-auto">{fmtDate(o.createdAt)}</span>
                        {o.finalCharge > 0 && (
                          <span className="text-xs font-medium text-gray-600">{fmtCurrency(o.finalCharge)}</span>
                        )}
                        <svg className="w-4 h-4 text-gray-300 group-hover:text-gray-500 shrink-0 transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                        </svg>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-gray-400">No orders yet</p>
                )}
              </div>

              {/* Active Issues */}
              {data.issues.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold text-gray-700 mb-2">
                    Issues ({data.issues.length})
                  </h4>
                  <div className="space-y-1.5">
                    {data.issues.map((issue) => (
                      <div key={issue.id} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-gray-50 text-sm">
                        <span className="font-mono font-medium text-gray-700">#{issue.orderNumber}</span>
                        <span className="text-gray-600">{issue.category}</span>
                        <span className={`ml-auto inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${ISSUE_BADGE[issue.status] || 'bg-gray-50 text-gray-600 ring-gray-500/20'}`}>
                          {issue.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Notes */}
              {data.notes.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold text-gray-700 mb-2">Notes</h4>
                  <div className="space-y-2">
                    {data.notes.map((note) => (
                      <div key={note.id} className="text-sm border-l-2 border-gray-200 pl-3 py-1">
                        <p className="text-gray-700">{note.content}</p>
                        <p className="text-xs text-gray-400 mt-1">
                          {note.authorName} · {fmtDate(note.createdAt)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </>
  )
}

/* ═══════════════════════════════════════════════════════
   Main Customers Page
   ═══════════════════════════════════════════════════════ */

export default function CustomersPage() {
  const [customers, setCustomers] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [selectedId, setSelectedId] = useState(null)
  const [lastUpdated, setLastUpdated] = useState(null)
  const [sort, setSort] = useState('created_at')
  const [sortDir, setSortDir] = useState('desc')
  const debounceRef = useRef(null)
  const refreshRef = useRef(null)
  const REFRESH_MS = 30_000

  const fetchCustomers = useCallback(async (p = 1, q = '', s = 'created_at', d = 'desc') => {
    try {
      const params = new URLSearchParams({ page: p, limit: PAGE_SIZE, sort: s, dir: d })
      if (q) params.set('search', q)
      const res = await authFetch(`/api/users?${params}`)
      if (!res.ok) throw new Error('Failed to load customers')
      const data = await res.json()
      setCustomers(data.customers)
      setTotal(data.total)
      setError(null)
      setLastUpdated(new Date())
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  const triggerFetch = useCallback(() => {
    fetchCustomers(page, search, sort, sortDir)
  }, [fetchCustomers, page, search, sort, sortDir])

  // Initial + refresh
  useEffect(() => {
    setLoading(true)
    triggerFetch()
    clearInterval(refreshRef.current)
    refreshRef.current = setInterval(triggerFetch, REFRESH_MS)
    return () => clearInterval(refreshRef.current)
  }, [triggerFetch])

  // Debounced search
  const handleSearch = (value) => {
    setSearch(value)
    clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      setPage(1)
      setLoading(true)
      fetchCustomers(1, value, sort, sortDir)
    }, DEBOUNCE_MS)
  }

  const handlePage = (p) => {
    setPage(p)
    setLoading(true)
    fetchCustomers(p, search, sort, sortDir)
  }

  const handleSort = (field, dir) => {
    setSort(field)
    setSortDir(dir)
    setPage(1)
    setLoading(true)
    fetchCustomers(1, search, field, dir)
  }

  const totalPages = Math.ceil(total / PAGE_SIZE)

  return (
    <div className="p-6 lg:p-8">
      {/* Header + search */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Customers</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {loading ? 'Loading…' : `${total} customer${total !== 1 ? 's' : ''}`}
          </p>
        </div>
        <div className="flex items-center gap-4">
          {!loading && (
            <RefreshBar lastUpdated={lastUpdated} onRefresh={triggerFetch} refreshInterval={REFRESH_MS} />
          )}
          <div className="relative w-full sm:w-72">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
            </svg>
            <input
              type="text"
              value={search}
              onChange={(e) => handleSearch(e.target.value)}
              placeholder="Search name, email, phone…"
              className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
            />
          </div>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="mb-4 flex items-center gap-2 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
          <svg className="w-4 h-4 shrink-0" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
          {error}
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-100">
              <thead>
                <tr className="bg-gray-50">
                  {['Name', 'Email', 'Phone', 'Orders', 'Total Spent', 'Signed Up'].map((col) => (
                    <th key={col} className="px-5 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-5 py-4"><div className="h-4 bg-gray-100 rounded w-28" /></td>
                    <td className="px-5 py-4"><div className="h-4 bg-gray-100 rounded w-36" /></td>
                    <td className="px-5 py-4"><div className="h-4 bg-gray-100 rounded w-24" /></td>
                    <td className="px-5 py-4"><div className="h-4 bg-gray-100 rounded w-10" /></td>
                    <td className="px-5 py-4"><div className="h-4 bg-gray-100 rounded w-16" /></td>
                    <td className="px-5 py-4"><div className="h-4 bg-gray-100 rounded w-20" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : customers.length === 0 ? (
          <div className="py-16 text-center">
            <svg className="w-10 h-10 mx-auto mb-3 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
            </svg>
            <p className="text-sm font-medium text-gray-500 mb-1">{search ? 'No customers match your search' : 'No customers yet'}</p>
            <p className="text-xs text-gray-400">
              {search ? 'Try adjusting your search term.' : 'Customers will appear here once they sign up.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-100">
              <thead>
                <tr className="bg-gray-50">
                  <SortableHeader label="Name" field="first_name" currentSort={sort} currentDir={sortDir} onSort={handleSort} />
                  <SortableHeader label="Email" field="email" currentSort={sort} currentDir={sortDir} onSort={handleSort} />
                  <th className="px-5 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Phone</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Orders</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Total Spent</th>
                  <SortableHeader label="Signed Up" field="created_at" currentSort={sort} currentDir={sortDir} onSort={handleSort} />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {customers.map((c) => (
                  <tr
                    key={c.id}
                    onClick={() => setSelectedId(c.id)}
                    className={`cursor-pointer transition-colors ${
                      selectedId === c.id ? 'bg-teal-50' : 'hover:bg-gray-50/60'
                    }`}
                  >
                    <td className="px-5 py-4 text-sm font-medium text-gray-900 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        {c.name || <span className="text-gray-400">Unknown</span>}
                        {c.washlyPlus && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-purple-100 text-purple-700 text-[10px] font-bold">
                            <svg className="w-2.5 h-2.5" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M10.868 2.884c-.321-.772-1.415-.772-1.736 0l-1.83 4.401-4.753.381c-.833.067-1.171 1.107-.536 1.651l3.62 3.102-1.106 4.637c-.194.813.691 1.456 1.405 1.02L10 15.591l4.069 2.485c.713.436 1.598-.207 1.404-1.02l-1.106-4.637 3.62-3.102c.635-.544.297-1.584-.536-1.65l-4.752-.382-1.831-4.401z" clipRule="evenodd" />
                            </svg>
                            W+
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-4 text-sm text-gray-600">{c.email}</td>
                    <td className="px-5 py-4 text-sm text-gray-600 whitespace-nowrap">
                      {c.phone || <span className="text-gray-300">—</span>}
                    </td>
                    <td className="px-5 py-4 text-sm text-gray-700 font-medium whitespace-nowrap">
                      {c.orderCount}
                    </td>
                    <td className="px-5 py-4 text-sm text-gray-700 whitespace-nowrap">
                      {c.totalSpent > 0 ? fmtCurrency(c.totalSpent) : <span className="text-gray-300">—</span>}
                    </td>
                    <td className="px-5 py-4 text-sm text-gray-500 whitespace-nowrap">
                      {fmtDate(c.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <p className="text-sm text-gray-500">
            Page {page} of {totalPages} · {total} total
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => handlePage(page - 1)}
              disabled={page <= 1}
              className="px-3 py-1.5 text-sm font-medium rounded-lg border border-gray-300 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              Previous
            </button>
            <button
              onClick={() => handlePage(page + 1)}
              disabled={page >= totalPages}
              className="px-3 py-1.5 text-sm font-medium rounded-lg border border-gray-300 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Slide-over */}
      {selectedId && (
        <CustomerSlideOver
          customerId={selectedId}
          onClose={() => setSelectedId(null)}
        />
      )}
    </div>
  )
}
