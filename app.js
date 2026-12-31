'use strict';

const study = window.STUDY_RESULTS;
const ui = {page: 'overview', cohort: 'annual', metric: 'ap', encoder: 'BGE', agentMetric: 'mean'};
const pages = {overview: '研究总览', models: '模型对照', evidence: '证据定位', agent: '智能体验证'};
const cohorts = [
  {key: 'annual', label: '年度'},
  {key: 'quarter', label: '季度'},
  {key: 'external', label: '外部'}
];
const experiment = {
  annual: {page: 29, source: '表 7.1', subtitle: '2019—2022 年公开的年报 · 24 个月观察窗',
    controls: ['年度宏平均 AP', '预算内期望命中数'], limits: [0.012, 8],
    conclusion: '排序不同，预算内命中相同',
    interpretation: '全文 TF-IDF 的年度宏平均 AP 最高。逐年仅复核前 5% 时，它与 FinBERT 联合模型均期望命中 8 条已记录正例，共有 60 条未入选。'},
  quarter: {page: 30, source: '表 7.2', subtitle: '公司隔离历史测试 · 1,990 条季度记录',
    controls: ['平均精确率 AP', '前 100 期望命中数'], limits: [0.16, 20],
    conclusion: '类型化证据未超过原始词线索',
    interpretation: '类型化证据相对财务与 TF-IDF 的 AP 提高 0.009845，调整后的区间跨零。原始词线索的 AP 略高，前 100 个名额也多命中 1 条。'},
  external: {page: 33, source: '表 7.3–7.4', subtitle: '报告主表 3 组模型 · 11 家事件公司、43 家参考公司',
    controls: ['平均精确率 AP', 'AUROC'], limits: [0.4, 1],
    conclusion: '外部样本上的增益仍不确定',
    interpretation: '冻结融合的 AP 高于可用性对照，低于原始特征基线。与可用性对照相比，AP 和 AUROC 两项配对差的 95% 区间均跨零。'}
};

// Each symbol is used as a small interface icon. Plot values live in data.js.
const iconPaths = {
  'arrow-up-right': 'M6 18 18 6 M7 6h11v11',
  'arrow-right': 'M4 12h15m-6-6 6 6-6 6',
  'chevron-right': 'm9 5 7 7-7 7',
  book: 'M3 5q4-2 9 1 5-3 9-1v14q-5-2-9 1-5-3-9-1z M12 6v14',
  file: 'M6 3h8l5 5v13H6z M14 3v6h5 M9 13h7 M9 16h5',
  layers: 'm3 8 9-5 9 5-9 5z M3 12l9 5 9-5 M3 16l9 5 9-5',
  activity: 'M3 18h18 M5 15l5-6 4 3 5-7 M16 5h3v3',
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  database: 'M4 6c0-4 16-4 16 0s-16 4-16 0z M4 6v12c0 4 16 4 16 0V6 M4 12c0 4 16 4 16 0',
  scan: 'M8 3H3v5 M16 3h5v5 M3 16v5h5 M21 16v5h-5 M6 12h12 M8 9h8 M8 15h6',
  workflow: 'M3 9h6v6H3z M15 3h6v6h-6z M15 15h6v6h-6z M9 12h3V6h3 M12 12v6h3',
  globe: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z M3 12h18 M12 3c-6 5-6 13 0 18 6-5 6-13 0-18z',
  bars: 'M4 20h16 M6 16v-5 M12 16V4 M18 16V8',
  check: 'm4 12 5 5L20 6',
  search: 'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0z M15 15l6 6',
  filter: 'M3 5h18l-7 8v5l-4 3v-8z',
  target: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0z',
  calendar: 'M3 5h18v16H3z M3 10h18 M8 3v4 M16 3v4 M7 14h3 M13 14h3'
};

