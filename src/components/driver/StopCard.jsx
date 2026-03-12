'use client'

/* ─── Handoff Icons ─── */

function HandToPersonIcon() {
  return (
    <div className="flex items-center gap-1 text-blue-600" title="Hand to person">
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
      </svg>
      <span className="text-xs font-medium">Hand off</span>
    </div>
  )
}

function LeaveAtDoorIcon() {
  return (
    <div className="flex items-center gap-1 text-purple-600" title="Leave at door">
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 21v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21m0 0h4.5V3.545M12.75 21h7.5V10.75M2.25 21h1.5m18 0h-18M2.25 9l4.5-1.636M18.75 3l-1.5.545m0 6.205l3 1m1.5.5l-1.5-.5M6.75 7.364V3h-3v18m3-13.636l10.5-3.819" />
      </svg>
      <span className="text-xs font-medium">Door</span>
    </div>
  )
}

function MeetOutsideIcon() {
  return (
    <div className="flex items-center gap-1 text-green-600" title="Meet outside">
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 21h19.5m-18-18v18m10.5-18v18m6-13.5V21M6.75 6.75h.75m-.75 3h.75m-.75 3h.75m3-6h.75m-.75 3h.75m-.75 3h.75M6.75 21v-3.375c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21M3 3h12m-.75 4.5H21m-3.75 3.75h.008v.008h-.008v-.008zm0 3h.008v.008h-.008v-.008zm0 3h.008v.008h-.008v-.008z" />
      </svg>
      <span className="text-xs font-medium">Lobby</span>
    </div>
  )
}

function HandoffBadge({ handoff }) {
  if (handoff === 'LEAVE_AT_DOOR') return <LeaveAtDoorIcon />
  if (handoff === 'MEET_OUTSIDE') return <MeetOutsideIcon />
  return <HandToPersonIcon />
}

/* ─── Status Dot ─── */

const STATUS_STYLES = {
  PICKUP_ASSIGNED: { dot: 'bg-gray-400', label: 'Pending' },
  DRIVER_EN_ROUTE_PICKUP: { dot: 'bg-amber-500', label: 'En Route' },
  PICKED_UP: { dot: 'bg-green-500', label: 'Picked Up' },
  DELIVERED_TO_FACILITY: { dot: 'bg-green-500', label: 'At Facility' },
  PICKUP_FAILED: { dot: 'bg-red-500', label: 'Failed' },
  DELIVERY_ASSIGNED: { dot: 'bg-gray-400', label: 'Pending' },
  DRIVER_EN_ROUTE_DELIVERY: { dot: 'bg-amber-500', label: 'En Route' },
  DELIVERED: { dot: 'bg-green-500', label: 'Delivered' },
  DELIVERY_FAILED: { dot: 'bg-red-500', label: 'Failed' },
}

/* ─── Express Badge ─── */

function ExpressBadge() {
  return (
    <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-xs font-bold bg-red-50 text-red-600 ring-1 ring-inset ring-red-500/20">
      <svg className="w-3 h-3" viewBox="0 0 20 20" fill="currentColor">
        <path d="M11.983 1.907a.75.75 0 00-1.292-.657l-8.5 9.5A.75.75 0 002.75 12h6.572l-1.305 6.093a.75.75 0 001.292.657l8.5-9.5A.75.75 0 0017.25 8h-6.572l1.305-6.093z" />
      </svg>
      EXPRESS
    </span>
  )
}

/* ─── Map Link ─── */

function MapLink({ address }) {
  if (!address) return null
  const encoded = encodeURIComponent(address)
  const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encoded}`

  return (
    <a
      href={mapsUrl}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      className="flex items-start gap-2 text-blue-600 active:text-blue-800 min-h-[44px] py-1"
    >
      <svg className="w-5 h-5 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
      </svg>
      <span className="text-base underline decoration-blue-300 underline-offset-2 leading-snug">{address}</span>
    </a>
  )
}

/* ─── Main Component ─── */

export default function StopCard({
  order,
  type,
  isExpanded,
  onToggleExpand,
  onPhotoConfirm,
  onCantComplete,
}) {
  const isCompleted = ['PICKED_UP', 'DELIVERED_TO_FACILITY', 'DELIVERED'].includes(order.status)
  const isFailed = ['PICKUP_FAILED', 'DELIVERY_FAILED'].includes(order.status)
  const isDone = isCompleted || isFailed
  const statusStyle = STATUS_STYLES[order.status] || { dot: 'bg-gray-400', label: order.status }
  const bagCount = order.serviceType === 'BOTH' ? 2 : 1
  const bagLabel = order.serviceType === 'BOTH' ? '2 bags (Wet + Dry)' : `1 bag (${order.serviceType === 'WET' ? 'Wet' : 'Dry'})`
  const actionLabel = type === 'pickup' ? 'Confirm Pickup' : 'Confirm Delivery'

  return (
    <div className={`bg-white rounded-xl border shadow-sm transition-all ${
      isDone ? 'border-gray-100 opacity-60' : 'border-gray-200'
    }`}>
      {/* Card body — tappable to expand */}
      <div
        className={`p-4 ${!isDone && onToggleExpand ? 'cursor-pointer active:bg-gray-50' : ''}`}
        onClick={!isDone && onToggleExpand ? onToggleExpand : undefined}
      >
        {/* Top row: Order # + status + express */}
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2">
            <span className="text-xl font-bold font-mono text-gray-900">#{order.orderNumber}</span>
            {order.isExpress && <ExpressBadge />}
          </div>
          <div className="flex items-center gap-1.5">
            <div className={`w-2.5 h-2.5 rounded-full ${statusStyle.dot}`} />
            <span className="text-sm font-medium text-gray-500">{statusStyle.label}</span>
            {isDone && (
              <svg className="w-5 h-5 text-green-500 ml-1" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z" clipRule="evenodd" />
              </svg>
            )}
          </div>
        </div>

        {/* Customer name + bags */}
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-base font-medium text-gray-700">{order.customerFirstName}</span>
          <span className="text-sm text-gray-500">{bagLabel}</span>
        </div>

        {/* Address (map link) */}
        <MapLink address={order.address} />

        {/* Handoff type */}
        <div className="flex items-center gap-3 mt-1.5">
          <HandoffBadge handoff={order.handoff} />
        </div>

        {/* Special instructions */}
        {order.instructions && (
          <div className="mt-2.5 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200">
            <p className="text-sm text-amber-800">
              <span className="font-semibold">Note:</span> {order.instructions}
            </p>
          </div>
        )}
      </div>

      {/* Expandable action area */}
      {isExpanded && !isDone && (
        <div className="border-t border-gray-100 px-4 py-3 space-y-2">
          <button
            onClick={(e) => { e.stopPropagation(); onPhotoConfirm(order) }}
            className="w-full h-14 rounded-xl bg-green-500 hover:bg-green-600 active:bg-green-700 text-white text-lg font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0z" />
            </svg>
            {actionLabel}
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onCantComplete(order) }}
            className="w-full h-12 rounded-xl text-red-500 hover:bg-red-50 active:bg-red-100 text-base font-medium transition-colors"
          >
            Can&apos;t Complete
          </button>
        </div>
      )}
    </div>
  )
}
