import * as THREE from 'three'
import { BALL_R } from '../hooks/useGameStore'

export default function Ball({ ballRef }) {
  return (
    <group ref={ballRef} position={[0, BALL_R, 0]}>
      {/* Toon-shaded ball */}
      <mesh castShadow>
        <icosahedronGeometry args={[BALL_R, 1]} />
        <meshToonMaterial color="#ffffff" />
      </mesh>
      {/* Black outline */}
      <mesh scale={[1.12, 1.12, 1.12]}>
        <icosahedronGeometry args={[BALL_R, 1]} />
        <meshBasicMaterial color="#000000" side={THREE.BackSide} />
      </mesh>
    </group>
  )
}
