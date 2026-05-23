// ─── CHARTS MODULE ─────────────────────────────────────────────────
'use strict';

const SEG_COLORS = [
  '#00e5a0', '#7c6fff', '#ff6b6b', '#ffc93c',
  '#00c4ff', '#ff9f43', '#ee5a24', '#0be881'
];

const chartInstances = {};

function destroyChart(id) {
  if (chartInstances[id]) {
    chartInstances[id].destroy();
    delete chartInstances[id];
  }
}

const CHART_DEFAULTS = {
  responsive: true,
  maintainAspectRatio: false,
  animation: { duration: 600, easing: 'easeOutQuart' },
  plugins: {
    legend: {
      labels: {
        color: '#6b7080',
        font: { family: "'Space Mono', monospace", size: 11 },
        boxWidth: 10,
      }
    },
    tooltip: {
      backgroundColor: '#1c1f27',
      borderColor: '#2a2e38',
      borderWidth: 1,
      titleColor: '#e8eaf0',
      bodyColor: '#6b7080',
      titleFont: { family: "'Syne', sans-serif", size: 12 },
      bodyFont: { family: "'Space Mono', monospace", size: 11 },
      padding: 10,
    }
  },
  scales: {
    x: {
      grid: { color: '#1c1f27' },
      ticks: { color: '#6b7080', font: { family: "'Space Mono', monospace", size: 10 } },
    },
    y: {
      grid: { color: '#1c1f27' },
      ticks: { color: '#6b7080', font: { family: "'Space Mono', monospace", size: 10 } },
    }
  }
};

// ── Scatter Plot ──────────────────────────────────────────────────

function renderScatter(data, labels, xKey, yKey) {
  destroyChart('scatter');
  const canvas = document.getElementById('scatterChart');
  if (!canvas) return;

  const uniqueLabels = labels ? [...new Set(labels)].sort((a, b) => a - b) : [0];

  const datasets = uniqueLabels.map(seg => {
    const color = SEG_COLORS[seg % SEG_COLORS.length];
    const points = data
      .map((d, i) => ({ x: +d[xKey], y: +d[yKey], i }))
      .filter((_, i) => !labels || labels[i] === seg);
    return {
      label: labels ? `Segment ${seg + 1}` : 'All Customers',
      data: points,
      backgroundColor: color + 'aa',
      borderColor: color,
      borderWidth: 1,
      pointRadius: 4,
      pointHoverRadius: 7,
    };
  });

  const ctx = canvas.getContext('2d');
  chartInstances.scatter = new Chart(ctx, {
    type: 'scatter',
    data: { datasets },
    options: {
      ...CHART_DEFAULTS,
      plugins: {
        ...CHART_DEFAULTS.plugins,
        tooltip: {
          ...CHART_DEFAULTS.plugins.tooltip,
          callbacks: {
            label: (ctx) => {
              const d = data[ctx.raw.i];
              return `${xKey}: ${ctx.raw.x.toFixed(0)}  ${yKey}: ${ctx.raw.y.toFixed(0)}`;
            }
          }
        }
      },
      scales: {
        x: { ...CHART_DEFAULTS.scales.x, title: { display: true, text: xKey.toUpperCase(), color: '#6b7080', font: { family: "'Space Mono', monospace", size: 10 } } },
        y: { ...CHART_DEFAULTS.scales.y, title: { display: true, text: yKey.toUpperCase(), color: '#6b7080', font: { family: "'Space Mono', monospace", size: 10 } } },
      }
    }
  });
}

// ── Pie Chart ─────────────────────────────────────────────────────

function renderPie(segments) {
  destroyChart('pie');
  const canvas = document.getElementById('pieChart');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  chartInstances.pie = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: segments.map(s => s.name || `Seg ${s.id + 1}`),
      datasets: [{
        data: segments.map(s => s.count),
        backgroundColor: segments.map((_, i) => SEG_COLORS[i % SEG_COLORS.length] + 'cc'),
        borderColor: segments.map((_, i) => SEG_COLORS[i % SEG_COLORS.length]),
        borderWidth: 1.5,
      }]
    },
    options: {
      ...CHART_DEFAULTS,
      cutout: '60%',
      scales: {},
    }
  });
}

// ── Bar Chart ─────────────────────────────────────────────────────

