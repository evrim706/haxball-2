import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { FIELD_W, GOAL_W, GOAL_DEPTH, GOAL_HEIGHT, BALL_R } from '../hooks/useGameStore'

function Post({ position, radius = 0.2, height }) {
  return (
    <group>
      <mesh position={position} castShadow>
        <cylinderGeometry args={[radius, radius, height, 12]} />
        <meshToonMaterial color="#eeeeee" />
      </mesh>
      <mesh position={position} scale={[1.2, 1.02, 1.2]}>
        <cylinderGeometry args={[radius, radius, height, 12]} />
        <meshBasicMaterial color="#000000" side={THREE.BackSide} />
      </mesh>
    </group>
  )
}

function NetPanel({ position, args, rotation, color }) {
  return (
    <group>
      <mesh position={position} rotation={rotation}>
        <boxGeometry args={args} />
        <meshToonMaterial color={color} transparent opacity={0.5} />
      </mesh>
      <mesh position={position} rotation={rotation} scale={[1.04, 1.04, 1.04]}>
        <boxGeometry args={args} />
        <meshBasicMaterial color="#000000" side={THREE.BackSide} transparent opacity={0.6} />
      </mesh>
    </group>
  )
}

function GoalStructure({ xPos, teamColor, side, holeStateRef }) {
  const sign = xPos > 0 ? 1 : -1
  const holeRef = useRef()
  const holeOutlineRef = useRef()
  const tornRefs = useRef([])

  useFrame(() => {
    const state = holeStateRef?.current
    if (!state || !holeRef.current) return

    const holeData = side === 'left' ? state.left : state.right
    if (holeData && holeData.active) {
      holeRef.current.visible = true
      holeRef.current.position.z = holeData.z
      holeRef.current.position.y = BALL_R + 0.1

      if (holeOutlineRef.current) {
        holeOutlineRef.current.visible = true
        holeOutlineRef.current.position.z = holeData.z
        holeOutlineRef.current.position.y = BALL_R + 0.1
      }

      // Torn edge pieces
      for (let i = 0; i < tornRefs.current.length; i++) {
        const torn = tornRefs.current[i]
        if (!torn) continue
        torn.visible = true
        const angle = (i / 8) * Math.PI * 2
        const r = BALL_R * 1.1 + Math.sin(i * 3.7) * 0.2
        torn.position.z = holeData.z + Math.cos(angle) * r
        torn.position.y = BALL_R + 0.1 + Math.sin(angle) * r
      }
    } else {
      holeRef.current.visible = false
      if (holeOutlineRef.current) holeOutlineRef.current.visible = false
      for (const torn of tornRefs.current) {
        if (torn) torn.visible = false
      }
    }
  })

  const backNetX = sign * GOAL_DEPTH / 2

  return (
    <group position={[xPos, 0, 0]}>
      {/* Back net */}
      <NetPanel position={[backNetX, GOAL_HEIGHT / 2, 0]} args={[0.15, GOAL_HEIGHT, GOAL_W]} color={teamColor} />

      {/* Side nets */}
      <NetPanel position={[0, GOAL_HEIGHT / 2, -GOAL_W / 2]} args={[GOAL_DEPTH, GOAL_HEIGHT, 0.15]} color={teamColor} />
      <NetPanel position={[0, GOAL_HEIGHT / 2, GOAL_W / 2]} args={[GOAL_DEPTH, GOAL_HEIGHT, 0.15]} color={teamColor} />

      {/* Top panel */}
      <NetPanel position={[0, GOAL_HEIGHT, 0]} args={[GOAL_DEPTH, 0.15, GOAL_W]} color={teamColor} />

      {/* Front posts */}
      <Post position={[-sign * GOAL_DEPTH / 2, GOAL_HEIGHT / 2, -GOAL_W / 2]} height={GOAL_HEIGHT + 0.2} />
      <Post position={[-sign * GOAL_DEPTH / 2, GOAL_HEIGHT / 2, GOAL_W / 2]} height={GOAL_HEIGHT + 0.2} />

      {/* Crossbar */}
      <group>
        <mesh position={[-sign * GOAL_DEPTH / 2, GOAL_HEIGHT + 0.1, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.2, 0.2, GOAL_W + 0.4, 12]} />
          <meshToonMaterial color="#eeeeee" />
        </mesh>
        <mesh position={[-sign * GOAL_DEPTH / 2, GOAL_HEIGHT + 0.1, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1.2, 1.01, 1.2]}>
          <cylinderGeometry args={[0.2, 0.2, GOAL_W + 0.4, 12]} />
          <meshBasicMaterial color="#000000" side={THREE.BackSide} />
        </mesh>
      </group>

      {/* Back posts */}
      <Post position={[sign * GOAL_DEPTH / 2, GOAL_HEIGHT / 2, -GOAL_W / 2]} radius={0.12} height={GOAL_HEIGHT} />
      <Post position={[sign * GOAL_DEPTH / 2, GOAL_HEIGHT / 2, GOAL_W / 2]} radius={0.12} height={GOAL_HEIGHT} />

      {/* Goal line glow */}
      <mesh position={[-sign * GOAL_DEPTH / 2, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.6, GOAL_W]} />
        <meshBasicMaterial color={teamColor} transparent opacity={0.15} />
      </mesh>

      {/* ── Hole in back net (dark circle, shown on fast goals) ── */}
      <mesh
        ref={holeRef}
        position={[backNetX + sign * 0.1, BALL_R, 0]}
        rotation={[0, Math.PI / 2, 0]}
        visible={false}
      >
        <circleGeometry args={[BALL_R * 1.3, 16]} />
        <meshBasicMaterial color="#000000" opacity={0.95} transparent side={THREE.DoubleSide} />
      </mesh>
      {/* Hole outline ring */}
      <mesh
        ref={holeOutlineRef}
        position={[backNetX + sign * 0.12, BALL_R, 0]}
        rotation={[0, Math.PI / 2, 0]}
        visible={false}
      >
        <ringGeometry args={[BALL_R * 1.2, BALL_R * 1.6, 12]} />
        <meshBasicMaterial color="#222222" transparent opacity={0.8} side={THREE.DoubleSide} />
      </mesh>
      {/* Torn edge fragments */}
      {Array.from({ length: 8 }).map((_, i) => (
        <mesh
          key={i}
          ref={(el) => { tornRefs.current[i] = el }}
          position={[backNetX + sign * 0.11, BALL_R, 0]}
          rotation={[0, Math.PI / 2, 0]}
          visible={false}
        >
          <planeGeometry args={[0.25, 0.12]} />
          <meshBasicMaterial color={teamColor} transparent opacity={0.7} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  )
}

export default function Goals({ holeStateRef }) {
  return (
    <>
      <GoalStructure xPos={-FIELD_W / 2 - GOAL_DEPTH / 2} teamColor="#cc2244" side="left" holeStateRef={holeStateRef} />
      <GoalStructure xPos={FIELD_W / 2 + GOAL_DEPTH / 2} teamColor="#2244cc" side="right" holeStateRef={holeStateRef} />
    </>
  )
}
