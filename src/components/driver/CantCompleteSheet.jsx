'use client'

import { useState } from 'react'

const QUICK_REASONS = [
  'Customer not home',
  'Wrong address',
  'Unsafe location',
  'Customer cancelled',
]

export default function CantCompleteSheet({ orderNumber, onSubmit, onClose }) {
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleQuickSelect = (r) => {
    setReason(r)
  }

  const handleSubmit = async () => {
    if (!reason.trim()) return
    setSubmitting(true)
    try {
      await onSubmit(reason.trim())
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />

      {/* Sheet */}
      <div className="relative w-full max-w-lg bg-white rounded-t-2xl shadow-xl animate-slide-up">
        {/* Handle */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 rounded-full bg-gray-300" />
        </div>

        <div className="px-5 pb-6">
          {/* Title */}
          <h3 className="text-xl font-bold text-gray-900 mb-1">Can&apos;t Complete</h3>
          <p className="text-base text-gray-500 mb-4">Order #{orderNumber}</p>

          {/* Quick reasons */}
          <div className="flex flex-wrap gap-2 mb-4">
            {QUICK_REASONS.map((r) => (
              <button
                key={r}
                onClick={() => handleQuickSelect(r)}
                className={`px-4 py-2.5 rounded-full text-sm font-medium transition-colors ${
                  reason === r
                    ? 'bg-red-100 text-red-700 ring-2 ring-red-500'
                    : 'bg-gray-100 text-gray-700 active:bg-gray-200'
                }`}
              >
                {r}
              </button>
            ))}
          </div>

          {/* Custom reason */}
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="What happened?"
            rows={3}
            className="w-full px-4 py-3 border border-gray-200 rounded-xl text-base text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent resize-none mb-4"
          />

          {/* Actions */}
          <button
            onClick={handleSubmit}
            disabled={!reason.trim() || submitting}
            className="w-full h-14 rounded-xl bg-red-500 hover:bg-red-600 active:bg-red-700 text-white text-lg font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed mb-2"
          >
            {submitting ? 'Submitting...' : 'Submit'}
          </button>
          <button
            onClick={onClose}
            disabled={submitting}
            className="w-full h-12 rounded-xl text-gray-500 hover:bg-gray-100 active:bg-gray-200 text-base font-medium transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>

      {/* Slide-up animation */}
      <style jsx>{`
        @keyframes slideUp {
          from { transform: translateY(100%); }
          to { transform: translateY(0); }
        }
        .animate-slide-up {
          animation: slideUp 0.25s ease-out;
        }
      `}</style>
    </div>
  )
}
