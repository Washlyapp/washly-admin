'use client'

import { useState, useEffect } from 'react'

export function RefreshBar({ lastUpdated, onRefresh, refreshInterval = 30000 }) {
  const [countdown, setCountdown] = useState(Math.floor(refreshInterval / 1000))

  useEffect(() => {
    setCountdown(Math.floor(refreshInterval / 1000))
  }, [lastUpdated, refreshInterval])

  useEffect(() => {
    const tick = setInterval(() => {
      setCountdown((c) => (c <= 1 ? Math.floor(refreshInterval / 1000) : c - 1))
    }, 1000)
    return () => clearInterval(tick)
  }, [refreshInterval])

  return (
    <div className="flex items-center gap-3 text-xs text-gray-400">
      {lastUpdated && (
        <span>Updated {lastUpdated.toLocaleTimeString()}</span>
      )}
      <div className="flex items-center gap-1.5">
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-teal-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-teal-500" />
        </span>
        {countdown}s
      </div>
      <button
        onClick={onRefresh}
        className="text-teal-500 hover:text-teal-700 font-medium transition-colors"
      >
        Refresh
      </button>
    </div>
  )
}
