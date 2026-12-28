import { useEffect, useState } from 'react'

/** The value, but only once it has stopped changing for a moment, so typing doesn't send a request per key. */
export function useDebounced(value, delayMs = 300) {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), delayMs)
    return () => clearTimeout(t)
  }, [value, delayMs])
  return settled
}
