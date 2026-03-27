import { useMemo } from 'react'
import * as THREE from 'three'
import { FIELD_W, FIELD_H, GOAL_W, WALL_HEIGHT } from '../hooks/useGameStore'

const LINE_W = 0.2
const LINE_Y = 0.03
const STRIPE_COUNT = 12
const RAIL_R = 0.3 // rounded rail radius on top of walls

function Line({ width, depth, x = 0, z = 0 }) {
  return (
    <mesh position={[x, LINE_Y, z]}>
      <boxGeometry args={[width, 0.03, depth]} />
      <meshBasicMaterial color="#ffffff" transparent opacity={0.6} />
    </mesh>
  )
}

function Arc({ radius, startAngle, endAngle, x = 0, z = 0 }) {
  const lineObj = useMemo(() => {
    const curve = new THREE.EllipseCurve(0, 0, radius, radius, startAngle, endAngle, false, 0)
    const points = curve.getPoints(40).map(p => new THREE.Vector3(p.x, 0, p.y))
    const geo = new THREE.BufferGeometry().setFromPoints(points)
    const mat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 })
    return new THREE.Line(geo, mat)
  }, [radius, startAngle, endAngle])
  return <primitive object={lineObj} position={[x, LINE_Y, z]} />
}

function Dot({ x = 0, z = 0, r = 0.35 }) {
  return (
    <mesh position={[x, LINE_Y, z]}>
      <cylinderGeometry args={[r, r, 0.04, 16]} />
      <meshBasicMaterial color="#ffffff" transparent opacity={0.6} />
    </mesh>
  )
}

/* Simple wall segment: box + outline */
function RailWall({ length, thickness = 0.8, x, z, color, rotateY = false }) {
  const geoArgs = rotateY ? [thickness, WALL_HEIGHT, length] : [length, WALL_HEIGHT, thickness]
  return (
    <group>
      <mesh position={[x, WALL_HEIGHT / 2, z]}>
        <boxGeometry args={geoArgs} />
        <meshToonMaterial color={color} />
      </mesh>
      {/* Outline — only scale XZ, raised slightly */}
      <mesh position={[x, WALL_HEIGHT / 2 + 0.05, z]} scale={rotateY ? [1.15, 1, 1.01] : [1.01, 1, 1.15]} castShadow={false} receiveShadow={false}>
        <boxGeometry args={geoArgs} />
        <meshBasicMaterial color="#000000" side={THREE.BackSide} />
      </mesh>
    </group>
  )
}

/* Rounded corner post */
function CornerPost({ x, z, color }) {
  return (
    <group>
      <mesh position={[x, WALL_HEIGHT / 2, z]}>
        <cylinderGeometry args={[RAIL_R + 0.15, RAIL_R + 0.15, WALL_HEIGHT, 16]} />
        <meshToonMaterial color={color} />
      </mesh>
      <mesh position={[x, WALL_HEIGHT - RAIL_R + 0.05, z]}>
        <sphereGeometry args={[RAIL_R + 0.15, 16, 12]} />
        <meshToonMaterial color={color} />
      </mesh>
      {/* Outline — only scale XZ, raise Y so bottom doesn't go below ground */}
      <mesh position={[x, WALL_HEIGHT / 2 + 0.05, z]} scale={[1.25, 1, 1.25]} castShadow={false} receiveShadow={false}>
        <cylinderGeometry args={[RAIL_R + 0.15, RAIL_R + 0.15, WALL_HEIGHT, 16]} />
        <meshBasicMaterial color="#000000" side={THREE.BackSide} />
      </mesh>
      <mesh position={[x, WALL_HEIGHT - RAIL_R + 0.05, z]} scale={[1.25, 1.25, 1.25]} castShadow={false} receiveShadow={false}>
        <sphereGeometry args={[RAIL_R + 0.15, 16, 12]} />
        <meshBasicMaterial color="#000000" side={THREE.BackSide} />
      </mesh>
    </group>
  )
}


