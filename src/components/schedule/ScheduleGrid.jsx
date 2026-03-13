'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { authFetch } from '@/lib/api'

/* ═══════════════════════════════════════════════════════════
   Constants
   ═══════════════════════════════════════════════════════════ */

const TIME_SLOTS = ['morning', 'afternoon', 'evening', 'night']

const SLOT_LABELS = {
  morning:   '6:00–10:00',
  afternoon: '10:00–14:00',
  evening:   '14:00–18:00',
  night:     '18:00–22:00',
}

const STATUS_META = {
  ORDER_PLACED:            { label: 'Order Placed',               color: 'orange' },
  PICKUP_ASSIGNED:         { label: 'Pickup Assigned',            color: 'orange' },
  DRIVER_EN_ROUTE_PICKUP:  { label: 'Driver En Route',            color: 'yellow' },
  CLEANING_COMPLETE:       { label: 'Cleaning Complete',          color: 'green' },
  DELIVERY_ASSIGNED:       { label: 'Delivery Assigned',          color: 'orange' },
  DRIVER_EN_ROUTE_DELIVERY:{ label: 'Driver En Route (Delivery)', color: 'yellow' },
}

const BADGE_COLORS = {
  orange: 'bg-orange-50 text-orange-700 ring-orange-600/20',
  yellow: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  green:  'bg-green-50 text-green-700 ring-green-600/20',
  red:    'bg-red-50 text-red-700 ring-red-600/20',
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/* ═══════════════════════════════════════════════════════════
   Helpers
   ═══════════════════════════════════════════════════════════ */

function getMonday(d) {
  const date = new Date(d)
  const day = date.getDay()
  const diff = date.getDate() - day + (day === 0 ? -6 : 1)
  date.setDate(diff)
  date.setHours(0, 0, 0, 0)
  return date
}

function toISO(d) {
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function todayISO() {
  return toISO(new Date())
}

function weekDates(monday) {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday)
    d.setDate(d.getDate() + i)
    return toISO(d)
  })
}

function fmtWeekRange(monday) {
  const sun = new Date(monday)
  sun.setDate(sun.getDate() + 6)
  const m1 = MONTH_NAMES[monday.getMonth()]
  const m2 = MONTH_NAMES[sun.getMonth()]
  if (m1 === m2) {
    return `${m1} ${monday.getDate()} – ${sun.getDate()}, ${monday.getFullYear()}`
  }
  return `${m1} ${monday.getDate()} – ${m2} ${sun.getDate()}, ${monday.getFullYear()}`
}

function fmtDateLabel(dateStr) {
  const d = new Date(dateStr + 'T12:00:00')
  return `${DAY_NAMES[d.getDay()]} ${MONTH_NAMES[d.getMonth()]} ${d.getDate()}`
}

function fmtDateLong(dateStr) {
  const d = new Date(dateStr + 'T12:00:00')
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  return `${dayNames[d.getDay()]}, ${MONTH_NAMES[d.getMonth()]} ${d.getDate()}`
}

function abbrevAddress(addr) {
  if (!addr) return '—'
  if (addr.length <= 30) return addr
  return addr.substring(0, 28) + '…'
}

/* ═══════════════════════════════════════════════════════════
   Sub-components
   ═══════════════════════════════════════════════════════════ */

/* ─── Status Badge ─── */
function StatusBadge({ status }) {
  const meta = STATUS_META[status]
  const color = BADGE_COLORS[meta?.color || 'blue']
  return (
    <span className={`inline-flex items-center rounded-full px-1.5 py-0.5 text-xs font-medium ring-1 ring-inset ${color}`}>
      {meta?.label || status}
    </span>
  )
}

