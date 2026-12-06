import { useEffect, useState } from 'react'

const timeFormatter = new Intl.DateTimeFormat('bg-BG', {
  hour: '2-digit',
  minute: '2-digit',
})

const dateFormatter = new Intl.DateTimeFormat('bg-BG', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})

const CLOCK_REFRESH_MS = 30_000

export function formatDeviceTime(date: Date): string {
  return timeFormatter.format(date)
}

export function formatDeviceDate(date: Date): string {
  return dateFormatter.format(date)
}

/** Diagetic device clock. It is presentation state, not game state. */
export function useDeviceClock(): Date {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), CLOCK_REFRESH_MS)
    return () => window.clearInterval(timer)
  }, [])

  return now
}
