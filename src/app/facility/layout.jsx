'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'

export default function FacilityLayout({ children }) {
  const { user, role, loading, logout } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login')
    }
    if (!loading && role && role !== 'FACILITY') {
      // Non-facility users go back to their appropriate portal
      if (role === 'SUPER_ADMIN' || role === 'ADMIN') router.replace('/dashboard')
      else if (role === 'DRIVER') router.replace('/driver')
    }
  }, [loading, user, role, router])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="w-10 h-10 border-4 border-teal-200 border-t-teal-500 rounded-full animate-spin" />
      </div>
    )
  }

  if (!user || (role && role !== 'FACILITY')) return null

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-5 py-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-teal-500 flex items-center justify-center">
            <span className="text-white font-bold text-lg">W</span>
          </div>
          <span className="text-lg font-bold text-gray-900">Washly Facility</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-base text-gray-600 hidden sm:block">
            {user?.firstName || 'Staff'}
          </span>
          <button
            onClick={logout}
            className="min-h-[48px] px-4 py-2 text-base font-medium text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
          >
            Sign out
          </button>
        </div>
      </header>

      {/* Content */}
      <main className="flex-1 overflow-y-auto">
        {children}
      </main>
    </div>
  )
}
