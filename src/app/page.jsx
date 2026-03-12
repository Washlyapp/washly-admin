'use client'

import { useAuth } from '@/context/AuthContext'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

export default function HomePage() {
  const { role, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (loading) return

    if (!role) {
      router.replace('/login')
      return
    }

    switch (role) {
      case 'SUPER_ADMIN':
      case 'ADMIN':
        router.replace('/dashboard')
        break
      case 'FACILITY':
        router.replace('/facility')
        break
      case 'DRIVER':
        router.replace('/driver')
        break
      default:
        router.replace('/login')
    }
  }, [role, loading, router])

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="w-6 h-6 border-2 border-teal-500 border-t-transparent rounded-full animate-spin" />
    </div>
  )
}
