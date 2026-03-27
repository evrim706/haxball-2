import { create } from 'zustand'

export const FIELD_W = 60
export const FIELD_H = 36
export const GOAL_W = 10
export const GOAL_DEPTH = 3
export const WALL_HEIGHT = 1.2
export const GOAL_HEIGHT = 2.5
export const BALL_R = 0.8
export const PLAYER_R = 1.2
export const PLAYER_SPEED = 75
export const KICK_FORCE = 45
export const BALL_FRICTION = 0.985
export const PLAYER_FRICTION = 0.9
export const DASH_FORCE = 35
export const DASH_COOLDOWN = 3 // seconds
export const POWER_CHARGE_TIME = 1.0 // seconds to fully charge
export const POWER_KICK_MULT = 3.0 // multiplier on kick force at full charge
export const POWER_SLOW = 0.15 // speed multiplier while charging

// Boost pads
export const BOOST_SPEED_MULT = 1.7
export const BOOST_MAX = 3.0 // max boost meter (seconds)
export const BOOST_PER_PAD = 1.0 // each pad adds 1 second of boost
export const BOOST_RESPAWN = 8.0 // seconds to respawn pad
export const BOOST_PICKUP_R = 2.0
export const BOOST_PADS = [
  // Red half
  { x: -18, z: -10 },
  { x: -18, z: 10 },
  // Blue half
  { x: 18, z: -10 },
  { x: 18, z: 10 },
  // Center sides
  { x: 0, z: -14 },
  { x: 0, z: 14 },
]
export const BALL_WALL_BOUNCE = 0.75
export const PLAYER_BALL_BOUNCE = 0.6
export const MAX_SCORE = 5
export const GAME_TIME = 180

export const useGameStore = create((set) => ({
  gameStarted: false,
  gameOver: false,
  scoreRed: 0,
  scoreBlue: 0,
  elapsed: 0,
  goalCooldown: 0,
  goalTeam: null,
  winner: null,

  startGame: () => set({ gameStarted: true, gameOver: false, scoreRed: 0, scoreBlue: 0, elapsed: 0, goalCooldown: 0, goalTeam: null, winner: null }),
  scoreGoal: (team) => set((s) => {
    const newRed = team === 'red' ? s.scoreRed + 1 : s.scoreRed
    const newBlue = team === 'blue' ? s.scoreBlue + 1 : s.scoreBlue
    const won = newRed >= MAX_SCORE ? 'red' : newBlue >= MAX_SCORE ? 'blue' : null
    return {
      scoreRed: newRed,
      scoreBlue: newBlue,
      goalCooldown: 2,
      goalTeam: team,
      gameOver: !!won,
      winner: won,
    }
  }),
  setElapsed: (t) => set({ elapsed: t }),
  setGoalCooldown: (v) => set({ goalCooldown: v }),
  clearGoalTeam: () => set({ goalTeam: null }),
  setWinner: (w) => set({ winner: w, gameOver: true }),
}))
