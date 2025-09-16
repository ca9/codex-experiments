import { useEffect, useMemo, useRef } from 'react'
import * as d3 from 'd3'
import type { EnergyDatum, SourceKey } from '../data/generator'
import { SOURCE_KEYS } from '../data/generator'

const LABELS: Record<SourceKey, string> = {
  solar: 'Solar',
  wind: 'Wind',
  hydro: 'Hydro',
  battery: 'Storage',
  fossil: 'Thermal',
}

const gradientStops: Record<SourceKey, string[]> = {
  solar: ['#facc15', '#fb923c'],
  wind: ['#22d3ee', '#0ea5e9'],
  hydro: ['#60a5fa', '#6366f1'],
  battery: ['#f472b6', '#a855f7'],
  fossil: ['#cbd5f5', '#64748b'],
}

const margin = { top: 36, right: 36, bottom: 48, left: 68 }
const width = 960
const height = 420

interface StackedAreaChartProps {
  data: EnergyDatum[]
}

export const StackedAreaChart = ({ data }: StackedAreaChartProps) => {
  const svgRef = useRef<SVGSVGElement | null>(null)

  const gradients = useMemo(
    () =>
      SOURCE_KEYS.reduce(
        (acc, key) => ({
          ...acc,
          [key]: `${key}-gradient-${Math.random().toString(36).slice(2, 8)}`,
        }),
        {} as Record<SourceKey, string>,
      ),
    [],
  )

  useEffect(() => {
    if (!svgRef.current || data.length === 0) return

    const svg = d3.select(svgRef.current)
    const stacked = d3
      .stack<EnergyDatum, SourceKey>()
      .keys(SOURCE_KEYS)
      .order(d3.stackOrderNone)
      .offset(d3.stackOffsetNone)(data)

    const xScale = d3
      .scaleTime()
      .domain(d3.extent(data, (d: EnergyDatum) => d.timestamp) as [Date, Date])
      .range([margin.left, width - margin.right])

    const yScale = d3
      .scaleLinear()
      .domain([0, d3.max(stacked[stacked.length - 1], (d: d3.SeriesPoint<EnergyDatum>) => d[1]) ?? 1])
      .nice()
      .range([height - margin.bottom, margin.top])

    const area = d3
      .area<d3.SeriesPoint<EnergyDatum>>()
      .x((d) => xScale(d.data.timestamp))
      .y0((d) => yScale(d[0]))
      .y1((d) => yScale(d[1]))
      .curve(d3.curveCatmullRom.alpha(0.7))

    type LayerSelection = d3.Selection<SVGPathElement, d3.Series<EnergyDatum, SourceKey>, SVGGElement, unknown>

    const layers = svg
      .select<SVGGElement>('.layers')
      .selectAll<SVGPathElement, d3.Series<EnergyDatum, SourceKey>>('path.layer')
      .data(stacked, (d) => d.key)

    const mergedLayers = layers
      .join(
        (
          enter: d3.Selection<d3.EnterElement, d3.Series<EnergyDatum, SourceKey>, SVGGElement, unknown>,
        ) =>
          enter
            .append('path')
            .attr('class', 'layer')
            .attr('fill', (d: d3.Series<EnergyDatum, SourceKey>) => `url(#${gradients[d.key as SourceKey]})`)
            .attr('opacity', 0)
            .attr('d', area)
            .call((path: LayerSelection) =>
              path
                .transition()
                .duration(800)
                .attr('opacity', 0.95),
            ),
        (update: LayerSelection) => update,
      ) as LayerSelection

    mergedLayers
      .transition()
      .duration(1200)
      .ease(d3.easeCubicOut)
      .attr('d', area)

    const topSeries = stacked[stacked.length - 1]
    const demandLine = d3
      .line<d3.SeriesPoint<EnergyDatum>>()
      .x((d) => xScale(d.data.timestamp))
      .y((d) => yScale(d[1]))
      .curve(d3.curveCatmullRom.alpha(0.8))

    svg
      .select<SVGPathElement>('.demand-line')
      .datum(topSeries)
      .transition()
      .duration(1200)
      .ease(d3.easeCubicOut)
      .attr('d', demandLine)

    const xAxis = d3
      .axisBottom<Date>(xScale)
      .ticks(width < 720 ? 6 : 8)
      .tickFormat(d3.timeFormat('%-I %p') as (date: Date) => string)

    svg
      .select<SVGGElement>('.x-axis')
      .attr('transform', `translate(0, ${height - margin.bottom})`)
      .transition()
      .duration(400)
      .call(xAxis as any)

    const yAxis = d3
      .axisLeft<number>(yScale)
      .ticks(6)
      .tickFormat((value) => `${value.toFixed(0)} GW`)

    svg
      .select<SVGGElement>('.y-axis')
      .attr('transform', `translate(${margin.left}, 0)`)
      .transition()
      .duration(400)
      .call(yAxis as any)

    svg.selectAll<SVGTextElement, unknown>('.x-axis text, .y-axis text').attr('fill', '#cbd5f5').attr('font-size', 12)
    svg
      .selectAll<SVGPathElement | SVGLineElement, unknown>('.x-axis path, .x-axis line, .y-axis path, .y-axis line')
      .attr('stroke', 'rgba(148, 163, 244, 0.25)')
      .attr('stroke-width', 1)
  }, [data, gradients])

  const latest = data[data.length - 1]
  const total = latest?.demand ?? 1

  return (
    <div className="chart-wrapper">
      <div className="chart-header">
        <div>
          <p className="eyebrow">Hourly energy mix</p>
          <h2>Streaming tapestry of generation</h2>
        </div>
        <div className="chart-summary">
          <span className="chart-demand">{latest?.demand.toFixed(1)} GW demand</span>
          <span className="chart-subtle">Updated every virtual hour</span>
        </div>
      </div>
      <svg ref={svgRef} viewBox={`0 0 ${width} ${height}`} className="energy-area-chart">
        <defs>
          {SOURCE_KEYS.map((key) => (
            <linearGradient key={key} id={gradients[key]} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={gradientStops[key][0]} stopOpacity={0.95} />
              <stop offset="100%" stopColor={gradientStops[key][1]} stopOpacity={0.65} />
            </linearGradient>
          ))}
          <linearGradient id="line-glow" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e2e8f0" stopOpacity={0.9} />
            <stop offset="100%" stopColor="#94a3b8" stopOpacity={0.2} />
          </linearGradient>
        </defs>
        <g className="layers" />
        <path className="demand-line" fill="none" stroke="url(#line-glow)" strokeWidth={3} opacity={0.9} />
        <g className="x-axis axis" />
        <g className="y-axis axis" />
      </svg>
      <div className="chart-legend">
        {SOURCE_KEYS.map((key) => (
          <div key={key} className="legend-item">
            <span className="legend-swatch" style={{ background: gradientStops[key][0] }} />
            <div>
              <span className="legend-label">{LABELS[key]}</span>
              {latest && (
                <span className="legend-value">
                  {latest[key].toFixed(1)} GW · {(latest[key] / total * 100).toFixed(0)}%
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default StackedAreaChart
