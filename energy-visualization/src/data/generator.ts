export const SOURCE_KEYS = ['solar', 'wind', 'hydro', 'battery', 'fossil'] as const
export type SourceKey = (typeof SOURCE_KEYS)[number]

export interface EnergyDatum {
  timestamp: Date
  demand: number
  solar: number
  wind: number
  hydro: number
  battery: number
  fossil: number
  price: number
  co2Intensity: number
}

export const GRID_CAPACITY = 84

const HOUR_IN_MS = 60 * 60 * 1000

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const lerp = (start: number, end: number, factor: number) => start + (end - start) * factor
const randomBetween = (min: number, max: number) => min + Math.random() * (max - min)

const createDatum = (timestamp: Date, previous?: EnergyDatum): EnergyDatum => {
  const hour = timestamp.getHours()
  const dayPhase = hour / 24

  const baseDemand = 52 + 9 * Math.sin(dayPhase * Math.PI * 2 - Math.PI / 3)
  const demandTarget = clamp(
    baseDemand + randomBetween(-2.4, 2.4) + (previous ? (previous.demand - baseDemand) * 0.15 : 0),
    38,
    GRID_CAPACITY - 2,
  )

  const solarPotential = Math.max(0, Math.sin(((hour - 6) / 12) * Math.PI))
  let solar = Math.pow(solarPotential, 1.4) * 22 + randomBetween(-2.4, 1.8)
  solar = clamp(solar, 0, 24)
  if (previous) solar = lerp(previous.solar, solar, 0.45)

  let wind = 11 + 4.5 * Math.sin((dayPhase + 0.35) * Math.PI * 2) + randomBetween(-2.2, 2.6)
  wind = clamp(wind, 4, 22)
  if (previous) wind = lerp(previous.wind, wind, 0.5)

  let hydro = 7.2 + 1.4 * Math.sin((dayPhase + 0.6) * Math.PI * 2) + randomBetween(-0.6, 0.6)
  hydro = clamp(hydro, 5.4, 9.6)
  if (previous) hydro = lerp(previous.hydro, hydro, 0.45)

  let battery = 2.5 * Math.sin((dayPhase + 0.12) * Math.PI * 4) + randomBetween(-1.1, 1.1)
  battery = clamp(previous ? lerp(previous.battery, battery, 0.4) : battery, -3.2, 3.4)

  const renewableSupply = solar + wind + hydro

  let fossil = demandTarget - (renewableSupply + battery)
  fossil = clamp(previous ? lerp(previous.fossil, fossil, 0.4) : fossil, 7, 32)

  let demand = renewableSupply + battery + fossil

  if (demand > GRID_CAPACITY) {
    const excess = demand - GRID_CAPACITY
    fossil = clamp(fossil - excess, 6, 32)
    demand = renewableSupply + battery + fossil
  }

  if (demand < 36) {
    const adjustment = 36 - demand
    fossil = clamp(fossil + adjustment, 6, 32)
    demand = renewableSupply + battery + fossil
  }

  const renewableContribution = renewableSupply + Math.max(battery, 0)
  const renewableShare = clamp(renewableContribution / demand, 0, 1)

  const price = clamp(58 + (1 - renewableShare) * 72 + randomBetween(-4, 4), 38, 165)
  const co2Intensity = clamp(48 + (fossil / demand) * 470 + randomBetween(-12, 12), 68, 520)

  return {
    timestamp,
    demand,
    solar,
    wind,
    hydro,
    battery,
    fossil,
    price,
    co2Intensity,
  }
}

export const seedData = (points: number): EnergyDatum[] => {
  const now = new Date()
  const anchor = new Date(now)
  anchor.setMinutes(0, 0, 0)
  const start = new Date(anchor.getTime() - (points - 1) * HOUR_IN_MS)

  const data: EnergyDatum[] = []
  for (let index = 0; index < points; index += 1) {
    const timestamp = new Date(start.getTime() + index * HOUR_IN_MS)
    const previous = data[data.length - 1]
    data.push(createDatum(timestamp, previous))
  }
  return data
}

export const nextDatum = (previous: EnergyDatum): EnergyDatum => {
  const timestamp = new Date(previous.timestamp.getTime() + HOUR_IN_MS)
  return createDatum(timestamp, previous)
}

export const computeEnergyTotals = (datum: EnergyDatum) => {
  const total = datum.solar + datum.wind + datum.hydro + datum.battery + datum.fossil
  const renewables = datum.solar + datum.wind + datum.hydro + Math.max(datum.battery, 0)
  const storage = datum.battery
  return {
    total,
    renewables,
    storage,
    fossilShare: total === 0 ? 0 : datum.fossil / total,
    renewableShare: total === 0 ? 0 : renewables / total,
  }
}
