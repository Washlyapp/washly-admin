'use client'

import { useState, useEffect, useCallback } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { authFetch } from '@/lib/api'

/* ═══════════════════════════════════════════════════════════
   Constants & Helpers
   ═══════════════════════════════════════════════════════════ */

const STATUS_META = {
  // 🟠 Orange — Admin must act now (assign drivers)
  ORDER_PLACED:            { label: 'Order Placed',            color: 'orange' },
  PICKUP_ASSIGNED:         { label: 'Pickup Assigned',         color: 'orange' },
  DELIVERY_ASSIGNED:       { label: 'Delivery Assigned',       color: 'orange' },
  // 🟡 Yellow — In transit / at facility intake, admin action soon
  DRIVER_EN_ROUTE_PICKUP:  { label: 'Driver En Route (Pickup)',color: 'yellow' },
  DELIVERED_TO_FACILITY:   { label: 'At Facility',             color: 'yellow' },
  INTAKE_COMPLETE:         { label: 'Intake Complete',         color: 'yellow' },
  DRIVER_EN_ROUTE_DELIVERY:{ label: 'Driver En Route (Delivery)', color: 'yellow' },
  // 🟢 Green — In good hands, nothing to do
  PICKED_UP:               { label: 'Picked Up',               color: 'green' },
  RECEIVED_BY_FACILITY:    { label: 'Received by Facility',    color: 'green' },
  CLEANING_IN_PROGRESS:    { label: 'Cleaning In Progress',    color: 'green' },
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

function statusLabel(s) { return STATUS_META[s]?.label || s }
function statusColor(s) { return STATUS_META[s]?.color || 'blue' }

function fmtDate(d) {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}
function fmtDateTime(d) {
  if (!d) return '—'
  return new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
}
function fmtCurrency(v) {
  if (v == null) return '—'
  return `$${Number(v).toFixed(2)}`
}
function fmtSlot(s) {
  if (!s) return ''
  return s.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
}
function timeAgo(d) {
  if (!d) return ''
  const diff = Date.now() - new Date(d).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  return `${days}d ago`
}

/* ═══════════════════════════════════════════════════════════
   Sub-components
   ═══════════════════════════════════════════════════════════ */

function StatusBadge({ status, size = 'sm' }) {
  const meta = STATUS_META[status]
  const color = BADGE_COLORS[meta?.color || 'blue']
  const cls = size === 'lg'
    ? 'px-3 py-1 text-sm font-semibold'
    : 'px-2 py-0.5 text-xs font-medium'
  return <span className={`inline-flex items-center rounded-full ring-1 ring-inset ${color} ${cls}`}>{meta?.label || status}</span>
}

function Card({ title, icon, children, className = '' }) {
  return (
    <div className={`bg-white rounded-xl border border-gray-200 shadow-sm ${className}`}>
      {title && (
        <div className="flex items-center gap-2 px-5 py-3.5 border-b border-gray-100">
          {icon}
          <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
        </div>
      )}
      <div className="px-5 py-4">{children}</div>
    </div>
  )
}

function InfoRow({ label, value, mono }) {
  return (
    <div className="flex items-start justify-between py-1.5">
      <span className="text-sm text-gray-500 shrink-0">{label}</span>
      <span className={`text-sm text-gray-900 text-right ml-4 ${mono ? 'font-mono' : ''}`}>{value || '—'}</span>
    </div>
  )
}

function SectionDivider() {
  return <div className="border-t border-gray-100 my-1" />
}

/* ─── Status Timeline ─── */
function StatusTimeline({ log }) {
  if (!log.length) return <p className="text-sm text-gray-400">No status history</p>
  return (
    <div className="relative">
      {log.map((entry, i) => {
        const isLast = i === log.length - 1
        const color = statusColor(entry.status)
        const dotColor = {
          blue: 'bg-blue-500', green: 'bg-green-500',
          amber: 'bg-amber-500', red: 'bg-red-500',
        }[color]
        return (
          <div key={entry.id} className="relative flex gap-3 pb-4 last:pb-0">
            {/* Line */}
            {!isLast && <div className="absolute left-[7px] top-4 bottom-0 w-px bg-gray-200" />}
            {/* Dot */}
            <div className={`relative mt-1 w-[15px] h-[15px] rounded-full border-2 border-white shadow-sm shrink-0 ${dotColor}`} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-medium text-gray-900">{statusLabel(entry.status)}</span>
                <span className="text-xs text-gray-400">{fmtDateTime(entry.createdAt)}</span>
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-xs text-gray-500">by {entry.triggeredBy}</span>
              </div>
              {entry.notes && <p className="text-xs text-gray-500 mt-1">{entry.notes}</p>}
            </div>
          </div>
        )
      })}
    </div>
  )
}

/* ─── Assign Driver Modal ─── */
function AssignDriverModal({ title, drivers, currentDriverId, onAssign, onClose }) {
  const [selected, setSelected] = useState(currentDriverId || '')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async () => {
    if (!selected) return
    setLoading(true)
    await onAssign(selected)
    setLoading(false)
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-xl w-full max-w-sm mx-4 p-5" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-base font-semibold text-gray-900 mb-4">{title}</h3>
        <select
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
        >
          <option value="">Select a driver...</option>
          {drivers.map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>
        <div className="flex justify-end gap-2 mt-4">
          <button onClick={onClose} className="px-3 py-1.5 text-sm text-gray-600 hover:text-gray-900">Cancel</button>
          <button
            onClick={handleSubmit}
            disabled={!selected || loading}
            className="px-4 py-1.5 text-sm font-medium text-white bg-teal-600 hover:bg-teal-700 rounded-lg disabled:opacity-50"
          >
            {loading ? 'Assigning...' : 'Assign'}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ─── Reschedule Modal ─── */
function RescheduleModal({ type, currentDate, currentSlot, onSave, onClose }) {
  const [date, setDate] = useState(currentDate || '')
  const [slot, setSlot] = useState(currentSlot || '')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async () => {
    if (!date) return
    setLoading(true)
    await onSave(date, slot)
    setLoading(false)
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-xl w-full max-w-sm mx-4 p-5" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-base font-semibold text-gray-900 mb-4">Reschedule {type}</h3>
        <div className="space-y-3">
          <div>
            <label className="block text-sm text-gray-600 mb-1">Date</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-teal-500 focus:border-teal-500" />
          </div>
          <div>
            <label className="block text-sm text-gray-600 mb-1">Time Slot</label>
            <select value={slot} onChange={(e) => setSlot(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-teal-500 focus:border-teal-500">
              <option value="">Select slot...</option>
              <option value="morning">Morning (8am–12pm)</option>
              <option value="afternoon">Afternoon (12pm–5pm)</option>
              <option value="evening">Evening (5pm–9pm)</option>
            </select>
          </div>
        </div>
        <div className="flex justify-end gap-2 mt-4">
          <button onClick={onClose} className="px-3 py-1.5 text-sm text-gray-600 hover:text-gray-900">Cancel</button>
          <button onClick={handleSubmit} disabled={!date || loading}
            className="px-4 py-1.5 text-sm font-medium text-white bg-teal-600 hover:bg-teal-700 rounded-lg disabled:opacity-50">
            {loading ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ─── Confirm Modal ─── */
function ConfirmModal({ title, message, confirmLabel, confirmColor = 'red', onConfirm, onClose }) {
  const [loading, setLoading] = useState(false)
  const colors = {
    red: 'bg-red-600 hover:bg-red-700',
    teal: 'bg-teal-600 hover:bg-teal-700',
  }
  const handleConfirm = async () => {
    setLoading(true)
    await onConfirm()
    setLoading(false)
    onClose()
  }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-xl w-full max-w-sm mx-4 p-5" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-base font-semibold text-gray-900 mb-2">{title}</h3>
        <p className="text-sm text-gray-600 mb-4">{message}</p>
        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="px-3 py-1.5 text-sm text-gray-600 hover:text-gray-900">Cancel</button>
          <button onClick={handleConfirm} disabled={loading}
            className={`px-4 py-1.5 text-sm font-medium text-white rounded-lg disabled:opacity-50 ${colors[confirmColor]}`}>
            {loading ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ─── Loading Skeleton ─── */
function OrderDetailSkeleton() {
  return (
    <div className="p-6 lg:p-8 animate-pulse">
      <div className="h-4 w-40 bg-gray-200 rounded mb-6" />
      <div className="flex items-center gap-4 mb-6">
        <div className="h-8 w-32 bg-gray-200 rounded" />
        <div className="h-6 w-24 bg-gray-200 rounded-full" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          {[1, 2, 3].map(i => <div key={i} className="h-48 bg-gray-100 rounded-xl" />)}
        </div>
        <div className="space-y-5">
          {[1, 2].map(i => <div key={i} className="h-64 bg-gray-100 rounded-xl" />)}
        </div>
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════
   Icons
   ═══════════════════════════════════════════════════════════ */

const Icons = {
  timeline: <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>,
  items: <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M8.25 6.75h12M8.25 12h12m-12 5.25h12M3.75 6.75h.007v.008H3.75V6.75zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zM3.75 12h.007v.008H3.75V12zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm-.375 5.25h.007v.008H3.75v-.008zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" /></svg>,
  pickup: <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M8.25 18.75a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h6m-9 0H3.375a1.125 1.125 0 01-1.125-1.125V14.25m17.25 4.5a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h1.125c.621 0 1.129-.504 1.09-1.124a17.902 17.902 0 00-3.213-9.193 2.056 2.056 0 00-1.58-.86H14.25M16.5 18.75h-2.25m0-11.177v-.958c0-.568-.422-1.048-.987-1.106a48.554 48.554 0 00-10.026 0 1.106 1.106 0 00-.987 1.106v7.635m12-6.677v6.677m0 4.5v-4.5m0 0h-12" /></svg>,
  facility: <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M2.25 21h19.5m-18-18v18m10.5-18v18m6-13.5V21M6.75 6.75h.75m-.75 3h.75m-.75 3h.75m3-6h.75m-.75 3h.75m-.75 3h.75M6.75 21v-3.375c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21M3 3h12m-.75 4.5H21m-3.75 3.75h.008v.008h-.008v-.008zm0 3h.008v.008h-.008v-.008zm0 3h.008v.008h-.008v-.008z" /></svg>,
  delivery: <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M21 7.5l-2.25-1.313M21 7.5v2.25m0-2.25l-2.25 1.313M3 7.5l2.25-1.313M3 7.5l2.25 1.313M3 7.5v2.25m9 3l2.25-1.313M12 12.75l-2.25-1.313M12 12.75V15m0 6.75l2.25-1.313M12 21.75V19.5m0 2.25l-2.25-1.313m0-16.875L12 2.25l2.25 1.313M21 14.25v2.25l-2.25 1.313m-13.5 0L3 16.5v-2.25" /></svg>,
  billing: <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18.75a60.07 60.07 0 0115.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 013 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 00-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 01-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 003 15h-.75M15 10.5a3 3 0 11-6 0 3 3 0 016 0zm3 0h.008v.008H18V10.5zm-12 0h.008v.008H6V10.5z" /></svg>,
  issues: <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" /></svg>,
  notes: <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M7.5 8.25h9m-9 3H12m-9.75 1.51c0 1.6 1.123 2.994 2.707 3.227 1.087.16 2.185.283 3.293.369V21l4.076-4.076a1.526 1.526 0 011.037-.443 48.282 48.282 0 005.68-.494c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z" /></svg>,
}

/* ═══════════════════════════════════════════════════════════
   Main Page
   ═══════════════════════════════════════════════════════════ */

export default function OrderDetailPage() {
  const { id } = useParams()
  const router = useRouter()

  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Drivers list for assignment
  const [drivers, setDrivers] = useState([])

  // Modals
  const [modal, setModal] = useState(null) // 'assign-pickup' | 'assign-delivery' | 'reschedule-pickup' | 'reschedule-delivery' | 'cancel' | 'refund'

  // Notes
  const [newNote, setNewNote] = useState('')
  const [addingNote, setAddingNote] = useState(false)

  const fetchOrder = useCallback(async () => {
    try {
      const res = await authFetch(`/api/orders/${id}`)
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Failed to load order')
      }
      const data = await res.json()
      setOrder(data)
      setError(null)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [id])

  const fetchDrivers = useCallback(async () => {
    try {
      const res = await authFetch('/api/staff/drivers')
      if (res.ok) {
        const data = await res.json()
        setDrivers(data)
      }
    } catch { /* ignore */ }
  }, [])

  useEffect(() => { fetchOrder(); fetchDrivers() }, [fetchOrder, fetchDrivers])

  /* ── Actions ── */
  const updateOrder = async (fields) => {
    try {
      const res = await authFetch(`/api/orders/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(fields),
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Update failed')
      }
      await fetchOrder()
    } catch (err) {
      alert(err.message)
    }
  }

  const handleAddNote = async () => {
    if (!newNote.trim()) return
    setAddingNote(true)
    try {
      const res = await authFetch(`/api/orders/${id}/notes`, {
        method: 'POST',
        body: JSON.stringify({ content: newNote.trim() }),
      })
      if (!res.ok) throw new Error('Failed to add note')
      setNewNote('')
      await fetchOrder()
    } catch (err) {
      alert(err.message)
    } finally {
      setAddingNote(false)
    }
  }

  const whatsappLink = (phone) => {
    if (!phone) return null
    const cleaned = phone.replace(/\D/g, '')
    return `https://wa.me/${cleaned}`
  }

  /* ── Render ── */
  if (loading) return <OrderDetailSkeleton />
  if (error) return (
    <div className="p-6 lg:p-8">
      <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
        <p className="text-red-700 font-medium">Error loading order</p>
        <p className="text-sm text-red-600 mt-1">{error}</p>
        <button onClick={() => { setLoading(true); setError(null); fetchOrder() }}
          className="mt-3 px-4 py-1.5 text-sm font-medium text-red-700 bg-white border border-red-300 rounded-lg hover:bg-red-50">
          Retry
        </button>
      </div>
    </div>
  )
  if (!order) return null

  const canCancel = !['COMPLETED', 'CANCELLED', 'DELIVERED'].includes(order.status)
  const canAssignPickup = ['ORDER_PLACED'].includes(order.status) || !order.pickup.driver
  const canAssignDelivery = ['CLEANING_COMPLETE'].includes(order.status) || !order.delivery.driver

  return (
    <div className="p-6 lg:p-8">
      {/* ── Breadcrumb ── */}
      <nav className="flex items-center gap-1.5 text-sm text-gray-500 mb-5">
        <Link href="/orders" className="hover:text-gray-900 transition-colors">Orders</Link>
        <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M7.21 14.77a.75.75 0 01.02-1.06L11.168 10 7.23 6.29a.75.75 0 111.04-1.08l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 01-1.06-.02z" clipRule="evenodd"/></svg>
        <span className="text-gray-900 font-medium">#{order.orderNumber}</span>
      </nav>

      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold text-gray-900">Order #{order.orderNumber}</h1>
            <StatusBadge status={order.status} size="lg" />
            {order.isExpress && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20">
                <svg className="w-3 h-3" viewBox="0 0 20 20" fill="currentColor"><path d="M11.983 1.907a.75.75 0 00-1.292-.657l-8.5 9.5A.75.75 0 002.75 12h6.572l-1.305 6.093a.75.75 0 001.292.657l8.5-9.5A.75.75 0 0017.25 8h-6.572l1.305-6.093z" /></svg>
                Express
              </span>
            )}
          </div>
          <div className="flex items-center gap-4 mt-1.5 text-sm text-gray-500">
            <span>{order.serviceType === 'WET' ? 'Wash & Fold' : order.serviceType === 'DRY' ? 'Dry Clean' : order.serviceType}</span>
            <span>Created {fmtDateTime(order.createdAt)}</span>
          </div>
        </div>
        {/* Action buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {order.customer.phone && (
            <a href={whatsappLink(order.customer.phone)} target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-green-700 bg-green-50 hover:bg-green-100 rounded-lg transition-colors">
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/><path d="M12 0C5.373 0 0 5.373 0 12c0 2.625.846 5.059 2.284 7.034L.789 23.492a.75.75 0 00.917.918l4.462-1.494A11.945 11.945 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22c-2.37 0-4.567-.82-6.297-2.188a.75.75 0 00-.653-.13l-3.2 1.07 1.07-3.2a.75.75 0 00-.13-.653A9.958 9.958 0 012 12C2 6.477 6.477 2 12 2s10 4.477 10 10-4.477 10-10 10z"/></svg>
              WhatsApp
            </a>
          )}
          {canCancel && (
            <button onClick={() => setModal('cancel')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors">
              Cancel Order
            </button>
          )}
        </div>
      </div>

      {/* ── Customer Bar ── */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm px-5 py-3 mb-6 flex flex-wrap items-center gap-x-6 gap-y-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-teal-100 flex items-center justify-center text-sm font-semibold text-teal-700">
            {(order.customer.name || '?')[0].toUpperCase()}
          </div>
          <div>
            <p className="text-sm font-medium text-gray-900">{order.customer.name}</p>
            {order.isFirstOrder && <span className="text-xs text-teal-600 font-medium">First order</span>}
          </div>
        </div>
        {order.customer.email && (
          <a href={`mailto:${order.customer.email}`} className="text-sm text-gray-500 hover:text-gray-900">{order.customer.email}</a>
        )}
        {order.customer.phone && (
          <span className="text-sm text-gray-500">{order.customer.phone}</span>
        )}
      </div>

      {/* ── Main Grid ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left column – 2/3 */}
        <div className="lg:col-span-2 space-y-5">

          {/* ── Status Timeline ── */}
          <Card title="Status Timeline" icon={Icons.timeline}>
            <StatusTimeline log={order.statusLog} />
          </Card>

          {/* ── Service Summary / Items ── */}
          <Card title="Service Summary" icon={Icons.items}>
            {order.orderItems.length > 0 ? (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-gray-500 border-b border-gray-100">
                    <th className="pb-2 font-medium">Item</th>
                    <th className="pb-2 font-medium text-center">Qty</th>
                    <th className="pb-2 font-medium text-right">Unit Price</th>
                    <th className="pb-2 font-medium text-right">Source</th>
                  </tr>
                </thead>
                <tbody>
                  {order.orderItems.map((item) => (
                    <tr key={item.id} className="border-b border-gray-50 last:border-0">
                      <td className="py-2 text-gray-900">{item.itemType}</td>
                      <td className="py-2 text-gray-600 text-center">{item.quantity}</td>
                      <td className="py-2 text-gray-600 text-right font-mono">{fmtCurrency(item.unitPrice)}</td>
                      <td className="py-2 text-gray-400 text-right text-xs">{item.source}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="text-sm text-gray-400">No items recorded yet</p>
            )}

            {/* Reclassifications */}
            {order.reclassifications.length > 0 && (
              <>
                <SectionDivider />
                <div className="mt-2">
                  <p className="text-xs font-medium text-amber-600 uppercase tracking-wider mb-2">Reclassifications</p>
                  {order.reclassifications.map((r) => (
                    <div key={r.id} className="flex items-start gap-2 py-1.5 text-sm">
                      <svg className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5" />
                      </svg>
                      <div>
                        <span className="text-gray-900">{r.itemDescription}</span>
                        <span className="text-gray-400 mx-1.5">{r.fromService} → {r.toService}</span>
                        {r.reason && <span className="text-gray-500">— {r.reason}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </Card>

          {/* ── Pickup Details ── */}
          <Card title="Pickup Details" icon={Icons.pickup}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8">
              <div>
                <InfoRow label="Date" value={fmtDate(order.pickup.date)} />
                <InfoRow label="Slot" value={fmtSlot(order.pickup.slot)} />
                <InfoRow label="Address" value={order.pickup.address} />
                <InfoRow label="Instructions" value={order.pickup.instructions} />
              </div>
              <div>
                <InfoRow label="Driver" value={order.pickup.driver?.name} />
                <InfoRow label="Handoff" value={order.pickup.handoff} />
                <InfoRow label="Completed" value={fmtDateTime(order.pickup.completedAt)} />
              </div>
            </div>
            {/* Actions */}
            <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-gray-100">
              {canAssignPickup && (
                <button onClick={() => setModal('assign-pickup')}
                  className="text-xs font-medium text-teal-600 hover:text-teal-800 px-2 py-1 rounded hover:bg-teal-50 transition-colors">
                  {order.pickup.driver ? 'Reassign Driver' : 'Assign Driver'}
                </button>
              )}
              <button onClick={() => setModal('reschedule-pickup')}
                className="text-xs font-medium text-teal-600 hover:text-teal-800 px-2 py-1 rounded hover:bg-teal-50 transition-colors">
                Reschedule
              </button>
            </div>
          </Card>

          {/* ── Facility Details ── */}
          <Card title="Facility Details" icon={Icons.facility}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8">
              <div>
                <InfoRow label="Received" value={fmtDateTime(order.facility.receivedAt)} />
                <InfoRow label="Intake Completed" value={fmtDateTime(order.facility.intakeCompletedAt)} />
                <InfoRow label="Weight" value={order.facility.weightKg ? `${order.facility.weightKg} kg` : null} />
              </div>
              <div>
                <InfoRow label="Cleaning Started" value={fmtDateTime(order.facility.cleaningStartedAt)} />
                <InfoRow label="Cleaning Completed" value={fmtDateTime(order.facility.cleaningCompletedAt)} />
              </div>
            </div>
            {/* Damage Reports */}
            {order.damageReports.length > 0 && (
              <>
                <SectionDivider />
                <div className="mt-2">
                  <p className="text-xs font-medium text-red-600 uppercase tracking-wider mb-2">Damage Reports</p>
                  {order.damageReports.map((d) => (
                    <div key={d.id} className="py-1.5 text-sm">
                      <p className="text-gray-900">{d.description}</p>
                      <p className="text-xs text-gray-400 mt-0.5">Reported {fmtDateTime(d.reportedAt)}</p>
                    </div>
                  ))}
                </div>
              </>
            )}
          </Card>

          {/* ── Delivery Details ── */}
          <Card title="Delivery Details" icon={Icons.delivery}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8">
              <div>
                <InfoRow label="Date" value={fmtDate(order.delivery.date)} />
                <InfoRow label="Slot" value={fmtSlot(order.delivery.slot)} />
                <InfoRow label="Address" value={order.delivery.address} />
                <InfoRow label="Instructions" value={order.delivery.instructions} />
              </div>
              <div>
                <InfoRow label="Driver" value={order.delivery.driver?.name} />
                <InfoRow label="Handoff" value={order.delivery.handoff} />
                <InfoRow label="Completed" value={fmtDateTime(order.delivery.completedAt)} />
              </div>
            </div>
            <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-gray-100">
              {canAssignDelivery && (
                <button onClick={() => setModal('assign-delivery')}
                  className="text-xs font-medium text-teal-600 hover:text-teal-800 px-2 py-1 rounded hover:bg-teal-50 transition-colors">
                  {order.delivery.driver ? 'Reassign Driver' : 'Assign Driver'}
                </button>
              )}
              <button onClick={() => setModal('reschedule-delivery')}
                className="text-xs font-medium text-teal-600 hover:text-teal-800 px-2 py-1 rounded hover:bg-teal-50 transition-colors">
                Reschedule
              </button>
            </div>
          </Card>

          {/* ── Issues ── */}
          {order.issues.length > 0 && (
            <Card title={`Issues (${order.issues.length})`} icon={Icons.issues}>
              <div className="space-y-4">
                {order.issues.map((issue) => (
                  <div key={issue.id} className="border border-gray-100 rounded-lg p-3">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`text-xs font-medium px-1.5 py-0.5 rounded ${
                        issue.status === 'RESOLVED' ? 'bg-green-50 text-green-700' :
                        issue.status === 'OPEN' ? 'bg-red-50 text-red-700' :
                        'bg-amber-50 text-amber-700'
                      }`}>{issue.status}</span>
                      <span className="text-xs text-gray-400">{issue.category}</span>
                      <span className="text-xs text-gray-400 ml-auto">{fmtDateTime(issue.createdAt)}</span>
                    </div>
                    <p className="text-sm text-gray-900">{issue.description}</p>
                    {issue.resolutionNotes && (
                      <div className="mt-2 text-sm text-gray-600 bg-gray-50 rounded px-2 py-1.5">
                        <span className="text-xs font-medium text-gray-500">Resolution:</span> {issue.resolutionNotes}
                        {issue.resolutionType && <span className="text-xs text-gray-400 ml-2">({issue.resolutionType})</span>}
                        {issue.resolutionAmount != null && <span className="text-xs text-gray-400 ml-1">— {fmtCurrency(issue.resolutionAmount)}</span>}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>

        {/* Right column – 1/3 */}
        <div className="space-y-5">

          {/* ── Billing ── */}
          <Card title="Billing" icon={Icons.billing}>
            <InfoRow label="Initial Charge" value={fmtCurrency(order.billing.initialCharge)} mono />
            <InfoRow label="Final Charge" value={fmtCurrency(order.billing.finalCharge)} mono />
            <InfoRow label="Payment Status" value={
              order.billing.paymentStatus ? (
                <span className={`text-xs font-medium px-1.5 py-0.5 rounded ${
                  order.billing.paymentStatus === 'PAID' ? 'bg-green-50 text-green-700' :
                  order.billing.paymentStatus === 'PENDING' ? 'bg-amber-50 text-amber-700' :
                  order.billing.paymentStatus === 'REFUNDED' ? 'bg-blue-50 text-blue-700' :
                  'bg-gray-50 text-gray-700'
                }`}>{order.billing.paymentStatus}</span>
              ) : '—'
            } />

            {order.billing.lineItems.length > 0 && (
              <>
                <SectionDivider />
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mt-2 mb-1.5">Line Items</p>
                {order.billing.lineItems.map((li) => (
                  <div key={li.id} className="flex items-center justify-between py-1 text-sm">
                    <span className="text-gray-700">{li.description}</span>
                    <span className={`font-mono ${li.type === 'CREDIT' || li.type === 'REFUND' ? 'text-green-600' : 'text-gray-900'}`}>
                      {li.type === 'CREDIT' || li.type === 'REFUND' ? '-' : ''}{fmtCurrency(li.amount)}
                    </span>
                  </div>
                ))}
              </>
            )}

            {/* Refund action */}
            {order.billing.paymentStatus === 'PAID' && (
              <div className="mt-3 pt-3 border-t border-gray-100">
                <button onClick={() => setModal('refund')}
                  className="text-xs font-medium text-amber-600 hover:text-amber-800 px-2 py-1 rounded hover:bg-amber-50 transition-colors">
                  Issue Refund / Credit
                </button>
              </div>
            )}
          </Card>

          {/* ── Notes ── */}
          <Card title={`Notes (${order.notes.length})`} icon={Icons.notes}>
            {order.notes.length > 0 ? (
              <div className="space-y-3 mb-4">
                {order.notes.map((note) => (
                  <div key={note.id} className="text-sm">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="font-medium text-gray-900">{note.authorName}</span>
                      <span className="text-xs text-gray-400">{timeAgo(note.createdAt)}</span>
                    </div>
                    <p className="text-gray-600">{note.content}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-400 mb-3">No notes yet</p>
            )}
            {/* Add note */}
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Add a note..."
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddNote()}
                className="flex-1 min-w-0 border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
              />
              <button
                onClick={handleAddNote}
                disabled={!newNote.trim() || addingNote}
                className="px-3 py-1.5 text-sm font-medium text-white bg-teal-600 hover:bg-teal-700 rounded-lg disabled:opacity-50 shrink-0"
              >
                {addingNote ? '...' : 'Add'}
              </button>
            </div>
          </Card>

          {/* ── Quick Info ── */}
          <Card title="Order Info">
            <InfoRow label="Order ID" value={
              <span className="font-mono text-xs text-gray-400 max-w-[140px] truncate inline-block">{order.id}</span>
            } />
            <InfoRow label="Customer ID" value={
              <span className="font-mono text-xs text-gray-400 max-w-[140px] truncate inline-block">{order.customer.id}</span>
            } />
            <InfoRow label="Created" value={fmtDateTime(order.createdAt)} />
          </Card>
        </div>
      </div>

      {/* ═══ Modals ═══ */}

      {modal === 'assign-pickup' && (
        <AssignDriverModal
          title="Assign Pickup Driver"
          drivers={drivers}
          currentDriverId={order.pickup.driver?.id}
          onAssign={(driverId) => updateOrder({ pickup_driver_id: driverId, status: order.status === 'ORDER_PLACED' ? 'PICKUP_ASSIGNED' : undefined })}
          onClose={() => setModal(null)}
        />
      )}

      {modal === 'assign-delivery' && (
        <AssignDriverModal
          title="Assign Delivery Driver"
          drivers={drivers}
          currentDriverId={order.delivery.driver?.id}
          onAssign={(driverId) => updateOrder({ delivery_driver_id: driverId, status: order.status === 'CLEANING_COMPLETE' ? 'DELIVERY_ASSIGNED' : undefined })}
          onClose={() => setModal(null)}
        />
      )}

      {modal === 'reschedule-pickup' && (
        <RescheduleModal
          type="Pickup"
          currentDate={order.pickup.date}
          currentSlot={order.pickup.slot}
          onSave={(date, slot) => updateOrder({ pickup_date: date, pickup_slot: slot || undefined, pickup_driver_id: null, status: 'ORDER_PLACED' })}
          onClose={() => setModal(null)}
        />
      )}

      {modal === 'reschedule-delivery' && (
        <RescheduleModal
          type="Delivery"
          currentDate={order.delivery.date}
          currentSlot={order.delivery.slot}
          onSave={(date, slot) => updateOrder({ delivery_date: date, delivery_slot: slot || undefined, delivery_driver_id: null, status: 'CLEANING_COMPLETE' })}
          onClose={() => setModal(null)}
        />
      )}

      {modal === 'cancel' && (
        <ConfirmModal
          title="Cancel Order"
          message={`Are you sure you want to cancel order #${order.orderNumber}? This action will update the status to CANCELLED.`}
          confirmLabel="Cancel Order"
          confirmColor="red"
          onConfirm={() => updateOrder({ status: 'CANCELLED' })}
          onClose={() => setModal(null)}
        />
      )}

      {modal === 'refund' && (
        <ConfirmModal
          title="Issue Refund"
          message={`Issue a refund for order #${order.orderNumber}? The payment status will need to be updated manually in your payment provider.`}
          confirmLabel="Confirm"
          confirmColor="teal"
          onConfirm={() => updateOrder({ status: 'COMPLETED' })}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  )
}
