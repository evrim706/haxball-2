import { useEffect, useState } from 'react'
import { useGameStore, GAME_TIME } from '../hooks/useGameStore'

const styles = {
  overlay: {
    position: 'fixed', top: 0, left: 0, width: '100%', height: '100%',
    pointerEvents: 'none', zIndex: 10,
  },
  scoreboard: {
    position: 'absolute', top: 20, left: '50%', transform: 'translateX(-50%)',
    display: 'flex', alignItems: 'center',
    background: 'rgba(0,0,0,0.7)', borderRadius: 12, overflow: 'hidden',
    backdropFilter: 'blur(10px)', border: '1px solid rgba(255,255,255,0.1)',
  },
  scoreRed: {
    padding: '12px 30px', fontSize: 36, fontWeight: 800, minWidth: 80, textAlign: 'center',
    color: '#ff4444', background: 'rgba(255,68,68,0.1)',
  },
  scoreBlue: {
    padding: '12px 30px', fontSize: 36, fontWeight: 800, minWidth: 80, textAlign: 'center',
    color: '#4488ff', background: 'rgba(68,136,255,0.1)',
  },
  divider: { fontSize: 24, color: 'rgba(255,255,255,0.3)', padding: '0 5px' },
  timer: {
    position: 'absolute', top: 80, left: '50%', transform: 'translateX(-50%)',
    color: 'rgba(255,255,255,0.6)', fontSize: 16, fontWeight: 600,
    background: 'rgba(0,0,0,0.5)', padding: '4px 16px', borderRadius: 20,
  },
  goalFlash: {
    position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
    fontSize: 72, fontWeight: 900, letterSpacing: 8,
    pointerEvents: 'none', transition: 'opacity 0.3s',
  },
  hint: {
    position: 'absolute', bottom: 20, right: 20,
    color: 'rgba(255,255,255,0.3)', fontSize: 12, textAlign: 'right', lineHeight: 1.6,
  },
  startScreen: {
    position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
    background: 'radial-gradient(ellipse at center, rgba(10,10,10,0.85) 0%, rgba(10,10,10,0.98) 100%)',
    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
    pointerEvents: 'all', zIndex: 20,
  },
  title: {
    fontSize: 64, fontWeight: 900, marginBottom: 8,
    background: 'linear-gradient(135deg, #ff4444, #ff8844, #4488ff, #44ccff)',
    WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
  },
  subtitle: { color: 'rgba(255,255,255,0.5)', fontSize: 16, marginBottom: 40 },
  controls: {
    display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 30,
    marginBottom: 40, color: 'rgba(255,255,255,0.7)', fontSize: 14, textAlign: 'center',
  },
  btn: {
    pointerEvents: 'all', cursor: 'pointer',
    padding: '14px 50px', fontSize: 20, fontWeight: 700,
    background: 'linear-gradient(135deg, #ff4444, #ff6644)',
    color: '#fff', border: 'none', borderRadius: 50,
    boxShadow: '0 4px 20px rgba(255,68,68,0.3)',
  },
  kbd: {
    background: 'rgba(255,255,255,0.1)', padding: '3px 8px', borderRadius: 4,
    border: '1px solid rgba(255,255,255,0.2)', fontFamily: 'inherit', fontSize: 13,
  },
}

function Kbd({ children }) {
  return <span style={styles.kbd}>{children}</span>
}

