import { useMemo } from 'react'
import type { CSSProperties } from 'react'
import type { EnergyDatum, SourceKey } from '../data/generator'
import { SOURCE_KEYS } from '../data/generator'

interface EnergyBreakdownProps {
  latest: EnergyDatum
  history: EnergyDatum[]
}

const SOURCE_META: Record<SourceKey, { label: string; accent: string; description: string }> = {
  solar: {
    label: 'Solar',
    accent: '#facc15',
    description: 'Desert arrays bathing the grid in daylight',
  },
  wind: {
    label: 'Wind',
    accent: '#22d3ee',
    description: 'Jetstream gusts weaving through offshore farms',
  },
  hydro: {
    label: 'Hydro',
    accent: '#60a5fa',
    description: 'Glacial reservoirs pulsing blue cadence',
  },
  battery: {
    label: 'Storage',
    accent: '#f472b6',
    description: 'Lithium clusters balancing twilight demand',
  },
  fossil: {
    label: 'Thermal',
    accent: '#94a3b8',
    description: 'Legacy turbines filling resilience gaps',
  },
}

const formatPercentDelta = (value: number) => {
  if (!Number.isFinite(value) || Math.abs(value) < 0.005) return 'steady'
  const direction = value >= 0 ? '↑' : '↓'
  return `${direction} ${(Math.abs(value) * 100).toFixed(1)}%`
}

export const EnergyBreakdown = ({ latest, history }: EnergyBreakdownProps) => {
  const total = latest.solar + latest.wind + latest.hydro + latest.battery + latest.fossil

  const series = useMemo(
    () =>
      SOURCE_KEYS.map((key) => {
        const lookback = history.slice(-12)
        const baseline = history.slice(-24, -12)

        const recentAvg = lookback.length
          ? lookback.reduce((acc, datum) => acc + datum[key], 0) / lookback.length
          : latest[key]
        const baselineAvg = baseline.length
          ? baseline.reduce((acc, datum) => acc + datum[key], 0) / baseline.length
          : recentAvg

        const share = total === 0 ? 0 : latest[key] / total
        const change = baselineAvg === 0 ? 0 : (recentAvg - baselineAvg) / baselineAvg

        return {
          key,
          value: latest[key],
          share,
          change,
        }
      }),
    [history, latest, total],
  )

  return (
    <div className="panel-card breakdown-card">
      <div className="card-top">
        <div>
          <p className="eyebrow">Source dynamics</p>
          <h3>Generation composition</h3>
        </div>
        <p className="card-caption">Trailing 24 virtual hours · smoothed with simulated telemetry</p>
      </div>
      <div className="breakdown-grid">
        {series.map(({ key, value, share, change }) => (
          <div key={key} className="breakdown-tile" style={{ '--accent': SOURCE_META[key].accent } as CSSProperties}>
            <div className="tile-head">
              <span className="tile-label">{SOURCE_META[key].label}</span>
              <span className={`tile-delta ${change >= 0 ? 'up' : 'down'}`}>{formatPercentDelta(change)}</span>
            </div>
            <div className="tile-value">{value.toFixed(1)} GW</div>
            <div className="tile-share">
              <div className="tile-bar">
                <span style={{ width: `${Math.max(0, Math.min(share, 1)) * 100}%` }} />
              </div>
              <span className="tile-share-text">{Math.round(share * 100)}% share</span>
            </div>
            <p className="tile-description">{SOURCE_META[key].description}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

export default EnergyBreakdown
