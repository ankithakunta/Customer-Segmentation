// ─── APP MODULE ────────────────────────────────────────────────────
'use strict';

const App = (() => {
  // ── State ─────────────────────────────────────────────────────────
  let state = {
    data: null,
    labels: null,
    segments: null,
    features: ['spend', 'frequency', 'recency', 'age'],
    algorithm: 'kmeans',
    k: 4,
    eps: 15,
    minSamples: 5,
    normMethod: 'minmax',
  };

  // ── DOM Refs ─────────────────────────────────────────────────────
  const $ = id => document.getElementById(id);

  // ── Toast ─────────────────────────────────────────────────────────
  function toast(msg, type = '') {
    const t = $('toast');
    t.textContent = msg;
    t.className = `toast ${type} show`;
    setTimeout(() => t.className = 'toast', 2800);
  }

  // ── Nav ───────────────────────────────────────────────────────────
  function initNav() {
    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const view = btn.dataset.view;
        document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
        $(`view-${view}`).classList.add('active');
        const titles = {
          dashboard: 'Overview Dashboard',
          upload: 'Load Data',
          cluster: 'Clustering Configuration',
          segments: 'Customer Segments',
          insights: 'Actionable Insights',
        };
        $('topbarTitle').textContent = titles[view] || view;
        if (view === 'dashboard' && state.data) refreshDashboard();
      });
    });
  }

  // ── Stats ─────────────────────────────────────────────────────────
  function updateStats() {
    const d = state.data;
    if (!d) return;
    $('statTotal').textContent = d.length.toLocaleString();
    $('statSegments').textContent = state.segments ? state.segments.length : '—';
    const avgSpend = d.reduce((s, r) => s + (+r.spend || 0), 0) / d.length;
    $('statAvgSpend').textContent = '$' + Math.round(avgSpend).toLocaleString();
    const avgFreq = d.reduce((s, r) => s + (+r.frequency || 0), 0) / d.length;
    $('statAvgFreq').textContent = avgFreq.toFixed(1) + 'x';
    $('dataStatus').innerHTML = `<span class="status-dot active"></span> ${d.length} customers loaded`;
  }

  // ── Dashboard Refresh ─────────────────────────────────────────────
  function refreshDashboard() {
    if (!state.data) return;
    const xKey = $('scatterXAxis').value;
    const yKey = $('scatterYAxis').value;
    ChartsModule.renderScatter(state.data, state.labels, xKey, yKey);
    ChartsModule.renderAgeHistogram(state.data);
    if (state.segments) {
      ChartsModule.renderPie(state.segments);
      ChartsModule.renderBar(state.segments);
    }
    updateStats();
  }

  // ── Data Table Preview ────────────────────────────────────────────
  function renderTable(data) {
    const cols = Object.keys(data[0]).filter(c => !c.startsWith('_'));
    const preview = data.slice(0, 50);
    let html = '<table><thead><tr>';
    cols.forEach(c => { html += `<th>${c}</th>`; });
    html += '</tr></thead><tbody>';
    preview.forEach(row => {
      html += '<tr>';
      cols.forEach(c => {
        let val = row[c];
        if (c === 'spend') val = '$' + Number(val).toLocaleString();
        html += `<td>${val ?? ''}</td>`;
      });
      html += '</tr>';
    });
    html += '</tbody></table>';
    $('tableWrap').innerHTML = html;
    $('previewTitle').textContent = 'Data Preview';
    $('previewCount').textContent = `${data.length} rows`;
    $('previewArea').style.display = 'block';
  }

  // ── Load Data ─────────────────────────────────────────────────────
  function loadData(rows) {
    const validation = DataModule.validateData(rows);
    if (!validation.valid) {
      toast(`Missing columns: ${validation.missing.join(', ')}`, 'error');
      return;
    }
    state.data = rows;
    state.labels = null;
    state.segments = null;
    renderTable(rows);
    updateStats();
    $('runClusterBtn').disabled = false;
    toast(`✓ ${rows.length} customers loaded`, 'success');
    refreshDashboard();
  }

  // ── Generate Sample Data ──────────────────────────────────────────
  function generateSample() {
    const n = 300;
    const rows = DataModule.generateSampleData(n, Date.now() % 1000);
    loadData(rows);
    toast(`✓ Generated ${n} sample customers`, 'success');
    // Switch to dashboard
    document.querySelector('[data-view="dashboard"]').click();
  }

  // ── CSV Upload ────────────────────────────────────────────────────
  function initUpload() {
    const zone = $('uploadZone');
    const input = $('csvFileInput');

    zone.addEventListener('dragover', e => { e.preventDefault(); zone.classList.add('drag-over'); });
    zone.addEventListener('dragleave', () => zone.classList.remove('drag-over'));
    zone.addEventListener('drop', e => {
      e.preventDefault();
      zone.classList.remove('drag-over');
      const file = e.dataTransfer.files[0];
      if (file) readCSV(file);
    });
    zone.addEventListener('click', e => {
      if (e.target.tagName !== 'BUTTON') input.click();
    });
    input.addEventListener('change', () => { if (input.files[0]) readCSV(input.files[0]); });
  }

  function readCSV(file) {
    if (!file.name.endsWith('.csv')) { toast('Please upload a CSV file', 'error'); return; }
    const reader = new FileReader();
    reader.onload = e => {
      const rows = DataModule.parseCSV(e.target.result);
      loadData(rows);
    };
    reader.readAsText(file);
  }

  // ── Clustering ────────────────────────────────────────────────────
  function getSelectedFeatures() {
    return [...document.querySelectorAll('.checkbox-group input[type=checkbox]:checked')]
      .map(el => el.value);
  }

  function runClustering() {
    if (!state.data) { toast('Load data first!', 'error'); return; }

    const features = getSelectedFeatures();
    if (features.length < 2) { toast('Select at least 2 features', 'error'); return; }

    state.features = features;
    state.algorithm = $('algorithmSelect').value;
    state.k = +$('kSlider').value;
    state.eps = +$('epsSlider').value / 100;
    state.minSamples = +$('minSamplesSlider').value;
    state.normMethod = $('normSelect').value;

    const { normalize, kmeans, hierarchical, dbscan, computeSegments } = ClusteringModule;
    const normData = normalize(state.data, features, state.normMethod);

    let labels;
    try {
      if (state.algorithm === 'kmeans') {
        labels = kmeans(normData, state.k, features);
      } else if (state.algorithm === 'hierarchical') {
        // Hierarchical is O(n^3) — limit for browser
        const limit = Math.min(normData.length, 200);
        const subset = normData.slice(0, limit);
        const subLabels = hierarchical(subset, state.k, features);
        labels = normData.map((_, i) => i < limit ? subLabels[i] : 0);
      } else if (state.algorithm === 'dbscan') {
        labels = dbscan(normData, state.eps, state.minSamples, features);
      }
    } catch (err) {
      toast('Clustering failed: ' + err.message, 'error');
      return;
    }

    state.labels = labels;
    state.segments = computeSegments(state.data, labels, features);

    updateStats();
    refreshDashboard();
    renderSegments();
    renderInsights();

    toast(`✓ ${state.segments.length} segments found`, 'success');
  }

  // ── Segment Cards ─────────────────────────────────────────────────
  function renderSegments() {
    const segs = state.segments;
    if (!segs) return;
    const container = $('segmentsContainer');
    const colors = ChartsModule.SEG_COLORS;

    container.innerHTML = segs.map((seg, i) => {
      const color = colors[i % colors.length];
      const pct = ((seg.count / state.data.length) * 100).toFixed(1);
      return `
      <div class="segment-card" style="animation-delay:${i * 60}ms; --seg-color:${color}">
        <style>.segment-card:nth-child(${i + 1})::before { background: ${color}; }</style>
        <div class="segment-header">
          <div class="segment-title">${seg.icon} ${seg.name}</div>
          <div class="segment-badge" style="border-color:${color};color:${color}">
            ${seg.count} customers · ${pct}%
          </div>
        </div>
        <div class="segment-metrics">
          <div class="seg-metric">
            <div class="seg-metric-label">Avg Spend</div>
            <div class="seg-metric-value" style="color:${color}">$${Math.round(seg.metrics.spend).toLocaleString()}</div>
          </div>
          <div class="seg-metric">
            <div class="seg-metric-label">Avg Frequency</div>
            <div class="seg-metric-value" style="color:${color}">${seg.metrics.frequency.toFixed(1)}x</div>
          </div>
          <div class="seg-metric">
            <div class="seg-metric-label">Avg Age</div>
            <div class="seg-metric-value" style="color:${color}">${Math.round(seg.metrics.age)} yrs</div>
          </div>
          <div class="seg-metric">
            <div class="seg-metric-label">Avg Recency</div>
            <div class="seg-metric-value" style="color:${color}">${Math.round(seg.metrics.recency)} days</div>
          </div>
        </div>
        <div class="segment-metrics" style="margin-top:0">
          <div class="seg-metric" style="grid-column:1/-1">
            <div class="seg-metric-label">Share of customers</div>
            <div class="progress-bar-wrap" style="margin-top:6px">
              <div class="progress-bar" style="width:${pct}%;background:${color}"></div>
            </div>
          </div>
        </div>
        <div class="segment-desc">${seg.desc}</div>
      </div>`;
    }).join('');
  }

  // ── Insights ──────────────────────────────────────────────────────
  function renderInsights() {
    const segs = state.segments;
    if (!segs) return;

    const topSeg = [...segs].sort((a, b) => b.metrics.spend - a.metrics.spend)[0];
    const dormantSeg = [...segs].sort((a, b) => b.metrics.recency - a.metrics.recency)[0];
    const smallSeg = [...segs].sort((a, b) => a.count - b.count)[0];
    const freqSeg = [...segs].sort((a, b) => b.metrics.frequency - a.metrics.frequency)[0];

    const totalRevenuePotential = segs.reduce((s, seg) => s + seg.count * seg.metrics.spend, 0);

    const insights = [
      {
        icon: '👑',
        head: `${topSeg.name}: Your Revenue Engine`,
        body: `This segment of ${topSeg.count} customers spends an average of $${Math.round(topSeg.metrics.spend).toLocaleString()} each. They represent your top-tier audience. Invest in exclusive loyalty programs, early access to products, and VIP events to retain them.`
      },
      {
        icon: '⚠️',
        head: `Win-Back Alert: ${dormantSeg.name}`,
        body: `${dormantSeg.count} customers last purchased ${Math.round(dormantSeg.metrics.recency)} days ago on average. Launch a targeted win-back campaign with a compelling incentive — a time-limited discount or free shipping offer — to re-engage them before they churn permanently.`
      },
      {
        icon: '📈',
        head: `Upsell Opportunity: ${freqSeg.name}`,
        body: `This group shops ${freqSeg.metrics.frequency.toFixed(1)}x per period but has moderate spend ($${Math.round(freqSeg.metrics.spend).toLocaleString()}). They're engaged but not high-value yet. Cross-sell premium categories and bundle offers to increase their basket size.`
      },
      {
        icon: '💡',
        head: `Niche Segment Needs Attention: ${smallSeg.name}`,
        body: `With only ${smallSeg.count} customers, this is your smallest group. Analyze what makes them different — their age (avg ${Math.round(smallSeg.metrics.age)}), region, or category preference — and decide whether to grow it or merge with another segment.`
      },
      {
        icon: '💰',
        head: `Total Estimated Revenue Potential`,
        body: `Across all ${segs.length} segments, the combined projected spend is $${Math.round(totalRevenuePotential).toLocaleString()}. Prioritize retaining your top 2 segments first — they likely account for 70%+ of total revenue (Pareto Principle).`
      },
      {
        icon: '🎯',
        head: `Personalization Strategy`,
        body: `Use these segments to drive personalized email campaigns, product recommendations, and ad targeting. Each segment has distinct spend, frequency, and recency traits. A one-size-fits-all approach loses significant conversion potential.`
      },
    ];

    $('insightsList').innerHTML = insights.map((ins, i) => `
      <div class="insight-card" style="animation-delay:${i * 80}ms">
        <div class="insight-icon">${ins.icon}</div>
        <div class="insight-content">
          <div class="insight-head">${ins.head}</div>
          <div class="insight-body">${ins.body}</div>
        </div>
      </div>`).join('');

    $('radarSection').style.display = 'block';
    ChartsModule.renderRadar(segs);
  }

  // ── Elbow Curve ───────────────────────────────────────────────────
  function runElbow() {
    if (!state.data) { toast('Load data first!', 'error'); return; }
    const features = getSelectedFeatures();
    if (features.length < 2) { toast('Select at least 2 features', 'error'); return; }
    const normData = ClusteringModule.normalize(state.data, features, state.normMethod);
    const btn = $('runElbowBtn');
    btn.textContent = '⏳ Computing...';
    btn.disabled = true;
    setTimeout(() => {
      const elbowData = ClusteringModule.elbowCurve(normData, features);
      ChartsModule.renderElbow(elbowData);
      btn.textContent = '📊 Compute Elbow Curve';
      btn.disabled = false;
      toast('Elbow curve ready!', 'success');
    }, 50);
  }

  // ── Algorithm Controls ────────────────────────────────────────────
  function initControls() {
    $('algorithmSelect').addEventListener('change', function () {
      const isDB = this.value === 'dbscan';
      const isK = this.value !== 'dbscan';
      $('kRow').style.display = isK ? '' : 'none';
      $('epsRow').style.display = isDB ? '' : 'none';
      $('minSamplesRow').style.display = isDB ? '' : 'none';
    });

    $('kSlider').addEventListener('input', function () { $('kVal').textContent = this.value; });
    $('epsSlider').addEventListener('input', function () { $('epsVal').textContent = this.value; });
    $('minSamplesSlider').addEventListener('input', function () { $('minSamplesVal').textContent = this.value; });

    $('normSelect').addEventListener('change', function () { state.normMethod = this.value; });
  }

  // ── Boot ──────────────────────────────────────────────────────────
  function init() {
    initNav();
    initUpload();
    initControls();

    $('generateSampleBtn').addEventListener('click', generateSample);
    $('runClusterBtn').addEventListener('click', () => {
      document.querySelector('[data-view="cluster"]').click();
    });
    $('runClusterBtnInner').addEventListener('click', () => {
      runClustering();
      setTimeout(() => document.querySelector('[data-view="segments"]').click(), 400);
    });
    $('runElbowBtn').addEventListener('click', runElbow);

    $('scatterXAxis').addEventListener('change', refreshDashboard);
    $('scatterYAxis').addEventListener('change', refreshDashboard);

    // Auto-generate on start
    setTimeout(() => {
      generateSample();
    }, 300);
  }

  return { init };
})();

document.addEventListener('DOMContentLoaded', App.init);
