// Analysis page: every number is calculated from the filtered reviews
Pages.analysis = el => {
  const { esc, score, fmt } = UI, data = Store.getData(), C = Charts.COLORS;
  const LEVELS = ['Low', 'Medium', 'High'], CLASSES = data.sentimentClasses;
  const level = r => Scoring.riskLevel(Scoring.fakeRisk(r.fakeProbability));
  const round = v => v === null ? null : +v.toFixed(1);
  const pct = (part, all) => all ? round(100 * part / all) : null;
  const validDate = r => /^\d{4}-\d{2}-\d{2}$/.test(r.date || '');
  const hasDates = data.reviews.some(validDate);
  const filters = { category: '', product: '', from: '', to: '' };
  let tab = 'total', compare = null;

  el.innerHTML = `<h1>Analysis</h1>
    <p class="muted">All charts and numbers follow the filters. Scores are estimates.</p>
    <div class="stack">
      <div class="card filters"><div class="row">
        <label>Category<select id="category"><option value="">All categories</option>${data.categories.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select></label>
        <label>Product<select id="product"></select></label>
        ${hasDates ? '<label>From<input type="date" id="from"></label><label>To<input type="date" id="to"></label>' : ''}
        <button class="btn ghost" id="reset">Reset filters</button>
      </div></div>
      <div id="body" class="stack"></div>
    </div>`;
  const $ = q => el.querySelector(q);

  function productOptions() {
    const list = data.products.filter(p => !filters.category || p.category === filters.category);
    $('#product').innerHTML = '<option value="">All products</option>' + list.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('');
    $('#product').value = filters.product;
  }
  ['category', 'product', 'from', 'to'].forEach(key => {
    const input = $('#' + key);
    if (!input) return;
    input.onchange = () => {
      filters[key] = input.value;
      if (key === 'category') { filters.product = ''; productOptions(); }
      compare = null;
      draw();
    };
  });
  $('#reset').onclick = () => {
    Object.keys(filters).forEach(k => { filters[k] = ''; if ($('#' + k)) $('#' + k).value = ''; });
    productOptions(); compare = null; draw();
  };

  // Helper: add a heading and a grid to the page
  function section(title, cls = 'stack') {
    const s = document.createElement('section');
    s.className = 'stack';
    s.innerHTML = `<h2 style="margin:24px 0 0">${esc(title)}</h2><div class="grid ${cls}"></div>`;
    $('#body').appendChild(s);
    return s.lastElementChild;
  }
  // Helper: a card holding a sortable table with a CSV button
  function tableCard(parent, title, takeaway, columns, rows, file, options) {
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `<h3>${esc(title)}</h3>${UI.tag()}<p class="takeaway">${esc(takeaway)}</p><div></div>
      <button class="btn ghost small">Download CSV</button>`;
    parent.appendChild(card);
    UI.table(card.querySelector('div'), columns, rows, options);
    card.querySelector('button:last-child').onclick = () => UI.download(file + '.csv',
      UI.toCSV(columns.map(c => c.title), rows.map(r => columns.map(c => c.value(r) ?? 'Not available'))));
  }

  function draw() {
    Charts.destroyAll();
    $('#body').innerHTML = '';
    const products = data.products.filter(p => (!filters.category || p.category === filters.category) && (!filters.product || p.id === filters.product));
    const ids = new Set(products.map(p => p.id));
    const reviews = data.reviews.filter(r => ids.has(r.productId) &&
      (!filters.from || (validDate(r) && r.date >= filters.from)) && (!filters.to || (validDate(r) && r.date <= filters.to)));
    if (!reviews.length) { $('#body').innerHTML = '<div class="card state">No reviews match these filters.</div>'; return; }

    // Per product results, used by several sections
    const stats = products.map(p => {
      const list = reviews.filter(r => r.productId === p.id), s = Scoring.summary(list);
      return { p, list, ...s, change: s.enough && s.trueScore !== null ? s.trueScore - s.unweighted : null };
    }).filter(x => x.count);
    const scored = stats.filter(x => x.change !== null);
    const months = [...new Set(reviews.filter(validDate).map(r => r.date.slice(0, 7)))].sort();
    const inMonth = m => reviews.filter(r => validDate(r) && r.date.startsWith(m));
    const total = Scoring.summary(reviews), avgTrue = Scoring.avg(scored.map(x => x.trueScore));

    // ---------- 1. Key numbers as tabs with one large chart ----------
    const metrics = {
      total: { name: 'Total reviews', value: reviews.length, unit: 'Reviews (count)', of: list => list.length },
      high: { name: 'High fake risk', value: fmt(total.highShare) + '%', unit: 'High-risk reviews (%)', of: list => pct(list.filter(r => level(r) === 'High').length, list.length) },
      positive: { name: 'Positive', value: fmt(total.positiveShare) + '%', unit: 'Positive reviews (%)', of: list => pct(list.filter(r => r.sentiment === 'positive').length, list.length) },
      score: { name: 'Average TrueScore', value: fmt(avgTrue), unit: 'TrueScore (0-100)', of: list => list.length >= Scoring.MIN_REVIEWS ? round(Scoring.trueScore(list)) : null }
    };
    const key = section('Key numbers');
    key.insertAdjacentHTML('beforeend', `<div>${UI.tag()}<div class="tabs">${Object.entries(metrics).map(([id, m]) =>
      `<button class="tab" data-tab="${id}" aria-pressed="${id === tab}">${m.name}<strong>${esc(m.value)}</strong></button>`).join('')}</div>
      <p class="small muted">Average TrueScore is the mean of the product scores (products with at least ${Scoring.MIN_REVIEWS} reviews).</p></div><div id="bigChart"></div>`);
    let bigChart = null;
    function drawBig() {
      const m = metrics[tab], byMonth = months.length > 1;
      // Without dates, compare categories instead of months
      const groups = byMonth ? months.map(x => [x, inMonth(x)])
        : data.categories.map(c => [c.name, reviews.filter(r => (UI.product(r.productId) || {}).category === c.id)]).filter(g => g[1].length);
      const values = groups.map(g => m.of(g[1]));
      const known = values.map((v, i) => ({ v, name: groups[i][0] })).filter(x => x.v !== null).sort((a, b) => b.v - a.v);
      const holder = key.querySelector('#bigChart');
      if (bigChart) bigChart.remove();
      holder.innerHTML = '';
      bigChart = Charts.card(holder, {
        title: `${tab === 'score' ? 'TrueScore of all reviews' : m.name} by ${byMonth ? 'month' : 'category'}`,
        file: 'analysis_key_' + tab, type: byMonth ? 'line' : 'bar', height: 340,
        xTitle: byMonth ? 'Month' : 'Category', yTitle: m.unit, max: tab === 'total' ? undefined : 100,
        takeaway: known.length ? `Highest: ${known[0].name} (${known[0].v}). Lowest: ${known[known.length - 1].name} (${known[known.length - 1].v}).` : 'Not enough reviews per group.',
        labels: groups.map(g => g[0]), datasets: [{ label: m.name, data: values, color: tab === 'score' ? C.trueScore : C.neutralBar }]
      });
    }
    key.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => {
      tab = b.dataset.tab;
      key.querySelectorAll('[data-tab]').forEach(x => x.setAttribute('aria-pressed', x === b));
      drawBig();
    });
    drawBig();

    // ---------- 2. Raw vs TrueScore ----------
    const raw = section('Raw score vs TrueScore');
    const changes = [...scored].sort((a, b) => Math.abs(b.change) - Math.abs(a.change));
    Charts.card(raw, {
      title: 'Unweighted score and TrueScore per product', file: 'analysis_raw_vs_truescore', horizontal: true,
      height: Math.max(220, scored.length * 34 + 70), xTitle: 'Score (0-100)', yTitle: 'Product', max: 100,
      takeaway: changes.length ? `Weighting changes ${changes[0].p.name} the most, by ${Math.abs(changes[0].change).toFixed(1)} points. ${stats.length - scored.length} product(s) have too few reviews to score.` : 'No product has enough reviews.',
      labels: scored.map(x => x.p.name),
      datasets: [{ label: 'Unweighted', data: scored.map(x => round(x.unweighted)), color: C.unweighted },
        { label: 'TrueScore', data: scored.map(x => round(x.trueScore)), color: C.trueScore }]
    });
    const signed = v => (v > 0 ? '+' : '') + v.toFixed(1);
    tableCard(raw, 'Biggest score changes after weighting', 'A negative change means the weighted score is lower than the plain average.', [
      { title: 'Product', value: x => x.p.name },
      { title: 'Unweighted', value: x => round(x.unweighted) },
      { title: 'TrueScore', value: x => round(x.trueScore) },
      { title: 'Change (points)', value: x => round(x.change), show: x => signed(x.change) },
      { title: 'High risk (%)', value: x => round(x.highShare) }
    ], changes.slice(0, 8), 'analysis_biggest_changes');

    // ---------- 3. Distributions ----------
    const dist = section('Sentiment and fake risk', 'g2');
    const sentCounts = CLASSES.map(c => reviews.filter(r => r.sentiment === c).length);
    const topClass = sentCounts.indexOf(Math.max(...sentCounts));
    Charts.card(dist, {
      title: 'Sentiment distribution', file: 'analysis_sentiment', xTitle: 'Sentiment', yTitle: 'Reviews (count)',
      takeaway: `The largest group is ${CLASSES[topClass]} (${pct(sentCounts[topClass], reviews.length)}% of reviews).`,
      labels: CLASSES, datasets: [{ label: 'Reviews', data: sentCounts, colors: CLASSES.map(c => C[c]) }]
    });
    // Histogram: 20 bins of width 5, so the 35 and 65 limits fall on bin edges
    const bins = Array.from({ length: 20 }, (_, i) => [i * 5, i === 19 ? 100 : i * 5 + 4]);
    const binCounts = bins.map(([lo, hi]) => reviews.filter(r => { const v = Scoring.fakeRisk(r.fakeProbability); return v >= lo && v <= hi; }).length);
    Charts.card(dist, {
      title: 'Fake-risk histogram', file: 'analysis_risk_histogram', xTitle: 'Fake Risk (0-100)', yTitle: 'Reviews (count)', stacked: true,
      takeaway: `${pct(reviews.filter(r => level(r) === 'Low').length, reviews.length)}% of reviews are low risk and ${fmt(total.highShare)}% are high risk.`,
      labels: bins.map(b => b.join('-')),
      datasets: LEVELS.map(l => ({ label: l + ' risk', color: C[l], data: bins.map((b, i) => Scoring.riskLevel(b[0]) === l ? binCounts[i] : 0) }))
    });
    const byLevel = LEVELS.map(l => reviews.filter(r => level(r) === l));
    const positiveBy = byLevel.map(list => pct(list.filter(r => r.sentiment === 'positive').length, list.length));
    Charts.card(dist, {
      title: 'Sentiment split by risk level', file: 'analysis_sentiment_by_risk', xTitle: 'Risk level', yTitle: 'Reviews in level (%)', stacked: true, max: 100,
      takeaway: positiveBy[0] !== null && positiveBy[2] !== null
        ? `Positive reviews are ${positiveBy[2]}% of high-risk reviews and ${positiveBy[0]}% of low-risk reviews.` : 'One of the risk groups is empty, so they cannot be compared.',
      labels: LEVELS.map((l, i) => `${l} (n=${byLevel[i].length})`),
      datasets: CLASSES.map(c => ({ label: c, color: C[c], data: byLevel.map(list => pct(list.filter(r => r.sentiment === c).length, list.length)) }))
    });

    // ---------- 4. Trend over time ----------
    const trend = section('Trend over time');
    if (months.length < 2) {
      trend.innerHTML = `<div class="card muted">Hidden: a trend needs review dates in at least two months, and ${hasDates ? 'this selection has fewer' : 'the data has no dates'}.</div>`;
    } else {
      const plain = months.map(m => { const l = inMonth(m); return l.length >= Scoring.MIN_REVIEWS ? round(Scoring.unweighted(l)) : null; });
      const weighted = months.map(m => metrics.score.of(inMonth(m)));
      const gaps = plain.map((v, i) => v === null || weighted[i] === null ? null : Math.abs(weighted[i] - v)).filter(v => v !== null);
      Charts.card(trend, {
        title: 'Monthly unweighted score and TrueScore', file: 'analysis_trend', type: 'line', xTitle: 'Month', yTitle: 'Score (0-100)', max: 100,
        takeaway: gaps.length ? `The two lines differ by ${Scoring.avg(gaps).toFixed(1)} points on average. Months with fewer than ${Scoring.MIN_REVIEWS} reviews are left blank.` : 'No month has enough reviews.',
        labels: months,
        datasets: [{ label: 'Unweighted', data: plain, color: C.unweighted }, { label: 'TrueScore', data: weighted, color: C.trueScore }]
      });
    }

    // ---------- 5. Category comparison ----------
    const category = section('Category comparison', 'g2');
    const cats = data.categories.map(c => {
      const own = stats.filter(x => x.p.category === c.id), list = own.flatMap(x => x.list);
      return { id: c.id, name: c.name, list, score: round(Scoring.avg(own.filter(x => x.change !== null).map(x => x.trueScore))), high: pct(list.filter(r => level(r) === 'High').length, list.length) };
    }).filter(c => c.list.length);
    [['score', 'Average TrueScore by category', 'TrueScore (0-100)', 'highest average TrueScore'],
      ['high', 'High-risk reviews by category', 'High-risk reviews (%)', 'largest high-risk share']].forEach(([field, title, unit, words]) => {
      const best = cats.filter(c => c[field] !== null).sort((a, b) => b[field] - a[field])[0];
      Charts.card(category, {
        title, file: 'analysis_category_' + field, xTitle: 'Category', yTitle: unit, max: 100,
        takeaway: best ? `${best.name} has the ${words} (${best[field]}).` : 'Not enough reviews.',
        labels: cats.map(c => c.name), datasets: [{ label: unit, data: cats.map(c => c[field]), colors: cats.map(c => Charts.categoryColor(c.id)) }]
      });
    });

    // ---------- 6. Length and words ----------
    const text = section('Review length and common words', 'g2');
    const lengths = byLevel.map(list => round(Scoring.avg(list.map(r => Scoring.words(r.text).length))));
    const length = Charts.card(text, {
      title: 'Average review length by risk level', file: 'analysis_length', xTitle: 'Risk level', yTitle: 'Words per review',
      takeaway: lengths[0] !== null && lengths[2] !== null ? `High-risk reviews average ${lengths[2]} words and low-risk reviews ${lengths[0]}.` : 'One of the risk groups is empty.',
      labels: LEVELS, datasets: [{ label: 'Average words', data: lengths, colors: LEVELS.map(l => C[l]) }]
    });
    length.style.gridColumn = '1 / -1';
    [0, 2].forEach(i => {
      const list = byLevel[i], counts = {};
      list.forEach(r => new Set(Scoring.keywords(r.text)).forEach(w => counts[w] = (counts[w] || 0) + 1));
      const common = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 10);
      Charts.card(text, {
        title: `Most common words: ${LEVELS[i].toLowerCase()} risk`, file: 'analysis_words_' + LEVELS[i].toLowerCase(), horizontal: true, height: 340,
        xTitle: 'Reviews containing the word (%)', yTitle: 'Word', max: 100,
        takeaway: common.length ? `"${common[0][0]}" appears in ${pct(common[0][1], list.length)}% of these reviews.` : 'No reviews in this group.',
        labels: common.map(c => c[0]), datasets: [{ label: 'Share of reviews (%)', data: common.map(c => pct(c[1], list.length)), color: C[LEVELS[i]] }]
      });
    });

    // ---------- 7. Ranking table ----------
    const ranking = section('Product ranking');
    const periods = [];   // up to four periods of three months, for the small trend lines
    for (let i = 0; i < months.length; i += 3) periods.push(months.slice(i, i + 3));
    const spark = x => periods.map(ms => { const l = x.list.filter(r => validDate(r) && ms.includes(r.date.slice(0, 7))); return l.length >= 2 ? Scoring.trueScore(l) : null; });
    const columns = [
      { title: 'Product', value: x => x.p.name, show: x => `<a href="#/product/${encodeURIComponent(x.p.id)}">${esc(x.p.name)}</a>` },
      { title: 'TrueScore', value: x => x.enough ? round(x.trueScore) : null, show: x => esc(x.enough ? score(x.trueScore) : 'Not enough reviews') },
      { title: 'Unweighted', value: x => x.enough ? round(x.unweighted) : null, show: x => esc(x.enough ? score(x.unweighted) : 'Not enough reviews') },
      { title: 'High risk (%)', value: x => round(x.highShare) },
      { title: 'Reviews', value: x => x.count }
    ];
    if (periods.length > 1) columns.push({ title: 'TrueScore trend (3-month steps)', value: x => spark(x).map(v => v === null ? '-' : v.toFixed(0)).join(' / '), show: x => Charts.sparkline(spark(x)) });
    tableCard(ranking, 'Ranking by TrueScore', 'Click a column title to sort. Trend points need at least 2 reviews and are only a rough guide.', columns, stats, 'analysis_ranking', { sort: 1, dir: -1 });

    // ---------- 8. Compare products ----------
    const cmp = section('Compare products');
    if (stats.length < 2) cmp.innerHTML = '<div class="card muted">Choose filters that include at least two products to compare.</div>';
    else {
      if (!compare) compare = [changes[0]?.p.id || stats[0].p.id, (stats.find(x => x.p.id !== (changes[0]?.p.id || stats[0].p.id))).p.id, ''];
      cmp.innerHTML = `<div class="card row">${[0, 1, 2].map(i => `<label>Product ${i + 1}${i === 2 ? ' (optional)' : ''}<select data-cmp="${i}"><option value="">None</option>${stats.map(x =>
        `<option value="${esc(x.p.id)}" ${compare[i] === x.p.id ? 'selected' : ''}>${esc(x.p.name)}</option>`).join('')}</select></label>`).join('')}</div><div class="stack" id="cmpOut"></div>`;
      let cards = [];
      const drawCompare = () => {
        const chosen = [...new Set(compare.filter(Boolean))].map(id => stats.find(x => x.p.id === id));
        const out = cmp.querySelector('#cmpOut');
        out.innerHTML = '';
        if (chosen.length < 2) { out.innerHTML = '<div class="card muted">Choose two or three different products.</div>'; return; }
        const grid = document.createElement('div'); grid.className = 'grid g2'; out.appendChild(grid);
        [['Scores compared', 'Score (0-100)', ['Unweighted', 'TrueScore'], x => [x.enough ? round(x.unweighted) : null, x.enough ? round(x.trueScore) : null], 'compare_scores'],
          ['Review shares compared', 'Reviews (%)', ['Positive', 'High risk'], x => [round(x.positiveShare), round(x.highShare)], 'compare_shares']].forEach(([title, unit, labels, values, file]) => {
          const lead = chosen.map(x => ({ name: x.p.name, v: values(x)[1] })).filter(x => x.v !== null).sort((a, b) => b.v - a.v)[0];
          cards.push(Charts.card(grid, {
            title, file, xTitle: 'Measure', yTitle: unit, max: 100,
            takeaway: lead ? `${lead.name} has the highest ${labels[1]} value (${lead.v}).` : 'Not enough reviews.',
            labels, datasets: chosen.map((x, i) => ({ label: x.p.name, color: C.series[i], data: values(x) }))
          }));
        });
        tableCard(out, 'Side by side', 'Values for the selected products.', [
          { title: 'Product', value: x => x.p.name }, ...columns.slice(1, 5),
          { title: 'Positive (%)', value: x => round(x.positiveShare) }
        ], chosen, 'compare_table');
      };
      cmp.querySelectorAll('[data-cmp]').forEach(s => s.onchange = () => { compare[+s.dataset.cmp] = s.value; drawCompare(); });
      drawCompare();
    }

    // ---------- 9. Key findings ----------
    const findings = [];
    findings.push(`This selection has ${reviews.length} reviews of ${stats.length} product(s).`);
    if (changes.length) {
      const lower = scored.filter(x => x.change < -0.5).length, higher = scored.filter(x => x.change > 0.5).length;
      findings.push(`After weighting, products scoring lower: ${lower}; higher: ${higher}; within half a point of their plain average: ${scored.length - lower - higher}.`);
      findings.push(`The largest change is ${changes[0].p.name}: ${changes[0].unweighted.toFixed(1)} unweighted and ${changes[0].trueScore.toFixed(1)} TrueScore.`);
    }
    findings.push(`${fmt(total.highShare)}% of reviews are in the high-risk group and ${fmt(total.positiveShare)}% are positive.`);
    if (positiveBy[0] !== null && positiveBy[2] !== null) findings.push(`The share of positive reviews is ${positiveBy[2]}% in the high-risk group and ${positiveBy[0]}% in the low-risk group.`);
    const negative = reviews.filter(r => r.sentiment === 'negative');
    if (negative.length) findings.push(`${pct(negative.filter(r => level(r) === 'Low').length, negative.length)}% of negative reviews are low risk, so a complaint is not treated as fake by itself.`);
    const found = section('Key findings');
    found.innerHTML = `<div class="card">${UI.tag()}<ul class="list">${findings.map(f => `<li><span>${esc(f)}</span></li>`).join('')}</ul>
      <p class="small muted">These sentences describe this data. They do not show causes.</p><button class="btn ghost">Download findings (CSV)</button></div>`;
    found.querySelector('button').onclick = () => UI.download('key_findings.csv', UI.toCSV(['Finding'], findings.map(f => [f])));
  }
  productOptions();
  draw();
};
