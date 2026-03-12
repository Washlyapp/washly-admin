'use client'

import { useState, useRef } from 'react'
import ConfirmDialog from './ConfirmDialog'

/* ═══════════════════════════════════════════════════════════
   Constants
   ═══════════════════════════════════════════════════════════ */

const DRY_ITEM_TYPES = [
  { key: 'Shirts', label: 'Shirts' },
  { key: 'Blouses', label: 'Blouses' },
  { key: 'Pants/Trousers', label: 'Pants / Trousers' },
  { key: 'Suits 2-piece', label: 'Suits (2-piece)' },
  { key: 'Suit Jackets', label: 'Suit Jackets' },
  { key: 'Coats/Overcoats', label: 'Coats / Overcoats' },
  { key: 'Other', label: 'Other' },
]

/* ═══════════════════════════════════════════════════════════
   Sub-components
   ═══════════════════════════════════════════════════════════ */

function StepperButton({ label, onClick, disabled }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="w-14 h-14 rounded-xl bg-gray-100 hover:bg-gray-200 active:bg-gray-300 text-2xl font-bold text-gray-700 flex items-center justify-center transition-colors disabled:opacity-30 disabled:cursor-not-allowed select-none"
    >
      {label}
    </button>
  )
}

function WeightInput({ value, onChange }) {
  const inc = () => onChange(Math.round((value + 0.1) * 10) / 10)
  const dec = () => onChange(Math.max(0, Math.round((value - 0.1) * 10) / 10))

  return (
    <div className="flex items-center justify-center gap-6 py-4">
      <StepperButton label="−" onClick={dec} disabled={value <= 0} />
      <div className="text-center min-w-[100px]">
        <span className="text-4xl font-bold text-gray-900">{value.toFixed(1)}</span>
        <span className="text-xl text-gray-400 ml-1">kg</span>
      </div>
      <StepperButton label="+" onClick={inc} />
    </div>
  )
}

function ItemStepper({ label, value, onChange }) {
  return (
    <div className="flex items-center justify-between py-3">
      <span className="text-lg text-gray-700">{label}</span>
      <div className="flex items-center gap-3">
        <StepperButton label="−" onClick={() => onChange(Math.max(0, value - 1))} disabled={value <= 0} />
        <span className="text-xl font-bold text-gray-900 min-w-[40px] text-center">{value}</span>
        <StepperButton label="+" onClick={() => onChange(value + 1)} />
      </div>
    </div>
  )
}

function SectionHeader({ children }) {
  return (
    <h3 className="text-xl font-bold text-gray-900 mb-3 flex items-center gap-2">
      {children}
    </h3>
  )
}

/* ═══════════════════════════════════════════════════════════
   IntakeForm
   ═══════════════════════════════════════════════════════════ */

