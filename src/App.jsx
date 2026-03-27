import { useRef, useEffect } from 'react'
import { Canvas } from '@react-three/fiber'
import Field from './components/Field'
import Goals from './components/Goal'
import Lights from './components/Lights'
import Ball from './components/Ball'
import Disc from './components/Disc'
import Particles from './components/Particles'
import GameLoop from './components/GameLoop'
import CameraRig from './components/CameraRig'
import BoostPads from './components/BoostPads'
import { StartScreen, HUD } from './components/UI'
import { useKeys } from './hooks/useKeys'
import { useNetwork } from './hooks/useNetwork'
import { useGameStore } from './hooks/useGameStore'

function Scene({ dashStateRef, powerStateRef, boostStateRef, network }) {
  const keys = useKeys()
  const ballRef = useRef()
  const ballShadowRef = useRef()
  const redRef = useRef()
  const blueRef = useRef()
  const particlesRef = useRef({})
  const redChargeRef = useRef(0)
  const blueChargeRef = useRef(0)
  const holeStateRef = useRef({ left: null, right: null })

  return (
    <>
      <fog attach="fog" args={['#0d1117', 60, 120]} />
      <Lights />
      <Field />
      <Goals holeStateRef={holeStateRef} />
      <BoostPads boostStateRef={boostStateRef} />
      <Ball ballRef={ballRef} />
      <mesh ref={ballShadowRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[0.96, 16]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.2} />
      </mesh>
      <Disc color="#ff3333" playerRef={redRef} chargeRef={redChargeRef} boostStateRef={boostStateRef} team="red" />
      <Disc color="#3366ff" playerRef={blueRef} chargeRef={blueChargeRef} boostStateRef={boostStateRef} team="blue" />
      <Particles particlesRef={particlesRef} />
      <CameraRig ballRef={ballRef} />
      <GameLoop
        keys={keys}
        ballRef={ballRef}
        redRef={redRef}
        blueRef={blueRef}
        ballShadowRef={ballShadowRef}
        particlesRef={particlesRef}
        dashStateRef={dashStateRef}
        powerStateRef={powerStateRef}
        redChargeRef={redChargeRef}
        blueChargeRef={blueChargeRef}
        boostStateRef={boostStateRef}
        holeStateRef={holeStateRef}
        network={network}
      />
    </>
  )
}

export default function App() {
  const dashStateRef = useRef({ red: 0, blue: 0 })
  const powerStateRef = useRef({ red: 0, blue: 0 })
  const boostStateRef = useRef([])
  const network = useNetwork()

  // Listen for remote start signal
  useEffect(() => {
    network.onStartRef.current = () => {
      useGameStore.getState().startGame()
    }
  }, [network])

  return (
    <>
      <Canvas
        shadows="soft"
        camera={{ position: [0, 50, 38], fov: 55, near: 1, far: 200 }}
        gl={{ antialias: true, toneMapping: 6, toneMappingExposure: 1.1 }}
        style={{ width: '100vw', height: '100vh' }}
      >
        <Scene dashStateRef={dashStateRef} powerStateRef={powerStateRef} boostStateRef={boostStateRef} network={network} />
      </Canvas>
      <StartScreen network={network} />
      <HUD dashStateRef={dashStateRef} powerStateRef={powerStateRef} boostStateRef={boostStateRef} />
    </>
  )
}
