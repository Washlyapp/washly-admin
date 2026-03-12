'use client'

import { useState } from 'react'

export default function ConfirmDialog({ title, message, confirmLabel, confirmColor = 'green', onConfirm, onClose }) {
  const [loading, setLoading] = useState(false)

  const colors = {
    green: 'bg-green-500 hover:bg-green-600 active:bg-green-700',
    blue:  'bg-blue-500 hover:bg-blue-600 active:bg-blue-700',
    teal:  'bg-teal-500 hover:bg-teal-600 active:bg-teal-700',
    red:   'bg-red-500 hover:bg-red-600 active:bg-red-700',
  }

  const handleConfirm = async () => {
    setLoading(true)
    try {
      await onConfirm()
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-5" onClick={onClose}>
      <div
        className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-xl font-bold text-gray-900 mb-2">{title}</h3>
        <p className="text-base text-gray-600 mb-6 leading-relaxed">{message}</p>

        <div className="flex gap-3">
          <button
            onClick={onClose}
            disabled={loading}
            className="flex-1 h-14 rounded-xl border border-gray-300 text-lg font-semibold text-gray-700 hover:bg-gray-50 active:bg-gray-100 transition-colors disabled:opacity-40"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            disabled={loading}
            className={`flex-1 h-14 rounded-xl text-lg font-semibold text-white transition-colors disabled:opacity-60 ${colors[confirmColor] || colors.green}`}
          >
            {loading ? 'Please wait...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
