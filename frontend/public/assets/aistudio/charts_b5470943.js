// One chart card used everywhere: title, takeaway, table view, PNG and CSV downloads
const Charts = (() => {
  const COLORS = {
    unweighted: '#8795a3', trueScore: '#182b3b', neutralBar: '#41607a',
    positive: '#0072b2', neutral: '#999999', negative: '#8e5ba6',
    Low: '#2e7d4f', Medium: '#b77400', High: '#b3261e',      // risk levels only
    series: ['#332288', '#aa4499', '#44aa99', '#6699cc', '#8c6d46']
  };
  // Fixed colour per category and per model
  const categoryColor = id => COLORS.series[Math.max(0, Store.getData().categories.findIndex(c => c.id === id)) % 5];
  const modelColor = id => {
    const m = window.TS_RESULTS.models.find(x => x.id === id);
    return COLORS.series[window.TS_RESULTS.models.filter(x => x.task === m.task).indexOf(m) % 5];
  };
  const POINTS = ['circle', 'rect', 'triangle', 'rectRot', 'star'], DASHES = [[], [7, 4], [2, 3], [10, 3, 2, 3], [4, 4]];
  let live = [];
  function destroyAll() { live.forEach(c => c.destroy()); live = []; }

  // Stripes, so series differ by more than colour
  function striped(color) {
    const c = document.createElement('canvas'); c.width = c.height = 8;
    const g = c.getContext('2d');
    g.fillStyle = color; g.fillRect(0, 0, 8, 8);
    g.strokeStyle = '#ffffff99'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, 8); g.lineTo(8, 0); g.stroke();
    return g.createPattern(c, 'repeat');
  }

  // PNG with a white background, the title and the data label written on it
  function savePNG(source, spec) {
    const k = source.width / (source.clientWidth || source.width);
    const out = document.createElement('canvas');
    out.width = Math.max(source.width, 520 * k); out.height = source.height + 66 * k;
    const g = out.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, out.width, out.height);
    g.fillStyle = '#1b2d3d'; g.font = `bold ${15 * k}px sans-serif`; g.fillText(spec.title, 10 * k, 24 * k);
    g.font = `${12 * k}px sans-serif`; g.fillText(spec.note ?? UI.label(), 10 * k, 46 * k);
    g.drawImage(source, 0, 66 * k);
    UI.download(spec.file + '.png', out.toDataURL('image/png'));
  }

  /* spec: {title, takeaway, file, type, labels, datasets:[{label, data, color}], xTitle, yTitle,
            horizontal, stacked, max, height, head, rows, note, options} */
  function card(parent, spec) {
    const el = document.createElement('section');
    el.className = 'card chart-card';
    // Default table: one row per label, one column per series
    const head = spec.head || [(spec.horizontal ? spec.yTitle : spec.xTitle) || 'Item', ...spec.datasets.map(d => d.label)];
    const rows = spec.rows || spec.labels.map((l, i) => [l, ...spec.datasets.map(d => d.data[i] ?? 'Not available')]);
    const empty = !spec.datasets.some(d => d.data.some(v => v !== null));
    el.innerHTML = `<h3>${UI.esc(spec.title)}</h3><div>${UI.tag(spec.note)}</div>
      <p class="takeaway">${UI.esc(spec.takeaway)}</p>
      ${empty ? '<p class="state">No data for these filters.</p>' : `<div class="chart-box" style="height:${spec.height || 300}px"><canvas role="img" aria-label="${UI.esc(spec.title + '. ' + spec.takeaway)}"></canvas></div>`}
      <div class="chart-actions">
        <button class="btn ghost small" data-a="table" aria-expanded="false">View as table</button>
        <button class="btn ghost small" data-a="png">Download PNG</button>
        <button class="btn ghost small" data-a="csv">Download CSV</button>
      </div>
      <div class="scroll" data-table hidden><table><thead><tr>${head.map(h => `<th>${UI.esc(h)}</th>`).join('')}</tr></thead>
        <tbody>${rows.map(r => `<tr>${r.map(v => `<td>${UI.esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    parent.appendChild(el);

    const button = name => el.querySelector(`[data-a="${name}"]`), tableBox = el.querySelector('[data-table]');
    const showTable = on => { tableBox.hidden = !on; button('table').setAttribute('aria-expanded', on); };
    button('table').onclick = () => showTable(tableBox.hidden);
    button('csv').onclick = () => {
      let csv = UI.toCSV(head, rows);
      if (spec.note) csv = '"' + spec.note + '"\r\n' + csv;
      UI.download(spec.file + '.csv', csv);
    };
    const canvas = el.querySelector('canvas');
    button('png').disabled = true;
    if (empty) return el;
    if (!window.Chart) {   // CDN not reachable: keep the numbers readable
      el.querySelector('.chart-box').outerHTML = '<p class="error">Chart library could not load (check your internet connection). The table is shown instead.</p>';
      showTable(true);
      return el;
    }

    const line = spec.type === 'line' || spec.type === 'scatter', round = spec.type === 'doughnut';
    const datasets = spec.datasets.map((d, i) => {
      const fill = d.colors || d.color || COLORS.series[i % 5];
      return {
        label: d.label, data: d.data,
        backgroundColor: !line && !round && spec.datasets.length > 1 && i % 2 && !d.colors ? striped(fill) : fill,
        borderColor: round ? '#fff' : fill, borderWidth: line ? 2.5 : round ? 2 : 0,
        pointStyle: POINTS[i % 5], pointRadius: spec.type === 'scatter' ? 2 : 4, borderDash: line ? DASHES[i % 5] : [],
        showLine: true, spanGaps: false
      };
    });
    const axis = (title, isValue) => ({
      title: { display: !!title, text: title }, stacked: !!spec.stacked,
      ...(isValue ? { beginAtZero: true, max: spec.max } : {}), ticks: { autoSkip: !spec.horizontal }
    });
    const options = round ? {} : {
      indexAxis: spec.horizontal ? 'y' : 'x',
      scales: { x: axis(spec.xTitle, spec.horizontal || spec.type === 'scatter'), y: axis(spec.yTitle, !spec.horizontal) }
    };
    if (spec.type === 'scatter') options.scales.x.type = 'linear';
    const chart = new Chart(canvas, {
      type: spec.type || 'bar', data: { labels: spec.labels, datasets },
      options: {
        responsive: true, maintainAspectRatio: false, animation: { duration: 300 }, ...options,
        plugins: { legend: { display: spec.datasets.length > 1 || round, labels: { usePointStyle: line } } },
        ...spec.options
      }
    });
    live.push(chart);
    button('png').disabled = false;
    button('png').onclick = () => savePNG(canvas, spec);
    return el;
  }

  // Tiny trend line for table rows
  function sparkline(values) {
    const pts = values.map((v, i) => v === null ? null : `${(i * 80 / (values.length - 1 || 1) + 2).toFixed(1)},${(26 - v * 0.24).toFixed(1)}`).filter(Boolean);
    if (pts.length < 2) return '<span class="muted small">Not enough data</span>';
    return `<svg width="84" height="28" role="img" aria-label="Trend: ${values.map(v => v === null ? 'none' : Math.round(v)).join(', ')}"><polyline points="${pts.join(' ')}" fill="none" stroke="#182b3b" stroke-width="2"/></svg>`;
  }

  return { card, destroyAll, sparkline, savePNG, COLORS, categoryColor, modelColor };
})();
