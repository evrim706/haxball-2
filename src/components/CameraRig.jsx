import { useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'

// Matches my-game camera: fov 55, pos (0,28,18), smooth ball tracking
export default function CameraRig({ ballRef }) {
  const { camera } = useThree()
  const shakeRef = useRef(0)

  const boostShakeRef = useRef(0)

  // Expose shake trigger + continuous boost shake
  CameraRig.shake = (amount = 0.5) => { shakeRef.current = amount }
  CameraRig.setBoostShake = (amount) => { boostShakeRef.current = amount }

  useFrame(() => {
    if (!ballRef.current) return

    const bx = ballRef.current.position.x
    const bz = ballRef.current.position.z

    // Smooth follow — lerp toward ball offset
    camera.position.x += (bx * 0.12 - camera.position.x) * 0.04
    camera.position.z += (bz * 0.08 + 38 - camera.position.z) * 0.04
    camera.position.y = 50

    // Look at a dampened ball position
    camera.lookAt(bx * 0.25, 0, bz * 0.15)

    // Screen shake (impulse — decays)
    const shake = shakeRef.current
    if (shake > 0.01) {
      camera.position.x += (Math.random() - 0.5) * shake * 0.3
      camera.position.y += (Math.random() - 0.5) * shake * 0.1
      shakeRef.current *= 0.92
    }

    // Boost rumble (continuous — driven by ramp)
    const bShake = boostShakeRef.current
    if (bShake > 0.01) {
      camera.position.x += (Math.random() - 0.5) * bShake * 0.12
      camera.position.y += (Math.random() - 0.5) * bShake * 0.04
      camera.position.z += (Math.random() - 0.5) * bShake * 0.06
    }
  })

  return null
}
