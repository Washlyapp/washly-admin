'use client'

import { useAuth } from '@/context/AuthContext'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useCallback } from 'react'
import { authFetch } from '@/lib/api'
import { useToast } from '@/components/ui/Toast'

/* ═══════════════════════════════════════════════════════
   Collapsible settings card
   ═══════════════════════════════════════════════════════ */

function SettingsCard({ title, description, defaultOpen = false, children }) {
  const [open, setOpen] = useState(defaultOpen)

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-6 py-4 text-left hover:bg-gray-50 transition-colors"
      >
        <div>
          <h2 className="text-base font-semibold text-gray-900">{title}</h2>
          {description && <p className="text-sm text-gray-500 mt-0.5">{description}</p>}
        </div>
        <svg
          className={`w-5 h-5 text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`}
          fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {open && <div className="px-6 pb-6 border-t border-gray-100 pt-4">{children}</div>}
    </div>
  )
}

/* ═══════════════════════════════════════════════════════
   Field helpers
   ═══════════════════════════════════════════════════════ */

function NumberField({ label, suffix, value, onChange, min = 0, step = 1 }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <div className="flex items-center gap-2">
        <input
          type="number"
          min={min}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-32 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
        />
        {suffix && <span className="text-sm text-gray-500">{suffix}</span>}
      </div>
    </div>
  )
}

function TextField({ label, value, onChange, placeholder }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
      />
    </div>
  )
}

function SaveButton({ onClick, saving }) {
  return (
    <button
      onClick={onClick}
      disabled={saving}
      className="px-4 py-2 bg-teal-600 text-white text-sm font-medium rounded-lg hover:bg-teal-700 disabled:opacity-50 transition-colors"
    >
      {saving ? 'Saving…' : 'Save'}
    </button>
  )
}

/* ═══════════════════════════════════════════════════════
   Pricing Section
   ═══════════════════════════════════════════════════════ */

function PricingSection({ pricing, onChange, onSave }) {
  const [saving, setSaving] = useState(false)

  const update = (field, val) => onChange({ ...pricing, [field]: val })

  const updateRate = (idx, field, val) => {
    const rates = [...pricing.dryCleaningRates]
    rates[idx] = { ...rates[idx], [field]: field === 'price' ? Number(val) : val }
    onChange({ ...pricing, dryCleaningRates: rates })
  }

  const addRate = () => {
    onChange({ ...pricing, dryCleaningRates: [...pricing.dryCleaningRates, { item: '', price: 0 }] })
  }

  const removeRate = (idx) => {
    onChange({ ...pricing, dryCleaningRates: pricing.dryCleaningRates.filter((_, i) => i !== idx) })
  }

  const save = async () => {
    setSaving(true)
    try {
      await onSave('pricing', pricing)
    } catch { /* toast handles error */ }
    setSaving(false)
  }

  return (
    <SettingsCard title="Pricing" description="Wet cleaning, dry cleaning rates, and fees" defaultOpen>
      <div className="space-y-5">
        <NumberField label="Wet cleaning rate" suffix="RON / kg" value={pricing.wetRatePerKg} onChange={(v) => update('wetRatePerKg', v)} />

        {/* Dry cleaning rates table */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Dry cleaning rates</label>
          <div className="space-y-2">
            {pricing.dryCleaningRates.map((r, i) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  type="text"
                  value={r.item}
                  onChange={(e) => updateRate(i, 'item', e.target.value)}
                  placeholder="Item name"
                  className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
                />
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={0}
                    value={r.price}
                    onChange={(e) => updateRate(i, 'price', e.target.value)}
                    className="w-24 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
                  />
                  <span className="text-sm text-gray-500">RON</span>
                </div>
                <button
                  onClick={() => removeRate(i)}
                  className="p-1.5 text-gray-400 hover:text-red-500 transition-colors"
                  title="Remove"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            ))}
          </div>
          <button
            onClick={addRate}
            className="mt-2 text-sm text-teal-600 hover:text-teal-700 font-medium"
          >
            + Add item
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <NumberField label="Delivery fee" suffix="RON" value={pricing.deliveryFee} onChange={(v) => update('deliveryFee', v)} />
          <NumberField label="Express fee" suffix="RON" value={pricing.expressFee} onChange={(v) => update('expressFee', v)} />
        </div>

        <NumberField label="Minimum order" suffix="RON" value={pricing.minimumOrder} onChange={(v) => update('minimumOrder', v)} />

        <div className="grid grid-cols-2 gap-4">
          <NumberField label="Washly+ monthly price" suffix="RON" value={pricing.washlyPlusPrice} onChange={(v) => update('washlyPlusPrice', v)} />
          <NumberField label="Washly+ discount" suffix="%" value={pricing.washlyPlusDiscount} onChange={(v) => update('washlyPlusDiscount', v)} />
        </div>

        <div className="flex items-center justify-between pt-2">
          <SaveButton onClick={save} saving={saving} />
          <p className="text-xs text-amber-600">Changes apply to new orders immediately</p>
        </div>
      </div>
    </SettingsCard>
  )
}

