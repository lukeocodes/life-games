import type { LonLat } from '../seeds/types.ts'

/** The first day of the first year in the game */
const BEGAN = Date.UTC(2026, 0, 1)

export type Moment = {
  /** From 1 to 365 */
  day: number
  /** By the sun, so noon is when it's highest */
  hour: number
}

/** The game's date and time at a place. Everyone shares it, plus any hours they've waited. */
export function momentAt(
  now: number,
  waited: number,
  minutesPerDay: number,
  [lon]: LonLat,
): Moment {
  const days = (now - BEGAN) / (minutesPerDay * 60_000) + waited / 24 + lon / 360
  const whole = Math.floor(days)
  return { day: (((whole % 365) + 365) % 365) + 1, hour: (days - whole) * 24 }
}

export type Light = {
  /** How high the sun is, in degrees. Below 0 it has set */
  height: number
  /** How far a shadow leans, for something 1 unit tall. Down the screen is south */
  lean: [number, number]
  /** How dark shadows are, from 0 to 1 */
  dark: number
}

const RAD = Math.PI / 180
const ease = (t: number) => {
  const u = Math.max(0, Math.min(1, t))
  return u * u * (3 - 2 * u)
}

/** Where the light comes from. At night it's the moon, which sits opposite the sun. */
export function lightAt({ day, hour }: Moment, latitude: number): Light {
  const tilt = -23.44 * RAD * Math.cos((2 * Math.PI * (day + 10)) / 365)
  const turn = (hour - 12) * 15 * RAD
  const lat = latitude * RAD
  const up = Math.sin(lat) * Math.sin(tilt) + Math.cos(lat) * Math.cos(tilt) * Math.cos(turn)
  const east = -Math.cos(tilt) * Math.sin(turn)
  const north = Math.cos(lat) * Math.sin(tilt) - Math.sin(lat) * Math.cos(tilt) * Math.cos(turn)
  const height = Math.asin(up) / RAD
  const moon = height < -6
  const sign = moon ? -1 : 1
  const reach = Math.max(0.27, Math.abs(up))
  return {
    height,
    // We look down at an angle, so shadows north and south look shorter
    lean: [(-sign * east) / reach, (0.55 * sign * north) / reach],
    // The sun's shadows fade right out before the moon's fade in
    dark: moon ? 0.2 * ease((-8 - height) / 17) : 0.42 * ease(height / 12),
  }
}

/** The hours until the sun next crosses the horizon, going up or down. */
export function hoursUntil(what: 'dawn' | 'dusk', from: Moment, latitude: number): number {
  const heightIn = (hours: number) => {
    const hour = from.hour + hours
    const day = from.day + Math.floor(hour / 24)
    return lightAt({ day, hour: hour % 24 }, latitude).height
  }
  const sign = what === 'dawn' ? 1 : -1
  for (let hours = 0.5; hours <= 24; hours += 0.25)
    if (sign * heightIn(hours - 0.25) < 0 && sign * heightIn(hours) >= 0) return hours
  // In a polar summer or winter it never happens, so wait a day
  return 24
}