function renderBar(segments, metric = 'spend') {
  destroyChart('bar');
  const canvas = document.getElementById('barChart');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  chartInstances.bar = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: segments.map(s => s.name || `Seg ${s.id + 1}`),
      datasets: [{
        label: `Avg ${metric}`,
        data: segments.map(s => Math.round(s.metrics[metric])),
        backgroundColor: segments.map((_, i) => SEG_COLORS[i % SEG_COLORS.length] + 'bb'),
        borderColor: segments.map((_, i) => SEG_COLORS[i % SEG_COLORS.length]),
        borderWidth: 1.5,
        borderRadius: 5,
      }]
    },
    options: {
      ...CHART_DEFAULTS,
      plugins: {
        ...CHART_DEFAULTS.plugins,
        legend: { display: false }
      }
    }
  });
}

// ── Age Histogram ─────────────────────────────────────────────────

function renderAgeHistogram(data) {
  destroyChart('age');
  const canvas = document.getElementById('ageChart');
  if (!canvas) return;

  const bins = [18, 25, 35, 45, 55, 65, 80];
  const counts = Array(bins.length - 1).fill(0);
  data.forEach(d => {
    const age = +d.age;
    for (let i = 0; i < bins.length - 1; i++) {
      if (age >= bins[i] && age < bins[i + 1]) { counts[i]++; break; }
    }
  });
  const labels = bins.slice(0, -1).map((b, i) => `${b}–${bins[i + 1]}`);

  const ctx = canvas.getContext('2d');
  chartInstances.age = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Count',
        data: counts,
        backgroundColor: '#7c6fff88',
        borderColor: '#7c6fff',
        borderWidth: 1.5,
        borderRadius: 4,
      }]
    },
    options: {
      ...CHART_DEFAULTS,
      plugins: { ...CHART_DEFAULTS.plugins, legend: { display: false } }
    }
  });
}

// ── Elbow Chart ───────────────────────────────────────────────────

function renderElbow(elbowData) {
  destroyChart('elbow');
  const canvas = document.getElementById('elbowChart');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  chartInstances.elbow = new Chart(ctx, {
    type: 'line',
    data: {
      labels: elbowData.map(d => `k=${d.k}`),
      datasets: [{
        label: 'Inertia (WCSS)',
        data: elbowData.map(d => d.inertia.toFixed(2)),
        borderColor: '#00e5a0',
        backgroundColor: 'rgba(0,229,160,0.08)',
        pointBackgroundColor: '#00e5a0',
        pointRadius: 5,
        pointHoverRadius: 8,
        tension: 0.35,
        fill: true,
      }]
    },
    options: {
      ...CHART_DEFAULTS,
      plugins: {
        ...CHART_DEFAULTS.plugins,
        tooltip: {
          ...CHART_DEFAULTS.plugins.tooltip,
          callbacks: { label: ctx => `Inertia: ${Number(ctx.raw).toFixed(2)}` }
        }
      }
    }
  });
}

// ── Radar Chart ───────────────────────────────────────────────────

function renderRadar(segments) {
  destroyChart('radar');
  const canvas = document.getElementById('radarChart');
  if (!canvas) return;

  // Normalize metrics 0-100
  const features = ['spend', 'frequency', 'age', 'recency'];
  const maxes = {};
  features.forEach(f => {
    maxes[f] = Math.max(...segments.map(s => s.metrics[f])) || 1;
  });

  const ctx = canvas.getContext('2d');
  chartInstances.radar = new Chart(ctx, {
    type: 'radar',
    data: {
      labels: ['Spend', 'Frequency', 'Age', 'Recency'],
      datasets: segments.map((seg, i) => ({
        label: seg.name || `Seg ${seg.id + 1}`,
        data: features.map(f => ((seg.metrics[f] / maxes[f]) * 100).toFixed(1)),
        borderColor: SEG_COLORS[i % SEG_COLORS.length],
        backgroundColor: SEG_COLORS[i % SEG_COLORS.length] + '22',
        pointBackgroundColor: SEG_COLORS[i % SEG_COLORS.length],
        pointRadius: 4,
      }))
    },
    options: {
      ...CHART_DEFAULTS,
      scales: {
        r: {
          grid: { color: '#2a2e38' },
          pointLabels: { color: '#6b7080', font: { family: "'Space Mono', monospace", size: 11 } },
          ticks: { backdropColor: 'transparent', color: '#6b7080', font: { size: 10 } },
          angleLines: { color: '#2a2e38' },
        }
      }
    }
  });
}

window.ChartsModule = { renderScatter, renderPie, renderBar, renderAgeHistogram, renderElbow, renderRadar, SEG_COLORS };
