'use client'

/* ─── Icons ─── */
function WetIcon() {
  return (
    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700">
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3.75c-3 4.5-6 7.5-6 10.5a6 6 0 1012 0c0-3-3-6-6-10.5z" />
      </svg>
      <span className="text-sm font-semibold">Wash</span>
    </div>
  )
}

function DryIcon() {
  return (
    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-purple-50 text-purple-700">
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 9.75l4.5 4.5m0-4.5l-4.5 4.5M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
      <span className="text-sm font-semibold">Dry Clean</span>
    </div>
  )
}

function BagIcon({ count }) {
  return (
    <div className="flex items-center gap-1.5 text-gray-500">
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m11.356-1.993l1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 01-1.12-1.243l1.264-12A1.125 1.125 0 015.513 7.5h12.974c.576 0 1.059.435 1.119 1.007zM8.625 10.5a.375.375 0 11-.75 0 .375.375 0 01.75 0zm7.5 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
      </svg>
      <span className="text-base font-medium">{count} {count === 1 ? 'bag' : 'bags'}</span>
    </div>
  )
}

function ExpressBadge() {
  return (
    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-sm font-bold bg-red-50 text-red-600 ring-1 ring-inset ring-red-500/20">
      <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
        <path d="M11.983 1.907a.75.75 0 00-1.292-.657l-8.5 9.5A.75.75 0 002.75 12h6.572l-1.305 6.093a.75.75 0 001.292.657l8.5-9.5A.75.75 0 0017.25 8h-6.572l1.305-6.093z" />
      </svg>
      EXPRESS
    </span>
  )
}

/* ─── Main ─── */

const ACTION_COLORS = {
  green: 'bg-green-500 hover:bg-green-600 active:bg-green-700 text-white',
  blue:  'bg-blue-500 hover:bg-blue-600 active:bg-blue-700 text-white',
  teal:  'bg-teal-500 hover:bg-teal-600 active:bg-teal-700 text-white',
}

export default function OrderCard({
  order,
  actionLabel,
  actionColor = 'green',
  onAction,
  onCardTap,
  subtitle,
  readOnly = false,
}) {
  const bagCount = order.serviceType === 'BOTH' ? 2 : 1

  return (
    <div
      className={`bg-white rounded-xl border border-gray-200 shadow-sm p-5 transition-colors ${
        onCardTap ? 'cursor-pointer hover:bg-gray-50 active:bg-gray-100' : ''
      }`}
      onClick={onCardTap}
    >
      {/* Top row: Order number + badges */}
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="text-2xl font-bold font-mono text-gray-900">#{order.orderNumber}</span>
          {order.isExpress && <ExpressBadge />}
        </div>
        <BagIcon count={bagCount} />
      </div>

      {/* Service type + customer */}
      <div className="flex items-center gap-2 mb-1.5 flex-wrap">
        {(order.serviceType === 'WET' || order.serviceType === 'BOTH') && <WetIcon />}
        {(order.serviceType === 'DRY' || order.serviceType === 'BOTH') && <DryIcon />}
      </div>
      <p className="text-lg text-gray-600 mb-1">{order.customerName}</p>

      {/* Optional subtitle */}
      {subtitle && <p className="text-base text-gray-400 mb-3">{subtitle}</p>}

      {/* Action button */}
      {!readOnly && actionLabel && onAction && (
        <button
          onClick={(e) => { e.stopPropagation(); onAction(order) }}
          className={`w-full h-14 rounded-xl text-lg font-semibold transition-colors mt-3 ${ACTION_COLORS[actionColor] || ACTION_COLORS.green}`}
        >
          {actionLabel}
        </button>
      )}
    </div>
  )
}
