'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'

export default function DriverLayout({ children }) {
  const { user, role, loading, logout } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login')
    }
    if (!loading && role && role !== 'DRIVER') {
      if (role === 'SUPER_ADMIN' || role === 'ADMIN') router.replace('/dashboard')
      else if (role === 'FACILITY') router.replace('/facility')
    }
  }, [loading, user, role, router])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="w-10 h-10 border-4 border-amber-200 border-t-amber-500 rounded-full animate-spin" />
      </div>
    )
  }

  if (!user || (role && role !== 'DRIVER')) return null

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Compact mobile header */}
      <header className="bg-white border-b border-gray-200 px-4 py-2.5 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-500 flex items-center justify-center">
            <span className="text-white font-bold text-sm">W</span>
          </div>
          <span className="text-base font-bold text-gray-900">Washly Driver</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-gray-500">{user?.firstName || 'Driver'}</span>
          <button
            onClick={logout}
            className="min-h-[44px] px-3 py-1.5 text-sm font-medium text-gray-400 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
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