export default function IntakeForm({ order, onSubmit, onClose }) {
  const showWet = order.serviceType === 'WET' || order.serviceType === 'BOTH'
  const showDry = order.serviceType === 'DRY' || order.serviceType === 'BOTH'

  // Weight
  const [weightKg, setWeightKg] = useState(0)

  // Dry items
  const [items, setItems] = useState(() => {
    const init = {}
    DRY_ITEM_TYPES.forEach((t) => { init[t.key] = 0 })
    return init
  })
  const setItemCount = (key, val) => setItems((prev) => ({ ...prev, [key]: val }))

  // Damage
  const [showDamage, setShowDamage] = useState(false)
  const [damageEntries, setDamageEntries] = useState([{ description: '', photoFile: null }])
  const fileInputRefs = useRef([])

  const addDamageEntry = () => setDamageEntries((prev) => [...prev, { description: '', photoFile: null }])
  const updateDamageEntry = (index, field, value) => {
    setDamageEntries((prev) => prev.map((e, i) => i === index ? { ...e, [field]: value } : e))
  }
  const removeDamageEntry = (index) => {
    setDamageEntries((prev) => prev.filter((_, i) => i !== index))
  }

  // Reclassification
  const [showReclass, setShowReclass] = useState(false)
  const [reclassEntries, setReclassEntries] = useState([{ itemDescription: '', fromService: '', toService: '', reason: '' }])
  const addReclassEntry = () => setReclassEntries((prev) => [...prev, { itemDescription: '', fromService: '', toService: '', reason: '' }])
  const updateReclassEntry = (index, field, value) => {
    setReclassEntries((prev) => prev.map((e, i) => i === index ? { ...e, [field]: value } : e))
  }

  // Submit
  const [showConfirm, setShowConfirm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  // Validation
  const validate = () => {
    if (showWet && weightKg <= 0 && !showDry) {
      return 'Weight must be greater than 0 for wet cleaning'
    }
    if (showDry) {
      const totalItems = Object.values(items).reduce((s, v) => s + v, 0)
      if (totalItems <= 0 && !showWet) {
        return 'At least one item is required for dry cleaning'
      }
    }
    return null
  }

  const handleSubmitClick = () => {
    const validationError = validate()
    if (validationError) {
      setError(validationError)
      return
    }
    setError(null)
    setShowConfirm(true)
  }

  const handleConfirmSubmit = async () => {
    setSubmitting(true)
    setError(null)
    try {
      // Build items array from non-zero dry items
      const itemsPayload = DRY_ITEM_TYPES
        .filter((t) => items[t.key] > 0)
        .map((t) => ({ itemType: t.key, quantity: items[t.key], unitPrice: null }))

      // Build damage reports
      const damagePayload = showDamage
        ? damageEntries.filter((e) => e.description.trim()).map((e) => ({ description: e.description.trim(), photoUrl: null }))
        : []

      // Build reclassifications
      const reclassPayload = showReclass
        ? reclassEntries.filter((e) => e.itemDescription.trim() && e.fromService && e.toService)
            .map((e) => ({ itemDescription: e.itemDescription.trim(), fromService: e.fromService, toService: e.toService, reason: e.reason.trim() }))
        : []

      await onSubmit({
        weightKg: showWet ? weightKg : null,
        items: itemsPayload,
        damageReports: damagePayload,
        reclassifications: reclassPayload,
      })
    } catch (err) {
      setError(err.message || 'Failed to submit intake')
      setShowConfirm(false)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-white flex flex-col">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-5 py-4 flex items-center justify-between shrink-0">
        <button
          onClick={onClose}
          className="w-12 h-12 rounded-xl flex items-center justify-center text-gray-500 hover:bg-gray-100 active:bg-gray-200 transition-colors"
        >
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
        <div className="text-center">
          <h2 className="text-lg font-bold text-gray-900">Intake: #{order.orderNumber}</h2>
        </div>
        <div className="w-12">
          {order.isExpress && (
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-bold bg-red-50 text-red-600">
              <svg className="w-3 h-3" viewBox="0 0 20 20" fill="currentColor"><path d="M11.983 1.907a.75.75 0 00-1.292-.657l-8.5 9.5A.75.75 0 002.75 12h6.572l-1.305 6.093a.75.75 0 001.292.657l8.5-9.5A.75.75 0 0017.25 8h-6.572l1.305-6.093z" /></svg>
              EXPRESS
            </span>
          )}
        </div>
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto px-5 py-6 pb-32">
        <div className="max-w-xl mx-auto space-y-8">

          {/* ── WET SECTION ── */}
          {showWet && (
            <section>
              <SectionHeader>
                <svg className="w-6 h-6 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 3.75c-3 4.5-6 7.5-6 10.5a6 6 0 1012 0c0-3-3-6-6-10.5z" />
                </svg>
                Wet Cleaning — Weight
              </SectionHeader>
              <div className="bg-gray-50 rounded-xl p-5">
                <WeightInput value={weightKg} onChange={setWeightKg} />
                <p className="text-sm text-gray-400 text-center mt-1">Use +/- buttons or tap the number</p>
              </div>
            </section>
          )}

          {/* ── DRY SECTION ── */}
          {showDry && (
            <section>
              <SectionHeader>
                <svg className="w-6 h-6 text-purple-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 9.75l4.5 4.5m0-4.5l-4.5 4.5M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Dry Cleaning — Items
              </SectionHeader>
              <div className="bg-gray-50 rounded-xl p-5 divide-y divide-gray-200">
                {DRY_ITEM_TYPES.map((type) => (
                  <ItemStepper
                    key={type.key}
                    label={type.label}
                    value={items[type.key]}
                    onChange={(val) => setItemCount(type.key, val)}
                  />
                ))}
              </div>
            </section>
          )}

          {/* ── DAMAGE SECTION ── */}
          <section>
            <button
              onClick={() => setShowDamage(!showDamage)}
              className="flex items-center justify-between w-full py-3 px-4 rounded-xl bg-gray-50 hover:bg-gray-100 active:bg-gray-200 transition-colors"
            >
              <div className="flex items-center gap-3">
                <svg className="w-6 h-6 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
                </svg>
                <span className="text-lg font-semibold text-gray-900">Pre-existing Damage</span>
              </div>
              <div className={`w-12 h-7 rounded-full transition-colors ${showDamage ? 'bg-teal-500' : 'bg-gray-300'}`}>
                <div className={`w-6 h-6 rounded-full bg-white shadow-sm transition-transform mt-0.5 ${showDamage ? 'translate-x-5.5 ml-0.5' : 'translate-x-0.5'}`}
                  style={{ transform: `translateX(${showDamage ? '22px' : '2px'})` }} />
              </div>
            </button>

            {showDamage && (
              <div className="mt-3 space-y-4">
                {damageEntries.map((entry, i) => (
                  <div key={i} className="bg-gray-50 rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-base font-medium text-gray-700">Damage #{i + 1}</span>
                      {damageEntries.length > 1 && (
                        <button onClick={() => removeDamageEntry(i)}
                          className="text-sm text-red-500 hover:text-red-700 min-h-[44px] px-2">
                          Remove
                        </button>
                      )}
                    </div>
                    <textarea
                      placeholder="Describe the damage..."
                      value={entry.description}
                      onChange={(e) => updateDamageEntry(i, 'description', e.target.value)}
                      rows={2}
                      className="w-full border border-gray-300 rounded-xl px-4 py-3 text-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500 resize-none"
                    />
                    <label className="flex items-center justify-center gap-2 h-14 border-2 border-dashed border-gray-300 rounded-xl text-base text-gray-500 hover:bg-gray-100 active:bg-gray-200 cursor-pointer transition-colors">
                      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0z" />
                      </svg>
                      {entry.photoFile ? 'Photo selected' : 'Take photo'}
                      <input
                        ref={(el) => { fileInputRefs.current[i] = el }}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="hidden"
                        onChange={(e) => updateDamageEntry(i, 'photoFile', e.target.files[0] || null)}
                      />
                    </label>
                  </div>
                ))}
                <button
                  onClick={addDamageEntry}
                  className="w-full h-12 rounded-xl border-2 border-dashed border-gray-300 text-base font-medium text-gray-500 hover:bg-gray-50 active:bg-gray-100 transition-colors"
                >
                  + Add another damage entry
                </button>
              </div>
            )}
          </section>

          {/* ── RECLASSIFICATION SECTION ── */}
          <section>
            <button
              onClick={() => setShowReclass(!showReclass)}
              className="flex items-center justify-between w-full py-3 px-4 rounded-xl bg-gray-50 hover:bg-gray-100 active:bg-gray-200 transition-colors"
            >
              <div className="flex items-center gap-3">
                <svg className="w-6 h-6 text-indigo-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5" />
                </svg>
                <span className="text-lg font-semibold text-gray-900">Reclassify Item</span>
              </div>
              <div className={`w-12 h-7 rounded-full transition-colors ${showReclass ? 'bg-teal-500' : 'bg-gray-300'}`}>
                <div className="w-6 h-6 rounded-full bg-white shadow-sm transition-transform mt-0.5"
                  style={{ transform: `translateX(${showReclass ? '22px' : '2px'})` }} />
              </div>
            </button>

            {showReclass && (
              <div className="mt-3 space-y-4">
                {reclassEntries.map((entry, i) => (
                  <div key={i} className="bg-gray-50 rounded-xl p-4 space-y-3">
                    <span className="text-base font-medium text-gray-700">Reclassification #{i + 1}</span>
                    <input
                      type="text"
                      placeholder="Item description (e.g. Silk blouse)"
                      value={entry.itemDescription}
                      onChange={(e) => updateReclassEntry(i, 'itemDescription', e.target.value)}
                      className="w-full border border-gray-300 rounded-xl px-4 py-3 text-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
                    />
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm text-gray-500 mb-1">From</label>
                        <select value={entry.fromService} onChange={(e) => updateReclassEntry(i, 'fromService', e.target.value)}
                          className="w-full border border-gray-300 rounded-xl px-4 py-3 text-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500 bg-white">
                          <option value="">Select...</option>
                          <option value="WET">Wet</option>
                          <option value="DRY">Dry</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm text-gray-500 mb-1">To</label>
                        <select value={entry.toService} onChange={(e) => updateReclassEntry(i, 'toService', e.target.value)}
                          className="w-full border border-gray-300 rounded-xl px-4 py-3 text-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500 bg-white">
                          <option value="">Select...</option>
                          <option value="WET">Wet</option>
                          <option value="DRY">Dry</option>
                        </select>
                      </div>
                    </div>
                    <textarea
                      placeholder="Reason (e.g. Care label says dry clean only)"
                      value={entry.reason}
                      onChange={(e) => updateReclassEntry(i, 'reason', e.target.value)}
                      rows={2}
                      className="w-full border border-gray-300 rounded-xl px-4 py-3 text-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500 resize-none"
                    />
                  </div>
                ))}
                <button
                  onClick={addReclassEntry}
                  className="w-full h-12 rounded-xl border-2 border-dashed border-gray-300 text-base font-medium text-gray-500 hover:bg-gray-50 active:bg-gray-100 transition-colors"
                >
                  + Add another reclassification
                </button>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Fixed bottom bar */}
      <div className="shrink-0 bg-white border-t border-gray-200 p-4">
        <div className="max-w-xl mx-auto">
          {error && (
            <p className="text-base text-red-600 text-center mb-3">{error}</p>
          )}
          <button
            onClick={handleSubmitClick}
            disabled={submitting}
            className="w-full h-14 rounded-xl bg-green-500 hover:bg-green-600 active:bg-green-700 text-white text-lg font-semibold transition-colors disabled:opacity-60"
          >
            {submitting ? 'Submitting...' : 'Submit Intake'}
          </button>
        </div>
      </div>

      {/* Confirm dialog */}
      {showConfirm && (
        <ConfirmDialog
          title="Submit Intake"
          message={`Are you sure? This will mark Order #${order.orderNumber} as ready for cleaning and notify the customer.`}
          confirmLabel="Yes, Submit"
          confirmColor="green"
          onConfirm={handleConfirmSubmit}
          onClose={() => setShowConfirm(false)}
        />
      )}
    </div>
  )
}