/* ─── Week Navigation ─── */
function WeekNav({ weekStart, onWeekChange, loading }) {
  const currentMonday = getMonday(new Date())
  const isCurrentWeek = toISO(weekStart) === toISO(currentMonday)

  const prev = () => {
    const d = new Date(weekStart)
    d.setDate(d.getDate() - 7)
    onWeekChange(d)
  }
  const next = () => {
    const d = new Date(weekStart)
    d.setDate(d.getDate() + 7)
    onWeekChange(d)
  }
  const goToday = () => onWeekChange(currentMonday)

  return (
    <div className="flex items-center justify-between gap-3 mb-4">
      <div className="flex items-center gap-2">
        <button onClick={prev} disabled={loading}
          className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-900 disabled:opacity-40 transition-colors">
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" /></svg>
        </button>
        <h2 className="text-base font-semibold text-gray-900 min-w-[200px] text-center">{fmtWeekRange(weekStart)}</h2>
        <button onClick={next} disabled={loading}
          className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-900 disabled:opacity-40 transition-colors">
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" /></svg>
        </button>
      </div>
      {!isCurrentWeek && (
        <button onClick={goToday} disabled={loading}
          className="px-3 py-1.5 text-xs font-medium text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors disabled:opacity-40">
          Today
        </button>
      )}
    </div>
  )
}

/* ─── Slot Cell ─── */
function SlotCell({ count, capacity, utilization, driverName, isToday, readyCount, onClick }) {
  let barColor = 'bg-green-400'
  let barBg = 'bg-green-100'
  if (utilization >= 0.8) { barColor = 'bg-red-400'; barBg = 'bg-red-100' }
  else if (utilization >= 0.6) { barColor = 'bg-amber-400'; barBg = 'bg-amber-100' }

  return (
    <td
      onClick={onClick}
      className={`p-2.5 border border-gray-100 cursor-pointer hover:bg-gray-50 transition-colors align-top min-w-[140px] ${
        isToday ? 'bg-teal-50/40' : ''
      }`}
    >
      {count > 0 ? (
        <>
          <div className="flex items-baseline justify-between mb-1.5">
            <span className="text-lg font-bold text-gray-900">{count}</span>
            <span className="text-xs text-gray-400">{count === 1 ? 'order' : 'orders'}</span>
          </div>
          {/* Capacity bar */}
          <div className={`h-1.5 rounded-full ${barBg} mb-2`}>
            <div className={`h-full rounded-full ${barColor} transition-all`} style={{ width: `${Math.min(utilization * 100, 100)}%` }} />
          </div>
          {/* Driver */}
          <p className={`text-xs truncate ${driverName ? 'text-gray-600' : 'text-amber-600 italic'}`}>
            {driverName || 'Unassigned'}
          </p>
          {/* Ready indicator for delivery mode */}
          {readyCount > 0 && (
            <p className="text-xs text-teal-600 font-medium mt-1">
              {readyCount} needs assignment
            </p>
          )}
        </>
      ) : (
        <div className="flex items-center justify-center h-[60px]">
          <span className="text-xs text-gray-300">—</span>
        </div>
      )}
    </td>
  )
}

