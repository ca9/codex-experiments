(() => {
  const energySources = [
    { key: "solar", label: "Solar", color: "#f6c177" },
    { key: "wind", label: "Wind", color: "#7dd3fc" },
    { key: "hydro", label: "Hydro", color: "#60a5fa" },
    { key: "thermal", label: "Thermal", color: "#f97380" },
    { key: "storage", label: "Storage", color: "#a855f7" }
  ];

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const lerp = (start, end, t) => start + (end - start) * t;

  const formatHour = d3.timeFormat("%H:%M");
  const formatClock = d3.timeFormat("%A • %d %b %H:%M");
  const formatDay = d3.timeFormat("%a");
  const formatNumber = d3.format(",.0f");
  const formatIntensity = d3.format(".0f");
  const bisectDate = d3.bisector((d) => d.date).center;

  const HOURS = 24;
  let batteryState = 0.68;

  const mixData = buildInitialSeries();
  const heatmapData = buildHeatmapData(7);

  const mixLegend = d3.select("#mix-legend");
  mixLegend
    .selectAll(".legend__item")
    .data(energySources)
    .join((enter) => {
      const item = enter.append("div").attr("class", "legend__item");
      item
        .append("span")
        .attr("class", "legend__dot")
        .style("background", (d) => d.color);
      item.append("span").text((d) => d.label);
      return item;
    });

  const mixChart = setupMixChart();
  const netChart = setupNetChart();
  const gauge = setupGauge();
  const heatmap = setupHeatmap();

  updateAll(true);

  window.addEventListener("resize", () => {
    updateAll(true);
  });

  setInterval(() => {
    advanceFrame();
  }, 4500);

  function buildInitialSeries() {
    const now = new Date();
    const start = d3.timeHour.offset(now, -(HOURS - 1));
    const series = [];
    let cursor = start;
    for (let i = 0; i < HOURS; i += 1) {
      const snapshot = createSnapshot(cursor);
      batteryState = clamp(batteryState + snapshot.net / 1100, 0.08, 0.97);
      snapshot.storageState = batteryState;
      series.push(snapshot);
      cursor = d3.timeHour.offset(cursor, 1);
    }
    return series;
  }

  function buildHeatmapData(days) {
    const anchor = d3.timeDay(new Date());
    const data = [];
    for (let day = 0; day < days; day += 1) {
      for (let hour = 0; hour < 24; hour += 1) {
        const date = d3.timeHour.offset(anchor, day * 24 + hour);
        data.push({
          id: `${day}-${hour}`,
          day,
          hour,
          date,
          dayLabel: formatDay(date),
          value: computeHeatmapValue(day, hour)
        });
      }
    }
    return data;
  }

  function computeHeatmapValue(day, hour) {
    const diurnal = 0.46 + 0.36 * Math.sin(((hour - 18) / 24) * Math.PI);
    const weekly = 0.18 * Math.cos(((day + 1) / 7) * Math.PI * 2 - Math.PI / 6);
    const fade = Math.exp(-day / 6);
    const random = (Math.random() - 0.5) * 0.12;
    return clamp(diurnal * (0.55 + fade * 0.7) + weekly + random, 0.08, 0.98);
  }

  function createSnapshot(date) {
    const hour = date.getHours() + date.getMinutes() / 60;
    const daylight = Math.max(0, Math.sin(((hour - 6) / 12) * Math.PI));
    const evening = Math.max(0, Math.sin(((hour - 18) / 12) * Math.PI));
    const solar = Math.max(0, 110 * daylight + randomIn(-9, 9));
    const wind = 70 + 30 * Math.sin((hour / 24) * Math.PI * 2 + 0.7) + randomIn(-12, 12);
    const hydro = 55 + randomIn(-5, 5);
    const thermal = 135 + 28 * Math.cos(((hour - 3) / 24) * Math.PI * 2) + randomIn(-16, 18);
    const storage = Math.max(0, 30 + 22 * evening + randomIn(-8, 8));
    const demand = 300 + 85 * Math.sin(((hour - 18) / 24) * Math.PI * 2) + randomIn(-25, 22);

    const totalSupply = solar + wind + hydro + thermal + storage;
    const net = totalSupply - demand;
    const fossilShare = clamp(thermal / totalSupply, 0, 1);
    const intensity = clamp(40 + fossilShare * 280 + (1 - fossilShare) * 35 + randomIn(-8, 8), 18, 480);

    return {
      date,
      solar,
      wind,
      hydro,
      thermal,
      storage,
      demand,
      totalSupply,
      net,
      intensity,
      renewableShare: clamp((solar + wind + hydro + storage * 0.4) / totalSupply, 0, 1)
    };
  }

  function randomIn(min, max) {
    return min + Math.random() * (max - min);
  }

  function updateAll(resize = false) {
    const currentFrame = mixData[mixData.length - 1];
    updateClock(currentFrame.date);
    renderMixChart(mixChart, mixData, resize);
    renderNetChart(netChart, mixData, resize);
    renderGauge(gauge, currentFrame);
    renderHeatmap(heatmap, heatmapData, resize);
    if (!mixChart.isHovering) {
      updateHeadline(currentFrame);
    }
  }

  function advanceFrame() {
    const last = mixData[mixData.length - 1];
    const nextDate = d3.timeHour.offset(last.date, 1);
    const nextSnapshot = createSnapshot(nextDate);
    batteryState = clamp(batteryState + nextSnapshot.net / 1100, 0.08, 0.97);
    nextSnapshot.storageState = batteryState;
    mixData.push(nextSnapshot);
    mixData.shift();
    evolveHeatmap();
    updateAll();
  }

  function updateClock(date) {
    const clockEl = document.getElementById("clock-time");
    clockEl.textContent = formatClock(date);
  }

  function setupMixChart() {
    const svg = d3.select("#mix-chart");
    svg.selectAll("*").remove();
    const container = document.getElementById("mix-panel");
    const margin = { top: 40, right: 36, bottom: 52, left: 68 };
    const height = 320;

    const defs = svg.append("defs");
    const glow = defs
      .append("filter")
      .attr("id", "glow-shadow")
      .attr("x", "-20%")
      .attr("y", "-20%")
      .attr("width", "140%")
      .attr("height", "140%");
    glow.append("feGaussianBlur").attr("stdDeviation", 4).attr("result", "coloredBlur");
    const merge = glow.append("feMerge");
    merge.append("feMergeNode").attr("in", "coloredBlur");
    merge.append("feMergeNode").attr("in", "SourceGraphic");

    energySources.forEach((source) => {
      const gradient = defs
        .append("linearGradient")
        .attr("id", `${source.key}-gradient`)
        .attr("gradientUnits", "objectBoundingBox")
        .attr("x1", "0%")
        .attr("y1", "100%")
        .attr("x2", "0%")
        .attr("y2", "0%");
      gradient.append("stop").attr("offset", "0%").attr("stop-color", shadeColor(source.color, -20)).attr("stop-opacity", 0.75);
      gradient.append("stop").attr("offset", "100%").attr("stop-color", shadeColor(source.color, 12)).attr("stop-opacity", 0.95);
    });

    d3.select("#mix-panel").selectAll(".chart-tooltip").remove();
    const tooltip = d3
      .select("#mix-panel")
      .append("div")
      .attr("class", "chart-tooltip");

    const g = svg.append("g");
    const layerGroup = g.append("g").attr("class", "layers");
    const lineGroup = g.append("g").attr("class", "lines");
    const totalGroup = g.append("g");
    const axisX = g.append("g").attr("class", "axis axis-x");
    const axisY = g.append("g").attr("class", "axis axis-y");
    const pointerLine = g.append("line").attr("class", "pointer-line").style("opacity", 0);
    const currentMarker = g.append("line").attr("class", "current-marker");
    const focusCircle = g.append("circle").attr("class", "focus-circle").attr("r", 6).style("opacity", 0);
    const overlay = g
      .append("rect")
      .attr("fill", "transparent")
      .style("pointer-events", "all");

    return {
      svg,
      container,
      margin,
      height,
      g,
      layerGroup,
      lineGroup,
      totalGroup,
      axisX,
      axisY,
      pointerLine,
      currentMarker,
      focusCircle,
      overlay,
      tooltip,
      x: d3.scaleTime(),
      y: d3.scaleLinear(),
      stack: d3
        .stack()
        .keys(energySources.map((d) => d.key))
        .order(d3.stackOrderNone)
        .offset(d3.stackOffsetNone),
      isHovering: false,
      lastPoint: null
    };
  }

  function renderMixChart(chart, data, resize) {
    const width = chart.container.clientWidth;
    const height = chart.height;
    const innerWidth = width - chart.margin.left - chart.margin.right;
    const innerHeight = height - chart.margin.top - chart.margin.bottom;

    chart.svg.attr("viewBox", `0 0 ${width} ${height}`);
    chart.g.attr("transform", `translate(${chart.margin.left},${chart.margin.top})`);
    chart.overlay.attr("width", innerWidth).attr("height", innerHeight);

    chart.x.range([0, innerWidth]).domain(d3.extent(data, (d) => d.date));
    chart.y
      .range([innerHeight, 0])
      .domain([0, d3.max(data, (d) => d.totalSupply) * 1.08])
      .nice();

    const stacked = chart.stack(data);
    const area = d3
      .area()
      .x((d) => chart.x(d.data.date))
      .y0((d) => chart.y(d[0]))
      .y1((d) => chart.y(d[1]))
      .curve(d3.curveCatmullRom.alpha(0.55));

    const line = d3
      .line()
      .x((d) => chart.x(d.data.date))
      .y((d) => chart.y(d[1]))
      .curve(d3.curveCatmullRom.alpha(0.55));

    chart.layerGroup
      .selectAll("path.layer")
      .data(stacked, (d) => d.key)
      .join(
        (enter) =>
          enter
            .append("path")
            .attr("class", "layer")
            .attr("fill", (d) => `url(#${d.key}-gradient)`)
            .attr("d", area)
            .style("opacity", 0)
            .call((enterSel) =>
              enterSel
                .transition()
                .duration(1100)
                .style("opacity", 0.88)
            ),
        (update) => update.transition().duration(900).attr("d", area)
      );

    chart.lineGroup
      .selectAll("path.layer-line")
      .data(stacked, (d) => d.key)
      .join(
        (enter) =>
          enter
            .append("path")
            .attr("class", "layer-line")
            .attr("stroke", (d) => shadeColor(getSourceColor(d.key), -10))
            .attr("d", line),
        (update) => update.transition().duration(900).attr("d", line)
      );

    const totalLine = chart.totalGroup.selectAll("path.total-line").data([data]);
    totalLine
      .join((enter) =>
        enter
          .append("path")
          .attr("class", "total-line")
          .attr("d", d3
            .line()
            .x((d) => chart.x(d.date))
            .y((d) => chart.y(d.totalSupply))
            .curve(d3.curveCatmullRom.alpha(0.6))(data)
          )
      )
      .transition()
      .duration(900)
      .attr(
        "d",
        d3
          .line()
          .x((d) => chart.x(d.date))
          .y((d) => chart.y(d.totalSupply))
          .curve(d3.curveCatmullRom.alpha(0.6))
      );

    const axisBottom = d3
      .axisBottom(chart.x)
      .ticks(width < 720 ? 6 : 8)
      .tickFormat((date) => formatHour(date));
    chart.axisX.attr("transform", `translate(0,${innerHeight})`).transition().duration(700).call(axisBottom);

    const axisLeft = d3
      .axisLeft(chart.y)
      .ticks(6)
      .tickFormat((d) => `${formatNumber(d)} MW`);
    chart.axisY.transition().duration(700).call(axisLeft);

    const latest = data[data.length - 1];
    const markerX = chart.x(latest.date);
    chart.currentMarker
      .attr("x1", markerX)
      .attr("x2", markerX)
      .attr("y1", chart.y(0))
      .attr("y2", chart.y(latest.totalSupply));

    const handlePointer = (event) => {
      const [pointerX] = d3.pointer(event, chart.overlay.node());
      const mx = clamp(pointerX, 0, innerWidth);
      const date = chart.x.invert(mx);
      const index = bisectDate(data, date);
      const point = data[index];
      if (!point) return;
      chart.isHovering = true;
      chart.pointerLine
        .attr("x1", chart.x(point.date))
        .attr("x2", chart.x(point.date))
        .attr("y1", chart.y(0))
        .attr("y2", chart.y(point.totalSupply))
        .style("opacity", 0.9);
      chart.focusCircle
        .attr("cx", chart.x(point.date))
        .attr("cy", chart.y(point.totalSupply))
        .style("opacity", 1);
      renderTooltip(chart, point, mx, innerWidth);
      updateHeadline(point);
    };

    chart.overlay.on("mousemove", handlePointer);
    chart.overlay.on("touchmove", handlePointer);

    chart.overlay.on("mouseleave", () => {
      chart.isHovering = false;
      chart.pointerLine.style("opacity", 0);
      chart.focusCircle.style("opacity", 0);
      chart.tooltip.style("opacity", 0);
      updateHeadline(data[data.length - 1]);
    });

    chart.overlay.on("touchend", () => {
      chart.isHovering = false;
      chart.pointerLine.style("opacity", 0);
      chart.focusCircle.style("opacity", 0);
      chart.tooltip.style("opacity", 0);
      updateHeadline(data[data.length - 1]);
    });
  }

  function renderTooltip(chart, point, pointerX, innerWidth) {
    chart.tooltip.html(() => {
      const rows = energySources
        .map(
          (source) =>
            `<div class="chart-tooltip__value"><span>${source.label}</span><span>${formatNumber(
              point[source.key]
            )} MW</span></div>`
        )
        .join("");
      return `
        <div class="chart-tooltip__title">${formatHour(point.date)}</div>
        <div class="chart-tooltip__value"><span>Supply</span><span>${formatNumber(point.totalSupply)} MW</span></div>
        <div class="chart-tooltip__value"><span>Demand</span><span>${formatNumber(point.demand)} MW</span></div>
        <div class="chart-tooltip__value"><span>Net</span><span>${point.net >= 0 ? "+" : "−"}${formatNumber(
        Math.abs(point.net)
      )} MW</span></div>
        ${rows}
      `;
    });

    const tooltipWidth = chart.tooltip.node().offsetWidth || 200;
    const offsetX = clamp(pointerX + chart.margin.left, tooltipWidth / 2 + 12, innerWidth + chart.margin.left - tooltipWidth / 2 - 12);
    const tooltipY = clamp(
      chart.margin.top + chart.y(point.totalSupply) - 18,
      chart.margin.top + 12,
      chart.height - 120
    );
    chart.tooltip
      .style("left", `${offsetX}px`)
      .style("top", `${tooltipY}px`)
      .style("opacity", 1);
  }

  function setupNetChart() {
    const svg = d3.select("#net-chart");
    svg.selectAll("*").remove();
    const container = document.getElementById("net-panel");
    const margin = { top: 36, right: 30, bottom: 48, left: 62 };
    const height = 240;

    const defs = svg.append("defs");
    const gradient = defs
      .append("linearGradient")
      .attr("id", "net-gradient")
      .attr("gradientUnits", "userSpaceOnUse");
    gradient.append("stop").attr("offset", "0%").attr("stop-color", "#38bdf8");
    gradient.append("stop").attr("offset", "50%").attr("stop-color", "#a855f7");
    gradient.append("stop").attr("offset", "100%").attr("stop-color", "#fb7185");

    const areaGradient = defs
      .append("linearGradient")
      .attr("id", "net-area")
      .attr("gradientUnits", "objectBoundingBox")
      .attr("x1", "0%")
      .attr("y1", "0%")
      .attr("x2", "0%")
      .attr("y2", "100%");
    areaGradient.append("stop").attr("offset", "0%").attr("stop-color", "rgba(94, 242, 179, 0.5)");
    areaGradient.append("stop").attr("offset", "100%").attr("stop-color", "rgba(255, 111, 145, 0.35)");

    const g = svg.append("g");
    const areaPath = g.append("path").attr("fill", "url(#net-area)").attr("stroke", "none");
    const linePath = g.append("path").attr("class", "net-line").attr("fill", "none").attr("stroke", "url(#net-gradient)").attr("stroke-width", 2.2);
    const zeroLine = g.append("line").attr("stroke", "rgba(255,255,255,0.25)").attr("stroke-dasharray", "6 6");
    const axisX = g.append("g").attr("class", "axis axis-x");
    const axisY = g.append("g").attr("class", "axis axis-y");
    const pulses = g.append("g").attr("class", "net-pulses");

    return {
      svg,
      container,
      margin,
      height,
      g,
      areaPath,
      linePath,
      zeroLine,
      axisX,
      axisY,
      pulses,
      gradient,
      x: d3.scaleTime(),
      y: d3.scaleLinear()
    };
  }

  function renderNetChart(chart, data) {
    const width = chart.container.clientWidth;
    const height = chart.height;
    const innerWidth = width - chart.margin.left - chart.margin.right;
    const innerHeight = height - chart.margin.top - chart.margin.bottom;

    chart.svg.attr("viewBox", `0 0 ${width} ${height}`);
    chart.g.attr("transform", `translate(${chart.margin.left},${chart.margin.top})`);
    chart.gradient.attr("x1", 0).attr("x2", innerWidth);

    chart.x.range([0, innerWidth]).domain(d3.extent(data, (d) => d.date));
    const maxAbs = d3.max(data, (d) => Math.abs(d.net)) || 1;
    chart.y.range([innerHeight, 0]).domain([-maxAbs * 1.2, maxAbs * 1.2]).nice();

    const area = d3
      .area()
      .x((d) => chart.x(d.date))
      .y0(chart.y(0))
      .y1((d) => chart.y(d.net))
      .curve(d3.curveCatmullRom.alpha(0.6));

    const line = d3
      .line()
      .x((d) => chart.x(d.date))
      .y((d) => chart.y(d.net))
      .curve(d3.curveCatmullRom.alpha(0.6));

    chart.areaPath.datum(data).transition().duration(900).attr("d", area);
    chart.linePath.datum(data).transition().duration(900).attr("d", line);
    chart.zeroLine
      .attr("x1", 0)
      .attr("x2", innerWidth)
      .attr("y1", chart.y(0))
      .attr("y2", chart.y(0));

    const axisBottom = d3
      .axisBottom(chart.x)
      .ticks(width < 720 ? 5 : 7)
      .tickFormat((date) => formatHour(date));
    chart.axisX.attr("transform", `translate(0,${innerHeight})`).transition().duration(700).call(axisBottom);

    const axisLeft = d3
      .axisLeft(chart.y)
      .ticks(5)
      .tickFormat((d) => `${formatNumber(d)} MW`);
    chart.axisY.transition().duration(700).call(axisLeft);

    const highlights = [
      data[data.length - 1],
      data[d3.maxIndex(data, (d) => d.net)],
      data[d3.minIndex(data, (d) => d.net)]
    ].filter(Boolean);

    chart.pulses
      .selectAll("circle")
      .data(highlights, (d) => d.date)
      .join(
        (enter) =>
          enter
            .append("circle")
            .attr("r", 0)
            .attr("fill", (d) => (d.net >= 0 ? "rgba(94, 242, 179, 0.8)" : "rgba(255, 111, 145, 0.85)"))
            .attr("stroke", "rgba(255,255,255,0.25)")
            .attr("stroke-width", 1.2)
            .attr("cx", (d) => chart.x(d.date))
            .attr("cy", (d) => chart.y(d.net))
            .call((sel) => sel.transition().duration(600).attr("r", 7).transition().duration(800).attr("r", 5.5)),
        (update) =>
          update
            .transition()
            .duration(900)
            .attr("cx", (d) => chart.x(d.date))
            .attr("cy", (d) => chart.y(d.net))
            .attr("fill", (d) => (d.net >= 0 ? "rgba(94, 242, 179, 0.85)" : "rgba(255, 111, 145, 0.9)")),
        (exit) => exit.transition().duration(400).attr("r", 0).remove()
      );
  }

  function setupGauge() {
    const svg = d3.select("#storage-gauge");
    svg.selectAll("*").remove();
    const container = document.getElementById("storage-panel");
    const size = 280;
    const radius = size * 0.42;
    const center = { x: size / 2, y: size * 0.64 };

    svg.attr("viewBox", `0 0 ${size} ${size}`);
    const defs = svg.append("defs");
    const gradient = defs
      .append("linearGradient")
      .attr("id", "storage-gradient")
      .attr("x1", "0%")
      .attr("y1", "100%")
      .attr("x2", "100%")
      .attr("y2", "0%");
    gradient.append("stop").attr("offset", "0%").attr("stop-color", "#38bdf8");
    gradient.append("stop").attr("offset", "50%").attr("stop-color", "#a855f7");
    gradient.append("stop").attr("offset", "100%").attr("stop-color", "#fb7185");

    const g = svg.append("g").attr("transform", `translate(${center.x},${center.y})`);

    const arc = d3.arc().innerRadius(radius * 0.7).outerRadius(radius * 1.02).startAngle(-Math.PI * 0.75);
    const track = g
      .append("path")
      .attr("d", arc.endAngle(Math.PI * 0.75)())
      .attr("fill", "rgba(255,255,255,0.06)")
      .attr("stroke", "rgba(255,255,255,0.12)")
      .attr("stroke-width", 1.2);

    const fill = g.append("path").attr("fill", "url(#storage-gradient)");

    const pointer = g
      .append("line")
      .attr("class", "gauge-pointer")
      .attr("y1", 0)
      .attr("y2", -radius * 0.98)
      .attr("stroke", "rgba(242, 246, 255, 0.95)")
      .attr("stroke-width", 3)
      .attr("stroke-linecap", "round")
      .attr("transform", "rotate(-135)");

    g.append("circle").attr("r", 10).attr("fill", "rgba(5, 10, 25, 0.95)").attr("stroke", "rgba(255,255,255,0.4)");

    const label = g
      .append("text")
      .attr("text-anchor", "middle")
      .attr("y", 48)
      .attr("fill", "rgba(242, 246, 255, 0.8)")
      .style("font-size", "0.82rem")
      .text("Reserve");

    return {
      svg,
      container,
      center,
      radius,
      arc,
      track,
      fill,
      pointer,
      label,
      currentValue: 0.68
    };
  }

  function renderGauge(gauge, frame) {
    const value = clamp(frame.storageState ?? batteryState, 0.05, 0.98);
    const startAngle = -Math.PI * 0.75;
    const extent = Math.PI * 1.5;
    const targetAngle = startAngle + extent * value;

    gauge.fill
      .transition()
      .duration(1100)
      .attrTween("d", () => {
        const previous = gauge.previousAngle ?? startAngle + extent * gauge.currentValue;
        const interpolator = d3.interpolate(previous, targetAngle);
        return (t) => gauge.arc.endAngle(interpolator(t))();
      });

    gauge.pointer
      .transition()
      .duration(900)
      .ease(d3.easeCubicOut)
      .attr("transform", `rotate(${value * 270 - 135})`);

    gauge.label.text(`${formatIntensity(value * 100)}% reserve`);

    gauge.previousAngle = targetAngle;
    gauge.currentValue = value;

    const storageValueEl = document.getElementById("storage-value");
    const storageStatusEl = document.getElementById("storage-status");
    storageValueEl.textContent = `${formatIntensity(value * 100)}%`;
    const state = frame.net >= 0 ? "Charging" : "Discharging";
    storageStatusEl.textContent = `${state} ${frame.net >= 0 ? "▲" : "▼"}`;
    storageStatusEl.classList.toggle("status-positive", frame.net >= 0);
    storageStatusEl.classList.toggle("status-negative", frame.net < 0);
  }

  function setupHeatmap() {
    const svg = d3.select("#heatmap");
    svg.selectAll("*").remove();
    const container = document.getElementById("heatmap-panel");
    const margin = { top: 36, right: 32, bottom: 48, left: 88 };
    const height = 320;

    d3.select("#heatmap-panel").selectAll(".chart-tooltip").remove();
    const tooltip = d3
      .select("#heatmap-panel")
      .append("div")
      .attr("class", "chart-tooltip");

    const g = svg.append("g");
    const axisX = g.append("g").attr("class", "axis axis-x");
    const axisY = g.append("g").attr("class", "axis axis-y");
    const cells = g.append("g").attr("class", "heatmap-cells");

    return {
      svg,
      container,
      margin,
      height,
      g,
      axisX,
      axisY,
      cells,
      tooltip,
      x: d3.scaleBand().padding(0.12),
      y: d3.scaleBand().padding(0.32),
      color: d3.scaleSequential(d3.interpolateTurbo)
    };
  }

  function renderHeatmap(chart, data) {
    const width = chart.container.clientWidth;
    const height = chart.height;
    const innerWidth = width - chart.margin.left - chart.margin.right;
    const innerHeight = height - chart.margin.top - chart.margin.bottom;

    chart.svg.attr("viewBox", `0 0 ${width} ${height}`);
    chart.g.attr("transform", `translate(${chart.margin.left},${chart.margin.top})`);

    chart.x.domain(d3.range(24)).range([0, innerWidth]);
    const days = Array.from(new Set(data.map((d) => d.day)));
    chart.y.domain(days).range([0, innerHeight]);
    chart.color.domain([0, 1]);

    const cells = chart.cells
      .selectAll("rect")
      .data(data, (d) => d.id)
      .join(
        (enter) =>
          enter
            .append("rect")
            .attr("rx", 6)
            .attr("ry", 6)
            .attr("x", (d) => chart.x(d.hour))
            .attr("y", (d) => chart.y(d.day))
            .attr("width", chart.x.bandwidth())
            .attr("height", chart.y.bandwidth())
            .attr("fill", (d) => chart.color(d.value))
            .style("opacity", 0)
            .call((sel) => sel.transition().duration(800).style("opacity", 0.95)),
        (update) =>
          update
            .transition()
            .duration(900)
            .attr("x", (d) => chart.x(d.hour))
            .attr("y", (d) => chart.y(d.day))
            .attr("width", chart.x.bandwidth())
            .attr("height", chart.y.bandwidth())
            .attr("fill", (d) => chart.color(d.value))
            .style("opacity", 0.95)
      );

    cells
      .on("mousemove", (event, d) => {
        chart.tooltip.html(`
          <div class="chart-tooltip__title">${d.dayLabel} • ${String(d.hour).padStart(2, "0")}:00</div>
          <div class="chart-tooltip__value"><span>Load index</span><span>${formatIntensity(d.value * 100)}%</span></div>
        `);
        const [mx, my] = d3.pointer(event, chart.container);
        chart.tooltip
          .style("left", `${clamp(mx, 120, width - 120)}px`)
          .style("top", `${my - 40}px`)
          .style("opacity", 1);
      })
      .on("mouseleave", () => chart.tooltip.style("opacity", 0));

    const axisBottom = d3
      .axisBottom(chart.x)
      .tickValues([0, 4, 8, 12, 16, 20, 23])
      .tickFormat((hour) => `${String(hour).padStart(2, "0")}:00`);
    chart.axisX.attr("transform", `translate(0,${innerHeight})`).transition().duration(700).call(axisBottom);

    const uniqueDays = Array.from(new Map(data.map((d) => [d.day, d.dayLabel]))).map(([, label]) => label);
    const axisLeft = d3.axisLeft(chart.y).tickFormat((d, i) => uniqueDays[i]);
    chart.axisY.transition().duration(700).call(axisLeft);
  }

  function evolveHeatmap() {
    heatmapData.forEach((entry) => {
      const drift = (Math.random() - 0.5) * 0.06;
      entry.value = clamp(lerp(entry.value, computeHeatmapValue(entry.day, entry.hour), 0.35) + drift, 0.05, 0.99);
    });
  }

  function updateHeadline(point) {
    const supplyEl = document.getElementById("supply-value");
    const demandEl = document.getElementById("demand-value");
    const carbonEl = document.getElementById("carbon-value");
    const netEl = document.getElementById("net-value");
    const stabilityEl = document.getElementById("stability-tag");

    supplyEl.textContent = `${formatNumber(point.totalSupply)} MW`;
    demandEl.textContent = `${formatNumber(point.demand)} MW`;
    carbonEl.textContent = `${formatIntensity(point.intensity)} gCO₂/kWh`;

    const netText = `${point.net >= 0 ? "+" : "−"}${formatNumber(Math.abs(point.net))} MW`;
    netEl.textContent = netText;
    netEl.classList.toggle("status-positive", point.net >= 0);
    netEl.classList.toggle("status-negative", point.net < 0);

    let stabilityLabel = "Balanced";
    let stabilityClass = "status-positive";
    const imbalance = Math.abs(point.net) / point.demand;
    if (imbalance > 0.18) {
      stabilityLabel = point.net > 0 ? "Heavy Surplus" : "Critical Deficit";
      stabilityClass = point.net > 0 ? "status-positive" : "status-negative";
    } else if (imbalance > 0.08) {
      stabilityLabel = point.net > 0 ? "Surplus" : "Deficit";
      stabilityClass = point.net > 0 ? "status-positive" : "status-negative";
    }
    stabilityEl.textContent = stabilityLabel;
    stabilityEl.classList.remove("status-positive", "status-negative");
    stabilityEl.classList.add(stabilityClass);
  }

  function shadeColor(color, amount) {
    const col = d3.color(color);
    if (!col) return color;
    const k = (100 + amount) / 100;
    col.r = clamp(Math.round(col.r * k), 0, 255);
    col.g = clamp(Math.round(col.g * k), 0, 255);
    col.b = clamp(Math.round(col.b * k), 0, 255);
    return col.formatHex();
  }

  function getSourceColor(key) {
    const source = energySources.find((d) => d.key === key);
    return source ? source.color : "#ffffff";
  }
})();
