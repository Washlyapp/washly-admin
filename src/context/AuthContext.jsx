'use client'

import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react'
import { createClient } from '@/lib/supabase'
import { useRouter } from 'next/navigation'

const AuthContext = createContext(null)

const STORAGE_KEY_USER = 'washly_user'
const STORAGE_KEY_ROLE = 'washly_role'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [role, setRole] = useState(null)
  const [loading, setLoading] = useState(true)
  const router = useRouter()
  const supabaseRef = useRef(null)

  // Stable Supabase client reference
  if (!supabaseRef.current) {
    supabaseRef.current = createClient()
  }
  const supabase = supabaseRef.current

  const clearAuth = useCallback(() => {
    setUser(null)
    setRole(null)
    try {
      localStorage.removeItem(STORAGE_KEY_USER)
      localStorage.removeItem(STORAGE_KEY_ROLE)
    } catch {}
  }, [])

  const logout = useCallback(async () => {
    await supabase.auth.signOut()
    clearAuth()
    router.push('/login')
  }, [supabase, clearAuth, router])

  /**
   * After a successful Supabase sign-in, call the backend to verify
   * the user has a staff role and retrieve their role + profile.
   * Returns { user, role } on success, or throws on failure.
   */
  const verifyStaffRole = useCallback(async (accessToken) => {
    const res = await fetch('/api/auth/admin-login', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
    })

    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      throw new Error(body.error || 'Access denied')
    }

    const data = await res.json()
    const userData = {
      id: data.id,
      userId: data.userId,
      email: data.email,
      firstName: data.firstName,
      lastName: data.lastName,
    }

    setUser(userData)
    setRole(data.role)

    try {
      localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(userData))
      localStorage.setItem(STORAGE_KEY_ROLE, data.role)
    } catch {}

    return { user: userData, role: data.role }
  }, [])

  // Initialize auth state on mount
  useEffect(() => {
    let cancelled = false

    const initAuth = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession()

        if (!session?.user) {
          if (!cancelled) {
            clearAuth()
            setLoading(false)
          }
          return
        }

        // Try to restore cached role from localStorage
        let cachedUser = null
        let cachedRole = null
        try {
          const raw = localStorage.getItem(STORAGE_KEY_USER)
          cachedRole = localStorage.getItem(STORAGE_KEY_ROLE)
          if (raw) cachedUser = JSON.parse(raw)
        } catch {}

        if (cachedUser && cachedRole && cachedUser.userId === session.user.id) {
          if (!cancelled) {
            setUser(cachedUser)
            setRole(cachedRole)
            setLoading(false)
          }
          return
        }

        // No cache — verify via API
        await verifyStaffRole(session.access_token)
      } catch {
        if (!cancelled) clearAuth()
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    initAuth()

    // Listen for auth state changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event) => {
        if (event === 'SIGNED_OUT') {
          clearAuth()
        }
      }
    )

    return () => {
      cancelled = true
      subscription.unsubscribe()
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const value = {
    user,
    role,
    loading,
    logout,
    supabase,
    verifyStaffRole,
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
