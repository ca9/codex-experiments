# Horizon Grid Observatory

A luminous, Google X Tapestry–inspired dashboard that streams simulated hourly grid data to spotlight the interplay of solar, wind, hydro, storage, and thermal assets. The interface layers animated D3 charts with glassmorphism styling to evoke a futuristic control room.

## Features

- **Realtime stacked tapestry** — a D3 stacked area chart animates every virtual hour, revealing the evolving generation mix.
- **Glowing load gauge** — circular gauge with adaptive gradients shows demand versus capacity while tracking renewable share, market price, and carbon intensity.
- **Market & emissions pulse** — dual-axis chart overlays wholesale price area with a live carbon intensity trace.
- **Narrative breakdown tiles** — responsive cards summarise each energy source with trends and poetic microcopy.

## Running locally

```bash
npm install
npm run dev
```

The dashboard uses dummy data generated on the fly; every second represents the next “hour” in the simulated grid timeline.

## Production build

```bash
npm run build
```

Then preview the optimised bundle with:

```bash
npm run preview
```

## Tech stack

- [React 19](https://react.dev)
- [Vite](https://vite.dev)
- [D3](https://d3js.org) for charting
- [@fontsource-variable/inter](https://fontsource.org/fonts/inter) for typography
