import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { BOOST_PADS, BOOST_RESPAWN } from '../hooks/useGameStore'

function Pad({ x, z, index, boostStateRef }) {
  const discRef = useRef()
  const outlineRef = useRef()
  const ringRef = useRef()

  useFrame((state) => {
    const pads = boostStateRef.current?.pads
    if (!pads || !pads[index]) return

    const { active, cooldown } = pads[index]
    const t = state.clock.elapsedTime
    const progress = active ? 1 : 1 - (cooldown / BOOST_RESPAWN)

    if (discRef.current) {
      discRef.current.visible = active
      if (active) {
        const pulse = 0.6 + Math.sin(t * 3 + index * 1.5) * 0.15
        discRef.current.material.opacity = pulse
      }
    }
    if (outlineRef.current) {
      outlineRef.current.visible = active
    }

    if (ringRef.current) {
      ringRef.current.visible = !active
      if (!active) {
        const geo = new THREE.RingGeometry(0.5, 0.7, 32, 1, -Math.PI / 2, Math.PI * 2 * progress)
        ringRef.current.geometry.dispose()
        ringRef.current.geometry = geo
        const almostReady = cooldown < 2
        ringRef.current.material.opacity = almostReady ? 0.35 + Math.sin(t * 8) * 0.2 : 0.12
        ringRef.current.material.color.lerpColors(
          new THREE.Color('#444444'),
          new THREE.Color('#ffcc00'),
          progress
        )
      }
    }
  })

  return (
    <group position={[x, 0, z]}>
      <mesh ref={discRef} position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.6, 24]} />
        <meshBasicMaterial color="#ffcc00" transparent opacity={0.6} />
      </mesh>
      <mesh ref={outlineRef} position={[0, 0.055, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.55, 0.72, 24]} />
        <meshBasicMaterial color="#111111" />
      </mesh>
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]} visible={false}>
        <ringGeometry args={[0.5, 0.7, 32]} />
        <meshBasicMaterial color="#ffcc00" transparent opacity={0.12} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}

export default function BoostPads({ boostStateRef }) {
  return (
    <>
      {BOOST_PADS.map((pad, i) => (
        <Pad key={i} x={pad.x} z={pad.z} index={i} boostStateRef={boostStateRef} />
      ))}
    </>
  )
}
