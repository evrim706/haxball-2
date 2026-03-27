import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { PLAYER_R } from '../hooks/useGameStore'

const DISC_H = 0.35
const LINE_COUNT = 12

export default function Disc({ color, playerRef, chargeRef, boostStateRef, team }) {
  const ringRef = useRef()
  const glowRef = useRef()
  const hasBoostRef = useRef()
  const flameRefs = useRef([])

  useFrame((state) => {
    const charge = chargeRef?.current ?? 0
    const t = state.clock.elapsedTime

    // ── Power charge indicator ──
    if (ringRef.current) {
      ringRef.current.visible = charge > 0.01
      if (charge > 0.01) {
        const ringScale = 1.0 + charge * 0.5
        ringRef.current.scale.set(ringScale, ringScale, 1)
        ringRef.current.material.opacity = 0.3 + charge * 0.5
        ringRef.current.material.color.lerpColors(
          new THREE.Color(color),
          new THREE.Color('#ffaa00'),
          charge
        )
      }
    }

    // ── Boost indicators ──
    const bs = boostStateRef?.current
    const meter = (team === 'red' ? bs?.redMeter : bs?.blueMeter) ?? 0
    const isBoosting = team === 'red' ? bs?.redBoosting : bs?.blueBoosting

    // "Has boost" — golden glow ring on disc, brightness scales with meter
    if (hasBoostRef.current) {
      hasBoostRef.current.visible = meter > 0 && !isBoosting
      if (meter > 0 && !isBoosting) {
        const pulse = 0.15 + meter * 0.2 + Math.sin(t * 4) * 0.05
        hasBoostRef.current.material.opacity = pulse
      }
    }

    // Speed lines — thin streaks trailing behind disc
    for (let i = 0; i < LINE_COUNT; i++) {
      const line = flameRefs.current[i]
      if (!line) continue

      line.visible = isBoosting > 0
      if (isBoosting > 0) {
        const seed = i * 7.13 // stable random per line
        const phase = (t * 10 + (seed % 1)) % 1
        // Spread across disc width, slight randomness
        const xOff = (Math.sin(seed) * 0.8) * PLAYER_R
        // Lines shoot backward
        const zStart = PLAYER_R * 0.3
        const zEnd = PLAYER_R * 0.3 + 3.5
        const zPos = zStart + phase * (zEnd - zStart)
        const yPos = DISC_H * 0.5

        line.position.set(xOff, yPos, zPos)

        // Stretch longer as they go, thin width
        const len = 0.6 + phase * 1.5
        line.scale.set(0.04, 0.04, len)

        // Fade out as they travel
        line.material.opacity = (1 - phase) * 0.7
        line.material.color.lerpColors(
          new THREE.Color('#ffffff'),
          new THREE.Color(color),
          phase * 0.6
        )
      }
    }
  })

  return (
    <group ref={playerRef}>
      {/* ── Thin black outline ring (side only) ── */}
      <mesh position={[0, DISC_H / 2, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[PLAYER_R + 0.02, 0.1, 8, 32]} />
        <meshBasicMaterial color="#111111" />
      </mesh>

      {/* ── Main colored body ── */}
      <mesh position={[0, DISC_H / 2, 0]} castShadow>
        <cylinderGeometry args={[PLAYER_R, PLAYER_R, DISC_H, 32]} />
        <meshBasicMaterial color={color} />
      </mesh>

      {/* ── Top face: team color ── */}
      <mesh position={[0, DISC_H + 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[PLAYER_R * 0.97, 32]} />
        <meshBasicMaterial color={color} />
      </mesh>

      {/* ── Thin black outer edge on top ── */}
      <mesh position={[0, DISC_H + 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[PLAYER_R * 0.92, PLAYER_R * 1.01, 32]} />
        <meshBasicMaterial color="#222222" />
      </mesh>

      {/* ── Power charge ring ── */}
      <mesh ref={ringRef} position={[0, DISC_H + 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[PLAYER_R * 0.85, PLAYER_R * 1.05, 32]} />
        <meshBasicMaterial color={color} transparent opacity={0.3} side={THREE.DoubleSide} />
      </mesh>


      {/* ── Has boost: golden glow ring ── */}
      <mesh ref={hasBoostRef} position={[0, DISC_H + 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[PLAYER_R * 0.7, PLAYER_R * 1.1, 32]} />
        <meshBasicMaterial color="#ffcc00" transparent opacity={0.3} side={THREE.DoubleSide} />
      </mesh>

      {/* ── Speed lines ── */}
      {Array.from({ length: LINE_COUNT }).map((_, i) => (
        <mesh
          key={i}
          ref={(el) => { flameRefs.current[i] = el }}
          visible={false}
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.7} />
        </mesh>
      ))}
    </group>
  )
}