export default function Field() {
  const stripeW = FIELD_W / STRIPE_COUNT
  const halfGoal = GOAL_W / 2
  const wallX = FIELD_W / 2 + 0.4
  const wallZ = FIELD_H / 2 + 0.4

  return (
    <group>
      {/* ── Grass stripes ── */}
      {Array.from({ length: STRIPE_COUNT }).map((_, i) => (
        <mesh key={i} position={[-FIELD_W / 2 + stripeW / 2 + i * stripeW, -0.15, 0]} receiveShadow>
          <boxGeometry args={[stripeW, 0.3, FIELD_H + 1.5]} />
          <meshToonMaterial color={i % 2 === 0 ? '#1e6030' : '#2a8a3e'} />
        </mesh>
      ))}

      {/* ── Subtle team half tints ── */}
      <mesh position={[-FIELD_W / 4, -0.12, 0]}>
        <boxGeometry args={[FIELD_W / 2, 0.01, FIELD_H]} />
        <meshBasicMaterial color="#ff0000" transparent opacity={0.02} />
      </mesh>
      <mesh position={[FIELD_W / 4, -0.12, 0]}>
        <boxGeometry args={[FIELD_W / 2, 0.01, FIELD_H]} />
        <meshBasicMaterial color="#0044ff" transparent opacity={0.02} />
      </mesh>

      {/* ── Field lines ── */}
      <Line width={FIELD_W} depth={LINE_W} z={-FIELD_H / 2} />
      <Line width={FIELD_W} depth={LINE_W} z={FIELD_H / 2} />
      <Line width={LINE_W} depth={FIELD_H} x={-FIELD_W / 2} />
      <Line width={LINE_W} depth={FIELD_H} x={FIELD_W / 2} />
      <Line width={LINE_W} depth={FIELD_H} />

      {/* Center circle */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, LINE_Y, 0]}>
        <ringGeometry args={[5.7, 6.1, 48]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.5} side={THREE.DoubleSide} />
      </mesh>
      <Dot />


      {/* ══════ BORDERS ══════ */}

      {/* ── Top wall — red left, white divider, blue right ── */}
      <RailWall length={FIELD_W / 2 - 0.4} thickness={0.8} x={-FIELD_W / 4 - 0.5} z={-wallZ} color="#cc2244" />
      <RailWall length={1.2} thickness={0.8} x={0} z={-wallZ} color="#ffffff" />
      <RailWall length={FIELD_W / 2 - 0.4} thickness={0.8} x={FIELD_W / 4 + 0.5} z={-wallZ} color="#2244cc" />
      {/* ── Bottom wall — red left, white divider, blue right ── */}
      <RailWall length={FIELD_W / 2 - 0.4} thickness={0.8} x={-FIELD_W / 4 - 0.5} z={wallZ} color="#cc2244" />
      <RailWall length={1.2} thickness={0.8} x={0} z={wallZ} color="#ffffff" />
      <RailWall length={FIELD_W / 2 - 0.4} thickness={0.8} x={FIELD_W / 4 + 0.5} z={wallZ} color="#2244cc" />

      {/* ── Left wall segments (red) — gap for goal ── */}
      <RailWall
        length={FIELD_H / 2 - halfGoal}
        thickness={0.8}
        x={-wallX}
        z={-(FIELD_H / 4 + halfGoal / 2)}
        color="#cc2244"
        rotateY
      />
      <RailWall
        length={FIELD_H / 2 - halfGoal}
        thickness={0.8}
        x={-wallX}
        z={(FIELD_H / 4 + halfGoal / 2)}
        color="#cc2244"
        rotateY
      />

      {/* ── Right wall segments (blue) — gap for goal ── */}
      <RailWall
        length={FIELD_H / 2 - halfGoal}
        thickness={0.8}
        x={wallX}
        z={-(FIELD_H / 4 + halfGoal / 2)}
        color="#2244cc"
        rotateY
      />
      <RailWall
        length={FIELD_H / 2 - halfGoal}
        thickness={0.8}
        x={wallX}
        z={(FIELD_H / 4 + halfGoal / 2)}
        color="#2244cc"
        rotateY
      />


      {/* ── Corner posts ── */}
      <CornerPost x={-wallX} z={-wallZ} color="#cc2244" />
      <CornerPost x={-wallX} z={wallZ} color="#cc2244" />
      <CornerPost x={wallX} z={-wallZ} color="#2244cc" />
      <CornerPost x={wallX} z={wallZ} color="#2244cc" />

      {/* ── Ground ── */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.31, 0]} receiveShadow>
        <planeGeometry args={[200, 200]} />
        <meshToonMaterial color="#0c140c" />
      </mesh>
    </group>
  )
}
