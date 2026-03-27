import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

const MAX_PARTICLES = 200

export default function Particles({ particlesRef }) {
  const meshRefs = useRef([])
  const pool = useRef(
    Array.from({ length: MAX_PARTICLES }, () => ({
      active: false, life: 0,
      vx: 0, vy: 0, vz: 0,
      x: 0, y: 0, z: 0,
      color: new THREE.Color(1, 1, 1),
    }))
  )

  // Expose spawn function
  particlesRef.current = {
    spawn(x, z, color, count = 15) {
      const c = new THREE.Color(color)
      let spawned = 0
      for (const p of pool.current) {
        if (spawned >= count) break
        if (p.active) continue
        const angle = Math.random() * Math.PI * 2
        const speed = 5 + Math.random() * 15
        p.active = true
        p.life = 1
        p.x = x; p.y = 0.8; p.z = z
        p.vx = Math.cos(angle) * speed
        p.vy = 3 + Math.random() * 8
        p.vz = Math.sin(angle) * speed
        p.color.copy(c)
        spawned++
      }
    }
  }

  useFrame((_, dt) => {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = pool.current[i]
      const mesh = meshRefs.current[i]
      if (!mesh) continue

      if (!p.active) {
        mesh.visible = false
        continue
      }

      p.life -= dt * 2
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.z += p.vz * dt
      p.vy -= 20 * dt

      mesh.visible = true
      mesh.position.set(p.x, p.y, p.z)
      mesh.material.opacity = Math.max(0, p.life)
      mesh.material.color.copy(p.color)
      const s = Math.max(0.01, p.life)
      mesh.scale.setScalar(s)

      if (p.life <= 0) p.active = false
    }
  })

  return (
    <>
      {Array.from({ length: MAX_PARTICLES }).map((_, i) => (
        <mesh key={i} ref={(el) => { meshRefs.current[i] = el }} visible={false}>
          <sphereGeometry args={[0.12, 6, 6]} />
          <meshBasicMaterial transparent opacity={1} />
        </mesh>
      ))}
    </>
  )
}
