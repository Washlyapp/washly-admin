'use client'

import { useState, useRef, useEffect, useCallback } from 'react'

/**
 * Resize an image file to max 1200px wide, JPEG 0.7 quality.
 * Returns a new File object.
 */
function resizeImage(file) {
  return new Promise((resolve) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      URL.revokeObjectURL(url)

      const MAX_WIDTH = 1200
      let { width, height } = img

      if (width > MAX_WIDTH) {
        height = Math.round((height * MAX_WIDTH) / width)
        width = MAX_WIDTH
      }

      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      ctx.drawImage(img, 0, 0, width, height)

      canvas.toBlob(
        (blob) => {
          resolve(new File([blob], 'photo.jpg', { type: 'image/jpeg' }))
        },
        'image/jpeg',
        0.7
      )
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      resolve(file) // fallback to original
    }
    img.src = url
  })
}

export default function PhotoCapture({ onCapture, onClose }) {
  const [preview, setPreview] = useState(null)
  const [processing, setProcessing] = useState(false)
  const fileRef = useRef(null)
  const selectedFile = useRef(null)

  // Auto-trigger camera on mount
  useEffect(() => {
    const timer = setTimeout(() => {
      fileRef.current?.click()
    }, 100)
    return () => clearTimeout(timer)
  }, [])

  const handleFileChange = useCallback(async (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    setProcessing(true)
    const resized = await resizeImage(file)
    selectedFile.current = resized

    // Create preview URL
    const url = URL.createObjectURL(resized)
    setPreview(url)
    setProcessing(false)
  }, [])

  const handleUse = useCallback(() => {
    if (selectedFile.current) {
      onCapture(selectedFile.current)
    }
  }, [onCapture])

  const handleRetake = useCallback(() => {
    if (preview) URL.revokeObjectURL(preview)
    setPreview(null)
    selectedFile.current = null
    // Reset file input and re-trigger
    if (fileRef.current) {
      fileRef.current.value = ''
      setTimeout(() => fileRef.current?.click(), 100)
    }
  }, [preview])

  // Clean up preview URL on unmount
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview)
    }
  }, [preview])

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col">
      {/* Hidden file input */}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-black/80">
        <h2 className="text-white text-lg font-semibold">Take Photo</h2>
        <button
          onClick={onClose}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center text-white/70 hover:text-white"
        >
          <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Preview area */}
      <div className="flex-1 flex items-center justify-center p-4">
        {processing && (
          <div className="text-center">
            <div className="w-10 h-10 border-4 border-white/30 border-t-white rounded-full animate-spin mx-auto mb-3" />
            <p className="text-white/70 text-base">Processing photo...</p>
          </div>
        )}
        {!processing && preview && (
          <img
            src={preview}
            alt="Captured"
            className="max-w-full max-h-full rounded-xl object-contain"
          />
        )}
        {!processing && !preview && (
          <div className="text-center">
            <svg className="w-16 h-16 text-white/30 mx-auto mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0z" />
            </svg>
            <p className="text-white/50 text-base mb-4">Waiting for camera...</p>
            <button
              onClick={() => fileRef.current?.click()}
              className="h-14 px-8 rounded-xl bg-white/20 text-white text-lg font-semibold active:bg-white/30 transition-colors"
            >
              Open Camera
            </button>
          </div>
        )}
      </div>

      {/* Bottom actions */}
      {preview && !processing && (
        <div className="px-4 pb-6 pt-3 space-y-2 bg-black/80">
          <button
            onClick={handleUse}
            className="w-full h-14 rounded-xl bg-green-500 active:bg-green-700 text-white text-lg font-semibold transition-colors"
          >
            Use This Photo
          </button>
          <button
            onClick={handleRetake}
            className="w-full h-12 rounded-xl text-white/70 active:text-white text-base font-medium transition-colors"
          >
            Retake
          </button>
        </div>
      )}
    </div>
  )
}