/* ═══════════════════════════════════════════════════════
   Time Slots & Capacity Section
   ═══════════════════════════════════════════════════════ */

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
const DAY_LABELS = { monday: 'Mon', tuesday: 'Tue', wednesday: 'Wed', thursday: 'Thu', friday: 'Fri', saturday: 'Sat', sunday: 'Sun' }
const TIME_SLOTS = ['morning', 'afternoon', 'evening', 'night']

function CapacitySection({ capacity, onChange, onSave }) {
  const [saving, setSaving] = useState(false)

  const toggleDay = (day) => {
    const days = capacity.operatingDays.includes(day)
      ? capacity.operatingDays.filter((d) => d !== day)
      : [...capacity.operatingDays, day]
    onChange({ ...capacity, operatingDays: days })
  }

  const save = async () => {
    setSaving(true)
    try {
      await onSave('capacity', capacity)
    } catch { /* toast handles error */ }
    setSaving(false)
  }

  return (
    <SettingsCard title="Time Slots & Capacity" description="Scheduling limits and operating days">
      <div className="space-y-5">
        <NumberField
          label="Slot capacity"
          suffix="orders per time window"
          value={capacity.slotsPerWindow}
          onChange={(v) => onChange({ ...capacity, slotsPerWindow: v })}
          min={1}
        />

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Operating days</label>
          <div className="flex flex-wrap gap-2">
            {DAYS.map((day) => {
              const active = capacity.operatingDays.includes(day)
              return (
                <button
                  key={day}
                  onClick={() => toggleDay(day)}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors ${
                    active
                      ? 'bg-teal-50 text-teal-700 border-teal-300'
                      : 'bg-gray-50 text-gray-400 border-gray-200'
                  }`}
                >
                  {DAY_LABELS[day]}
                </button>
              )
            })}
          </div>
        </div>

        <SaveButton onClick={save} saving={saving} />

        <div className="pt-2 border-t border-gray-100">
          <label className="block text-sm font-medium text-gray-700 mb-2">Time slots</label>
          <div className="flex flex-wrap gap-2">
            {TIME_SLOTS.map((slot) => (
              <span key={slot} className="px-3 py-1 rounded-full bg-gray-100 text-gray-600 text-sm capitalize">
                {slot}
              </span>
            ))}
          </div>
          <p className="text-xs text-gray-400 mt-2">
            Time slots are configured at the system level. Contact the dev team to modify.
          </p>
        </div>
      </div>
    </SettingsCard>
  )
}

/* ═══════════════════════════════════════════════════════
   Service Area Section
   ═══════════════════════════════════════════════════════ */

function ServiceAreaSection({ sectors, onChange, onSave }) {
  const [newSector, setNewSector] = useState('')
  const [saving, setSaving] = useState(false)

  const addSector = async () => {
    const name = newSector.trim()
    if (!name || sectors.sectors.includes(name)) return
    const updated = { sectors: [...sectors.sectors, name] }
    onChange(updated)
    setNewSector('')
    setSaving(true)
    try { await onSave('service_sectors', updated) } catch { /* ignore */ }
    setSaving(false)
  }

  const removeSector = async (name) => {
    const updated = { sectors: sectors.sectors.filter((s) => s !== name) }
    onChange(updated)
    setSaving(true)
    try { await onSave('service_sectors', updated) } catch { /* ignore */ }
    setSaving(false)
  }

  return (
    <SettingsCard title="Service Area" description="Delivery and pickup sectors">
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {sectors.sectors.map((s) => (
            <span key={s} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-teal-50 text-teal-700 text-sm font-medium border border-teal-200">
              {s}
              <button
                onClick={() => removeSector(s)}
                className="ml-0.5 text-teal-400 hover:text-red-500 transition-colors"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </span>
          ))}
          {sectors.sectors.length === 0 && (
            <p className="text-sm text-gray-400">No sectors configured</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={newSector}
            onChange={(e) => setNewSector(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addSector()}
            placeholder="New sector name"
            className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
          />
          <button
            onClick={addSector}
            disabled={!newSector.trim() || saving}
            className="px-4 py-2 bg-teal-600 text-white text-sm font-medium rounded-lg hover:bg-teal-700 disabled:opacity-50 transition-colors"
          >
            Add
          </button>
        </div>
      </div>
    </SettingsCard>
  )
}

/* ═══════════════════════════════════════════════════════
   Facility Partner Section
   ═══════════════════════════════════════════════════════ */

function FacilityPartnerSection({ facility, onChange, onSave }) {
  const [saving, setSaving] = useState(false)

  const update = (field, val) => onChange({ ...facility, [field]: val })

  const save = async () => {
    setSaving(true)
    try {
      await onSave('facility_partner', facility)
    } catch { /* toast handles error */ }
    setSaving(false)
  }

  return (
    <SettingsCard title="Facility Partner" description="Cleaning facility details">
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <TextField label="Facility name" value={facility.name} onChange={(v) => update('name', v)} placeholder="e.g. CleanPro Bucharest" />
          <TextField label="Contact name" value={facility.contactName} onChange={(v) => update('contactName', v)} placeholder="e.g. Ion Popescu" />
        </div>
        <TextField label="Address" value={facility.address} onChange={(v) => update('address', v)} placeholder="Full address" />
        <TextField label="Phone" value={facility.phone} onChange={(v) => update('phone', v)} placeholder="+40 7xx xxx xxx" />
        <SaveButton onClick={save} saving={saving} />
      </div>
    </SettingsCard>
  )
}

/* ═══════════════════════════════════════════════════════
   Blackout Dates Section
   ═══════════════════════════════════════════════════════ */

function BlackoutDatesSection({ blackout, onChange, onSave }) {
  const [newDate, setNewDate] = useState('')
  const [saving, setSaving] = useState(false)

  const addDate = async () => {
    if (!newDate || blackout.dates.includes(newDate)) return
    const updated = { dates: [...blackout.dates, newDate].sort() }
    onChange(updated)
    setNewDate('')
    setSaving(true)
    try { await onSave('blackout_dates', updated) } catch { /* ignore */ }
    setSaving(false)
  }

  const removeDate = async (date) => {
    const updated = { dates: blackout.dates.filter((d) => d !== date) }
    onChange(updated)
    setSaving(true)
    try { await onSave('blackout_dates', updated) } catch { /* ignore */ }
    setSaving(false)
  }

  const formatDate = (iso) => {
    try {
      return new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', {
        weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
      })
    } catch {
      return iso
    }
  }

  return (
    <SettingsCard title="Holiday / Blackout Dates" description="Days when service is unavailable">
      <div className="space-y-4">
        {blackout.dates.length > 0 ? (
          <div className="space-y-1.5">
            {blackout.dates.map((d) => (
              <div key={d} className="flex items-center justify-between px-3 py-2 rounded-lg bg-gray-50">
                <span className="text-sm text-gray-700">{formatDate(d)}</span>
                <button
                  onClick={() => removeDate(d)}
                  className="text-gray-400 hover:text-red-500 transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-gray-400">No blackout dates set</p>
        )}
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={newDate}
            onChange={(e) => setNewDate(e.target.value)}
            className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
          />
          <button
            onClick={addDate}
            disabled={!newDate || saving}
            className="px-4 py-2 bg-teal-600 text-white text-sm font-medium rounded-lg hover:bg-teal-700 disabled:opacity-50 transition-colors"
          >
            Add
          </button>
        </div>
        <p className="text-xs text-gray-400">
          Orders cannot be scheduled for pickup or delivery on blackout dates.
        </p>
      </div>
    </SettingsCard>
  )
}

/* ═══════════════════════════════════════════════════════
   Main Settings Page
   ═══════════════════════════════════════════════════════ */

export default function SettingsPage() {
  const { role, loading: authLoading } = useAuth()
  const router = useRouter()
  const [settings, setSettings] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // ── SUPER_ADMIN guard ──
  useEffect(() => {
    if (authLoading) return
    if (role !== 'SUPER_ADMIN') {
      router.replace('/dashboard')
    }
  }, [role, authLoading, router])

  // ── Fetch settings ──
  const fetchSettings = useCallback(async () => {
    try {
      const res = await authFetch('/api/settings')
      if (!res.ok) throw new Error('Failed to load settings')
      const data = await res.json()
      setSettings(data)
      setError(null)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (role === 'SUPER_ADMIN') fetchSettings()
  }, [role, fetchSettings])

  const { toast } = useToast()

  // ── Save handler ──
  const saveSetting = async (key, value) => {
    const res = await authFetch('/api/settings', {
      method: 'PUT',
      body: JSON.stringify({ key, value }),
    })
    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      throw new Error(data.error || 'Failed to save')
    }
  }

  const saveSettingWithToast = async (key, value) => {
    try {
      await saveSetting(key, value)
      toast('Settings saved', 'success')
    } catch (err) {
      toast(err.message || 'Failed to save', 'error')
      throw err
    }
  }

  // ── Loading / auth states ──
  if (authLoading || role !== 'SUPER_ADMIN') {
    return (
      <div className="p-6 lg:p-8">
        <div className="flex items-center justify-center py-16">
          <div className="w-6 h-6 border-2 border-teal-500 border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="p-6 lg:p-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
          <p className="text-sm text-gray-500 mt-1">System configuration and administration</p>
        </div>
        <div className="space-y-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="bg-white rounded-xl border border-gray-200 shadow-sm h-16 animate-pulse" />
          ))}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-6 lg:p-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        </div>
        <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
          <p className="text-red-700 font-medium">Failed to load settings</p>
          <p className="text-red-500 text-sm mt-1">{error}</p>
          <button
            onClick={() => { setLoading(true); fetchSettings() }}
            className="mt-3 px-4 py-2 bg-red-600 text-white text-sm font-medium rounded-lg hover:bg-red-700 transition-colors"
          >
            Retry
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6 lg:p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="text-sm text-gray-500 mt-1">System configuration and administration</p>
      </div>

      <div className="space-y-4 max-w-3xl">
        <PricingSection
          pricing={settings.pricing}
          onChange={(v) => setSettings({ ...settings, pricing: v })}
          onSave={saveSettingWithToast}
        />
        <CapacitySection
          capacity={settings.capacity}
          onChange={(v) => setSettings({ ...settings, capacity: v })}
          onSave={saveSettingWithToast}
        />
        <ServiceAreaSection
          sectors={settings.service_sectors}
          onChange={(v) => setSettings({ ...settings, service_sectors: v })}
          onSave={saveSettingWithToast}
        />
        <FacilityPartnerSection
          facility={settings.facility_partner}
          onChange={(v) => setSettings({ ...settings, facility_partner: v })}
          onSave={saveSettingWithToast}
        />
        <BlackoutDatesSection
          blackout={settings.blackout_dates}
          onChange={(v) => setSettings({ ...settings, blackout_dates: v })}
          onSave={saveSettingWithToast}
        />
      </div>
    </div>
  )
}
