import { useRef, useState, useEffect, useCallback } from 'react'

export function useNetwork() {
  const wsRef = useRef(null)
  const [role, setRole] = useState(null) // 'red' | 'blue' | null
  const [connected, setConnected] = useState(false)
  const [ready, setReady] = useState(false) // both players connected
  const [mode, setMode] = useState(null) // 'online' | 'local' | null
  const remoteInputRef = useRef({})
  const remoteStateRef = useRef(null)
  const onStartRef = useRef(null)

  const connect = useCallback(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const ws = new WebSocket(`${protocol}//${window.location.host}`)
    wsRef.current = ws

    ws.onopen = () => setConnected(true)
    ws.onclose = () => {
      setConnected(false)
      setReady(false)
      setRole(null)
    }
    ws.onmessage = (e) => {
      const data = JSON.parse(e.data)
      if (data.type === 'role') setRole(data.role)
      if (data.type === 'ready') setReady(true)
      if (data.type === 'waiting') setReady(false)
      if (data.type === 'input') {
        // Remote player's keys
        remoteInputRef.current = data.keys
      }
      if (data.type === 'state') {
        // Authoritative state from host
        remoteStateRef.current = data
      }
      if (data.type === 'start') {
        onStartRef.current?.()
      }
      if (data.type === 'disconnected') {
        setReady(false)
      }
    }

    setMode('online')
  }, [])

  const sendInput = useCallback((keys) => {
    if (wsRef.current?.readyState === 1) {
      wsRef.current.send(JSON.stringify({ type: 'input', keys }))
    }
  }, [])

  const sendState = useCallback((state) => {
    if (wsRef.current?.readyState === 1) {
      wsRef.current.send(JSON.stringify({ type: 'state', ...state }))
    }
  }, [])

  const sendStart = useCallback(() => {
    if (wsRef.current?.readyState === 1) {
      wsRef.current.send(JSON.stringify({ type: 'start' }))
    }
  }, [])

  const goLocal = useCallback(() => {
    setMode('local')
    setRole(null)
    setReady(true)
  }, [])

  return {
    mode, role, connected, ready,
    connect, goLocal,
    sendInput, sendState, sendStart,
    remoteInputRef, remoteStateRef, onStartRef,
  }
}
