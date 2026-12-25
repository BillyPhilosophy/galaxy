import { useEffect, useRef } from 'react'

interface EscapeLayer {
  id: number
  priority: number
  handler: () => void
}

const layers: EscapeLayer[] = []
let nextId = 1
let listening = false

function handleKeyDown(e: KeyboardEvent) {
  if (e.key !== 'Escape' || layers.length === 0) return
  let top = layers[0]
  for (const layer of layers) {
    if (layer.priority > top.priority || (layer.priority === top.priority && layer.id > top.id)) {
      top = layer
    }
  }
  e.preventDefault()
  top.handler()
}

export function useEscapeLayer(active: boolean, handler: () => void, priority = 0) {
  const handlerRef = useRef(handler)
  useEffect(() => {
    handlerRef.current = handler
  }, [handler])

  useEffect(() => {
    if (!active) return
    if (!listening) {
      window.addEventListener('keydown', handleKeyDown)
      listening = true
    }
    const id = nextId++
    layers.push({ id, priority, handler: () => handlerRef.current() })
    return () => {
      const idx = layers.findIndex((l) => l.id === id)
      if (idx >= 0) layers.splice(idx, 1)
      if (layers.length === 0 && listening) {
        window.removeEventListener('keydown', handleKeyDown)
        listening = false
      }
    }
  }, [active, priority])
}
