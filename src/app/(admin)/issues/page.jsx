'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { authFetch } from '@/lib/api'
import { useAuth } from '@/context/AuthContext'
import { RefreshBar } from '@/components/ui/RefreshBar'
import { SortableHeader } from '@/components/ui/SortableHeader'
import { useToast } from '@/components/ui/Toast'

/* ═══════════════════════════════════════════════
   Constants
   ═══════════════════════════════════════════════ */

const PAGE_SIZE = 25

const STATUS_TABS = [
  { key: 'OPEN', label: 'Open' },
  { key: 'IN_PROGRESS', label: 'In Progress' },
  { key: 'RESOLVED', label: 'Resolved' },
  { key: 'ALL', label: 'All' },
]

const STATUS_BADGE = {
  OPEN:        { label: 'Open',        color: 'bg-red-50 text-red-700 ring-red-600/20' },
  IN_PROGRESS: { label: 'In Progress', color: 'bg-amber-50 text-amber-700 ring-amber-600/20' },
  RESOLVED:    { label: 'Resolved',    color: 'bg-green-50 text-green-700 ring-green-600/20' },
}

const CATEGORY_META = {
  'Damaged item':         { icon: ShieldExclamation, color: 'text-red-500', bg: 'bg-red-50' },
  'Missing item':         { icon: QuestionCircle, color: 'text-amber-500', bg: 'bg-amber-50' },
  'Stain not removed':    { icon: DropletX, color: 'text-blue-500', bg: 'bg-blue-50' },
  'Wrong items returned': { icon: ArrowsSwap, color: 'text-purple-500', bg: 'bg-purple-50' },
  'Other':                { icon: ExclamationCircle, color: 'text-gray-500', bg: 'bg-gray-50' },
}

/* ═══════════════════════════════════════════════
   Category Icons
   ═══════════════════════════════════════════════ */

function ShieldExclamation({ className }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m0-10.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.75c0 5.592 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.249-8.25-3.286zm0 13.036h.008v.008H12v-.008z" />
    </svg>
  )
}

function QuestionCircle({ className }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827m0 3h.008v.008H12v-.008zM21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  )
}

function DropletX({ className }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3.75c-3 4.5-6 7.5-6 10.5a6 6 0 1012 0c0-3-3-6-6-10.5z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M10 13l4 4m0-4l-4 4" />
    </svg>
  )
}

function ArrowsSwap({ className }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5" />
    </svg>
  )
}

function ExclamationCircle({ className }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
    </svg>
  )
}

/* ═══════════════════════════════════════════════
   Small Components
   ═══════════════════════════════════════════════ */

