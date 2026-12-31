(() => {
  'use strict';

  const dayMs = 86400000;
  const pageSize = 10;
  const percent = new Intl.NumberFormat('zh-CN', {maximumFractionDigits: 1});
  const clock = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
  const statusNames = {ok:'采集完成',partial:'部分索引或披露待核对',error:'采集暂时中断',pending:'等待采集'};
  const accessionPattern = /^\d{10}-\d{2}-\d{6}$/;
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char =>
    ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[char]);

  function dayNumber(date) {
    if (!datePattern.test(date)) return NaN;
    const ms = Date.parse(date + 'T00:00:00Z');
    return Number.isFinite(ms) && new Date(ms).toISOString().slice(0,10) === date ? ms / dayMs : NaN;
  }

  function dayText(day) {
    return new Date(day * dayMs).toISOString().slice(0,10);
  }

  function scoredRecords(snapshot) {
    const records = Array.isArray(snapshot?.records) ? snapshot.records : [];
    const seen = new Set();
    return records.filter(r => {
      if (!r || !accessionPattern.test(r.accession) || seen.has(r.accession) ||
          !Number.isFinite(r.score)) return false;
      seen.add(r.accession);
      return true;
    }).map(r => ({...r, day:dayNumber(r.filed)}))
      .sort((a,b) => (Number.isFinite(b.day) ? b.day : -Infinity) -
        (Number.isFinite(a.day) ? a.day : -Infinity) || a.accession.localeCompare(b.accession))
      .slice(0,200);
  }

  function hasPercentile(r) {
    return Number.isFinite(r.percentile) && r.percentile >= 0 && r.percentile <= 100;
  }

  function distributionHTML(values) {
    const counts = [0,0,0,0,0];
    for (const value of values) counts[Math.min(4, Math.floor(value / 20))]++;
    const maximum = Math.max(1, ...counts);
    return counts.map((count, i) => {
      const label = i === 4 ? '80–100%' : i * 20 + '–<'+ (i+1) * 20 + '%';
      return `<li class="dash-distribution-row"><span>${escape(label)}</span>
        <span class="dash-bar-track" aria-hidden="true"><i style="width:${count/maximum*100}%"></i></span>
        <strong>${count}<small> 份</small></strong></li>`;
    }).join('');
  }

  function volumeChart(rows, first, last) {
    if (!Number.isFinite(first) || !Number.isFinite(last)) {
      return {caption:'按已评分年报的申报日计数', html:'<p class="dash-empty">暂无可展示的申报日期。</p>'};
    }
    const span = last - first + 1;
    const step = Math.ceil(span / 9);
    const counts = Array(Math.ceil(span / step)).fill(0);
    for (const row of rows) if (Number.isFinite(row.day)) counts[Math.floor((row.day-first)/step)]++;
    const max = Math.max(1,...counts);
    const bars = counts.map((count, i) => {
      const start = dayText(first+i*step);
      const end = dayText(Math.min(last, first+(i+1)*step-1));
      const label = start === end ? start : start+' 至 '+end;
      return `<li aria-label="${label}，${count} 份" title="${label} · ${count} 份">
        <div class="dash-column"><i style="height:${count/max*100}%"><b>${count}</b></i></div>
        <span class="dash-axis-label">${start.slice(5).replace('-','/')}</span></li>`;
    }).join('');
    const dateRule = step === 1 ? '按日计数' : '每 '+step+' 天一组，横轴为起日';
    return {caption:dayText(first)+' 至 '+dayText(last)+' · '+dateRule,
      html:'<ol class="dash-columns" aria-label="各时间段已评分年报数">'+bars+'</ol>'};
  }

  function rankRow(row) {
    const percentile = hasPercentile(row) ? percent.format(row.percentile)+'%' : '—';
    const filed = Number.isFinite(row.day) ? row.filed : '—';
    return `<tr>
      <th scope="row"><a class="dash-filing-link" href="#feed/${row.accession}">${escape(row.company || row.accession)}</a>
        <small class="dash-date-mobile">${filed}</small></th>
      <td class="dash-date">${filed}</td><td class="dash-score">${row.score.toFixed(4)}</td>
      <td class="dash-rank${row.percentile >= 80 ? ' dash-rank-high' : ''}">${percentile}</td>
    </tr>`;
  }

  function mount(container, snapshot) {
    container.innerHTML = `<div class="disclosure-dashboard">
      <header class="work-heading dash-heading"><h1>披露数据看板</h1>
        <p>查看已评分 10-K 年报的申报量与风险排序，点选公司可查阅该份年报的评分依据。</p></header>
      <div class="dash-status"><span class="dash-status-label"></span><span class="dash-status-time"></span>
        <details><summary>采集范围</summary><p class="dash-coverage"></p></details></div>
      <div class="dash-controls">
        <div class="dash-period" role="group" aria-label="申报日期范围"><span>申报日期</span>
          <div class="dash-segment"><button type="button" data-days="0" aria-pressed="true">全部</button>
          <button type="button" data-days="7" aria-pressed="false">近 7 天</button>
          <button type="button" data-days="30" aria-pressed="false">近 30 天</button></div></div>
        <label class="dash-search"><span>公司</span><input type="search" placeholder="搜索公司名称或 CIK" autocomplete="off"></label>
      </div>
      <p class="dash-selection" role="status"></p>
      <div class="dash-metrics">
        <div class="dash-metric"><h2>已评分年报</h2><p><strong data-metric="total"></strong><span>份</span></p>
          <small>按 SEC 申报编号计数</small></div>
        <div class="dash-metric"><h2>历史分位中位数</h2><p><strong data-metric="median"></strong></p>
          <small>所选年报在历史参照中的位置</small></div>
        <div class="dash-metric dash-priority"><h2>高分位年报</h2><p><strong data-metric="high"></strong><span>份</span></p>
          <small>历史分位达到 80% 的年报</small></div>
      </div>
      <div class="dash-charts">
        <section class="work-card dash-chart"><h2>已评分年报的申报量</h2>
          <p class="dash-caption dash-volume-caption"></p><div class="dash-volume"></div></section>
        <section class="work-card dash-chart"><h2>历史分位分布</h2>
          <p class="dash-caption dash-distribution-caption"></p>
          <ol class="dash-distribution" aria-label="各历史分位区间的申报数"></ol></section>
      </div>
      <section class="work-card dash-ranking"><div class="dash-rank-heading">
        <div><h2 tabindex="-1" class="dash-table-title">按历史分位查看披露</h2>
          <p class="dash-caption">从高到低排列，分位相同时按申报日期排序。历史分位衡量相对排序，违规概率未经校准。</p></div>
        <span class="dash-table-count"></span></div>
        <div class="dash-table-wrap"><table><thead><tr><th scope="col">公司 / 年报</th><th scope="col" class="dash-date">申报日期</th>
          <th scope="col">排序分</th><th scope="col">历史分位</th></tr></thead>
          <tbody></tbody></table></div><p class="dash-empty dash-ranking-empty" hidden></p>
        <button type="button" class="quiet-btn dash-more" hidden></button></section></div>`;
    const root = container.firstElementChild;
    const get = selector => root.querySelector(selector);
    const text = (selector,value) => { get(selector).textContent = value; };
    const search = get('input[type=search]');
    const periods = Array.from(root.querySelectorAll('[data-days]'));
    const more = get('.dash-more');
    let records = [], days = 0, shown = pageSize;

    function render() {
      const query = search.value.trim().toLowerCase();
      const dates = records.filter(r => Number.isFinite(r.day)).map(r => r.day);
      const last = dates.length ? Math.max(...dates) : NaN;
      const first = dates.length ? (days ? last-days+1 : Math.min(...dates)) : NaN;
      const rows = records.filter(r => (!days || r.day >= first && r.day <= last) &&
        (!query || String(r.company ?? '').toLowerCase().includes(query) || String(r.cik ?? '').includes(query)));
      const values = rows.filter(hasPercentile).map(r => r.percentile).sort((a,b) => a-b);
      const middle = Math.floor(values.length/2);
      const median = values.length % 2 ? values[middle] : (values[middle-1]+values[middle])/2;
      text('[data-metric=total]',rows.length);
      text('[data-metric=median]',Number.isFinite(median) ? percent.format(median)+'%' : '—');
      text('[data-metric=high]',values.filter(value => value >= 80).length);
      const sample = '筛选结果 '+rows.length+' / '+records.length+' 份公开评分 · 看板最多汇总最近 200 份';
      text('.dash-selection',sample + (Number.isFinite(last) ? ' · 时间筛选截至最新申报日 '+dayText(last) : ''));
      const volume = volumeChart(rows,first,last);
      text('.dash-volume-caption',volume.caption);
      get('.dash-volume').innerHTML = volume.html;
      text('.dash-distribution-caption','按历史分位分组 · 有效分位 '+values.length+' 份');
      get('.dash-distribution').innerHTML = distributionHTML(values);

      rows.sort((a,b) => (hasPercentile(b) ? b.percentile : -1) - (hasPercentile(a) ? a.percentile : -1) ||
        (Number.isFinite(b.day) ? b.day : -Infinity) - (Number.isFinite(a.day) ? a.day : -Infinity) ||
        a.accession.localeCompare(b.accession));
      const link = document.activeElement?.closest('.dash-filing-link');
      const focused = link && root.contains(link) ? link.getAttribute('href') : '';
      const moreFocused = document.activeElement === more;
      get('tbody').innerHTML = rows.slice(0,shown).map(rankRow).join('');
      const visible = Math.min(shown,rows.length);
      text('.dash-table-count','显示 '+visible+' / '+rows.length+' 份');
      const empty = get('.dash-ranking-empty');
      empty.hidden = rows.length > 0;
      empty.textContent = records.length ? '当前筛选没有匹配的年报。可切换日期范围或清空搜索。' : '当前快照暂无已评分年报。';
      get('.dash-table-wrap').hidden = !rows.length;
      more.hidden = rows.length <= shown;
      if (!more.hidden) more.textContent = '再显示 '+Math.min(pageSize,rows.length-shown)+' 份';
      if (focused) (get('a[href="'+focused+'"]') || get('.dash-table-title')).focus({preventScroll:true});
      if (moreFocused && more.hidden) get('.dash-table-title').focus({preventScroll:true});
    }

    function update(nextSnapshot) {
      records = scoredRecords(nextSnapshot);
      const status = nextSnapshot?.status;
      const title = status === 'partial' && nextSnapshot?.pendingCount === 0 ? '本次索引覆盖有限' :
        Object.hasOwn(statusNames,status) ? statusNames[status] : '采集状态未知';
      text('.dash-status-label',title);
      get('.dash-status-label').dataset.state = status || '';
      const stamp = Date.parse(nextSnapshot?.updatedAt);
      text('.dash-status-time',Number.isFinite(stamp) ? '快照更新 '+clock.format(stamp)+'（北京时间）' : '快照更新时间未知');
      const coverage = [nextSnapshot?.source];
      if (nextSnapshot?.scanFrom && nextSnapshot?.scanThrough) coverage.push('索引日期 '+nextSnapshot.scanFrom+' 至 '+nextSnapshot.scanThrough);
      if (Number.isInteger(nextSnapshot?.pendingCount)) coverage.push('待处理 '+nextSnapshot.pendingCount+' 份');
      text('.dash-coverage',coverage.filter(Boolean).join(' · ') || '当前快照尚未提供来源范围。');
      render();
    }

    for (const button of periods) button.addEventListener('click',() => {
      days = Number(button.dataset.days);
      for (const item of periods) item.setAttribute('aria-pressed',String(item === button));
      shown = pageSize;
      render();
    });
    search.addEventListener('input',() => { shown = pageSize; render(); });
    more.addEventListener('click',() => {
      const before = shown;
      shown += pageSize;
      render();
      get('tbody').rows[before]?.querySelector('a').focus({preventScroll:true});
    });
    update(snapshot);
    return {update};
  }

  window.DisclosureDashboard = {mount};
})();
