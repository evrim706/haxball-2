export default function Lights() {
  return (
    <>
      <ambientLight color="#667788" intensity={1.0} />

      <directionalLight
        position={[0, 50, 0]}
        intensity={1.2}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-35}
        shadow-camera-right={35}
        shadow-camera-top={-22}
        shadow-camera-bottom={22}
        shadow-camera-near={20}
        shadow-camera-far={70}
        shadow-bias={-0.002}
      />

      <directionalLight position={[20, 30, 15]} intensity={0.3} color="#fff5e0" />
      <hemisphereLight args={['#aaccaa', '#222222', 0.3]} />
    </>
  )
}
