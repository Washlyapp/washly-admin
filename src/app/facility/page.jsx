'use client'

import { useState, useEffect, useCallback } from 'react'
import { authFetch } from '@/lib/api'
import OrderCard from '@/components/facility/OrderCard'
import IntakeForm from '@/components/facility/IntakeForm'
import ConfirmDialog from '@/components/facility/ConfirmDialog'
import Toast from '@/components/facility/Toast'

/* ═══════════════════════════════════════════════════════════
   Helpers
   ═══════════════════════════════════════════════════════════ */

function timeAgo(dateStr) {
  if (!dateStr) return ''
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ${mins % 60}m ago`
  const days = Math.floor(hrs / 24)
  return `${days}d ago`
}

function durationSince(dateStr) {
  if (!dateStr) return ''
  const diff = Date.now() - new Date(dateStr).getTime()
  const hrs = Math.floor(diff / 3600000)
  const mins = Math.floor((diff % 3600000) / 60000)
  if (hrs > 0) return `${hrs}h ${mins}m`
  return `${mins}m`
}

/* ═══════════════════════════════════════════════════════════
   Tab Config
   ═══════════════════════════════════════════════════════════ */

const TABS = [
  { key: 'receive', label: 'Receive', icon: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5m8.25 3v6.75m0 0l-3-3m3 3l3-3M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z" />
    </svg>
  )},
  { key: 'process', label: 'Process', icon: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 011.37.49l1.296 2.247a1.125 1.125 0 01-.26 1.431l-1.003.827c-.293.24-.438.613-.431.992a6.759 6.759 0 010 .255c-.007.378.138.75.43.99l1.005.828c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 01-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.57 6.57 0 01-.22.128c-.331.183-.581.495-.644.869l-.213 1.28c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 01-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 01-1.369-.49l-1.297-2.247a1.125 1.125 0 01.26-1.431l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 010-.255c.007-.378-.138-.75-.43-.99l-1.004-.828a1.125 1.125 0 01-.26-1.43l1.297-2.247a1.125 1.125 0 011.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.281z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
  )},
  { key: 'ready', label: 'Ready', icon: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  )},
]

/* ═══════════════════════════════════════════════════════════
   Empty State
   ═══════════════════════════════════════════════════════════ */

function EmptyState({ icon, title, subtitle }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
      <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mb-4 text-gray-300">
        {icon}
      </div>
      <p className="text-xl font-medium text-gray-400 mb-1">{title}</p>
      <p className="text-base text-gray-300">{subtitle}</p>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════
   Section Header
   ═══════════════════════════════════════════════════════════ */

function ProcessSection({ title, count, children }) {
  if (count === 0) return null
  return (
    <div className="mb-8">
      <div className="flex items-center gap-2 mb-4 border-b-2 border-gray-200 pb-2">
        <h3 className="text-xl font-bold text-gray-800">{title}</h3>
        <span className="text-base font-semibold text-gray-400">({count})</span>
      </div>
      {children}
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════
   Loading Skeleton
   ═══════════════════════════════════════════════════════════ */

function Skeleton() {
  return (
    <div className="animate-pulse space-y-4 max-w-3xl mx-auto px-5 py-6">
      {[1, 2, 3].map((i) => (
        <div key={i} className="bg-white rounded-xl border border-gray-200 p-5 space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-24 h-7 bg-gray-200 rounded" />
            <div className="w-16 h-6 bg-gray-200 rounded-full" />
          </div>
          <div className="w-40 h-5 bg-gray-100 rounded" />
          <div className="w-full h-14 bg-gray-100 rounded-xl" />
        </div>
      ))}
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════
   Main Page
   ═══════════════════════════════════════════════════════════ */

export default function FacilityPage() {
  const [activeTab, setActiveTab] = useState('receive')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Modals
  const [confirmAction, setConfirmAction] = useState(null)
  const [intakeOrder, setIntakeOrder] = useState(null)
  const [toast, setToast] = useState(null)

  // Exit animation tracking
  const [exitingId, setExitingId] = useState(null)

  const fetchData = useCallback(async () => {
    try {
      const res = await authFetch('/api/facility/orders')
      if (!res.ok) throw new Error('Failed to load orders')
      const json = await res.json()
      setData(json)
      setError(null)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchData() }, [fetchData])

  // Auto-refresh every 30s
  useEffect(() => {
    const interval = setInterval(fetchData, 30000)
    return () => clearInterval(interval)
  }, [fetchData])

  const showToast = (message, type = 'success') => {
    setToast({ message, type })
  }

  /* ── Status transition helpers ── */

  const confirmReceipt = (order) => {
    setConfirmAction({
      title: 'Confirm Receipt',
      message: `Confirm receipt of Order #${order.orderNumber}?`,
      confirmLabel: 'Confirm Receipt',
      confirmColor: 'green',
      handler: async () => {
        const res = await authFetch(`/api/orders/${order.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            status: 'RECEIVED_BY_FACILITY',
            facility_received_at: new Date().toISOString(),
            _triggeredByRole: 'FACILITY',
            _statusNote: 'Received by facility staff',
          }),
        })
        if (!res.ok) throw new Error('Failed to confirm receipt')
        setExitingId(order.id)
        showToast(`Order #${order.orderNumber} received`)
        setTimeout(() => { setExitingId(null); fetchData() }, 400)
      },
    })
  }

  const startCleaning = (order) => {
    setConfirmAction({
      title: 'Start Cleaning',
      message: `Start cleaning for Order #${order.orderNumber}?`,
      confirmLabel: 'Start Cleaning',
      confirmColor: 'teal',
      handler: async () => {
        const res = await authFetch(`/api/orders/${order.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            status: 'CLEANING_IN_PROGRESS',
            cleaning_started_at: new Date().toISOString(),
            _triggeredByRole: 'FACILITY',
            _statusNote: 'Cleaning started by facility',
          }),
        })
        if (!res.ok) throw new Error('Failed to start cleaning')
        showToast(`Order #${order.orderNumber} — cleaning started`)
        await fetchData()
      },
    })
  }

  const completeCleaning = (order) => {
    setConfirmAction({
      title: 'Cleaning Complete',
      message: `All items accounted for and packed for Order #${order.orderNumber}? This will notify the admin team.`,
      confirmLabel: 'Cleaning Complete',
      confirmColor: 'blue',
      handler: async () => {
        const res = await authFetch(`/api/orders/${order.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            status: 'CLEANING_COMPLETE',
            cleaning_completed_at: new Date().toISOString(),
            _triggeredByRole: 'FACILITY',
            _statusNote: 'Cleaning completed, ready for delivery',
          }),
        })
        if (!res.ok) throw new Error('Failed to complete cleaning')
        showToast(`Order #${order.orderNumber} — cleaning complete`)
        await fetchData()
      },
    })
  }

  const handleIntakeSubmit = async (intakeData) => {
    const res = await authFetch(`/api/facility/orders/${intakeOrder.id}/intake`, {
      method: 'POST',
      body: JSON.stringify(intakeData),
    })
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      throw new Error(body.error || 'Failed to submit intake')
    }
    setIntakeOrder(null)
    showToast(`Order #${intakeOrder.orderNumber} — intake submitted`)
    await fetchData()
  }

  const handleConfirmAction = async () => {
    if (confirmAction?.handler) {
      await confirmAction.handler()
    }
    setConfirmAction(null)
  }

  /* ── Tab badge counts ── */
  const tabCounts = data ? {
    receive: data.receive.length,
    process: data.needsIntake.length + data.needsCleaningStart.length + data.inCleaning.length,
    ready: data.ready.length,
  } : {}

  /* ── Render ── */

  return (
    <div className="flex flex-col flex-1">
      {/* Tab Bar */}
      <div className="bg-white border-b border-gray-200 flex shrink-0">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.key
          const count = tabCounts[tab.key]
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex-1 flex items-center justify-center gap-2 py-4 text-lg font-semibold transition-colors border-b-2 ${
                isActive
                  ? 'border-teal-500 text-teal-600'
                  : 'border-transparent text-gray-400 hover:text-gray-600'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {count != null && count > 0 && (
                <span className={`px-2 py-0.5 rounded-full text-sm font-bold ${
                  isActive ? 'bg-teal-100 text-teal-700' : 'bg-gray-100 text-gray-500'
                }`}>
                  {count}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto">
        {loading && !data && <Skeleton />}
        {error && !loading && (
          <div className="p-5 text-center">
            <div className="bg-red-50 border border-red-200 rounded-xl p-5">
              <p className="text-base font-medium text-red-700">{error}</p>
              <button onClick={() => { setLoading(true); fetchData() }}
                className="mt-3 h-12 px-5 text-base font-medium text-red-700 bg-white border border-red-300 rounded-xl hover:bg-red-50">
                Retry
              </button>
            </div>
          </div>
        )}

        {data && (
          <div className="max-w-3xl mx-auto px-5 py-6">

            {/* ═══ RECEIVE TAB ═══ */}
            {activeTab === 'receive' && (
              <>
                {data.receive.length === 0 ? (
                  <EmptyState
                    icon={<svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5M10 11.25h4M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z" /></svg>}
                    title="No deliveries pending"
                    subtitle="Orders will appear here when drivers deliver them"
                  />
                ) : (
                  <div className="space-y-4">
                    {data.receive.map((order) => (
                      <div
                        key={order.id}
                        className={`transition-all duration-300 ${
                          exitingId === order.id ? 'opacity-0 translate-x-full' : 'opacity-100 translate-x-0'
                        }`}
                      >
                        <OrderCard
                          order={order}
                          actionLabel="Confirm Receipt"
                          actionColor="green"
                          onAction={() => confirmReceipt(order)}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {/* ═══ PROCESS TAB ═══ */}
            {activeTab === 'process' && (
              <>
                {data.needsIntake.length === 0 && data.needsCleaningStart.length === 0 && data.inCleaning.length === 0 ? (
                  <EmptyState
                    icon={<svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 011.37.49l1.296 2.247a1.125 1.125 0 01-.26 1.431l-1.003.827c-.293.24-.438.613-.431.992a6.759 6.759 0 010 .255c-.007.378.138.75.43.99l1.005.828c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 01-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.57 6.57 0 01-.22.128c-.331.183-.581.495-.644.869l-.213 1.28c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 01-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 01-1.369-.49l-1.297-2.247a1.125 1.125 0 01.26-1.431l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 010-.255c.007-.378-.138-.75-.43-.99l-1.004-.828a1.125 1.125 0 01-.26-1.43l1.297-2.247a1.125 1.125 0 011.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.281z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>}
                    title="No orders to process"
                    subtitle="Received orders needing intake or cleaning will appear here"
                  />
                ) : (
                  <>
                    <ProcessSection title="Needs Intake" count={data.needsIntake.length}>
                      <div className="space-y-4">
                        {data.needsIntake.map((order) => (
                          <OrderCard
                            key={order.id}
                            order={order}
                            actionLabel="Start Intake"
                            actionColor="teal"
                            onAction={() => setIntakeOrder(order)}
                            onCardTap={() => setIntakeOrder(order)}
                            subtitle={`Received ${timeAgo(order.facilityReceivedAt)}`}
                          />
                        ))}
                      </div>
                    </ProcessSection>

                    <ProcessSection title="Needs Cleaning Start" count={data.needsCleaningStart.length}>
                      <div className="space-y-4">
                        {data.needsCleaningStart.map((order) => (
                          <OrderCard
                            key={order.id}
                            order={order}
                            actionLabel="Start Cleaning"
                            actionColor="teal"
                            onAction={() => startCleaning(order)}
                            subtitle={`Intake completed ${timeAgo(order.intakeCompletedAt)}`}
                          />
                        ))}
                      </div>
                    </ProcessSection>

                    <ProcessSection title="In Cleaning" count={data.inCleaning.length}>
                      <div className="space-y-4">
                        {data.inCleaning.map((order) => (
                          <OrderCard
                            key={order.id}
                            order={order}
                            actionLabel="Cleaning Complete"
                            actionColor="blue"
                            onAction={() => completeCleaning(order)}
                            subtitle={`In cleaning for ${durationSince(order.cleaningStartedAt)}`}
                          />
                        ))}
                      </div>
                    </ProcessSection>
                  </>
                )}
              </>
            )}

            {/* ═══ READY TAB ═══ */}
            {activeTab === 'ready' && (
              <>
                {data.ready.length === 0 ? (
                  <EmptyState
                    icon={<svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>}
                    title="No orders ready for pickup"
                    subtitle="Cleaned orders awaiting driver pickup will appear here"
                  />
                ) : (
                  <div className="space-y-4">
                    {data.ready.map((order) => (
                      <OrderCard
                        key={order.id}
                        order={order}
                        readOnly
                        subtitle={`Cleaning completed ${timeAgo(order.cleaningCompletedAt)}`}
                      />
                    ))}
                  </div>
                )}
              </>
            )}

          </div>
        )}
      </div>

      {/* ═══ Modals ═══ */}

      {confirmAction && (
        <ConfirmDialog
          title={confirmAction.title}
          message={confirmAction.message}
          confirmLabel={confirmAction.confirmLabel}
          confirmColor={confirmAction.confirmColor}
          onConfirm={handleConfirmAction}
          onClose={() => setConfirmAction(null)}
        />
      )}

      {intakeOrder && (
        <IntakeForm
          order={intakeOrder}
          onSubmit={handleIntakeSubmit}
          onClose={() => setIntakeOrder(null)}
        />
      )}

      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onDismiss={() => setToast(null)}
        />
      )}
    </div>
  )
}
