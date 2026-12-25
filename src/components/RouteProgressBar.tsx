import { useEffect, useState } from 'react'
import { useLocation } from 'react-router'

export default function RouteProgressBar() {
  const location = useLocation()
  const [completedKey, setCompletedKey] = useState(location.key)
  const active = location.key !== completedKey

  useEffect(() => {
    const timer = setTimeout(() => setCompletedKey(location.key), 900)
    return () => clearTimeout(timer)
  }, [location.key])

  if (!active) return null

  return (
    <div className="route-progress" aria-hidden="true">
      <div className="route-progress-fill" />
    </div>
  )
}
