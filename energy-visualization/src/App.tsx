import { useEffect, useMemo, useState } from 'react'
import './App.css'
import { GRID_CAPACITY, computeEnergyTotals, nextDatum, seedData } from './data/generator'
import type { EnergyDatum } from './data/generator'
import { StackedAreaChart } from './components/StackedAreaChart'
import { LiveGauge } from './components/LiveGauge'
import { SignalsPanel } from './components/SignalsPanel'
import { EnergyBreakdown } from './components/EnergyBreakdown'

const HISTORY_POINTS = 48

const formatHour = (date: Date) =>
  date.toLocaleTimeString([], {
    hour: 'numeric',
  })

function App() {
  const [history, setHistory] = useState<EnergyDatum[]>(() => seedData(HISTORY_POINTS))

  useEffect(() => {
    const interval = window.setInterval(() => {
      setHistory((previous) => {
        const next = nextDatum(previous[previous.length - 1])
        return [...previous.slice(-HISTORY_POINTS + 1), next]
      })
    }, 1300)

    return () => window.clearInterval(interval)
  }, [])

  const latest = history[history.length - 1]
  const totals = computeEnergyTotals(latest)

  const averageDemand = useMemo(
    () => history.reduce((acc, datum) => acc + datum.demand, 0) / history.length,
    [history],
  )

  const renewableTrend = useMemo(() => {
    const recent = history.slice(-12)
    const earlier = history.slice(-24, -12)
    const recentAvg = recent.length
      ? recent.reduce((acc, datum) => acc + computeEnergyTotals(datum).renewableShare, 0) / recent.length
      : totals.renewableShare
    const earlierAvg = earlier.length
      ? earlier.reduce((acc, datum) => acc + computeEnergyTotals(datum).renewableShare, 0) / earlier.length
      : recentAvg
    return ((recentAvg - earlierAvg) * 100).toFixed(1)
  }, [history, totals.renewableShare])

  return (
    <div className="app-shell">
      <div className="ambient">
        <div className="orb orb-one" />
        <div className="orb orb-two" />
        <div className="orb orb-three" />
      </div>
      <header className="hero">
        <div className="hero-text">
          <span className="eyebrow hero-eyebrow">Google X tapestry inspired telemetry</span>
          <h1>Horizon Grid Observatory</h1>
          <p>
            A luminous stream of simulated hourly data reveals how solar surges, wind pulses, and storage
            choreography keep the grid balanced in real time.
          </p>
        </div>
        <div className="hero-stats">
          <div className="stat">
            <span className="stat-label">24h demand average</span>
            <span className="stat-value">{averageDemand.toFixed(1)} GW</span>
            <span className="stat-hint">virtual hours ending {formatHour(latest.timestamp)}</span>
          </div>
          <div className="stat">
            <span className="stat-label">Renewable share now</span>
            <span className="stat-value">{Math.round(totals.renewableShare * 100)}%</span>
            <span className="stat-hint">trend {Number(renewableTrend) >= 0 ? '+' : ''}{renewableTrend}% vs prior 12 h</span>
          </div>
          <div className="stat">
            <span className="stat-label">Market reference</span>
            <span className="stat-value">${latest.price.toFixed(1)} / MWh</span>
            <span className="stat-hint">carbon {latest.co2Intensity.toFixed(0)} gCO₂/kWh</span>
          </div>
        </div>
      </header>
      <main className="dashboard">
        <section className="panel primary">
          <StackedAreaChart data={history} />
        </section>
        <section className="panel side">
          <LiveGauge
            demand={latest.demand}
            capacity={GRID_CAPACITY}
            renewables={totals.renewableShare}
            price={latest.price}
            co2Intensity={latest.co2Intensity}
          />
          <SignalsPanel data={history} />
        </section>
        <section className="panel full">
          <EnergyBreakdown latest={latest} history={history} />
        </section>
      </main>
    </div>
  )
}

export default App