export function StartScreen({ network }) {
  const { gameStarted, startGame } = useGameStore()
  if (gameStarted) return null

  const { mode, role, connected, ready, connect, goLocal, sendStart } = network

  // Mode selection
  if (!mode) {
    return (
      <div style={styles.startScreen}>
        <h1 style={styles.title}>HAXBALL 3D</h1>
        <p style={styles.subtitle}>A 3D reimagination of the classic</p>
        <div style={{ display: 'flex', gap: 20, marginTop: 20 }}>
          <button style={styles.btn} onClick={goLocal}>LOCAL (Same Screen)</button>
          <button style={{ ...styles.btn, background: 'linear-gradient(135deg, #4488ff, #2266cc)' }} onClick={connect}>
            ONLINE (LAN)
          </button>
        </div>
      </div>
    )
  }

  // Online — waiting for players
  if (mode === 'online' && !ready) {
    return (
      <div style={styles.startScreen}>
        <h1 style={styles.title}>HAXBALL 3D</h1>
        <p style={styles.subtitle}>
          {!connected ? 'Connecting...' : `You are ${role?.toUpperCase() ?? '...'} — Waiting for opponent...`}
        </p>
        <div style={{
          fontSize: 14, color: 'rgba(255,255,255,0.4)', marginTop: 10,
        }}>
          Share this URL with your friend:<br />
          <span style={{ color: '#ffcc00', fontWeight: 700 }}>{window.location.href}</span>
        </div>
      </div>
    )
  }

  // Online ready or local — show controls + start
  const isOnline = mode === 'online'
  const isHost = !isOnline || role === 'red'

  const controlsOnline = (
    <div style={{ textAlign: 'center' }}>
      <h3 style={{ fontSize: 18, marginBottom: 10, color: role === 'red' ? '#ff4444' : '#4488ff' }}>
        You are {role?.toUpperCase()}
      </h3>
      <p><Kbd>W</Kbd> <Kbd>A</Kbd> <Kbd>S</Kbd> <Kbd>D</Kbd> Move</p>
      <p><Kbd>Space</Kbd> Kick (hold for power)</p>
      <p><Kbd>Shift</Kbd> tap: Dash / hold: Boost</p>
    </div>
  )

  const controlsLocal = (
    <div style={styles.controls}>
      <div>
        <h3 style={{ fontSize: 18, marginBottom: 10, color: '#ff4444' }}>Red Player</h3>
        <p><Kbd>W</Kbd> <Kbd>A</Kbd> <Kbd>S</Kbd> <Kbd>D</Kbd> Move</p>
        <p><Kbd>Space</Kbd> Kick (hold for power)</p>
        <p><Kbd>L Shift</Kbd> tap: Dash / hold: Boost</p>
      </div>
      <div>
        <h3 style={{ fontSize: 18, marginBottom: 10, color: '#4488ff' }}>Blue Player</h3>
        <p><Kbd>&uarr;</Kbd> <Kbd>&larr;</Kbd> <Kbd>&darr;</Kbd> <Kbd>&rarr;</Kbd> Move</p>
        <p><Kbd>Enter</Kbd> Kick (hold for power)</p>
        <p><Kbd>R Shift</Kbd> tap: Dash / hold: Boost</p>
      </div>
    </div>
  )

  const handleStart = () => {
    startGame()
    if (isOnline) sendStart()
  }

  return (
    <div style={styles.startScreen}>
      <h1 style={styles.title}>HAXBALL 3D</h1>
      <p style={styles.subtitle}>
        {isOnline ? 'Both players connected!' : 'Local multiplayer'}
      </p>
      {isOnline ? controlsOnline : controlsLocal}
      {isHost ? (
        <button style={{ ...styles.btn, marginTop: 20 }} onClick={handleStart}>KICK OFF</button>
      ) : (
        <p style={{ color: 'rgba(255,255,255,0.5)', marginTop: 20, fontSize: 16 }}>
          Waiting for host to start...
        </p>
      )}
    </div>
  )
}

function DashBar({ side, color, cdRatio }) {
  const ready = cdRatio <= 0
  const fill = ready ? 1 : 1 - cdRatio
  const isLeft = side === 'left'
  return (
    <div style={{
      position: 'absolute', bottom: 30, [isLeft ? 'left' : 'right']: 20,
      display: 'flex', flexDirection: 'column', alignItems: isLeft ? 'flex-start' : 'flex-end', gap: 4,
    }}>
      <div style={{
        fontSize: 11, fontWeight: 700, color: ready ? color : 'rgba(255,255,255,0.3)',
        letterSpacing: 1, textTransform: 'uppercase',
      }}>
        {ready ? 'DASH READY' : 'DASH'}
      </div>
      <div style={{
        width: 80, height: 6, background: 'rgba(255,255,255,0.1)',
        borderRadius: 3, overflow: 'hidden',
      }}>
        <div style={{
          width: `${fill * 100}%`, height: '100%',
          background: ready ? color : 'rgba(255,255,255,0.25)',
          borderRadius: 3, transition: 'width 0.1s',
        }} />
      </div>
    </div>
  )
}

function PowerBar({ side, color, charge }) {
  const isLeft = side === 'left'
  if (charge <= 0) return null
  return (
    <div style={{
      position: 'absolute', bottom: 60, [isLeft ? 'left' : 'right']: 20,
      display: 'flex', flexDirection: 'column', alignItems: isLeft ? 'flex-start' : 'flex-end', gap: 4,
    }}>
      <div style={{
        fontSize: 11, fontWeight: 700, letterSpacing: 1,
        color: charge >= 1 ? '#ff8800' : color,
        animation: charge >= 1 ? undefined : undefined,
      }}>
        {charge >= 1 ? 'MAX POWER' : 'CHARGING...'}
      </div>
      <div style={{
        width: 80, height: 8, background: 'rgba(255,255,255,0.1)',
        borderRadius: 4, overflow: 'hidden',
      }}>
        <div style={{
          width: `${charge * 100}%`, height: '100%',
          background: charge >= 1
            ? 'linear-gradient(90deg, #ff8800, #ffcc00)'
            : `linear-gradient(90deg, ${color}, #ff8800)`,
          borderRadius: 4,
          boxShadow: charge > 0.5 ? `0 0 8px ${color}` : 'none',
        }} />
      </div>
    </div>
  )
}

