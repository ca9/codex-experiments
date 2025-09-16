import { useMemo } from 'react'

interface LiveGaugeProps {
  demand: number
  capacity: number
  renewables: number
  price: number
  co2Intensity: number
}

export const LiveGauge = ({ demand, capacity, renewables, price, co2Intensity }: LiveGaugeProps) => {
  const radius = 110
  const circumference = 2 * Math.PI * radius
  const progress = demand / capacity
  const safeProgress = Math.min(Math.max(progress, 0), 1.1)
  const dashOffset = circumference * (1 - Math.min(safeProgress, 1))

  const gaugeGradientId = useMemo(() => `gauge-${Math.random().toString(36).slice(2, 9)}`, [])

  const renewablePercent = Math.round(renewables * 100)
  const priceChangeBadge = price > 110 ? 'elevated' : price < 70 ? 'suppressed' : 'steady'
  const co2Quality = co2Intensity < 220 ? 'clean' : co2Intensity > 360 ? 'dense' : 'moderate'

  return (
    <div className="panel-card gauge-card">
      <div className="card-top">
        <div>
          <p className="eyebrow">Realtime load</p>
          <h3>Grid balance</h3>
        </div>
        <span className="status-pill">simulated stream</span>
      </div>
      <div className="gauge-shell">
        <svg viewBox="0 0 260 260" className="gauge-svg">
          <defs>
            <linearGradient id={gaugeGradientId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="50%" stopColor="#22d3ee" />
              <stop offset="100%" stopColor="#f472b6" />
            </linearGradient>
          </defs>
          <circle cx="130" cy="130" r={radius} className="gauge-track" />
          <circle
            cx="130"
            cy="130"
            r={radius}
            className="gauge-progress"
            style={{ strokeDasharray: circumference, strokeDashoffset: dashOffset }}
            stroke={`url(#${gaugeGradientId})`}
          />
          <circle cx="130" cy="130" r={radius - 12} className="gauge-inner" />
        </svg>
        <div className="gauge-center">
          <span className="gauge-value">{demand.toFixed(1)}</span>
          <span className="gauge-unit">GW on grid</span>
          <span className="gauge-sub">{Math.round(progress * 100)}% of {capacity} GW</span>
        </div>
      </div>
      <div className="gauge-grid">
        <div className="metric">
          <div className="metric-title">Renewable share</div>
          <div className="metric-main">
            <span className="metric-value">{renewablePercent}%</span>
            <span className="metric-caption">{renewables >= 0.5 ? 'abundant' : 'relying on thermal'}</span>
          </div>
          <div className="metric-bar">
            <span style={{ width: `${Math.min(Math.max(renewables, 0), 1) * 100}%` }} />
          </div>
        </div>
        <div className="metric">
          <div className="metric-title">Market price</div>
          <div className="metric-main">
            <span className="metric-value">${price.toFixed(1)}</span>
            <span className={`metric-badge ${priceChangeBadge}`}>{priceChangeBadge}</span>
          </div>
          <p className="metric-caption">USD per MWh</p>
        </div>
        <div className="metric">
          <div className="metric-title">Carbon intensity</div>
          <div className="metric-main">
            <span className="metric-value">{co2Intensity.toFixed(0)}</span>
            <span className={`metric-badge ${co2Quality}`}>{co2Quality}</span>
          </div>
          <p className="metric-caption">gCO₂ per kWh</p>
        </div>
      </div>
    </div>
  )
}

export default LiveGauge
