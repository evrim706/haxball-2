import express from 'express'
import { createServer } from 'http'
import { WebSocketServer } from 'ws'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const PORT = 3737

const app = express()
app.use(express.static(join(__dirname, 'dist')))
app.get('/{*path}', (_, res) => res.sendFile(join(__dirname, 'dist', 'index.html')))

const server = createServer(app)
const wss = new WebSocketServer({ server })

// Simple room system — one room at a time for LAN
let room = { red: null, blue: null }

function broadcast(data, exclude = null) {
  const msg = JSON.stringify(data)
  for (const player of [room.red, room.blue]) {
    if (player && player !== exclude && player.readyState === 1) {
      player.send(msg)
    }
  }
}

wss.on('connection', (ws) => {
  let role = null

  // Assign role
  if (!room.red) {
    role = 'red'
    room.red = ws
    console.log('Red player connected')
  } else if (!room.blue) {
    role = 'blue'
    room.blue = ws
    console.log('Blue player connected')
    // Both players connected — notify both
    room.red.send(JSON.stringify({ type: 'role', role: 'red' }))
    room.blue.send(JSON.stringify({ type: 'role', role: 'blue' }))
    broadcast({ type: 'ready' })
  } else {
    ws.send(JSON.stringify({ type: 'error', msg: 'Room full' }))
    ws.close()
    return
  }

  ws.send(JSON.stringify({ type: 'role', role }))
  // Tell them if they're waiting
  if (!room.red || !room.blue) {
    ws.send(JSON.stringify({ type: 'waiting' }))
  }

  ws.on('message', (raw) => {
    try {
      const data = JSON.parse(raw)
      // Relay to the other player
      if (data.type === 'input') {
        data.from = role
        broadcast(data, ws)
      } else if (data.type === 'state') {
        // Host sends authoritative state — relay to client
        broadcast(data, ws)
      } else if (data.type === 'start') {
        broadcast(data)
      }
    } catch (e) {}
  })

  ws.on('close', () => {
    console.log(`${role} disconnected`)
    if (role === 'red') room.red = null
    if (role === 'blue') room.blue = null
    broadcast({ type: 'disconnected', role })
  })
})

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Haxball 3D server running on http://0.0.0.0:${PORT}`)
})
