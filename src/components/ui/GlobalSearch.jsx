'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { authFetch } from '@/lib/api'

const STATUS_LABELS = {
  ORDER_PLACED: 'Placed',
  PICKUP_ASSIGNED: 'Assigned',
  DRIVER_EN_ROUTE_PICKUP: 'En Route',
  PICKED_UP: 'Picked Up',
  DELIVERED_TO_FACILITY: 'At Facility',
  RECEIVED_BY_FACILITY: 'Received',
  INTAKE_COMPLETE: 'Intake Done',
  CLEANING_IN_PROGRESS: 'Cleaning',
  CLEANING_COMPLETE: 'Clean Done',
  DELIVERY_ASSIGNED: 'Del. Assigned',
  DRIVER_EN_ROUTE_DELIVERY: 'En Route',
  DELIVERED: 'Delivered',
  COMPLETED: 'Completed',
  PICKUP_FAILED: 'Failed',
  BILLING_REVIEW: 'Billing',
  CANCELLED: 'Cancelled',
}

export function GlobalSearch({ open, onClose }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState(null)
  const [loading, setLoading] = useState(false)
  const inputRef = useRef(null)
  const debounceRef = useRef(null)
  const router = useRouter()

  // Focus input when opened
  useEffect(() => {
    if (open) {
      setQuery('')
      setResults(null)
      setTimeout(() => inputRef.current?.focus(), 50)
    }
  }, [open])

  // Escape to close
  useEffect(() => {
    if (!open) return
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  // Debounced search
  const search = useCallback(async (q) => {
    if (q.length < 2) {
      setResults(null)
      return
    }
    setLoading(true)
    try {
      const res = await authFetch(`/api/search?q=${encodeURIComponent(q)}`)
      if (res.ok) {
        const data = await res.json()
        setResults(data)
      }
    } catch {
      // silent
    }
    setLoading(false)
  }, [])

  const handleInput = (val) => {
    setQuery(val)
    clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => search(val), 250)
  }

  const navigate = (path) => {
    onClose()
    router.push(path)
  }

  if (!open) return null

  const hasResults = results && (results.orders.length > 0 || results.customers.length > 0)
  const noResults = results && results.orders.length === 0 && results.customers.length === 0 && query.length >= 2

  return (
    <>
      {/* Overlay */}
      <div className="fixed inset-0 bg-black/30 z-[90]" onClick={onClose} />

      {/* Search modal */}
      <div className="fixed inset-x-0 top-[15%] z-[91] mx-auto w-full max-w-lg px-4">
        <div className="bg-white rounded-xl shadow-2xl border border-gray-200 overflow-hidden">
          {/* Input */}
          <div className="flex items-center gap-3 px-4 border-b border-gray-100">
            <svg className="w-5 h-5 text-gray-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
            </svg>
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => handleInput(e.target.value)}
              placeholder="Search orders, customers…"
              className="flex-1 py-3.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none"
            />
            {loading && (
              <div className="w-4 h-4 border-2 border-teal-500 border-t-transparent rounded-full animate-spin" />
            )}
            <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-medium text-gray-400 bg-gray-100 rounded">
              ESC
            </kbd>
          </div>

          {/* Results */}
          {hasResults && (
            <div className="max-h-80 overflow-y-auto py-2">
              {results.orders.length > 0 && (
                <div>
                  <div className="px-4 py-1.5 text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Orders</div>
                  {results.orders.map((o) => (
                    <button
                      key={o.id}
                      onClick={() => navigate(`/orders/${o.id}`)}
                      className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-gray-50 transition-colors text-left"
                    >
                      <span className="text-sm font-mono font-medium text-gray-900">#{o.orderNumber}</span>
                      <span className="text-sm text-gray-500 truncate">{o.customerName}</span>
                      <span className="ml-auto text-xs text-gray-400">{STATUS_LABELS[o.status] || o.status}</span>
                    </button>
                  ))}
                </div>
              )}
              {results.customers.length > 0 && (
                <div>
                  <div className="px-4 py-1.5 text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Customers</div>
                  {results.customers.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => navigate(`/customers`)}
                      className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-gray-50 transition-colors text-left"
                    >
                      <span className="text-sm font-medium text-gray-900">{c.name}</span>
                      <span className="text-sm text-gray-500 truncate">{c.email}</span>
                      {c.phone && <span className="ml-auto text-xs text-gray-400">{c.phone}</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {noResults && (
            <div className="py-8 text-center text-sm text-gray-400">
              No results found for &ldquo;{query}&rdquo;
            </div>
          )}

          {!results && query.length < 2 && (
            <div className="py-6 text-center text-sm text-gray-400">
              Type to search orders or customers…
            </div>
          )}
        </div>
      </div>
    </>
  )
}