function icon(name, size = 18) {
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${iconPaths[name] || iconPaths.file}"/></svg>`;
}
function pdfLink(page, label) {
  return `<a class="source-link" href="${study.sources.report}#page=${page}" target="_blank" rel="noopener">${label} ${icon('arrow-up-right', 13)}</a>`;
}
function panelHead(title, desc, extra = '') {
  return `<header class="panel-head"><div><h2>${title}</h2>${desc ? `<p>${desc}</p>` : ''}</div>${extra}</header>`;
}
function segmented(items, selected, action, label) {
  const buttons = items.map(item => `<button type="button" data-action="${action}" data-value="${item.key}" aria-pressed="${String(selected) === item.key}">${item.label}</button>`);
  return `<div class="segmented" role="group" aria-label="${label}">${buttons.join('')}</div>`;
}
function table(headers, rows) {
  return `<div class="table-wrap" role="region" aria-label="${headers.join('、')}" tabindex="0"><table>
    <thead><tr>${headers.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(row => `<tr>${row.map((v, i) => i === 0 ? `<th scope="row">${v}</th>` : `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody>
  </table></div>`;
}
function bars(rows, {max, ticks, format, unit}) {
  const highest = Math.max(...rows.map(item => item.value));
  const entries = rows.map(({name, value}) => {
    const best = value === highest ? ' best' : '';
    return `<div class="bar-row"><div class="bar-label">${name}</div>
      <div class="bar-track" aria-hidden="true"><span class="bar${best}" style="--width:${100 * value / max}%"></span></div>
      <div class="bar-value${best}">${format(value)}</div></div>`;
  });
  const axis = ticks.map(v => `<span style="left:${100*v/max}%">${Number(v.toFixed(4))}</span>`).join('');
  return `<div class="chart-unit">${unit}</div><div class="bar-plot" style="--grid-size:${100/(ticks.length-1)}%" role="group" aria-label="${unit}对照">
    ${entries.join('')}<div class="bar-axis" aria-hidden="true"><span></span><div class="bar-axis-scale">${axis}</div></div></div>`;
}
const number = value => value.toLocaleString('zh-CN');
function cohortSwitcher(full = false) {
  const items = full ? cohorts.map(x => ({key: x.key, label: study[x.key].title})) : cohorts;
  return segmented(items, ui.cohort, 'cohort', '实验队列');
}
function chartPanel(detailed) {
  const {cohort, metric} = ui;
  const set = study[cohort], meta = experiment[cohort];
  const models = set.models.filter(model => model.mainTable !== false);
  const metricIndex = detailed && metric !== 'ap' ? 1 : 0;
  const field = metricIndex === 0 ? 'ap' : cohort === 'external' ? 'auc' : 'hits';
  const top = meta.limits[metricIndex];
  const unit = field === 'ap' ? meta.controls[metricIndex] + ' · 数值越高，已记录正例整体越靠前' : meta.controls[metricIndex];
  const select = `<select id="model-metric" aria-label="比较指标">${meta.controls.map((v,i) => `<option value="${i ? 'secondary' : 'ap'}" ${metricIndex === i ? 'selected' : ''}>${v}</option>`).join('')}</select>`;
  return `<section class="panel model-chart">
    ${panelHead(detailed ? set.title : '模型表现对照', meta.subtitle, detailed ? select : cohortSwitcher())}
    <div class="panel-body">
    ${bars(models.map(m => ({name:m.name, value:m[field]})), {max:top, ticks:[0,top/4,top/2,top*3/4,top], format:v => field === 'hits' ? number(v) : v.toFixed(6), unit})}
    </div><div class="panel-foot">${pdfLink(meta.page, '来源 · ' + meta.source)}
    ${detailed ? '<span>同一测试队列内比较</span>' : `<a class="detail-link" href="#models/${cohort}">查看实验明细 ${icon('arrow-right',14)}</a>`}</div>
  </section>`;
}
function statCard(label, symbol, value, unit, detail, url) {
  return `<a class="stat" href="${url}"><div class="stat-top"><span class="stat-icon">${icon(symbol,17)}</span>${label}</div>
    <div class="stat-value"><strong>${number(value)}</strong><small>${unit}</small></div><div class="stat-detail">${detail}</div></a>`;
}
function finding(symbol, title, text, url) {
  return `<a class="finding" href="${url}"><span class="finding-icon">${icon(symbol,21)}</span><div><strong>${title}</strong><p>${text}</p></div>${icon('chevron-right',14)}</a>`;
}
function overview() {
  const cohortFinding = {
    annual: ['前 5% 复核预算内，两种模型命中相同','全文 TF-IDF 与 FinBERT 联合模型均期望命中 8 条已记录正例。'],
    quarter: ['前 100 个名额中，原始词线索多命中 1 条','原始词线索期望命中 19 条，类型化证据期望命中 18 条。'],
    external: ['外部样本中，原始特征基线的 AP 最高','冻结融合相对可用性对照的 AP 和 AUROC 增量区间均跨零。']
  }[ui.cohort];
  return `<section class="hero" aria-labelledby="research-title">
    <div class="hero-text"><div class="hero-kicker">金融文本分析 · 研究总览</div>
    <h1 id="research-title">上市公司违规预警研究</h1>
    <p>结合年报文本与财务数据，检验模型能否将已记录的违规事件排在复核队列前列，并追溯判断所依据的原文。</p>
    <div class="hero-tags"><span>${icon('file',13)} 年报 MD&amp;A</span><span>${icon('bars',13)} 财务指标</span><span>${icon('scan',13)} 原文证据</span></div></div>
    <img class="hero-art" src="assets/disclosure.png" alt="" width="1260" height="690">
  </section>
  <section class="stats" aria-label="各实验的评价规模">
    ${statCard('年度测试年报','file',study.annual.sample,'份','2019—2022 年 · 68 条已记录正例','#models/annual')}
    ${statCard('季度测试记录','layers',study.quarter.sample,'条','公司隔离划分 · 114 条阳性记录','#models/quarter')}
    ${statCard('原文定位样本','scan',study.evidence.companies,'家公司','224 对指标 · 448 个证据查询','#evidence')}
    ${statCard('外部回溯样本','globe',study.external.sample,'家公司','11 家事件公司 · 43 家参考公司','#models/external')}
  </section>
  <div class="split">${chartPanel(false)}
    <aside class="panel"><div class="panel-head"><h2>核心发现</h2></div><div class="findings">
      ${finding('target',cohortFinding[0],cohortFinding[1],'#models/' + ui.cohort)}
      ${finding('scan','核对主体角色，改善原文定位','BGE 与 Qwen 的参考支持率分别提高 18.70 和 17.98 个百分点。','#evidence')}
      ${finding('workflow','逐轮反馈未带来稳定的排序收益','三次划分中，反馈组的平均 AP 低于固定搜索和反馈屏蔽组。','#agent')}
    </div></aside>
  </div>
  <div class="section-title"><h2>延伸实验</h2></div>
  <div class="highlights">
    <a class="highlight" href="#evidence"><div><strong>原文证据如何定位？</strong><p>切换 BGE 和 Qwen，观察期间、主体角色和范围继承的影响。</p></div>${icon('arrow-right',20)}</a>
    <a class="highlight" href="#agent"><div><strong>智能体能否改进研究决策？</strong><p>比较三次方案选择，查看 64 条片段分类与历史引句核验。</p></div>${icon('arrow-right',20)}</a>
  </div>`;
}
function yearMatrix() {
  const set = study.annual;
  const cells = set.models.flatMap(m => m.yearAP);
  const max = Math.max(...cells);
  const rows = set.models.map(m => {
    const values = m.yearAP.map(v => {
      const t = v/max;
      const rgb = [0,1,2].map(i => Math.round([242,248,240][i]*(1-t) + [25,100,77][i]*t));
      return `<td style="--cell:rgb(${rgb.join(',')});--fg:${t > .67 ? 'white' : '#162f23'}">${v.toFixed(6)}</td>`;
    });
    return `<tr><th scope="row">${m.name}</th>${values.join('')}</tr>`;
  });
  const head = set.years.map(y => `<th scope="col">${y} 年</th>`).join('');
  return `<section class="panel">${panelHead('同一模型在各年份的表现','按年计算 AP，颜色越深表示同一张表中的数值越高。')}
    <div class="panel-body"><div class="table-wrap matrix" tabindex="0" role="region" aria-label="各模型分年度 AP"><table><thead><tr><th scope="col">模型</th>${head}</tr></thead><tbody>${rows.join('')}</tbody></table></div>
    <p class="source-caption">各年已记录正例 / 年报数：${set.years.map((y,i) => `${y} 年 ${set.yearPositives[i]} / ${number(set.yearSamples[i])}`).join('，')}。</p></div>
    <div class="panel-foot">${pdfLink(29,'来源 · 图 7.1e')}</div></section>`;
}
function modelsPage() {
  const set = study[ui.cohort], meta = experiment[ui.cohort];
  const external = ui.cohort === 'external';
  const metricPhrase = ui.cohort === 'annual' ? '每年先计算 AP，再对 4 个测试年份等权平均。' : 'AP 按召回率的增量对各阈值的精确率加权。';
  const places = external ? 4 : 6;
  const intervals = set.intervals.map(i => [i.name, i.delta.toFixed(places), `[${i.low.toFixed(places)}, ${i.high.toFixed(places)}]`]);
  const summary = ui.cohort === 'annual' ? ['8 / 68','已记录正例入选'] : ui.cohort === 'quarter' ? ['18 / 100','类型化证据模型的期望命中 / 名额'] : ['0.268426','冻结融合 AP'];
  const fullRows = set.models.filter(m => m.mainTable !== false).map(m => [m.name, m.ap.toFixed(6), external ? m.auc.toFixed(6) : m.hits]);
  return `<header class="page-title"><h1>预测模型对照</h1><p>在同一批样本中，对照整体排序、有限复核名额下的命中与统计区间。三个队列的标签和评价单位各自独立。</p></header>
  <div class="context-switch">${cohortSwitcher(true)}</div>
  <div class="split">${chartPanel(true)}
    <aside class="insight"><h3>${meta.conclusion}</h3><div class="insight-value">${summary[0]}</div><div class="stat-detail">${summary[1]}</div><p>${meta.interpretation}</p>${pdfLink(meta.page, '查阅报告分析')}</aside>
  </div>
  <div class="detail-stack">
  <section class="panel">${panelHead('评价口径与数值',set.scope)}
    <div class="panel-body">${table(['模型',set.metric,external ? 'AUROC' : (ui.cohort === 'annual' ? '711 个名额期望命中' : '前 100 期望命中')],fullRows)}
    <p class="inline-note">${metricPhrase}${ui.cohort === 'annual' ? ' 每年复核前 5%，合计 711 份。边界同分按期望计数。未标注年报中仍可能存在违规。' : ui.cohort === 'quarter' ? ' 季度模型共用 79 个财务变量和来源可用性标记，保留缺文本记录。' : ' 外部样本经过逐批扩展，旧批结果已知，指标用于回溯评价。'}</p></div></section>
  ${ui.cohort === 'annual' ? yearMatrix() : ''}
  <section class="panel">${panelHead('增量是否稳定？',`配对差及 ${set.confidence} 区间`)}
  <div class="panel-body">${table(['比较项','差值','区间'],intervals)}
  <p class="inline-note">${ui.cohort === 'annual' ? '预设条件要求两项 AP 差的区间下界均大于零。财务与 TF-IDF 对照的区间跨零，未达到联合判据。' : ui.cohort === 'quarter' ? '类型化证据与财务加 TF-IDF 的区间跨零，实验未确立稳定增量。' : '两项区间均包含零，在这 54 家公司中尚无法确立融合模型的稳定增益。'}</p></div></section></div>`;
}
function render() {
  const draw = {overview, models: modelsPage, evidence: renderEvidence, agent: renderAgent};
  document.querySelector('#content').innerHTML = draw[ui.page]();
  document.title = pages[ui.page] + ' · 披露观测台';
  document.querySelectorAll('.main-nav a').forEach(a => {
    if (a.hash === '#' + ui.page) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  });
}
function route() {
  const [page, cohort] = location.hash.slice(1).split('/');
  ui.page = Object.hasOwn(pages,page) ? page : 'overview';
  if (Object.hasOwn(experiment, cohort) && ui.cohort !== cohort) {
    ui.cohort = cohort;
    ui.metric = 'ap';
  }
  render();
}
function updateView(action, value) {
  if (action === 'cohort') {
    ui.metric = 'ap';
    ui.cohort = value;
    if (ui.page === 'models') history.replaceState(null,'','#models/' + value);
  } else if (action === 'encoder' || action === 'agentMetric') ui[action] = value;
  render();
  document.querySelector(`button[data-action="${action}"][data-value="${value}"]`)?.focus({preventScroll:true});
}
document.querySelector('.skip-link').addEventListener('click', event => {
  event.preventDefault();
  document.querySelector('#content').focus();
});
document.querySelector('#content').addEventListener('click',event => {
  const button = event.target.closest('button[data-action]');
  if (button) updateView(button.dataset.action, button.dataset.value);
});
document.querySelector('#content').addEventListener('change',event => {
  if (event.target.id === 'model-metric') {
    ui.metric = event.target.value;
    render();
    document.querySelector('#model-metric').focus({preventScroll:true});
  }
});
window.addEventListener('hashchange', () => {
  route();
  document.querySelector('#content').focus({preventScroll:true});
  window.scrollTo(0,0);
});
document.querySelectorAll('[data-icon]').forEach(el => {el.innerHTML = icon(el.dataset.icon,15)});
route();
