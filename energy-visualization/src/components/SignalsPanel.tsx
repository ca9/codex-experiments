import { useEffect, useMemo, useRef } from 'react'
import * as d3 from 'd3'
import type { EnergyDatum } from '../data/generator'

interface SignalsPanelProps {
  data: EnergyDatum[]
}

const width = 520
const height = 260
const margin = { top: 28, right: 68, bottom: 44, left: 64 }

const formatDelta = (value: number) => {
  if (!Number.isFinite(value) || Math.abs(value) < 0.05) return '— steady'
  const formatted = Math.abs(value).toFixed(1)
  return `${value > 0 ? '▲' : '▼'} ${formatted}`
}

export const SignalsPanel = ({ data }: SignalsPanelProps) => {
  const svgRef = useRef<SVGSVGElement | null>(null)
  const gradientId = useMemo(() => `signals-gradient-${Math.random().toString(36).slice(2, 8)}`, [])

  useEffect(() => {
    if (!svgRef.current || data.length === 0) return

    const svg = d3.select(svgRef.current)
    const timeExtent = d3.extent(data, (d: EnergyDatum) => d.timestamp) as [Date, Date]

    const priceExtent = d3.extent(data, (d: EnergyDatum) => d.price) as [number, number]
    const co2Extent = d3.extent(data, (d: EnergyDatum) => d.co2Intensity) as [number, number]

    const xScale = d3.scaleTime().domain(timeExtent).range([margin.left, width - margin.right])
    const priceScale = d3
      .scaleLinear()
      .domain([priceExtent[0] * 0.9, priceExtent[1] * 1.05])
      .range([height - margin.bottom, margin.top])

    const carbonScale = d3
      .scaleLinear()
      .domain([co2Extent[0] * 0.88, co2Extent[1] * 1.08])
      .range([height - margin.bottom, margin.top])

    const area = d3
      .area<EnergyDatum>()
      .curve(d3.curveCatmullRom.alpha(0.7))
      .x((d) => xScale(d.timestamp))
      .y0(height - margin.bottom)
      .y1((d) => priceScale(d.price))

    const line = d3
      .line<EnergyDatum>()
      .curve(d3.curveCatmullRom.alpha(0.8))
      .x((d) => xScale(d.timestamp))
      .y((d) => carbonScale(d.co2Intensity))

    svg.select<SVGPathElement>('.price-area').datum(data).transition().duration(900).ease(d3.easeCubicOut).attr('d', area)

    svg.select<SVGPathElement>('.carbon-line').datum(data).transition().duration(900).ease(d3.easeCubicOut).attr('d', line)

    const latest = data[data.length - 1]
    svg
      .select<SVGCircleElement>('.carbon-dot')
      .datum(latest)
      .transition()
      .duration(600)
      .attr('cx', xScale(latest.timestamp))
      .attr('cy', carbonScale(latest.co2Intensity))

    const xAxis = d3
      .axisBottom<Date>(xScale)
      .ticks(6)
      .tickFormat(d3.timeFormat('%-I %p') as (date: Date) => string)

    svg
      .select<SVGGElement>('.signals-x')
      .attr('transform', `translate(0, ${height - margin.bottom})`)
      .transition()
      .duration(400)
      .call(xAxis as any)

    const priceAxis = d3
      .axisLeft<number>(priceScale)
      .ticks(5)
      .tickFormat((value: number) => `$${value.toFixed(0)}`)

    svg
      .select<SVGGElement>('.price-axis')
      .attr('transform', `translate(${margin.left}, 0)`)
      .transition()
      .duration(400)
      .call(priceAxis as any)

    const carbonAxis = d3
      .axisRight<number>(carbonScale)
      .ticks(5)
      .tickFormat((value: number) => `${value.toFixed(0)} g`)

    svg
      .select<SVGGElement>('.carbon-axis')
      .attr('transform', `translate(${width - margin.right}, 0)`)
      .transition()
      .duration(400)
      .call(carbonAxis as any)

    svg
      .selectAll<SVGTextElement, unknown>('.signals-x text, .price-axis text, .carbon-axis text')
      .attr('fill', '#cbd5f5')
      .attr('font-size', 11)

    svg
      .selectAll<SVGPathElement | SVGLineElement, unknown>('.signals-x path, .signals-x line, .price-axis path, .price-axis line, .carbon-axis path, .carbon-axis line')
      .attr('stroke', 'rgba(148, 163, 244, 0.25)')
      .attr('stroke-width', 1)
  }, [data, gradientId])

  const latest = data[data.length - 1]
  const previous = data[data.length - 2]
  const priceDelta = previous ? latest.price - previous.price : 0
  const carbonDelta = previous ? latest.co2Intensity - previous.co2Intensity : 0

  return (
    <div className="panel-card signals-card">
      <div className="card-top">
        <div>
          <p className="eyebrow">Grid signals</p>
          <h3>Market & emissions pulse</h3>
        </div>
        <div className="signal-tags">
          <span className="tag">price-sensitive</span>
          <span className="tag">clean energy lens</span>
        </div>
      </div>
      <div className="signals-summary">
        <div>
          <span className="summary-title">Spot price</span>
          <span className="summary-value">${latest.price.toFixed(1)}</span>
          <span className={`summary-delta ${priceDelta >= 0 ? 'up' : 'down'}`}>
            {formatDelta(priceDelta)}
            <span className="summary-unit"> $/MWh</span>
          </span>
        </div>
        <div>
          <span className="summary-title">Carbon intensity</span>
          <span className="summary-value">{latest.co2Intensity.toFixed(0)} gCO₂/kWh</span>
          <span className={`summary-delta ${carbonDelta >= 0 ? 'up' : 'down'}`}>
            {formatDelta(carbonDelta)}
            <span className="summary-unit"> g</span>
          </span>
        </div>
      </div>
      <svg ref={svgRef} viewBox={`0 0 ${width} ${height}`} className="signals-chart">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.7} />
            <stop offset="100%" stopColor="#0f172a" stopOpacity={0} />
          </linearGradient>
        </defs>
        <path className="price-area" fill={`url(#${gradientId})`} opacity={0.85} />
        <path className="carbon-line" fill="none" stroke="#f97316" strokeWidth={3} strokeLinecap="round" />
        <circle className="carbon-dot" r={6} fill="#f97316" stroke="#0f172a" strokeWidth={2} />
        <g className="signals-x axis" />
        <g className="price-axis axis" />
        <g className="carbon-axis axis" />
      </svg>
    </div>
  )
}

export default SignalsPanel
