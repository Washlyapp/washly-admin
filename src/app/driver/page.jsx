'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { useAuth } from '@/context/AuthContext'
import { authFetch } from '@/lib/api'
import { createClient } from '@/lib/supabase'
import StopCard from '@/components/driver/StopCard'
import PhotoCapture from '@/components/driver/PhotoCapture'
import CantCompleteSheet from '@/components/driver/CantCompleteSheet'
import FacilityHandoff from '@/components/driver/FacilityHandoff'
import ConfirmDialog from '@/components/facility/ConfirmDialog'
import Toast from '@/components/facility/Toast'

/* ─── Helpers ─── */

function formatDate(d) {
  return new Date(d).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  })
}

/* ─── Tab Icons ─── */

function PickupIcon({ active }) {
  return (
    <svg className={`w-6 h-6 ${active ? 'text-amber-600' : 'text-gray-400'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m11.356-1.993l1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 01-1.12-1.243l1.264-12A1.125 1.125 0 015.513 7.5h12.974c.576 0 1.059.435 1.119 1.007zM8.625 10.5a.375.375 0 11-.75 0 .375.375 0 01.75 0zm7.5 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
    </svg>
  )
}

function DeliveryIcon({ active }) {
  return (
    <svg className={`w-6 h-6 ${active ? 'text-amber-600' : 'text-gray-400'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 18.75a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h6m-9 0H3.375a1.125 1.125 0 01-1.125-1.125V14.25m17.25 4.5a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h1.125c.621 0 1.129-.504 1.09-1.124a17.902 17.902 0 00-3.213-9.193 2.056 2.056 0 00-1.58-.86H14.25M16.5 18.75h-2.25m0-11.177v-.958c0-.568-.422-1.048-.987-1.106a48.554 48.554 0 00-10.026 0 1.106 1.106 0 00-.987 1.106v7.635m12-6.677v6.677m0 4.5v-4.5m0 0h-12" />
    </svg>
  )
}

/* ─── Empty State ─── */

function EmptyState({ message }) {
  return (
    <div className="text-center py-16 px-4">
      <div className="w-14 h-14 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-3">
        <svg className="w-7 h-7 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      </div>
      <p className="text-base text-gray-500">{message}</p>
    </div>
  )
}

/* ─── Loading Skeleton ─── */

function Skeleton() {
  return (
    <div className="px-4 py-6 space-y-4 animate-pulse">
      {[1, 2, 3].map((i) => (
        <div key={i} className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="h-6 w-24 bg-gray-200 rounded mb-3" />
          <div className="h-4 w-40 bg-gray-100 rounded mb-2" />
          <div className="h-4 w-full bg-gray-100 rounded mb-2" />
          <div className="h-4 w-32 bg-gray-100 rounded" />
        </div>
      ))}
    </div>
  )
}

/* ─── Main Page ─── */

export default function DriverPage() {
  const { user } = useAuth()

  // Data state
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // UI state
  const [activeTab, setActiveTab] = useState('pickups')
  const [expandedId, setExpandedId] = useState(null)
  const [toast, setToast] = useState(null)

  // Modal state
  const [photoOrder, setPhotoOrder] = useState(null) // order being photographed
  const [photoType, setPhotoType] = useState(null) // 'pickup' or 'delivery'
  const [cantCompleteOrder, setCantCompleteOrder] = useState(null)
  const [cantCompleteType, setCantCompleteType] = useState(null)
  const [confirmAction, setConfirmAction] = useState(null)
  const [uploading, setUploading] = useState(false)

  const refreshRef = useRef(null)

  // ── Fetch data ──
  const fetchData = useCallback(async () => {
    try {
      const res = await authFetch('/api/driver/orders')
      if (!res.ok) throw new Error('Failed to load jobs')
      const json = await res.json()
      setData(json)
      setError(null)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
    refreshRef.current = setInterval(fetchData, 30000)
    return () => clearInterval(refreshRef.current)
  }, [fetchData])

  // ── Counts for tabs ──
  const pickupCount = data
    ? data.pickups.pending.length + data.pickups.enRoute.length + data.pickups.completed.length
    : 0
  const deliveryCount = data
    ? data.deliveries.pending.length + data.deliveries.enRoute.length
    : 0

  // ── Pickup phase ──
  const getPickupPhase = () => {
    if (!data) return 'loading'
    const { pending, enRoute, completed, handedOff } = data.pickups
    if (pending.length === 0 && enRoute.length === 0 && completed.length === 0 && handedOff.length === 0) return 'empty'
    if (pending.length > 0 && enRoute.length === 0) return 'not_started'
    if (enRoute.length > 0) return 'en_route'
    if (completed.length > 0) return 'facility_handoff'
    if (handedOff.length > 0 && completed.length === 0 && enRoute.length === 0 && pending.length === 0) return 'all_done'
    return 'en_route'
  }

  const getDeliveryPhase = () => {
    if (!data) return 'loading'
    const { pending, enRoute, completed } = data.deliveries
    if (pending.length === 0 && enRoute.length === 0 && completed.length === 0) return 'empty'
    if (pending.length > 0 && enRoute.length === 0) return 'not_started'
    if (enRoute.length > 0) return 'en_route'
    if (completed.length > 0 && enRoute.length === 0 && pending.length === 0) return 'all_done'
    return 'en_route'
  }

  // ── Actions ──

  const handleStartRoute = (type) => {
    const count = type === 'pickup' ? data.pickups.pending.length : data.deliveries.pending.length
    setConfirmAction({
      title: `Start ${type === 'pickup' ? 'Pickup' : 'Delivery'} Route`,
      message: `Start route for ${count} ${type === 'pickup' ? 'pickup' : 'delivery'}${count !== 1 ? 's' : ''}? All will be marked as en route.`,
      confirmLabel: 'Start Route',
      confirmColor: 'green',
      onConfirm: async () => {
        const res = await authFetch('/api/driver/orders/start-route', {
          method: 'POST',
          body: JSON.stringify({ type }),
        })
        if (!res.ok) throw new Error('Failed to start route')
        const result = await res.json()
        setToast({ message: `Route started — ${result.updated} stop${result.updated !== 1 ? 's' : ''}`, type: 'success' })
        setConfirmAction(null)
        await fetchData()
      },
    })
  }

  const handlePhotoConfirm = (order, type) => {
    setPhotoOrder(order)
    setPhotoType(type)
  }

  const handlePhotoCapture = async (file) => {
    if (!photoOrder || !photoType) return
    setUploading(true)

    try {
      // Upload photo
      const supabase = createClient()
      const { data: sessionData } = await supabase.auth.getSession()
      const token = sessionData?.session?.access_token

      const formData = new FormData()
      formData.append('photo', file)

      const uploadRes = await fetch('/api/driver/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      })

      let photoUrl = null
      if (uploadRes.ok) {
        const uploadData = await uploadRes.json()
        photoUrl = uploadData.url
      }
      // If upload fails (e.g., bucket not created), still complete — photo is optional

      // Complete the stop
      const completeRes = await authFetch(`/api/driver/orders/${photoOrder.id}/complete`, {
        method: 'POST',
        body: JSON.stringify({ type: photoType, photoUrl }),
      })

      if (!completeRes.ok) {
        const err = await completeRes.json()
        throw new Error(err.error || 'Failed to confirm')
      }

      setToast({
        message: `${photoType === 'pickup' ? 'Pickup' : 'Delivery'} confirmed for #${photoOrder.orderNumber}`,
        type: 'success',
      })
      setPhotoOrder(null)
      setPhotoType(null)
      setExpandedId(null)
      await fetchData()
    } catch (err) {
      setToast({ message: err.message, type: 'error' })
    } finally {
      setUploading(false)
    }
  }

  const handleCantComplete = (order, type) => {
    setCantCompleteOrder(order)
    setCantCompleteType(type)
  }

  const handleCantCompleteSubmit = async (reason) => {
    if (!cantCompleteOrder || !cantCompleteType) return
    try {
      const res = await authFetch(`/api/driver/orders/${cantCompleteOrder.id}/fail`, {
        method: 'POST',
        body: JSON.stringify({ type: cantCompleteType, reason }),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || 'Failed to submit')
      }
      setToast({ message: `#${cantCompleteOrder.orderNumber} marked as failed`, type: 'success' })
      setCantCompleteOrder(null)
      setCantCompleteType(null)
      setExpandedId(null)
      await fetchData()
    } catch (err) {
      setToast({ message: err.message, type: 'error' })
    }
  }

  const handleHandoff = async (orderId) => {
    const res = await authFetch(`/api/driver/orders/${orderId}/handoff`, {
      method: 'POST',
      body: JSON.stringify({}),
    })
    if (!res.ok) {
      const err = await res.json()
      throw new Error(err.error || 'Failed to hand off')
    }
    setToast({ message: 'Handed off to facility', type: 'success' })
    await fetchData()
  }

  // ── Render ──

  if (loading) return <Skeleton />
  if (error) {
    return (
      <div className="px-4 py-16 text-center">
        <p className="text-red-500 text-base mb-4">{error}</p>
        <button onClick={fetchData} className="h-12 px-6 rounded-xl bg-gray-100 text-gray-700 text-base font-medium">
          Retry
        </button>
      </div>
    )
  }

  const pickupPhase = getPickupPhase()
  const deliveryPhase = getDeliveryPhase()

  return (
    <div className="flex flex-col h-[calc(100vh-49px)]">
      {/* Date header */}
      <div className="px-4 pt-4 pb-2">
        <h1 className="text-xl font-bold text-gray-900">Today&apos;s Jobs</h1>
        <p className="text-sm text-gray-500">{formatDate(new Date())}</p>
      </div>

      {/* Tab content area */}
      <div className="flex-1 overflow-y-auto pb-24">
        {activeTab === 'pickups' && (
          <div className="max-w-lg mx-auto">
            {pickupPhase === 'empty' && (
              <EmptyState message="No pickups assigned for today" />
            )}

            {/* Not Started — Show Start Route button + preview */}
            {pickupPhase === 'not_started' && (
              <div className="px-4 py-4 space-y-4">
                <button
                  onClick={() => handleStartRoute('pickup')}
                  className="w-full h-14 rounded-xl bg-green-500 active:bg-green-600 text-white text-lg font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.348a1.125 1.125 0 010 1.971l-11.54 6.347a1.125 1.125 0 01-1.667-.985V5.653z" />
                  </svg>
                  Start Pickup Route ({data.pickups.pending.length})
                </button>

                {/* Preview cards (read-only) */}
                {data.pickups.pending.map((order) => (
                  <StopCard
                    key={order.id}
                    order={order}
                    type="pickup"
                    isExpanded={false}
                    onToggleExpand={undefined}
                    onPhotoConfirm={() => {}}
                    onCantComplete={() => {}}
                  />
                ))}
              </div>
            )}

            {/* En Route — Active stop cards */}
            {pickupPhase === 'en_route' && (
              <div className="px-4 py-4 space-y-3">
                {/* Active stops */}
                {data.pickups.enRoute.map((order) => (
                  <StopCard
                    key={order.id}
                    order={order}
                    type="pickup"
                    isExpanded={expandedId === order.id}
                    onToggleExpand={() => setExpandedId(expandedId === order.id ? null : order.id)}
                    onPhotoConfirm={(o) => handlePhotoConfirm(o, 'pickup')}
                    onCantComplete={(o) => handleCantComplete(o, 'pickup')}
                  />
                ))}

                {/* Completed stops (collapsed) */}
                {data.pickups.completed.length > 0 && (
                  <>
                    <p className="text-sm font-semibold text-gray-400 uppercase tracking-wider pt-2">Completed</p>
                    {data.pickups.completed.map((order) => (
                      <StopCard key={order.id} order={order} type="pickup" isExpanded={false} />
                    ))}
                  </>
                )}

                {/* Pending (shouldn't normally show but just in case) */}
                {data.pickups.pending.length > 0 && (
                  <>
                    <p className="text-sm font-semibold text-gray-400 uppercase tracking-wider pt-2">Pending</p>
                    {data.pickups.pending.map((order) => (
                      <StopCard key={order.id} order={order} type="pickup" isExpanded={false} />
                    ))}
                  </>
                )}
              </div>
            )}

            {/* Facility Handoff — All pickups complete, hand to facility */}
            {pickupPhase === 'facility_handoff' && (
              <FacilityHandoff
                orders={data.pickups.completed}
                onHandoff={handleHandoff}
              />
            )}

            {/* All Done */}
            {pickupPhase === 'all_done' && (
              <div className="text-center py-16 px-4">
                <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-green-600" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z" clipRule="evenodd" />
                  </svg>
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-1">All Done!</h3>
                <p className="text-base text-gray-500">All pickups completed and handed off.</p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'deliveries' && (
          <div className="max-w-lg mx-auto">
            {deliveryPhase === 'empty' && (
              <EmptyState message="No deliveries assigned for today" />
            )}

            {/* Not Started */}
            {deliveryPhase === 'not_started' && (
              <div className="px-4 py-4 space-y-4">
                <button
                  onClick={() => handleStartRoute('delivery')}
                  className="w-full h-14 rounded-xl bg-green-500 active:bg-green-600 text-white text-lg font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.348a1.125 1.125 0 010 1.971l-11.54 6.347a1.125 1.125 0 01-1.667-.985V5.653z" />
                  </svg>
                  Start Delivery Route ({data.deliveries.pending.length})
                </button>

                {data.deliveries.pending.map((order) => (
                  <StopCard
                    key={order.id}
                    order={order}
                    type="delivery"
                    isExpanded={false}
                    onToggleExpand={undefined}
                    onPhotoConfirm={() => {}}
                    onCantComplete={() => {}}
                  />
                ))}
              </div>
            )}

            {/* En Route */}
            {deliveryPhase === 'en_route' && (
              <div className="px-4 py-4 space-y-3">
                {data.deliveries.enRoute.map((order) => (
                  <StopCard
                    key={order.id}
                    order={order}
                    type="delivery"
                    isExpanded={expandedId === order.id}
                    onToggleExpand={() => setExpandedId(expandedId === order.id ? null : order.id)}
                    onPhotoConfirm={(o) => handlePhotoConfirm(o, 'delivery')}
                    onCantComplete={(o) => handleCantComplete(o, 'delivery')}
                  />
                ))}

                {data.deliveries.completed.length > 0 && (
                  <>
                    <p className="text-sm font-semibold text-gray-400 uppercase tracking-wider pt-2">Completed</p>
                    {data.deliveries.completed.map((order) => (
                      <StopCard key={order.id} order={order} type="delivery" isExpanded={false} />
                    ))}
                  </>
                )}

                {data.deliveries.pending.length > 0 && (
                  <>
                    <p className="text-sm font-semibold text-gray-400 uppercase tracking-wider pt-2">Pending</p>
                    {data.deliveries.pending.map((order) => (
                      <StopCard key={order.id} order={order} type="delivery" isExpanded={false} />
                    ))}
                  </>
                )}
              </div>
            )}

            {/* All Done */}
            {deliveryPhase === 'all_done' && (
              <div className="text-center py-16 px-4">
                <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-green-600" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z" clipRule="evenodd" />
                  </svg>
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-1">All Done!</h3>
                <p className="text-base text-gray-500">All deliveries completed.</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Tab Bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 px-4 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] z-40">
        <div className="max-w-lg mx-auto flex">
          <button
            onClick={() => { setActiveTab('pickups'); setExpandedId(null) }}
            className={`flex-1 flex flex-col items-center gap-0.5 py-2 rounded-xl transition-colors ${
              activeTab === 'pickups' ? 'text-amber-600' : 'text-gray-400 active:text-gray-600'
            }`}
          >
            <div className="relative">
              <PickupIcon active={activeTab === 'pickups'} />
              {pickupCount > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-amber-500 text-white text-[11px] font-bold px-1">
                  {pickupCount}
                </span>
              )}
            </div>
            <span className={`text-xs font-semibold ${activeTab === 'pickups' ? 'text-amber-600' : 'text-gray-400'}`}>
              Pickups
            </span>
          </button>

          <button
            onClick={() => { setActiveTab('deliveries'); setExpandedId(null) }}
            className={`flex-1 flex flex-col items-center gap-0.5 py-2 rounded-xl transition-colors ${
              activeTab === 'deliveries' ? 'text-amber-600' : 'text-gray-400 active:text-gray-600'
            }`}
          >
            <div className="relative">
              <DeliveryIcon active={activeTab === 'deliveries'} />
              {deliveryCount > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-amber-500 text-white text-[11px] font-bold px-1">
                  {deliveryCount}
                </span>
              )}
            </div>
            <span className={`text-xs font-semibold ${activeTab === 'deliveries' ? 'text-amber-600' : 'text-gray-400'}`}>
              Deliveries
            </span>
          </button>
        </div>
      </div>

      {/* ── Modals ── */}

      {/* Photo Capture */}
      {photoOrder && (
        <div>
          {uploading ? (
            <div className="fixed inset-0 z-50 bg-black flex items-center justify-center">
              <div className="text-center">
                <div className="w-12 h-12 border-4 border-white/30 border-t-white rounded-full animate-spin mx-auto mb-4" />
                <p className="text-white text-lg font-medium">Confirming...</p>
              </div>
            </div>
          ) : (
            <PhotoCapture
              onCapture={handlePhotoCapture}
              onClose={() => { setPhotoOrder(null); setPhotoType(null) }}
            />
          )}
        </div>
      )}

      {/* Can't Complete Sheet */}
      {cantCompleteOrder && (
        <CantCompleteSheet
          orderNumber={cantCompleteOrder.orderNumber}
          onSubmit={handleCantCompleteSubmit}
          onClose={() => { setCantCompleteOrder(null); setCantCompleteType(null) }}
        />
      )}

      {/* Confirm Dialog */}
      {confirmAction && (
        <ConfirmDialog
          title={confirmAction.title}
          message={confirmAction.message}
          confirmLabel={confirmAction.confirmLabel}
          confirmColor={confirmAction.confirmColor}
          onConfirm={confirmAction.onConfirm}
          onClose={() => setConfirmAction(null)}
        />
      )}

      {/* Toast */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
    </div>
  )
}
