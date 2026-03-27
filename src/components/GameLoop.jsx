import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import CameraRig from './CameraRig'
import {
  useGameStore,
  FIELD_W, FIELD_H, GOAL_W, GOAL_DEPTH,
  BALL_R, PLAYER_R, PLAYER_SPEED, KICK_FORCE,
  BALL_FRICTION, PLAYER_FRICTION,
  BALL_WALL_BOUNCE, PLAYER_BALL_BOUNCE,
  DASH_FORCE, DASH_COOLDOWN,
  POWER_CHARGE_TIME, POWER_KICK_MULT, POWER_SLOW,
  BOOST_PADS, BOOST_SPEED_MULT, BOOST_MAX, BOOST_PER_PAD, BOOST_RESPAWN, BOOST_PICKUP_R,
  GAME_TIME,
} from '../hooks/useGameStore'

export default function GameLoop({ keys, ballRef, redRef, blueRef, ballShadowRef, particlesRef, dashStateRef, powerStateRef, redChargeRef, blueChargeRef, boostStateRef, holeStateRef, network }) {
  const ballVel = useRef(new THREE.Vector2(0, 0))
  const redVel = useRef(new THREE.Vector2(0, 0))
  const blueVel = useRef(new THREE.Vector2(0, 0))
  const elapsedRef = useRef(0)
  const cooldownRef = useRef(0)
  const redDashCD = useRef(0)
  const blueDashCD = useRef(0)
  const redShiftHeld = useRef(0)
  const blueShiftHeld = useRef(0)
  // Use shared refs so Disc components can read charge
  const redCharge = redChargeRef || useRef(0)
  const blueCharge = blueChargeRef || useRef(0)
  // Boost state — meter (seconds of boost stored)
  const redBoostMeter = useRef(0)
  const blueBoostMeter = useRef(0)
  const redBoosting = useRef(false)
  const blueBoosting = useRef(false)
  const redBoostRamp = useRef(0)
  const blueBoostRamp = useRef(0)
  const BOOST_RAMP_TIME = 0.6
  const goalBallSpeed = useRef(0)
  const burnTimer = useRef(0)
  const lastKickWasPower = useRef(false)
  const padCooldowns = useRef(BOOST_PADS.map(() => 0))
  // Kickoff: 'red' = red has kickoff (blue scored), 'blue' = blue has kickoff, null = free play
  const kickoffTeam = useRef(null)
  const CENTER_R = 6 // center circle radius for kickoff restriction

  const store = useGameStore

  function resetPositions() {
    const ball = ballRef.current
    const red = redRef.current
    const blue = blueRef.current
    if (!ball || !red || !blue) return
    ball.position.set(0, BALL_R, 0)
    ballVel.current.set(0, 0)
    red.position.set(-20, 0, 0)
    blue.position.set(20, 0, 0)
    redVel.current.set(0, 0)
    blueVel.current.set(0, 0)
    // Default kickoff to red if not set (game start)
    if (!kickoffTeam.current) kickoffTeam.current = 'red'
  }

  // Expose resetPositions
  useRef(() => {}).current
  const resetRef = useRef(resetPositions)
  resetRef.current = resetPositions

  useFrame((_, rawDt) => {
    const state = store.getState()
    if (!state.gameStarted || state.gameOver) return

    const dt = Math.min(rawDt, 0.05)
    const ball = ballRef.current
    const red = redRef.current
    const blue = blueRef.current
    const shadow = ballShadowRef?.current
    const particles = particlesRef?.current
    if (!ball || !red || !blue) return

    const isOnline = network?.mode === 'online'
    const isHost = !isOnline || network?.role === 'red'
    const isClient = isOnline && network?.role === 'blue'

    // ── CLIENT: receive authoritative state from host, skip own physics ──
    if (isClient) {
      const rs = network.remoteStateRef?.current
      if (rs) {
        ball.position.set(rs.bx, BALL_R, rs.bz)
        ball.rotation.set(rs.brx ?? 0, rs.bry ?? 0, rs.brz ?? 0)
        red.position.set(rs.rx, 0, rs.rz)
        red.rotation.y = rs.rry ?? 0
        blue.position.set(rs.blx, 0, rs.blz)
        blue.rotation.y = rs.blry ?? 0
        if (shadow) { shadow.position.x = rs.bx; shadow.position.z = rs.bz }
        // Sync scores/timer
        if (rs.scoreRed !== undefined) {
          const st = store.getState()
          if (rs.scoreRed !== st.scoreRed || rs.scoreBlue !== st.scoreBlue) {
            store.setState({ scoreRed: rs.scoreRed, scoreBlue: rs.scoreBlue })
          }
          store.getState().setElapsed(rs.elapsed ?? 0)
          if (rs.goalTeam) store.setState({ goalTeam: rs.goalTeam, goalCooldown: 1 })
          else store.setState({ goalTeam: null, goalCooldown: 0 })
        }
        network.remoteStateRef.current = null
      }
      // Send own inputs to host
      const k = keys.current
      network.sendInput?.({
        ArrowUp: !!k['ArrowUp'], ArrowDown: !!k['ArrowDown'],
        ArrowLeft: !!k['ArrowLeft'], ArrowRight: !!k['ArrowRight'],
        Enter: !!k['Enter'], ShiftRight: !!k['ShiftRight'],
        // Remap WASD to arrows for online (blue always uses WASD locally)
        KeyW: !!k['KeyW'], KeyA: !!k['KeyA'], KeyS: !!k['KeyS'], KeyD: !!k['KeyD'],
        Space: !!k['Space'], ShiftLeft: !!k['ShiftLeft'],
      })
      return // client doesn't run physics
    }

    // ── HOST / LOCAL: merge remote inputs for online ──
    if (isOnline && isHost) {
      const ri = network.remoteInputRef?.current
      if (ri) {
        // Remote player is blue — map their WASD/Space/Shift to blue keys
        keys.current['ArrowUp'] = ri.KeyW || ri.ArrowUp
        keys.current['ArrowDown'] = ri.KeyS || ri.ArrowDown
        keys.current['ArrowLeft'] = ri.KeyA || ri.ArrowLeft
        keys.current['ArrowRight'] = ri.KeyD || ri.ArrowRight
        keys.current['Enter'] = ri.Space || ri.Enter
        keys.current['ShiftRight'] = ri.ShiftLeft || ri.ShiftRight
      }
    }

    // Goal cooldown
    if (cooldownRef.current > 0) {
      cooldownRef.current -= dt
      const isPowerGoal = lastKickWasPower.current && goalBallSpeed.current > 40

      if (isPowerGoal) {
        // ── Fast goal: ball flies through net, burns, disappears ──
        burnTimer.current += dt

        // Ball keeps going with slight drag — no clamping, flies past net
        ballVel.current.multiplyScalar(0.98)
        ball.position.x += ballVel.current.x * dt
        ball.position.z += ballVel.current.y * dt

        const speed = ballVel.current.length()
        if (speed > 0.1) {
          const axis = new THREE.Vector3(-ballVel.current.y, 0, ballVel.current.x).normalize()
          ball.rotateOnWorldAxis(axis, (speed * dt) / BALL_R)
        }

        // Fire trail particles
        if (burnTimer.current < 1.0 && Math.random() < 0.6) {
          particles?.spawn(ball.position.x, ball.position.z, 0xff6600, 4)
          if (Math.random() < 0.3) particles?.spawn(ball.position.x, ball.position.z, 0xffcc00, 2)
        }

        // Shrink + fade
        if (burnTimer.current < 1.0) {
          const shrink = Math.max(0.01, 1 - burnTimer.current)
          ball.scale.setScalar(shrink)
        } else {
          ball.visible = false
          ball.scale.setScalar(0.01)
        }

        // Expose burn state for fullscreen effect
        if (boostStateRef) {
          const burnIntensity = burnTimer.current < 0.6 ? burnTimer.current / 0.6 : Math.max(0, 1 - (burnTimer.current - 0.6) / 0.8)
          boostStateRef.current.burnEffect = burnIntensity
        }
      } else {
        // ── Normal goal: ball rolls into net ──
        const goalMaxX = FIELD_W / 2 + GOAL_DEPTH - BALL_R
        const goalPostZ = GOAL_W / 2 - BALL_R

        ballVel.current.multiplyScalar(0.94)
        ball.position.x += ballVel.current.x * dt
        ball.position.z += ballVel.current.y * dt

        // Clamp inside goal
        ball.position.x = THREE.MathUtils.clamp(ball.position.x, -goalMaxX, goalMaxX)
        if (Math.abs(ball.position.x) > FIELD_W / 2 - BALL_R) {
          ball.position.z = THREE.MathUtils.clamp(ball.position.z, -goalPostZ, goalPostZ)
        }
        if (Math.abs(ball.position.x) >= goalMaxX - 0.1) {
          ballVel.current.x *= -0.3
        }

        const speed = ballVel.current.length()
        if (speed > 0.1) {
          const axis = new THREE.Vector3(-ballVel.current.y, 0, ballVel.current.x).normalize()
          ball.rotateOnWorldAxis(axis, (speed * dt) / BALL_R)
        }

        if (boostStateRef) boostStateRef.current.burnEffect = 0
      }

      if (shadow) {
        shadow.position.x = ball.position.x
        shadow.position.z = ball.position.z
        shadow.scale.setScalar(ball.scale.x)
      }

      if (cooldownRef.current <= 0) {
        store.getState().clearGoalTeam()
        store.setState({ goalCooldown: 0 })
        ball.visible = true
        ball.scale.setScalar(1)
        goalBallSpeed.current = 0
        burnTimer.current = 0
        if (boostStateRef) boostStateRef.current.burnEffect = 0
        if (holeStateRef) { holeStateRef.current.left = null; holeStateRef.current.right = null }
        lastKickWasPower.current = false
        resetPositions()
      }
      return
    }

    // Timer
    elapsedRef.current += dt
    store.getState().setElapsed(elapsedRef.current)
    const remaining = Math.max(0, GAME_TIME - elapsedRef.current)
    if (remaining <= 0) {
      const s = store.getState()
      const w = s.scoreRed > s.scoreBlue ? 'red' : s.scoreBlue > s.scoreRed ? 'blue' : 'draw'
      store.getState().setWinner(w)
      return
    }

    const k = keys.current
    const halfGoal = GOAL_W / 2

    // ── Power shot charging ──
    const CHARGE_GRACE = 0.15 // seconds before slowdown kicks in
    const redHolding = !!k['Space']
    const blueHolding = !!k['Enter']
    if (redHolding) redCharge.current = Math.min(redCharge.current + dt, POWER_CHARGE_TIME)
    if (blueHolding) blueCharge.current = Math.min(blueCharge.current + dt, POWER_CHARGE_TIME)

    // Only slow down if actively charging past grace period
    const redCharging = redHolding && redCharge.current > CHARGE_GRACE
    const blueCharging = blueHolding && blueCharge.current > CHARGE_GRACE

    // Boost — drain meter while actively boosting, ramp up speed
    if (redBoosting.current && redBoostMeter.current > 0) {
      redBoostMeter.current = Math.max(0, redBoostMeter.current - dt)
      redBoostRamp.current = Math.min(1, redBoostRamp.current + dt / BOOST_RAMP_TIME)
      if (redBoostMeter.current <= 0) { redBoosting.current = false; redBoostRamp.current = 0 }
    } else {
      redBoostRamp.current = Math.max(0, redBoostRamp.current - dt / 0.2) // quick ramp down
    }
    if (blueBoosting.current && blueBoostMeter.current > 0) {
      blueBoostMeter.current = Math.max(0, blueBoostMeter.current - dt)
      blueBoostRamp.current = Math.min(1, blueBoostRamp.current + dt / BOOST_RAMP_TIME)
      if (blueBoostMeter.current <= 0) { blueBoosting.current = false; blueBoostRamp.current = 0 }
    } else {
      blueBoostRamp.current = Math.max(0, blueBoostRamp.current - dt / 0.2)
    }
    const redBoosted = redBoosting.current
    const blueBoosted = blueBoosting.current

    // Speed lerps from 1x to BOOST_SPEED_MULT over ramp time
    const redBoostMult = 1 + redBoostRamp.current * (BOOST_SPEED_MULT - 1)
    const blueBoostMult = 1 + blueBoostRamp.current * (BOOST_SPEED_MULT - 1)
    const redSpeedMult = redCharging ? POWER_SLOW : redBoosted ? redBoostMult : 1
    const blueSpeedMult = blueCharging ? POWER_SLOW : blueBoosted ? blueBoostMult : 1

    // Drive camera boost rumble from max ramp
    const maxRamp = Math.max(redBoostRamp.current, blueBoostRamp.current)
    const rumbleIntensity = Math.max(0, (maxRamp - 0.7) / 0.3) // same threshold as manga lines
    CameraRig.setBoostShake?.(rumbleIntensity)

    // ── Player movement ──
    const redAccel = new THREE.Vector2(
      (k['KeyD'] ? 1 : 0) - (k['KeyA'] ? 1 : 0),
      (k['KeyS'] ? 1 : 0) - (k['KeyW'] ? 1 : 0)
    )
    if (redAccel.length() > 0) redAccel.normalize().multiplyScalar(PLAYER_SPEED * redSpeedMult)
    redVel.current.add(redAccel.multiplyScalar(dt))
    redVel.current.multiplyScalar(redCharging ? 0.8 : PLAYER_FRICTION)

    const blueAccel = new THREE.Vector2(
      (k['ArrowRight'] ? 1 : 0) - (k['ArrowLeft'] ? 1 : 0),
      (k['ArrowDown'] ? 1 : 0) - (k['ArrowUp'] ? 1 : 0)
    )
    if (blueAccel.length() > 0) blueAccel.normalize().multiplyScalar(PLAYER_SPEED * blueSpeedMult)
    blueVel.current.add(blueAccel.multiplyScalar(dt))
    blueVel.current.multiplyScalar(blueCharging ? 0.8 : PLAYER_FRICTION)

    red.position.x += redVel.current.x * dt
    red.position.z += redVel.current.y * dt
    blue.position.x += blueVel.current.x * dt
    blue.position.z += blueVel.current.y * dt

    // Clamp players (allow entering goal area through the gap)
    const pHalfW = FIELD_W / 2 - PLAYER_R
    const pHalfH = FIELD_H / 2 - PLAYER_R
    const pGoalMaxX = FIELD_W / 2 + GOAL_DEPTH - PLAYER_R

    function clampPlayer(p, vel) {
      const px = p.position.x
      const pz = p.position.z
      const postZ = halfGoal - PLAYER_R
      const insideGoalX = Math.abs(px) > pHalfW

      // Top/bottom walls always apply
      p.position.z = THREE.MathUtils.clamp(p.position.z, -pHalfH, pHalfH)

      if (insideGoalX) {
        // Inside goal area — clamp to back wall and goal posts
        p.position.x = THREE.MathUtils.clamp(p.position.x, -pGoalMaxX, pGoalMaxX)
        p.position.z = THREE.MathUtils.clamp(p.position.z, -postZ, postZ)
      } else {
        // On the field — check if trying to cross the side wall
        const inGoalGap = Math.abs(pz) < postZ
        if (inGoalGap) {
          // In the gap — allow entering goal, clamp to back wall
          p.position.x = THREE.MathUtils.clamp(p.position.x, -pGoalMaxX, pGoalMaxX)
        } else {
          // Not in gap — solid side wall
          p.position.x = THREE.MathUtils.clamp(p.position.x, -pHalfW, pHalfW)
        }
      }

      // Goal post collision (round posts at ±postZ on each side wall)
      for (const side of [-1, 1]) {
        const wallX = side * (FIELD_W / 2)
        for (const postSide of [-1, 1]) {
          const postPosZ = postSide * halfGoal
          const dpx = p.position.x - wallX
          const dpz = p.position.z - postPosZ
          const postDist = Math.sqrt(dpx * dpx + dpz * dpz)
          const minPostDist = PLAYER_R + 0.2
          if (postDist < minPostDist && postDist > 0) {
            const pnx = dpx / postDist
            const pnz = dpz / postDist
            p.position.x = wallX + pnx * minPostDist
            p.position.z = postPosZ + pnz * minPostDist
          }
        }
      }
    }
    clampPlayer(red, redVel.current)
    clampPlayer(blue, blueVel.current)

    // ── Kickoff restriction ──
    // The team that scored must stay on their own half and outside center circle
    // The team with kickoff can go anywhere
    if (kickoffTeam.current) {
      // Which player is restricted (the one who scored, NOT the kickoff team)
      const restrictedIsRed = kickoffTeam.current === 'blue' // blue has kickoff = red scored = red restricted
      const restricted = restrictedIsRed ? red : blue
      const restrictedVel = restrictedIsRed ? redVel.current : blueVel.current

      // Keep restricted player on their own half
      if (restrictedIsRed) {
        // Red defends left, so red must stay on left half (x < 0)
        if (restricted.position.x > -PLAYER_R) {
          restricted.position.x = -PLAYER_R
          if (restrictedVel.x > 0) restrictedVel.x = 0
        }
      } else {
        // Blue defends right, so blue must stay on right half (x > 0)
        if (restricted.position.x < PLAYER_R) {
          restricted.position.x = PLAYER_R
          if (restrictedVel.x < 0) restrictedVel.x = 0
        }
      }

      // Also keep restricted player out of center circle
      const dx = restricted.position.x
      const dz = restricted.position.z
      const distFromCenter = Math.sqrt(dx * dx + dz * dz)
      if (distFromCenter < CENTER_R + PLAYER_R) {
        const pushDist = CENTER_R + PLAYER_R
        const nx = dx / (distFromCenter || 1)
        const nz = dz / (distFromCenter || 1)
        restricted.position.x = nx * pushDist
        restricted.position.z = nz * pushDist
      }

      // Release restriction once ball moves (kicked)
      if (ballVel.current.length() > 2) {
        kickoffTeam.current = null
      }
    }

    // Face direction
    if (redVel.current.length() > 0.5) {
      red.rotation.y = Math.atan2(-redVel.current.x, -redVel.current.y)
    }
    if (blueVel.current.length() > 0.5) {
      blue.rotation.y = Math.atan2(-blueVel.current.x, -blueVel.current.y)
    }

    // ── Ball physics ──
    ballVel.current.multiplyScalar(BALL_FRICTION)
    ball.position.x += ballVel.current.x * dt
    ball.position.z += ballVel.current.y * dt

    // Ball rotation
    const speed = ballVel.current.length()
    if (speed > 0.1) {
      const axis = new THREE.Vector3(-ballVel.current.y, 0, ballVel.current.x).normalize()
      ball.rotateOnWorldAxis(axis, (speed * dt) / BALL_R)
    }

    // Shadow follows ball
    if (shadow) {
      shadow.position.x = ball.position.x
      shadow.position.z = ball.position.z
    }

    // ── Ball-wall collisions ──
    const bHalfW = FIELD_W / 2 - BALL_R
    const bHalfH = FIELD_H / 2 - BALL_R
    const inGoalGapZ = Math.abs(ball.position.z) < halfGoal

    let hitX = false, hitZ = false

    // Top/bottom (solid)
    if (ball.position.z < -bHalfH) { ball.position.z = -bHalfH; ballVel.current.y *= -BALL_WALL_BOUNCE; hitZ = true }
    if (ball.position.z > bHalfH) { ball.position.z = bHalfH; ballVel.current.y *= -BALL_WALL_BOUNCE; hitZ = true }

    // Left/right (gap for goals)
    if (!inGoalGapZ) {
      if (ball.position.x < -bHalfW) { ball.position.x = -bHalfW; ballVel.current.x *= -BALL_WALL_BOUNCE; hitX = true }
      if (ball.position.x > bHalfW) { ball.position.x = bHalfW; ballVel.current.x *= -BALL_WALL_BOUNCE; hitX = true }
    }

    // Corner nudge — if stuck in both walls, push ball inward
    if (hitX && hitZ) {
      const nudge = 0.5
      ball.position.x += ball.position.x > 0 ? -nudge : nudge
      ball.position.z += ball.position.z > 0 ? -nudge : nudge
      ballVel.current.multiplyScalar(0.5)
    }

    // Ball too far past goal
    if (Math.abs(ball.position.x) > FIELD_W / 2 + GOAL_DEPTH + 2) {
      resetPositions()
      return
    }

    // ── Goal detection ──
    const ballSpeed = ballVel.current.length()
    if (ball.position.x < -FIELD_W / 2 && inGoalGapZ) {
      store.getState().scoreGoal('blue')
      cooldownRef.current = 2.5
      goalBallSpeed.current = ballSpeed
      burnTimer.current = 0
      kickoffTeam.current = 'red' // red got scored on, red gets kickoff
      particles?.spawn(ball.position.x, ball.position.z, 0x4488ff, 25)
      const shakeAmt = Math.min(1.5, 0.4 + ballSpeed * 0.02)
      CameraRig.shake?.(shakeAmt)
      if (holeStateRef && lastKickWasPower.current && ballSpeed > 40) {
        holeStateRef.current.left = { active: true, z: ball.position.z }
      }
      return
    }
    if (ball.position.x > FIELD_W / 2 && inGoalGapZ) {
      store.getState().scoreGoal('red')
      cooldownRef.current = 2.5
      goalBallSpeed.current = ballSpeed
      burnTimer.current = 0
      kickoffTeam.current = 'blue' // blue got scored on, blue gets kickoff
      particles?.spawn(ball.position.x, ball.position.z, 0xff4444, 25)
      const shakeAmt = Math.min(1.5, 0.4 + ballSpeed * 0.02)
      CameraRig.shake?.(shakeAmt)
      if (holeStateRef && lastKickWasPower.current && ballSpeed > 40) {
        holeStateRef.current.right = { active: true, z: ball.position.z }
      }
      return
    }

    // ── Player-Ball collisions ──
    function playerBallCollision(player, playerVel) {
      const dx = ball.position.x - player.position.x
      const dz = ball.position.z - player.position.z
      const dist = Math.sqrt(dx * dx + dz * dz)
      const minDist = BALL_R + PLAYER_R
      if (dist < minDist && dist > 0) {
        const nx = dx / dist
        const nz = dz / dist
        ball.position.x += nx * (minDist - dist)
        ball.position.z += nz * (minDist - dist)
        const relVelX = ballVel.current.x - playerVel.x
        const relVelY = ballVel.current.y - playerVel.y
        const relDot = relVelX * nx + relVelY * nz
        if (relDot < 0) {
          ballVel.current.x -= (1 + PLAYER_BALL_BOUNCE) * relDot * nx
          ballVel.current.y -= (1 + PLAYER_BALL_BOUNCE) * relDot * nz
          // Push player back — stronger when ball is faster
          const pushBack = 0.35
          playerVel.x += relDot * nx * pushBack
          playerVel.y += relDot * nz * pushBack
        }
        ballVel.current.x += playerVel.x * 0.3
        ballVel.current.y += playerVel.y * 0.3
        // Only spark on meaningful impacts
        const impactSpeed = Math.abs(relDot)
        if (impactSpeed > 5) {
          particles?.spawn(ball.position.x, ball.position.z, 0xffffff, Math.min(8, Math.floor(impactSpeed / 3)))
        }
      }
    }
    playerBallCollision(red, redVel.current)
    playerBallCollision(blue, blueVel.current)

    // ── Player-Player collision ──
    {
      const dx = blue.position.x - red.position.x
      const dz = blue.position.z - red.position.z
      const dist = Math.sqrt(dx * dx + dz * dz)
      const minDist = PLAYER_R * 2
      if (dist < minDist && dist > 0) {
        const nx = dx / dist
        const nz = dz / dist
        const overlap = minDist - dist
        red.position.x -= nx * overlap / 2
        red.position.z -= nz * overlap / 2
        blue.position.x += nx * overlap / 2
        blue.position.z += nz * overlap / 2
        const relVelX = redVel.current.x - blueVel.current.x
        const relVelY = redVel.current.y - blueVel.current.y
        const relDot = relVelX * nx + relVelY * nz
        redVel.current.x -= relDot * nx * 0.5
        redVel.current.y -= relDot * nz * 0.5
        blueVel.current.x += relDot * nx * 0.5
        blueVel.current.y += relDot * nz * 0.5
      }
    }

    // ── Kick / Power Shot ──
    // Quick tap (< grace) = normal kick on release
    // Hold past grace = power shot on release, force scales with charge
    // Charge auto-fires at max
    function tryKick(player, playerVel, chargeRef, keyHeld) {
      const charge = chargeRef.current
      const shouldFire = (charge > 0 && !keyHeld) || charge >= POWER_CHARGE_TIME

      if (shouldFire) {
        const dx = ball.position.x - player.position.x
        const dz = ball.position.z - player.position.z
        const dist = Math.sqrt(dx * dx + dz * dz)
        if (dist < PLAYER_R + BALL_R + 2.0) {
          const nx = dx / dist
          const nz = dz / dist
          const chargePct = Math.min(charge, POWER_CHARGE_TIME) / POWER_CHARGE_TIME
          // Quick taps (below grace) fire at normal 1x force
          const isPowerShot = charge > CHARGE_GRACE
          const mult = isPowerShot ? 1 + chargePct * (POWER_KICK_MULT - 1) : 1
          const force = KICK_FORCE * mult
          ballVel.current.x += nx * force + playerVel.x * 0.5
          ballVel.current.y += nz * force + playerVel.y * 0.5

          lastKickWasPower.current = isPowerShot
          if (isPowerShot && chargePct > 0.5) {
            particles?.spawn(ball.position.x, ball.position.z, 0xff8800, 20)
            CameraRig.shake?.(chargePct * 0.4)
          } else {
            particles?.spawn(ball.position.x, ball.position.z, 0xffff00, 10)
          }
        }
        chargeRef.current = 0
      }
    }
    tryKick(red, redVel.current, redCharge, redHolding)
    tryKick(blue, blueVel.current, blueCharge, blueHolding)

    // Expose power state for HUD
    if (powerStateRef) {
      powerStateRef.current = {
        red: redCharge.current / POWER_CHARGE_TIME,
        blue: blueCharge.current / POWER_CHARGE_TIME,
      }
    }

    // ── Shift: tap = dash, hold = boost ──
    const SHIFT_HOLD_THRESHOLD = 0.2 // seconds: tap vs hold
    redDashCD.current = Math.max(0, redDashCD.current - dt)
    blueDashCD.current = Math.max(0, blueDashCD.current - dt)

    // Track how long shift is held
    function handleShift(keyCode, shiftHeld, dashCD, boostMeter, boosting, vel, player, teamColor) {
      if (k[keyCode]) {
        shiftHeld.current += dt
        // Hold past threshold + has meter = boost
        if (shiftHeld.current >= SHIFT_HOLD_THRESHOLD && boostMeter.current > 0) {
          if (!boosting.current) {
            particles?.spawn(player.position.x, player.position.z, 0xffcc00, 12)
          }
          boosting.current = true
        }
      } else {
        if (shiftHeld.current > 0 && shiftHeld.current < SHIFT_HOLD_THRESHOLD && dashCD.current <= 0) {
          // Quick tap = dash
          const len = vel.current.length()
          if (len > 0.3) {
            const nx = vel.current.x / len
            const ny = vel.current.y / len
            vel.current.x += nx * DASH_FORCE
            vel.current.y += ny * DASH_FORCE
            dashCD.current = DASH_COOLDOWN
            particles?.spawn(player.position.x, player.position.z, teamColor, 12)
          }
        }
        // Release = stop boosting
        boosting.current = false
        shiftHeld.current = 0
      }
    }
    handleShift('ShiftLeft', redShiftHeld, redDashCD, redBoostMeter, redBoosting, redVel, red, 0xff3333)
    handleShift('ShiftRight', blueShiftHeld, blueDashCD, blueBoostMeter, blueBoosting, blueVel, blue, 0x3366ff)

    // Expose dash cooldowns for HUD
    if (dashStateRef) {
      dashStateRef.current = {
        red: redDashCD.current / DASH_COOLDOWN,
        blue: blueDashCD.current / DASH_COOLDOWN,
      }
    }

    // ── Boost pad pickup (stores charge) ──
    for (let i = 0; i < BOOST_PADS.length; i++) {
      if (padCooldowns.current[i] > 0) {
        padCooldowns.current[i] = Math.max(0, padCooldowns.current[i] - dt)
        continue
      }
      const pad = BOOST_PADS[i]
      const rdx = red.position.x - pad.x
      const rdz = red.position.z - pad.z
      if (Math.sqrt(rdx * rdx + rdz * rdz) < BOOST_PICKUP_R) {
        redBoostMeter.current = Math.min(BOOST_MAX, redBoostMeter.current + BOOST_PER_PAD)
        padCooldowns.current[i] = BOOST_RESPAWN
        particles?.spawn(pad.x, pad.z, 0xffcc00, 10)
        continue
      }
      const bdx = blue.position.x - pad.x
      const bdz = blue.position.z - pad.z
      if (Math.sqrt(bdx * bdx + bdz * bdz) < BOOST_PICKUP_R) {
        blueBoostMeter.current = Math.min(BOOST_MAX, blueBoostMeter.current + BOOST_PER_PAD)
        padCooldowns.current[i] = BOOST_RESPAWN
        particles?.spawn(pad.x, pad.z, 0xffcc00, 10)
        continue
      }
    }

    // Expose boost state for pad visuals + HUD
    if (boostStateRef) {
      boostStateRef.current = {
        pads: padCooldowns.current.map((cd) => ({ active: cd <= 0, cooldown: cd })),
        redMeter: redBoostMeter.current / BOOST_MAX,
        blueMeter: blueBoostMeter.current / BOOST_MAX,
        redBoosting: redBoosting.current,
        blueBoosting: blueBoosting.current,
        redRamp: redBoostRamp.current,
        blueRamp: blueBoostRamp.current,
      }
    }

    // Reset ball
    if (k['KeyR']) {
      resetPositions()
      k['KeyR'] = false
    }

    // ── HOST: broadcast state to client ──
    if (isOnline && isHost) {
      const st = store.getState()
      network.sendState?.({
        bx: ball.position.x, bz: ball.position.z,
        brx: ball.rotation.x, bry: ball.rotation.y, brz: ball.rotation.z,
        rx: red.position.x, rz: red.position.z, rry: red.rotation.y,
        blx: blue.position.x, blz: blue.position.z, blry: blue.rotation.y,
        scoreRed: st.scoreRed, scoreBlue: st.scoreBlue,
        elapsed: elapsedRef.current,
        goalTeam: st.goalTeam,
      })
    }
  })

  return null
}
