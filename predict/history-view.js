(() => {
  'use strict';

  const pageSize = 20;
  const numbers = new Intl.NumberFormat('zh-CN');
  const pct = new Intl.NumberFormat('zh-CN', {maximumFractionDigits:1});
  const safeText = value => String(value ?? '').replace(/[&<>"']/g, ch =>
    ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[ch]);

  function filingURL(record) {
    const archiveCik = record.archiveCik || record.cik;
    if (!/^\d{1,10}$/.test(archiveCik) || !/^\d{10}-\d{2}-\d{6}$/.test(record.accession)) return '';
    return 'https://www.sec.gov/Archives/edgar/data/' + Number(archiveCik) + '/' +
      record.accession.replaceAll('-','') + '/' + record.accession + '.txt';
  }

  function tableRow(record) {
    const year = record.filed.slice(0,4);
    const cik = 'CIK ' + safeText(record.cik);
    const company = safeText(record.company);
    const reference = year + ' 年 · 第 ' + safeText(record.fold) + ' 折';
    const source = filingURL(record);
    return `<tr>
      <th scope="row"><button type="button" class="hist-company" data-cik="${safeText(record.cik)}" aria-label="查看${company || cik}的全部历史申报">${company || cik}</button>
        ${company ? '<small class="hist-sub">'+cik+'</small>' : ''}
        <small class="hist-mobile-date">${safeText(record.filed)}</small></th>
      <td class="hist-filed">${safeText(record.filed)}</td>
      <td class="hist-result"><strong>${pct.format(record.percentile)}%</strong>
        <small class="hist-sub">排序分 ${record.score.toFixed(4)}</small>
        ${record.mdaMissing ? '<small class="hist-missing-input">研究输入缺少 MD&amp;A</small>' : ''}</td>
      <td class="hist-ref">${reference}<small class="hist-sub">参照 ${numbers.format(record.referenceN)} 份</small></td>
      <td class="hist-origin">${source ? '<a href="'+source+'" target="_blank" rel="noopener noreferrer" aria-label="查看 SEC 申报 '+safeText(record.accession)+' 的原件">SEC 原件 ↗</a>' : '—'}
        <small class="hist-sub">${safeText(record.accession)}</small></td>
    </tr>`;
  }

  function mount(container, data) {
    container.replaceChildren();
    if (!Array.isArray(data?.records) || !Array.isArray(data.annualByYear)) {
      const notice = document.createElement('p');
      notice.className = 'hist-missing';
      notice.textContent = '历史研究索引暂未载入。';
      const report = document.createElement('a');
      report.textContent = '查看已发布的模型评估';
      report.href = 'research.html#models/annual';
      notice.append(' ',report);
      container.append(notice);
      return;
    }

    const rows = data.records;
    const cohorts = [...data.annualByYear].sort((a,b) => a.year-b.year);
    const byDate = [...rows].sort((a,b) => b.filed.localeCompare(a.filed) || a.accession.localeCompare(b.accession));
    const byPercentile = [...byDate].sort((a,b) => b.percentile-a.percentile);
    const peak = Math.max(1,...cohorts.map(c => c.total));
    const indexedYears = new Map();
    for (const r of rows) {
      const year = r.filed.slice(0,4);
      indexedYears.set(year,(indexedYears.get(year)||0)+1);
    }
    const hasNames = rows.some(r => r.company?.trim());
    const coverage = cohorts.length ? cohorts[0].year + '—' + cohorts[cohorts.length-1].year : '';
    const eventCount = cohorts.reduce((sum,c) => sum+c.positives,0);
    const yearButtons = cohorts.map(c => {
      const year = String(c.year);
      const label = year+' 年，正式评估 '+numbers.format(c.total)+' 份年报，其中 '+numbers.format(c.positives)+' 份在随访期内记录事件。筛选此年';
      return `<button type="button" class="hist-year" data-year="${safeText(year)}" aria-pressed="false" aria-label="${safeText(label)}">
        <span class="hist-year-name">${safeText(year)}</span><span class="hist-track" aria-hidden="true"><i style="width:${100*c.total/peak}%"></i></span>
        <strong>${numbers.format(c.total)}</strong><span class="hist-year-events">${numbers.format(c.positives)}</span></button>`;
    }).join('');

    const root = document.createElement('section');
    root.className = 'hist-view';
    root.innerHTML = `<div class="hist-overview">
      <div class="hist-intro"><h2>年度研究样本</h2>
        <p>${safeText(coverage)} 年提交的 SEC 年报，按申报后 24 个月内记录的 AAER 执法事件评估风险排序。${rows.length === data.annualTotal ? '本名录收录了正式评估的全部年度测试申报。' : '年度正式评估共 '+numbers.format(data.annualTotal)+' 份。'}</p>
        <a class="hist-report" href="research.html#models/annual">查看模型对照与评估指标 ↗</a></div>
      <dl class="hist-stats"><div><dt>可逐份查阅</dt><dd>${numbers.format(rows.length)}<small>份年报</small></dd></div>
        <div><dt>按 CIK 去重</dt><dd>${numbers.format(new Set(rows.map(r => r.cik)).size)}<small>家发行人</small></dd></div>
        <div><dt>随访期内记录事件</dt><dd>${numbers.format(eventCount)}<small>份年报</small></dd></div></dl></div>
      <section class="hist-cohorts"><div class="hist-section-head"><div><h3>年度样本构成</h3>
        <p>按申报年份统计。点击一行可筛选下方名录。</p></div>
        <button type="button" class="hist-all-years" data-year="" aria-pressed="true">全部年份</button></div>
        <div class="hist-chart" role="group" aria-label="按年份筛选">
          <div class="hist-chart-legend" aria-hidden="true"><span>申报年</span><span>正式评估样本</span><span>年报数</span><span>含事件年报¹</span></div>
          ${yearButtons}</div>
        <p class="hist-footnote">¹ 按年报计数。事件以研究收录的 SEC 会计与审计执法公告（AAER）为准，其余完整随访年报记为未标注。</p></section>
      <section class="hist-ledger"><div class="hist-section-head"><div><h3>历史申报名录</h3>
        <p>点击发行人可查看该公司历年申报。分位取同年、同测试折中得分较低的年报占比。每一折使用独立拟合的全文 TF-IDF 模型。${data.annualMissingText ? numbers.format(data.annualMissingText)+' 份历史输入缺少 MD&amp;A，沿用原实验的基线分。' : ''}</p></div></div>
        <div class="hist-tools">
          <label class="hist-search">检索申报<input type="search" placeholder="${hasNames ? '公司名称、CIK 或 SEC 申报编号' : 'CIK 或 SEC 申报编号'}" autocomplete="off"></label>
          <label>同组历史分位<select class="hist-band"><option value="0">全部分位</option><option value="80">80% 及以上</option><option value="95">95% 及以上</option></select></label>
          <label>排列方式<select class="hist-order"><option value="date">最近申报优先</option><option value="pct">组内分位由高至低</option></select></label>
          <button type="button" class="hist-reset">重置筛选</button>
        </div>
        <p class="hist-summary" role="status"></p>
        <div class="hist-table-wrap"><table><caption class="hist-sr">历史年度测试申报及其同年、同折模型结果</caption>
          <thead><tr><th scope="col">发行人</th><th class="hist-filed" scope="col">申报日</th><th scope="col">同组分位 / 排序分</th><th scope="col">参照组</th><th scope="col">申报来源</th></tr></thead>
          <tbody></tbody></table></div>
        <p class="hist-empty" hidden>没有符合条件的历史申报。可以调整年份、分位或检索词。</p>
        <div class="hist-pagination"><button type="button" class="hist-prev">上一页</button>
          <label>第 <input type="number" class="hist-page" min="1" step="1" aria-label="跳到指定页"> / <span class="hist-pages"></span> 页</label>
          <button type="button" class="hist-next">下一页</button></div></section>`;
    container.append(root);
    const find = selector => root.querySelector(selector);
    const search = find('.hist-search input');
    const band = find('.hist-band'), order = find('.hist-order');
    const pageInput = find('.hist-page');
    const previous = find('.hist-prev'), next = find('.hist-next');
    const yearChoices = Array.from(root.querySelectorAll('[data-year]'));
    let year = '', page = 1, matches = [];

    function renderPage() {
      const pages = Math.max(1,Math.ceil(matches.length/pageSize));
      page = Math.min(page, pages);
      const offset = (page-1)*pageSize;
      const batch = matches.slice(offset, offset+pageSize);
      find('tbody').innerHTML = batch.map(tableRow).join('');
      find('.hist-table-wrap').hidden = !matches.length;
      find('.hist-empty').hidden = matches.length > 0;
      find('.hist-pagination').hidden = matches.length <= pageSize;
      pageInput.max = String(pages);
      pageInput.value = String(page);
      find('.hist-pages').textContent = numbers.format(pages);
      previous.disabled = page === 1;
      next.disabled = page >= pages;
      const count = numbers.format(matches.length);
      const scope = year ? year+' 年' : '全部年份';
      const available = year ? indexedYears.get(year)||0 : rows.length;
      find('.hist-summary').textContent = scope + '可查 ' + numbers.format(available) + ' 份 · 符合筛选 ' + count + ' 份' +
        (batch.length ? ' · 显示第 '+numbers.format(offset+1)+'–'+numbers.format(offset+batch.length)+' 份' : '');
    }

    function filterRows() {
      const query = search.value.trim().toLowerCase();
      const compact = query.replaceAll('-','');
      const exactIssuer = /^cik\s*[:：]?\s*(\d{1,10})$/.exec(query)?.[1].padStart(10,'0');
      const threshold = Number(band.value);
      const sorted = order.value === 'date' ? byDate : byPercentile;
      matches = sorted.filter(r => (!year || r.filed.startsWith(year)) && r.percentile >= threshold &&
        (exactIssuer ? r.cik === exactIssuer : !query || r.cik.includes(query) || r.accession.includes(query) ||
          (compact && r.accession.replaceAll('-','').includes(compact)) || r.company?.toLowerCase().includes(query)));
      page = 1;
      find('.hist-reset').disabled = !year && !query && !threshold && order.value === 'date';
      for (const button of yearChoices) button.setAttribute('aria-pressed',String(button.dataset.year === year));
      renderPage();
    }

    for (const button of yearChoices) button.addEventListener('click',() => {year = button.dataset.year; filterRows();});
    find('tbody').addEventListener('click',event => {
      const issuer = event.target.closest('button[data-cik]');
      if (!issuer) return;
      year = ''; band.value = '0'; order.value = 'date';
      search.value = 'CIK '+issuer.dataset.cik;
      filterRows(); search.focus();
    });
    search.addEventListener('input',filterRows);
    band.addEventListener('change',filterRows);
    order.addEventListener('change',filterRows);
    find('.hist-reset').addEventListener('click',() => {
      year = ''; search.value = ''; band.value = '0'; order.value = 'date';
      filterRows(); search.focus();
    });
    previous.addEventListener('click',() => {page--; renderPage(); if (previous.disabled) pageInput.focus();});
    next.addEventListener('click',() => {page++; renderPage(); if (next.disabled) pageInput.focus();});
    function jump() {
      const target = Number(pageInput.value);
      if (Number.isInteger(target) && target >= 1 && target <= Number(pageInput.max)) page = target;
      renderPage();
    }
    pageInput.addEventListener('change',jump);
    pageInput.addEventListener('keydown',event => {
      if (event.key === 'Enter') {event.preventDefault(); jump();}
    });
    filterRows();
  }

  window.DisclosureHistory = {mount};
})();