function BoostIndicator({ side, meter, isBoosting, color }) {
  const isLeft = side === 'left'
  return (
    <div style={{
      position: 'absolute', bottom: 80, [isLeft ? 'left' : 'right']: 20,
      display: 'flex', flexDirection: 'column', alignItems: isLeft ? 'flex-start' : 'flex-end', gap: 4,
    }}>
      <div style={{
        fontSize: 11, fontWeight: 700, letterSpacing: 1,
        color: isBoosting ? '#ffcc00' : meter > 0 ? '#ffcc00' : 'rgba(255,255,255,0.2)',
      }}>
        {isBoosting ? 'BOOST!' : meter > 0 ? 'BOOST [SHIFT]' : 'NO BOOST'}
      </div>
      <div style={{
        width: 80, height: 6, background: 'rgba(255,255,255,0.1)',
        borderRadius: 3, overflow: 'hidden',
      }}>
        <div style={{
          width: `${meter * 100}%`,
          height: '100%',
          background: isBoosting
            ? 'linear-gradient(90deg, #ffcc00, #ff8800)'
            : '#ffcc00',
          borderRadius: 3,
          boxShadow: isBoosting ? '0 0 8px #ffcc00' : 'none',
          transition: 'width 0.1s',
        }} />
      </div>
    </div>
  )
}

