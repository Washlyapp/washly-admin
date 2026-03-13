'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import Sidebar from '@/components/Sidebar'
import { ToastProvider } from '@/components/ui/Toast'
import { ErrorBoundary } from '@/components/ui/ErrorBoundary'

export default function AdminLayout({ children }) {
  const { user, role, loading } = useAuth()
  const router = useRouter()

  // Redirect non-admin roles to their respective portals
  useEffect(() => {
    if (loading) return

    if (!role) {
      router.replace('/login')
      return
    }

    if (role === 'FACILITY') {
      router.replace('/facility')
      return
    }

    if (role === 'DRIVER') {
      router.replace('/driver')
      return
    }
  }, [role, loading, router])

  // Show loading spinner while checking auth
  if (loading || !user || !['SUPER_ADMIN', 'ADMIN'].includes(role)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="w-6 h-6 border-2 border-teal-500 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <ToastProvider>
      <div className="flex h-screen bg-gray-50">
        <Sidebar />
        <main className="flex-1 overflow-y-auto">
          {/* On mobile, add top padding to account for the hamburger button */}
          <div className="lg:p-0 pt-16 lg:pt-0">
            <ErrorBoundary>
              {children}
            </ErrorBoundary>
          </div>
        </main>
      </div>
    </ToastProvider>
  )
}
