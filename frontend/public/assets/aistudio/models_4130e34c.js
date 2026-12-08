// Models page: everything comes from data/results.js
Pages.models = el => {
  const { esc } = UI, R = window.TS_RESULTS;
  const note = R.isExample ? 'Example data, not model results' : '';
  const num = v => typeof v === 'number' ? v.toFixed(3) : 'Not available';
  const METRICS = [['accuracy', 'Accuracy'], ['precision', 'Precision'], ['recall', 'Recall'], ['f1', 'F1'], ['rocAuc', 'ROC-AUC']];
  const tagHTML = () => note ? UI.tag(note) : '';
  const csv = (head, rows) => (note ? '"' + note + '"\r\n' : '') + UI.toCSV(head, rows).replace(/^"Example data, not model results"\r\n/, '');

  el.innerHTML = `<h1>Models</h1><p class="muted">Fake-review models and sentiment models are compared separately.</p>${tagHTML()}
    <div class="card" style="margin-top:16px"><h2>Pipeline</h2><div class="pipeline">
      <span class="node">Review text</span>→<span class="node">Cleaning</span>→<span class="node">Vectorizer</span>→
      <span style="display:grid;gap:8px"><span class="node">Sentiment model</span><span class="node">Fake-review model</span></span>→<span class="node">TrueScore</span></div></div>
    <div class="section toc" role="group" aria-label="Model type">
      <button class="btn" data-task="fake">Fake-review models</button><button class="btn ghost" data-task="sentiment">Sentiment models</button></div>
    <div id="task" class="stack"></div>`;

  function add(html, parent = el.querySelector('#task')) {
    const box = document.createElement('div');
    box.innerHTML = html;
    const node = box.firstElementChild;
    parent.appendChild(node);
    return node;
  }

  // Confusion matrix drawn on a canvas for the PNG download
  function matrixPNG(model) {
    const { labels, matrix } = model.confusion, n = labels.length, w = 130, h = 62;
    const canvas = document.createElement('canvas');
    canvas.width = w * (n + 1); canvas.height = h * (n + 1);
    const g = canvas.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, canvas.width, canvas.height);
    g.font = '13px sans-serif'; g.textAlign = 'center'; g.fillStyle = '#1b2d3d'; g.strokeStyle = '#c5ced6';
    g.fillText('Actual \\ Predicted', w / 2, h / 2);
    labels.forEach((l, i) => { g.fillText(l, w * (i + 1.5), h / 2); g.fillText(l, w / 2, h * (i + 1.5)); });
    matrix.forEach((row, i) => { const sum = row.reduce((a, b) => a + b, 0); row.forEach((v, j) => {
      g.strokeRect(w * (j + 1), h * (i + 1), w, h);
      g.fillText(`${v} (${(100 * v / sum || 0).toFixed(1)}%)`, w * (j + 1.5), h * (i + 1.5) + 4);
    }); });
    Charts.savePNG(canvas, { title: 'Confusion matrix: ' + model.name, note, file: 'confusion_' + model.id });
  }

  function draw(task) {
    Charts.destroyAll();
    el.querySelector('#task').innerHTML = '';
    el.querySelectorAll('[data-task]').forEach(b => {
      b.className = b.dataset.task === task ? 'btn' : 'btn ghost';
      b.setAttribute('aria-pressed', b.dataset.task === task);
    });
    const models = R.models.filter(m => m.task === task);
    if (!models.length) { add('<div class="card state">No models for this task in data/results.js.</div>'); return; }
    const macro = task === 'sentiment' ? ' Precision, recall and F1 are macro averages.' : ' Precision, recall and F1 refer to the "fake" class.';

    // ---------- Chosen model ----------
    const chosen = R.chosen?.[task], pick = chosen && models.find(m => m.id === chosen.modelId);
    if (pick) {
      const metricName = (METRICS.find(m => m[0] === chosen.metric) || [0, chosen.metric])[1];
      add(`<div class="card chosen"><h2>Chosen model: ${esc(pick.name)}</h2>${tagHTML()}
        <p><strong>Deciding metric:</strong> ${esc(metricName)} = ${num(pick.metrics[chosen.metric])}</p><p><strong>Trade-off:</strong> ${esc(chosen.tradeOff)}</p></div>`);
    }

    // ---------- Comparison table ----------
    const table = add(`<div class="card"><h2>Comparison table</h2>${tagHTML()}<p class="takeaway">★ marks the best value in each column. For training time, lower is better.${macro}</p><div></div>
      <button class="btn ghost small">Download CSV</button></div>`);
    const columns = [{ title: 'Model', value: m => m.name },
      ...METRICS.map(([k, title]) => ({ title, value: m => m.metrics[k] ?? null, show: m => num(m.metrics[k]), best: 'max' })),
      { title: 'Training time (s)', value: m => m.metrics.trainSeconds ?? null, best: 'min' }];
    UI.table(table.querySelector('div'), columns, models);
    table.querySelector('button:last-child').onclick = () => UI.download(`models_${task}.csv`,
      csv(columns.map(c => c.title), models.map(m => columns.map(c => c.value(m) ?? 'Not available'))));

    // ---------- Grouped bars ----------
    const best = [...models].sort((a, b) => b.metrics.f1 - a.metrics.f1)[0];
    Charts.card(el.querySelector('#task'), {
      title: 'Metrics by model', file: 'metrics_' + task, note, xTitle: 'Metric', yTitle: 'Value (0 to 1)', max: 1, height: 340,
      takeaway: `${best.name} has the highest F1 (${num(best.metrics.f1)}).`,
      labels: METRICS.map(m => m[1]),
      datasets: models.map(m => ({ label: m.name, color: Charts.modelColor(m.id), data: METRICS.map(([k]) => m.metrics[k] ?? null) }))
    });

    // ---------- Confusion matrices ----------
    add('<h2>Confusion matrices</h2>');
    const grid = add('<div class="grid g2"></div>');
    models.forEach(m => {
      if (!m.confusion) return;
      const { labels, matrix } = m.confusion;
      const sums = matrix.map(r => r.reduce((a, b) => a + b, 0)), all = sums.reduce((a, b) => a + b, 0);
      const correct = matrix.reduce((s, r, i) => s + r[i], 0);
      const card = add(`<div class="card"><h3>${esc(m.name)}</h3>${tagHTML()}
        <p class="takeaway">${correct} of ${all} test reviews are classified correctly. Percentages are per actual class.</p>
        <div class="scroll"><table class="matrix"><thead><tr><th>Actual ↓ Predicted →</th>${labels.map(l => `<th>${esc(l)}</th>`).join('')}</tr></thead><tbody>
        ${matrix.map((row, i) => `<tr><th>${esc(labels[i])}</th>${row.map((v, j) => {
          const share = sums[i] ? v / sums[i] : 0;
          return `<td style="background:rgba(24,43,59,${(share * 0.8).toFixed(2)});color:${share > 0.45 ? '#fff' : '#1b2d3d'}"><strong>${esc(v)}</strong><br>${(100 * share).toFixed(1)}%${i === j ? ' ✓' : ''}</td>`;
        }).join('')}</tr>`).join('')}</tbody></table></div>
        <div class="chart-actions"><button class="btn ghost small" data-png>Download PNG</button><button class="btn ghost small" data-csv>Download CSV</button></div></div>`, grid);
      card.querySelector('[data-png]').onclick = () => matrixPNG(m);
      card.querySelector('[data-csv]').onclick = () => UI.download(`confusion_${m.id}.csv`,
        csv(['actual', 'predicted', 'count', 'percent of actual'], matrix.flatMap((row, i) => row.map((v, j) => [labels[i], labels[j], v, +(100 * v / sums[i] || 0).toFixed(1)]))));
    });

    // ---------- ROC and precision-recall curves ----------
    add('<h2>ROC and precision-recall curves</h2>');
    const curves = add('<div class="grid g2"></div>');
    [['roc', 'ROC curves', 'False positive rate (0 to 1)', 'True positive rate (0 to 1)', 'A curve nearer the top left is better.'],
      ['pr', 'Precision-recall curves', 'Recall (0 to 1)', 'Precision (0 to 1)', 'A curve nearer the top right is better.']].forEach(([field, title, x, y, takeaway]) => {
      const with_ = models.filter(m => m[field]?.length);
      if (!with_.length) { add(`<div class="card muted"><h3>${title}</h3>Not provided for these models.</div>`, curves); return; }
      Charts.card(curves, {
        title, takeaway, note, file: `${field}_${task}`, type: 'scatter', xTitle: x, yTitle: y, max: 1, labels: [],
        head: ['Model', x, y], rows: with_.flatMap(m => m[field].map(p => [m.name, p[0], p[1]])),
        datasets: with_.map(m => ({ label: m.name, color: Charts.modelColor(m.id), data: m[field].map(p => ({ x: p[0], y: p[1] })) }))
      });
    });

    // ---------- Influential words ----------
    add('<h2>Most influential words</h2>');
    const words = add('<div class="grid g3"></div>');
    models.forEach(m => {
      if (!m.topWords) { add(`<div class="card muted"><h3>${esc(m.name)}</h3>This model provides no word list.</div>`, words); return; }
      Object.entries(m.topWords).forEach(([cls, list]) => Charts.card(words, {
        title: `${m.name}: words for "${cls}"`, note, file: `words_${m.id}_${cls}`, horizontal: true, height: 220, xTitle: 'Weight (model units)', yTitle: 'Word',
        takeaway: `"${list[0]?.[0]}" has the largest weight.`,
        labels: list.map(w => w[0]), datasets: [{ label: 'Weight', data: list.map(w => w[1]), color: Charts.modelColor(m.id) }]
      }));
    });

    // ---------- Error analysis ----------
    add('<h2>Error analysis</h2>');
    const errors = add('<div class="grid g3"></div>');
    models.forEach(m => {
      const kind = e => task !== 'fake' ? 'Wrong class' : e.predicted === 'fake' ? 'False positive' : 'False negative';
      const card = add(`<div class="card"><h3>${esc(m.name)}</h3>${tagHTML()}<ul class="list">${(m.errors || []).map(e =>
        `<li><span><strong>${kind(e)}</strong><br>“${esc(e.text)}”<br><span class="small muted">actual: ${esc(e.actual)} · predicted: ${esc(e.predicted)}</span></span></li>`).join('') || '<li>No examples provided.</li>'}</ul>
        <button class="btn ghost small">Download CSV</button></div>`, errors);
      card.querySelector('button').onclick = () => UI.download(`errors_${m.id}.csv`, csv(['type', 'text', 'actual', 'predicted'], (m.errors || []).map(e => [kind(e), e.text, e.actual, e.predicted])));
    });
    if (task === 'fake') add('<p class="muted">False positive: a genuine review marked as fake. False negative: a fake review that was missed.</p>');

    // ---------- Dataset card ----------
    const d = R.datasets?.[task];
    if (d) {
      const card = add(`<div class="card"><h2>Dataset card</h2>${tagHTML()}
        <p><strong>${esc(d.name)}</strong>: ${esc(d.size)} reviews · ${esc(d.trainSize)} for training · ${esc(d.testSize)} for testing</p>
        <h3>Preprocessing steps</h3><ol>${d.preprocessing.map(s => `<li>${esc(s)}</li>`).join('')}</ol><div></div></div>`);
      const names = Object.keys(d.classBalance), values = Object.values(d.classBalance);
      Charts.card(card.querySelector('div'), {
        title: 'Class balance', note, file: 'class_balance_' + task, xTitle: 'Class', yTitle: 'Reviews (count)', height: 220,
        takeaway: Math.min(...values) === Math.max(...values) ? 'The classes are the same size.' : 'The classes differ in size.',
        labels: names, datasets: [{ label: 'Reviews', data: values, color: Charts.COLORS.neutralBar }]
      });
    }
  }
  el.querySelectorAll('[data-task]').forEach(b => b.onclick = () => draw(b.dataset.task));
  draw('fake');
};