export function HUD({ dashStateRef, powerStateRef, boostStateRef }) {
  const { scoreRed, scoreBlue, elapsed, goalTeam, gameOver, winner, gameStarted } = useGameStore()
  const [dash, setDash] = useState({ red: 0, blue: 0 })
  const [power, setPower] = useState({ red: 0, blue: 0 })
  const [boost, setBoost] = useState({ redMeter: 0, blueMeter: 0, redBoosting: false, blueBoosting: false, redRamp: 0, blueRamp: 0 })
  const remaining = Math.max(0, GAME_TIME - elapsed)
  const min = Math.floor(remaining / 60)
  const sec = Math.floor(remaining % 60)

  // Poll dash state from ref (updated by game loop)
  useEffect(() => {
    if (!gameStarted) return
    const id = setInterval(() => {
      if (dashStateRef?.current) setDash({ ...dashStateRef.current })
      if (powerStateRef?.current) setPower({ ...powerStateRef.current })
      if (boostStateRef?.current) setBoost({
        redMeter: boostStateRef.current.redMeter ?? 0,
        blueMeter: boostStateRef.current.blueMeter ?? 0,
        redBoosting: boostStateRef.current.redBoosting ?? false,
        blueBoosting: boostStateRef.current.blueBoosting ?? false,
        redRamp: boostStateRef.current.redRamp ?? 0,
        blueRamp: boostStateRef.current.blueRamp ?? 0,
        burnEffect: boostStateRef.current.burnEffect ?? 0,
      })
    }, 50)
    return () => clearInterval(id)
  }, [gameStarted, dashStateRef, powerStateRef, boostStateRef])

  let flashText = ''
  let flashColor = 'transparent'
  let flashOpacity = 0

  if (gameOver && winner) {
    flashText = winner === 'draw' ? 'DRAW!' : `${winner.toUpperCase()} WINS!`
    flashColor = winner === 'red' ? '#ff4444' : winner === 'blue' ? '#4488ff' : '#ffffff'
    flashOpacity = 1
  } else if (goalTeam) {
    flashText = 'GOAL!'
    flashColor = goalTeam === 'red' ? '#ff4444' : '#4488ff'
    flashOpacity = 1
  }

  return (
    <div style={styles.overlay}>
      <div style={styles.scoreboard}>
        <div style={styles.scoreRed}>{scoreRed}</div>
        <div style={styles.divider}>:</div>
        <div style={styles.scoreBlue}>{scoreBlue}</div>
      </div>
      <div style={styles.timer}>{min}:{String(sec).padStart(2, '0')}</div>
      <div style={{
        ...styles.goalFlash,
        color: flashColor,
        opacity: flashOpacity,
        textShadow: `0 0 40px ${flashColor}, 0 0 80px ${flashColor}`,
      }}>
        {flashText}
      </div>
      {/* Fullscreen burn effect on fast goals */}
      {(() => {
        const burn = boost.burnEffect ?? 0
        if (burn < 0.01) return null
        return (
          <>
            {/* Orange/red radial flash */}
            <div style={{
              position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
              pointerEvents: 'none', zIndex: 6,
              background: `radial-gradient(ellipse at center,
                rgba(255,100,0,${burn * 0.4}) 0%,
                rgba(255,50,0,${burn * 0.25}) 40%,
                rgba(200,0,0,${burn * 0.15}) 70%,
                transparent 100%)`,
            }} />
            {/* Edge flames vignette */}
            <div style={{
              position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
              pointerEvents: 'none', zIndex: 6,
              background: `radial-gradient(ellipse at center,
                transparent 30%,
                rgba(255,80,0,${burn * 0.3}) 70%,
                rgba(255,30,0,${burn * 0.5}) 100%)`,
            }} />
            {/* White flash at peak */}
            {burn > 0.8 && (
              <div style={{
                position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
                pointerEvents: 'none', zIndex: 7,
                background: `rgba(255,255,255,${(burn - 0.8) * 1.5})`,
              }} />
            )}
          </>
        )
      })()}
      {/* Manga speed lines — intensity follows boost ramp */}
      {(() => {
        const ramp = Math.max(boost.redRamp ?? 0, boost.blueRamp ?? 0)
        // Only show lines above 70% ramp (near max speed)
        const intensity = Math.max(0, (ramp - 0.7) / 0.3)
        return (
          <>
            <div style={{
              position: 'absolute', top: '-20%', left: '-20%', width: '140%', height: '140%',
              pointerEvents: 'none', zIndex: 5,
              background: `repeating-conic-gradient(
                from 0deg at 50% 50%,
                rgba(255,255,255,0.18) 0deg,
                transparent 0.8deg,
                transparent 5deg
              )`,
              maskImage: 'radial-gradient(ellipse at center, transparent 40%, black 70%)',
              WebkitMaskImage: 'radial-gradient(ellipse at center, transparent 40%, black 70%)',
              animation: 'jitter-lines 0.08s steps(2) infinite',
              opacity: intensity,
              transition: 'opacity 0.15s ease-out',
            }} />
            <div style={{
              position: 'absolute', top: '-20%', left: '-20%', width: '140%', height: '140%',
              pointerEvents: 'none', zIndex: 5,
              background: `repeating-conic-gradient(
                from 2.5deg at 50% 50%,
                rgba(255,255,255,0.12) 0deg,
                transparent 0.6deg,
                transparent 7deg
              )`,
              maskImage: 'radial-gradient(ellipse at center, transparent 35%, black 65%)',
              WebkitMaskImage: 'radial-gradient(ellipse at center, transparent 35%, black 65%)',
              animation: 'jitter-lines2 0.06s steps(3) infinite',
              opacity: intensity,
              transition: 'opacity 0.15s ease-out',
            }} />
            <div style={{
              position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
              pointerEvents: 'none', zIndex: 4,
              background: 'radial-gradient(ellipse at center, transparent 45%, rgba(0,0,0,0.3) 100%)',
              opacity: intensity * 0.8,
              transition: 'opacity 0.2s ease-out',
            }} />
          </>
        )
      })()}
      <style>{`
        @keyframes jitter-lines {
          0% { transform: rotate(0deg); }
          50% { transform: rotate(3deg); }
          100% { transform: rotate(-2deg); }
        }
        @keyframes jitter-lines2 {
          0% { transform: rotate(1deg); }
          33% { transform: rotate(-3deg); }
          66% { transform: rotate(4deg); }
          100% { transform: rotate(-1deg); }
        }
      `}</style>
      {gameStarted && !gameOver && (
        <>
          <BoostIndicator side="left" meter={boost.redMeter} isBoosting={boost.redBoosting} color="#ff4444" />
          <BoostIndicator side="right" meter={boost.blueMeter} isBoosting={boost.blueBoosting} color="#4488ff" />
          <PowerBar side="left" color="#ff4444" charge={power.red} />
          <PowerBar side="right" color="#4488ff" charge={power.blue} />
          <DashBar side="left" color="#ff4444" cdRatio={dash.red} />
          <DashBar side="right" color="#4488ff" cdRatio={dash.blue} />
        </>
      )}
      <div style={styles.hint}>
        WASD / Arrows - Move<br />
        Space / Enter - Kick (hold to charge)<br />
        Shift tap - Dash / hold - Boost<br />
        R - Reset Ball
      </div>
    </div>
  )
}