function IssueStatusBadge({ status }) {
  const meta = STATUS_BADGE[status] || STATUS_BADGE.OPEN
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${meta.color}`}>
      {meta.label}
    </span>
  )
}

function CategoryBadge({ category, size = 'sm' }) {
  const meta = CATEGORY_META[category] || CATEGORY_META.Other
  const Icon = meta.icon
  const sizeClass = size === 'lg' ? 'w-5 h-5' : 'w-4 h-4'
  return (
    <div className="flex items-center gap-1.5">
      <div className={`p-1 rounded ${meta.bg}`}>
        <Icon className={`${sizeClass} ${meta.color}`} />
      </div>
      <span className={`${size === 'lg' ? 'text-sm font-medium' : 'text-xs'} text-gray-700`}>{category}</span>
    </div>
  )
}

function fmtDate(d) {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function fmtDateTime(d) {
  if (!d) return '—'
  return new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

function fmtCurrency(v) {
  if (v == null) return '—'
  return `AED ${Math.abs(Number(v)).toFixed(2)}`
}

function timeAgo(d) {
  if (!d) return ''
  const ms = Date.now() - new Date(d).getTime()
  const mins = Math.floor(ms / 60000)
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  return `${days}d ago`
}

/* ═══════════════════════════════════════════════
   Skeleton
   ═══════════════════════════════════════════════ */

function ListSkeleton() {
  return (
    <div className="animate-pulse space-y-0">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-6 py-4 border-b border-gray-100">
          <div className="h-4 w-16 bg-gray-200 rounded" />
          <div className="h-4 w-28 bg-gray-200 rounded" />
          <div className="h-4 w-32 bg-gray-100 rounded" />
          <div className="flex-1" />
          <div className="h-4 w-20 bg-gray-100 rounded" />
          <div className="h-5 w-16 bg-gray-200 rounded-full" />
        </div>
      ))}
    </div>
  )
}

/* ═══════════════════════════════════════════════
   Lightbox
   ═══════════════════════════════════════════════ */

function Lightbox({ src, onClose }) {
  if (!src) return null
  return (
    <div className="fixed inset-0 z-[60] bg-black/90 flex items-center justify-center p-4" onClick={onClose}>
      <button onClick={onClose} className="absolute top-4 right-4 text-white/70 hover:text-white p-2">
        <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
      <img src={src} alt="Full size" className="max-w-full max-h-full object-contain rounded-lg" onClick={(e) => e.stopPropagation()} />
    </div>
  )
}

/* ═══════════════════════════════════════════════
   Amount Modal (for Refund / Credit)
   ═══════════════════════════════════════════════ */

function AmountModal({ title, onSubmit, onClose }) {
  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async () => {
    const parsed = parseFloat(amount)
    if (!parsed || parsed <= 0) return
    setSubmitting(true)
    try {
      await onSubmit({ amount: parsed, description: description.trim() || undefined })
    } finally {
      setSubmitting(false)
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && amount && parseFloat(amount) > 0 && !submitting) handleSubmit()
    if (e.key === 'Escape') onClose()
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" onKeyDown={handleKeyDown}>
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-white rounded-xl shadow-xl w-full max-w-sm p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">{title}</h3>
        <div className="space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Amount (AED)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-base focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              autoFocus
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description (optional)</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Reason for this adjustment"
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            />
          </div>
        </div>
        <div className="flex gap-3 mt-5">
          <button onClick={onClose} disabled={submitting} className="flex-1 px-4 py-2.5 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50">
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={!amount || parseFloat(amount) <= 0 || submitting}
            className="flex-1 px-4 py-2.5 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-sm font-medium disabled:opacity-50"
          >
            {submitting ? 'Processing...' : 'Confirm'}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════════
   Resolve Modal
   ═══════════════════════════════════════════════ */

function ResolveModal({ onSubmit, onClose }) {
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async () => {
    if (!notes.trim()) return
    setSubmitting(true)
    try {
      await onSubmit(notes.trim())
    } finally {
      setSubmitting(false)
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') onClose()
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" onKeyDown={handleKeyDown}>
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-white rounded-xl shadow-xl w-full max-w-sm p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-1">Resolve Issue</h3>
        <p className="text-sm text-gray-500 mb-4">Describe how this issue was resolved.</p>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Resolution summary..."
          rows={4}
          className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-teal-500 focus:border-transparent resize-none"
          autoFocus
        />
        <div className="flex gap-3 mt-4">
          <button onClick={onClose} disabled={submitting} className="flex-1 px-4 py-2.5 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50">
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={!notes.trim() || submitting}
            className="flex-1 px-4 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-medium disabled:opacity-50"
          >
            {submitting ? 'Resolving...' : 'Resolve'}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════════
   Issue Detail Slide-Over
   ═══════════════════════════════════════════════ */

function IssueSlideOver({ issueId, onClose, onUpdate }) {
  const router = useRouter()
  const { user } = useAuth()
  const { toast } = useToast()
  const [detail, setDetail] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [lightboxSrc, setLightboxSrc] = useState(null)
  const [modal, setModal] = useState(null) // 'refund' | 'credit' | 'resolve'
  const [noteText, setNoteText] = useState('')
  const [addingNote, setAddingNote] = useState(false)
  const [actionLoading, setActionLoading] = useState(false)

  // Escape to close
  useEffect(() => {
    const handler = (e) => {
      if (e.key === 'Escape') {
        if (lightboxSrc) setLightboxSrc(null)
        else if (modal) setModal(null)
        else onClose()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose, lightboxSrc, modal])

  const fetchDetail = useCallback(async () => {
    try {
      const res = await authFetch(`/api/issues/${issueId}`)
      if (!res.ok) throw new Error('Failed to load issue')
      setDetail(await res.json())
      setError(null)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [issueId])

  useEffect(() => {
    setLoading(true)
    fetchDetail()
  }, [fetchDetail])

  const handleStatusChange = async (newStatus, notes) => {
    setActionLoading(true)
    try {
      const body = { status: newStatus }
      if (notes) body.resolution_notes = notes
      const res = await authFetch(`/api/issues/${issueId}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      })
      if (!res.ok) throw new Error((await res.json()).error || 'Update failed')
      await fetchDetail()
      onUpdate()
      toast(newStatus === 'RESOLVED' ? 'Issue resolved' : 'Issue updated', 'success')
    } catch (err) {
      toast(err.message || 'Failed to update issue', 'error')
    } finally {
      setActionLoading(false)
      setModal(null)
    }
  }

  const handleRefundOrCredit = async (type, { amount, description }) => {
    setActionLoading(true)
    try {
      const res = await authFetch(`/api/issues/${issueId}/${type}`, {
        method: 'POST',
        body: JSON.stringify({ amount, description }),
      })
      if (!res.ok) throw new Error((await res.json()).error || `${type} failed`)
      await fetchDetail()
      onUpdate()
      toast(`${type === 'refund' ? 'Refund' : 'Credit'} issued successfully`, 'success')
    } catch (err) {
      toast(err.message || `Failed to issue ${type}`, 'error')
    } finally {
      setActionLoading(false)
      setModal(null)
    }
  }

  const handleAddNote = async () => {
    if (!noteText.trim()) return
    setAddingNote(true)
    try {
      const res = await authFetch(`/api/issues/${issueId}/note`, {
        method: 'POST',
        body: JSON.stringify({
          content: noteText.trim(),
          authorName: user ? [user.firstName, user.lastName].filter(Boolean).join(' ') || 'Admin' : 'Admin',
        }),
      })
      if (!res.ok) throw new Error('Failed to add note')
      setNoteText('')
      await fetchDetail()
      toast('Note added', 'success')
    } catch (err) {
      toast(err.message || 'Failed to add note', 'error')
    } finally {
      setAddingNote(false)
    }
  }

  const whatsappLink = detail?.customer?.phone
    ? `https://wa.me/${detail.customer.phone.replace(/[^0-9+]/g, '')}?text=${encodeURIComponent(
        `Hi ${detail.customer.firstName || detail.customer.name}, regarding your Washly order #${detail.order?.orderNumber}...`
      )}`
    : null

  const d = detail

  return (
    <>
      {/* Overlay */}
      <div className="fixed inset-0 bg-black/40 z-40" onClick={onClose} />

      {/* Panel */}
      <div className="fixed inset-y-0 right-0 z-50 w-full max-w-xl bg-white shadow-xl flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {d && <CategoryBadge category={d.category} size="lg" />}
              {d && <IssueStatusBadge status={d.status} />}
            </div>
            <button onClick={onClose} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          {d && (
            <button
              onClick={() => router.push(`/orders/${d.orderId}`)}
              className="mt-2 text-sm text-teal-600 hover:text-teal-700 font-medium"
            >
              Order #{d.order?.orderNumber} &rarr;
            </button>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          {loading && (
            <div className="flex items-center justify-center py-20">
              <div className="w-8 h-8 border-4 border-teal-200 border-t-teal-500 rounded-full animate-spin" />
            </div>
          )}
          {error && (
            <div className="px-6 py-8 text-center text-red-500">{error}</div>
          )}
          {d && !loading && (
            <div className="divide-y divide-gray-100">
              {/* Description */}
              <div className="px-6 py-4">
                <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Description</h4>
                <p className="text-sm text-gray-700 leading-relaxed">{d.description || 'No description provided.'}</p>
                <p className="text-xs text-gray-400 mt-2">
                  Reported {fmtDateTime(d.createdAt)} &middot; Customer: {d.customer?.name}
                </p>
              </div>

              {/* Photo Evidence */}
              {(d.photoUrls.length > 0 || d.damageReports.length > 0) && (
                <div className="px-6 py-4">
                  <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Photo Evidence</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Customer Photos */}
                    <div>
                      <p className="text-xs font-medium text-gray-500 mb-2">Customer Photos ({d.photoUrls.length})</p>
                      {d.photoUrls.length > 0 ? (
                        <div className="grid grid-cols-2 gap-2">
                          {d.photoUrls.map((url, i) => (
                            <button key={i} onClick={() => setLightboxSrc(url)} className="aspect-square rounded-lg overflow-hidden border border-gray-200 hover:ring-2 hover:ring-teal-500 transition-all">
                              <img src={url} alt={`Customer photo ${i + 1}`} className="w-full h-full object-cover" />
                            </button>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-gray-400 italic">No photos uploaded</p>
                      )}
                    </div>

                    {/* Facility Intake Photos */}
                    <div>
                      <p className="text-xs font-medium text-gray-500 mb-2">Facility Intake Photos ({d.damageReports.length})</p>
                      {d.damageReports.length > 0 ? (
                        <div className="space-y-2">
                          {d.damageReports.map((dr) => (
                            <div key={dr.id}>
                              {dr.photoUrl && (
                                <button onClick={() => setLightboxSrc(dr.photoUrl)} className="w-full aspect-video rounded-lg overflow-hidden border border-gray-200 hover:ring-2 hover:ring-teal-500 transition-all">
                                  <img src={dr.photoUrl} alt="Intake" className="w-full h-full object-cover" />
                                </button>
                              )}
                              {dr.description && (
                                <p className="text-xs text-gray-500 mt-1">{dr.description}</p>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-gray-400 italic">No intake photos</p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Item Log */}
              {d.orderItems.length > 0 && (
                <div className="px-6 py-4">
                  <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Facility Intake Log</h4>
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs text-gray-500">
                        <th className="pb-1 font-medium">Item</th>
                        <th className="pb-1 font-medium text-right">Qty</th>
                        <th className="pb-1 font-medium text-right">Price</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {d.orderItems.map((item) => (
                        <tr key={item.id}>
                          <td className="py-1.5 text-gray-700">{item.itemType}</td>
                          <td className="py-1.5 text-right text-gray-600">{item.quantity}</td>
                          <td className="py-1.5 text-right text-gray-600">{item.unitPrice ? fmtCurrency(item.unitPrice) : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Actions */}
              <div className="px-6 py-4">
                <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Actions</h4>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setModal('refund')}
                    className="px-3 py-2.5 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 flex items-center justify-center gap-1.5"
                  >
                    <svg className="w-4 h-4 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18.75a60.07 60.07 0 0115.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 013 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 00-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 01-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 003 15h-.75M15 10.5a3 3 0 11-6 0 3 3 0 016 0zm3 0h.008v.008H18v-.008zm-12 0h.008v.008H6v-.008z" />
                    </svg>
                    Issue Refund
                  </button>
                  <button
                    onClick={() => setModal('credit')}
                    className="px-3 py-2.5 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 flex items-center justify-center gap-1.5"
                  >
                    <svg className="w-4 h-4 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5z" />
                    </svg>
                    Issue Credit
                  </button>
                  {whatsappLink && (
                    <a
                      href={whatsappLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2.5 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 flex items-center justify-center gap-1.5"
                    >
                      <svg className="w-4 h-4 text-green-600" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                      </svg>
                      WhatsApp
                    </a>
                  )}
                  {d.status === 'OPEN' && (
                    <button
                      onClick={() => handleStatusChange('IN_PROGRESS')}
                      disabled={actionLoading}
                      className="px-3 py-2.5 bg-amber-50 border border-amber-200 rounded-lg text-sm font-medium text-amber-700 hover:bg-amber-100 flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      In Progress
                    </button>
                  )}
                  {d.status !== 'RESOLVED' && (
                    <button
                      onClick={() => setModal('resolve')}
                      disabled={actionLoading}
                      className="px-3 py-2.5 bg-green-50 border border-green-200 rounded-lg text-sm font-medium text-green-700 hover:bg-green-100 flex items-center justify-center gap-1.5 disabled:opacity-50 col-span-2"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      Mark as Resolved
                    </button>
                  )}
                </div>
              </div>

              {/* Add Note */}
              <div className="px-6 py-4">
                <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Add Note</h4>
                <div className="flex gap-2">
                  <textarea
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder="Write a note..."
                    rows={2}
                    className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-teal-500 focus:border-transparent resize-none"
                  />
                  <button
                    onClick={handleAddNote}
                    disabled={!noteText.trim() || addingNote}
                    className="px-4 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-sm font-medium disabled:opacity-50 self-end h-10"
                  >
                    {addingNote ? '...' : 'Add'}
                  </button>
                </div>
              </div>

              {/* Resolution History */}
              <div className="px-6 py-4">
                <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">History</h4>

                {/* Resolution info */}
                {d.resolvedAt && (
                  <div className="mb-3 p-3 bg-green-50 border border-green-200 rounded-lg">
                    <div className="flex items-center gap-2 mb-1">
                      <svg className="w-4 h-4 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <span className="text-sm font-medium text-green-700">Resolved {fmtDateTime(d.resolvedAt)}</span>
                    </div>
                    {d.resolutionType && (
                      <p className="text-sm text-green-700">
                        {d.resolutionType === 'REFUND' ? 'Refund' : d.resolutionType === 'CREDIT' ? 'Credit' : 'No action'}{' '}
                        {d.resolutionAmount ? `— ${fmtCurrency(d.resolutionAmount)}` : ''}
                      </p>
                    )}
                    {d.resolutionNotes && (
                      <p className="text-sm text-green-600 mt-1">{d.resolutionNotes}</p>
                    )}
                  </div>
                )}

                {/* Billing items */}
                {d.billingItems.length > 0 && (
                  <div className="space-y-2 mb-3">
                    {d.billingItems.map((bi) => (
                      <div key={bi.id} className="flex items-center justify-between py-1.5 text-sm">
                        <div className="flex items-center gap-2">
                          <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${
                            bi.type === 'REFUND' ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'
                          }`}>
                            {bi.type}
                          </span>
                          <span className="text-gray-600">{bi.description}</span>
                        </div>
                        <span className="font-medium text-gray-900">{fmtCurrency(bi.amount)}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Notes timeline */}
                {d.notes.length > 0 ? (
                  <div className="space-y-3">
                    {d.notes.map((note) => (
                      <div key={note.id} className="flex gap-3">
                        <div className="w-7 h-7 rounded-full bg-gray-100 flex items-center justify-center shrink-0 mt-0.5">
                          <svg className="w-3.5 h-3.5 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 8.25h9m-9 3H12m-9.75 1.51c0 1.6 1.123 2.994 2.707 3.227 1.087.16 2.185.283 3.293.369V21l4.076-4.076a1.526 1.526 0 011.037-.443 48.282 48.282 0 005.68-.494c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z" />
                          </svg>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-gray-700">{note.content}</p>
                          <p className="text-xs text-gray-400 mt-0.5">
                            {note.authorName} &middot; {timeAgo(note.createdAt)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-gray-400 italic">No notes yet</p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Lightbox */}
      <Lightbox src={lightboxSrc} onClose={() => setLightboxSrc(null)} />

      {/* Modals */}
      {modal === 'refund' && (
        <AmountModal
          title="Issue Refund"
          onSubmit={(data) => handleRefundOrCredit('refund', data)}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'credit' && (
        <AmountModal
          title="Issue Credit"
          onSubmit={(data) => handleRefundOrCredit('credit', data)}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'resolve' && (
        <ResolveModal
          onSubmit={(notes) => handleStatusChange('RESOLVED', notes)}
          onClose={() => setModal(null)}
        />
      )}
    </>
  )
}

/* ═══════════════════════════════════════════════
   Main Issues Page
   ═══════════════════════════════════════════════ */

export default function IssuesPage() {
  const [issues, setIssues] = useState([])
  const [total, setTotal] = useState(0)
  const [counts, setCounts] = useState({ openCount: 0, inProgressCount: 0, resolvedCount: 0, totalCount: 0 })
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('OPEN')
  const [page, setPage] = useState(1)
  const [selectedId, setSelectedId] = useState(null)
  const [lastUpdated, setLastUpdated] = useState(null)
  const [sort, setSort] = useState('created_at')
  const [sortDir, setSortDir] = useState('desc')

  const REFRESH_MS = 30_000
  const refreshRef = useRef(null)

  const fetchIssues = useCallback(async () => {
    try {
      const statusParam = activeTab === 'ALL' ? '' : `&status=${activeTab}`
      const res = await authFetch(`/api/issues?page=${page}&pageSize=${PAGE_SIZE}${statusParam}&sort=${sort}&dir=${sortDir}`)
      if (!res.ok) throw new Error('Failed to load issues')
      const data = await res.json()
      setIssues(data.issues)
      setTotal(data.total)
      setCounts({
        openCount: data.openCount,
        inProgressCount: data.inProgressCount,
        resolvedCount: data.resolvedCount,
        totalCount: data.totalCount,
      })
      setLastUpdated(new Date())
    } catch {
      // silent
    } finally {
      setLoading(false)
    }
  }, [activeTab, page, sort, sortDir])

  useEffect(() => {
    setLoading(true)
    fetchIssues()
    refreshRef.current = setInterval(fetchIssues, REFRESH_MS)
    return () => clearInterval(refreshRef.current)
  }, [fetchIssues])

  const handleTabChange = (key) => {
    setActiveTab(key)
    setPage(1)
    setSelectedId(null)
  }

  const handleSort = (field, dir) => {
    setSort(field)
    setSortDir(dir)
    setPage(1)
  }

  const totalPages = Math.ceil(total / PAGE_SIZE)

  const countForTab = (key) => {
    if (key === 'OPEN') return counts.openCount
    if (key === 'IN_PROGRESS') return counts.inProgressCount
    if (key === 'RESOLVED') return counts.resolvedCount
    return counts.totalCount
  }

  return (
    <div className="p-6 lg:p-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Issues</h1>
          <p className="text-sm text-gray-500 mt-1">Track and resolve customer issues and support tickets</p>
        </div>
        {!loading && (
          <RefreshBar lastUpdated={lastUpdated} onRefresh={fetchIssues} refreshInterval={REFRESH_MS} />
        )}
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-1 mb-4 border-b border-gray-200">
        {STATUS_TABS.map((tab) => {
          const count = countForTab(tab.key)
          const isActive = activeTab === tab.key
          return (
            <button
              key={tab.key}
              onClick={() => handleTabChange(tab.key)}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 -mb-px ${
                isActive
                  ? 'border-teal-500 text-teal-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              {tab.label}
              {count > 0 && (
                <span className={`min-w-[20px] h-5 flex items-center justify-center rounded-full text-xs font-semibold px-1.5 ${
                  isActive
                    ? tab.key === 'OPEN' ? 'bg-red-100 text-red-700' : 'bg-teal-100 text-teal-700'
                    : 'bg-gray-100 text-gray-600'
                }`}>
                  {count}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        {loading ? (
          <ListSkeleton />
        ) : issues.length === 0 ? (
          <div className="py-16 text-center">
            <svg className="w-12 h-12 text-gray-300 mx-auto mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="text-gray-500">No issues found</p>
          </div>
        ) : (
          <>
            {/* Header row */}
            <div className="hidden sm:grid grid-cols-[80px_1fr_1fr_120px_100px] gap-4 px-6 py-3 bg-gray-50 border-b border-gray-200 text-xs font-medium text-gray-500 uppercase tracking-wider">
              <div>Order</div>
              <div>Customer</div>
              <div
                className="cursor-pointer hover:text-gray-700 select-none flex items-center gap-1"
                onClick={() => handleSort('category', sort === 'category' && sortDir === 'asc' ? 'desc' : 'asc')}
              >
                Category
                {sort === 'category' && (
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d={sortDir === 'desc' ? 'M19 9l-7 7-7-7' : 'M5 15l7-7 7 7'} />
                  </svg>
                )}
              </div>
              <div
                className="cursor-pointer hover:text-gray-700 select-none flex items-center gap-1"
                onClick={() => handleSort('created_at', sort === 'created_at' && sortDir === 'asc' ? 'desc' : 'asc')}
              >
                Reported
                {sort === 'created_at' && (
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d={sortDir === 'desc' ? 'M19 9l-7 7-7-7' : 'M5 15l7-7 7 7'} />
                  </svg>
                )}
              </div>
              <div
                className="cursor-pointer hover:text-gray-700 select-none flex items-center gap-1"
                onClick={() => handleSort('status', sort === 'status' && sortDir === 'asc' ? 'desc' : 'asc')}
              >
                Status
                {sort === 'status' && (
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d={sortDir === 'desc' ? 'M19 9l-7 7-7-7' : 'M5 15l7-7 7 7'} />
                  </svg>
                )}
              </div>
            </div>

            {/* Rows */}
            {issues.map((issue) => (
              <div
                key={issue.id}
                onClick={() => setSelectedId(issue.id)}
                className={`grid grid-cols-1 sm:grid-cols-[80px_1fr_1fr_120px_100px] gap-2 sm:gap-4 px-6 py-3.5 border-b border-gray-100 cursor-pointer transition-colors hover:bg-gray-50 ${
                  selectedId === issue.id ? 'bg-teal-50' : ''
                } ${issue.status === 'OPEN' ? 'border-l-4 border-l-red-500' : 'border-l-4 border-l-transparent'}`}
              >
                <div className="font-mono text-sm font-semibold text-gray-900">#{issue.orderNumber}</div>
                <div className="text-sm text-gray-700 truncate">{issue.customerName}</div>
                <div><CategoryBadge category={issue.category} /></div>
                <div className="text-sm text-gray-500">{fmtDate(issue.createdAt)}</div>
                <div><IssueStatusBadge status={issue.status} /></div>
              </div>
            ))}
          </>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <p className="text-sm text-gray-500">
            Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {total}
          </p>
          <div className="flex gap-1">
            <button
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page <= 1}
              className="px-3 py-1.5 rounded-lg border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              onClick={() => setPage(Math.min(totalPages, page + 1))}
              disabled={page >= totalPages}
              className="px-3 py-1.5 rounded-lg border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Slide-over */}
      {selectedId && (
        <IssueSlideOver
          issueId={selectedId}
          onClose={() => setSelectedId(null)}
          onUpdate={fetchIssues}
        />
      )}
    </div>
  )
}
