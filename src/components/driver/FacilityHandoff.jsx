'use client'

import { useState } from 'react'

export default function FacilityHandoff({ orders, onHandoff }) {
  const [handingOff, setHandingOff] = useState({}) // { orderId: true } while in progress
  const [handedOff, setHandedOff] = useState({}) // { orderId: true } when done

  const totalOrders = orders.length
  const doneCount = Object.keys(handedOff).length
  const allDone = doneCount === totalOrders && totalOrders > 0

  const handleHandoff = async (orderId) => {
    setHandingOff((prev) => ({ ...prev, [orderId]: true }))
    try {
      await onHandoff(orderId)
      setHandedOff((prev) => ({ ...prev, [orderId]: true }))
    } finally {
      setHandingOff((prev) => ({ ...prev, [orderId]: false }))
    }
  }

  // Facility address — could be from env/config in the future
  const facilityAddress = process.env.NEXT_PUBLIC_FACILITY_ADDRESS || 'Washly Laundry Facility'
  const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(facilityAddress)}`

  if (allDone) {
    return (
      <div className="text-center py-10 px-4">
        <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-green-600" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z" clipRule="evenodd" />
          </svg>
        </div>
        <h3 className="text-xl font-bold text-gray-900 mb-1">All Handed Off!</h3>
        <p className="text-base text-gray-500">All bags have been delivered to the facility.</p>
      </div>
    )
  }

  return (
    <div className="px-4 py-4 space-y-4">
      {/* Navigate to Facility */}
      <a
        href={mapsUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center justify-center gap-3 w-full h-14 rounded-xl bg-amber-500 active:bg-amber-600 text-white text-lg font-semibold transition-colors"
      >
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
        </svg>
        Navigate to Facility
      </a>

      {/* Progress */}
      <div className="flex items-center justify-between px-1">
        <span className="text-base font-medium text-gray-700">Hand off bags</span>
        <span className="text-sm font-semibold text-gray-500">{doneCount} of {totalOrders}</span>
      </div>

      {/* Progress bar */}
      <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
        <div
          className="h-full bg-green-500 rounded-full transition-all duration-300"
          style={{ width: `${totalOrders > 0 ? (doneCount / totalOrders) * 100 : 0}%` }}
        />
      </div>

      {/* Order list */}
      <div className="space-y-2">
        {orders.map((order) => {
          const isDone = handedOff[order.id]
          const isLoading = handingOff[order.id]
          const bagLabel = order.serviceType === 'BOTH' ? 'Wet + Dry' : order.serviceType === 'WET' ? 'Wet' : 'Dry'

          return (
            <div
              key={order.id}
              className={`flex items-center justify-between p-4 bg-white rounded-xl border transition-all ${
                isDone ? 'border-green-200 bg-green-50' : 'border-gray-200'
              }`}
            >
              <div className="flex items-center gap-3">
                {isDone ? (
                  <svg className="w-6 h-6 text-green-500 shrink-0" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z" clipRule="evenodd" />
                  </svg>
                ) : (
                  <div className="w-6 h-6 rounded-full border-2 border-gray-300 shrink-0" />
                )}
                <div>
                  <span className="text-base font-bold font-mono text-gray-900">#{order.orderNumber}</span>
                  <span className="ml-2 text-sm text-gray-500">{bagLabel}</span>
                  {order.isExpress && (
                    <span className="ml-2 text-xs font-bold text-red-600">EXPRESS</span>
                  )}
                </div>
              </div>

              {!isDone && (
                <button
                  onClick={() => handleHandoff(order.id)}
                  disabled={isLoading}
                  className="h-11 px-5 rounded-xl bg-amber-500 active:bg-amber-600 text-white text-sm font-semibold transition-colors disabled:opacity-50 shrink-0"
                >
                  {isLoading ? '...' : 'Hand Off'}
                </button>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