/* ─── Slide Over Panel ─── */
function SlotSlideOver({ open, onClose, date, slot, orders, drivers, mode, onAssignDriver }) {
  const router = useRouter()
  const [selectedIds, setSelectedIds] = useState(new Set())
  const [selectedDriverId, setSelectedDriverId] = useState('')
  const [assigning, setAssigning] = useState(false)
  const [error, setError] = useState(null)
  const panelRef = useRef(null)

  // Reset selection when orders change
  useEffect(() => {
    setSelectedIds(new Set())
    setSelectedDriverId('')
    setError(null)
  }, [date, slot, orders])

  const toggleId = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  const toggleAll = () => {
    if (selectedIds.size === orders.length) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(orders.map((o) => o.id)))
    }
  }

  const handleAssign = async () => {
    if (!selectedDriverId || selectedIds.size === 0) return
    setAssigning(true)
    setError(null)
    try {
      await onAssignDriver(Array.from(selectedIds), selectedDriverId)
      setSelectedIds(new Set())
      setSelectedDriverId('')
    } catch (err) {
      setError(err.message || 'Assignment failed')
    } finally {
      setAssigning(false)
    }
  }

  if (!open) return null

  const allSelected = orders.length > 0 && selectedIds.size === orders.length
  const someSelected = selectedIds.size > 0 && selectedIds.size < orders.length

  return (
    <>
      {/* Overlay */}
      <div className="fixed inset-0 bg-black/40 z-40 transition-opacity" onClick={onClose} />

      {/* Panel */}
      <div ref={panelRef}
        className="fixed inset-y-0 right-0 z-50 w-full max-w-lg bg-white shadow-xl flex flex-col transition-transform"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-gray-200 shrink-0">
          <div className="flex items-center justify-between mb-1">
            <h3 className="text-base font-semibold text-gray-900">
              {fmtDateLong(date)}
            </h3>
            <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <p className="text-sm text-gray-500">{SLOT_LABELS[slot] || slot} · {orders.length} {orders.length === 1 ? 'order' : 'orders'}</p>
        </div>

        {/* Bulk action bar */}
        {orders.length > 0 && (
          <div className="px-5 py-3 border-b border-gray-100 bg-gray-50 shrink-0">
            <div className="flex items-center gap-3 flex-wrap">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allSelected}
                  ref={(el) => { if (el) el.indeterminate = someSelected }}
                  onChange={toggleAll}
                  className="w-4 h-4 rounded border-gray-300 text-teal-600 focus:ring-teal-500"
                />
                <span className="text-sm text-gray-700">
                  {selectedIds.size > 0 ? `${selectedIds.size} of ${orders.length} selected` : 'Select all'}
                </span>
              </label>
              <div className="flex items-center gap-2 ml-auto">
                <select
                  value={selectedDriverId}
                  onChange={(e) => setSelectedDriverId(e.target.value)}
                  className="border border-gray-300 rounded-lg px-2.5 py-1.5 text-sm focus:ring-2 focus:ring-teal-500 focus:border-teal-500 max-w-[160px]"
                >
                  <option value="">Select driver...</option>
                  {drivers.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
                <button
                  onClick={handleAssign}
                  disabled={selectedIds.size === 0 || !selectedDriverId || assigning}
                  className="px-3 py-1.5 text-sm font-medium text-white bg-teal-600 hover:bg-teal-700 rounded-lg disabled:opacity-40 transition-colors whitespace-nowrap"
                >
                  {assigning ? 'Assigning...' : 'Assign'}
                </button>
              </div>
            </div>
            {error && (
              <p className="text-xs text-red-600 mt-2">{error}</p>
            )}
          </div>
        )}

        {/* Order list */}
        <div className="flex-1 overflow-y-auto">
          {orders.length === 0 ? (
            <div className="flex items-center justify-center h-40">
              <p className="text-sm text-gray-400">No orders in this slot</p>
            </div>
          ) : (
            <ul className="divide-y divide-gray-100">
              {orders.map((order) => {
                const isReady = mode === 'delivery' && order.readyForAssignment
                return (
                  <li
                    key={order.id}
                    className={`px-5 py-3 hover:bg-gray-50 transition-colors ${isReady ? 'border-l-2 border-l-teal-400' : ''}`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(order.id)}
                        onChange={() => toggleId(order.id)}
                        className="w-4 h-4 rounded border-gray-300 text-teal-600 focus:ring-teal-500 mt-0.5"
                      />
                      <div
                        className="flex-1 min-w-0 cursor-pointer"
                        onClick={() => router.push(`/orders/${order.id}`)}
                      >
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className="text-sm font-semibold text-gray-900">#{order.orderNumber}</span>
                          <StatusBadge status={order.status} />
                          {order.isExpress && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20">
                              <svg className="w-2.5 h-2.5" viewBox="0 0 20 20" fill="currentColor"><path d="M11.983 1.907a.75.75 0 00-1.292-.657l-8.5 9.5A.75.75 0 002.75 12h6.572l-1.305 6.093a.75.75 0 001.292.657l8.5-9.5A.75.75 0 0017.25 8h-6.572l1.305-6.093z" /></svg>
                              Express
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-gray-700">{order.customerName}</p>
                        <p className="text-xs text-gray-400 truncate">{abbrevAddress(order.address)}</p>
                        <div className="flex items-center gap-3 mt-1">
                          {order.driverName ? (
                            <span className="text-xs text-gray-500">Driver: {order.driverName}</span>
                          ) : (
                            <span className="text-xs text-amber-600 italic">Unassigned</span>
                          )}
                          {isReady && (
                            <span className="text-xs text-teal-600 font-medium">Ready for delivery</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>
    </>
  )
}

/* ─── Loading Skeleton ─── */
function SkeletonGrid() {
  return (
    <div className="animate-pulse">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-gray-200 rounded-lg" />
          <div className="w-48 h-6 bg-gray-200 rounded" />
          <div className="w-8 h-8 bg-gray-200 rounded-lg" />
        </div>
      </div>
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200">
              <th className="p-3"><div className="w-16 h-4 bg-gray-200 rounded" /></th>
              {TIME_SLOTS.map((s) => <th key={s} className="p-3"><div className="w-20 h-4 bg-gray-200 rounded mx-auto" /></th>)}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 7 }).map((_, r) => (
              <tr key={r} className="border-b border-gray-50">
                <td className="p-3"><div className="w-20 h-4 bg-gray-100 rounded" /></td>
                {TIME_SLOTS.map((s) => (
                  <td key={s} className="p-3">
                    <div className="space-y-2">
                      <div className="w-8 h-5 bg-gray-100 rounded" />
                      <div className="w-full h-1.5 bg-gray-100 rounded-full" />
                      <div className="w-16 h-3 bg-gray-100 rounded" />
                    </div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════
   Main ScheduleGrid Component
   ═══════════════════════════════════════════════════════════ */

export default function ScheduleGrid({ mode, title, subtitle }) {
  const [weekStart, setWeekStart] = useState(() => getMonday(new Date()))
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [slideOver, setSlideOver] = useState(null) // { date, slot }

  const today = todayISO()

  const fetchSchedule = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const isoWeekStart = toISO(weekStart)
      const endpoint = mode === 'pickup'
        ? `/api/schedule/pickups?weekStart=${isoWeekStart}`
        : `/api/schedule/deliveries?weekStart=${isoWeekStart}`
      const res = await authFetch(endpoint)
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error || 'Failed to load schedule')
      }
      const json = await res.json()
      setData(json)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [weekStart, mode])

  useEffect(() => { fetchSchedule() }, [fetchSchedule])

  const handleWeekChange = (newMonday) => {
    setSlideOver(null)
    setWeekStart(newMonday)
  }

  const handleBulkAssign = async (orderIds, driverId) => {
    const res = await authFetch('/api/orders/bulk-assign', {
      method: 'POST',
      body: JSON.stringify({ orderIds, driverId, type: mode }),
    })
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      throw new Error(body.error || 'Assignment failed')
    }
    await fetchSchedule()
  }

  const dates = weekDates(weekStart)

  // Get data for slide-over
  const slideOverData = slideOver && data?.slots?.[slideOver.date]?.[slideOver.slot]

  return (
    <div className="p-6 lg:p-8">
      {/* Page header */}
      <div className="mb-6">
        <h1 className="text-xl font-bold text-gray-900">{title}</h1>
        <p className="text-sm text-gray-500 mt-1">{subtitle}</p>
      </div>

      {/* Error state */}
      {error && !loading && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-5 mb-5 text-center">
          <p className="text-sm font-medium text-red-700">{error}</p>
          <button onClick={fetchSchedule}
            className="mt-2 px-4 py-1.5 text-sm font-medium text-red-700 bg-white border border-red-300 rounded-lg hover:bg-red-50">
            Retry
          </button>
        </div>
      )}

      {/* Loading skeleton */}
      {loading && !data && <SkeletonGrid />}

      {/* Calendar grid */}
      {data && (
        <>
          <WeekNav weekStart={weekStart} onWeekChange={handleWeekChange} loading={loading} />

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-4 mb-3 text-xs text-gray-500">
            <span className="flex items-center gap-1.5"><span className="w-3 h-1.5 rounded-full bg-green-400" /> Under 60%</span>
            <span className="flex items-center gap-1.5"><span className="w-3 h-1.5 rounded-full bg-amber-400" /> 60–80%</span>
            <span className="flex items-center gap-1.5"><span className="w-3 h-1.5 rounded-full bg-red-400" /> Over 80%</span>
            <span className="text-gray-300">|</span>
            <span>Capacity: {data.capacity} per slot</span>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-x-auto">
            <table className="w-full min-w-[640px]">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider w-[120px]">Date</th>
                  {TIME_SLOTS.map((slot) => (
                    <th key={slot} className="px-2 py-3 text-center text-xs font-semibold text-gray-500 uppercase tracking-wider">
                      {SLOT_LABELS[slot]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {dates.map((dateStr) => {
                  const isToday = dateStr === today
                  return (
                    <tr key={dateStr} className={`border-b border-gray-50 last:border-0 ${isToday ? 'bg-teal-50/30' : ''}`}>
                      <td className={`px-4 py-2.5 ${isToday ? 'border-l-2 border-l-teal-500' : ''}`}>
                        <span className={`text-sm font-medium ${isToday ? 'text-teal-700' : 'text-gray-900'}`}>
                          {fmtDateLabel(dateStr)}
                        </span>
                        {isToday && <span className="block text-xs text-teal-600 font-medium">Today</span>}
                      </td>
                      {TIME_SLOTS.map((slot) => {
                        const cell = data.slots?.[dateStr]?.[slot] || { count: 0, capacity: data.capacity, utilization: 0, driverName: null, readyCount: 0 }
                        return (
                          <SlotCell
                            key={slot}
                            count={cell.count}
                            capacity={cell.capacity}
                            utilization={cell.utilization}
                            driverName={cell.driverName}
                            isToday={isToday}
                            readyCount={mode === 'delivery' ? (cell.readyCount || 0) : 0}
                            onClick={() => setSlideOver({ date: dateStr, slot })}
                          />
                        )
                      })}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Stats bar */}
          <div className="flex flex-wrap items-center gap-4 mt-4 text-sm text-gray-500">
            {(() => {
              let totalOrders = 0
              let unassigned = 0
              for (const date of dates) {
                for (const slot of TIME_SLOTS) {
                  const cell = data.slots?.[date]?.[slot]
                  if (cell) {
                    totalOrders += cell.count
                    const unassignedInCell = cell.orders.filter((o) => mode === 'pickup' ? !o.driverId : !o.driverId).length
                    unassigned += unassignedInCell
                  }
                }
              }
              return (
                <>
                  <span><span className="font-semibold text-gray-900">{totalOrders}</span> total orders this week</span>
                  {unassigned > 0 && (
                    <span className="text-amber-600">
                      <span className="font-semibold">{unassigned}</span> unassigned
                    </span>
                  )}
                </>
              )
            })()}
          </div>
        </>
      )}

      {/* Slide-over */}
      <SlotSlideOver
        open={!!slideOver}
        onClose={() => setSlideOver(null)}
        date={slideOver?.date || ''}
        slot={slideOver?.slot || ''}
        orders={slideOverData?.orders || []}
        drivers={data?.drivers || []}
        mode={mode}
        onAssignDriver={handleBulkAssign}
      />
    </div>
  )
}
