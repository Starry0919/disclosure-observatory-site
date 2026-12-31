(() => {
  'use strict';

  const accession = /^\d{10}-\d{2}-\d{6}$/;
  const chartSize = 6;
  const evidencePage = 2;
  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  };

  function collect(rows) {
    const groups = {up:new Map(), down:new Map()};
    const seen = new Set();
    for (const row of rows) {
      if (!row || !accession.test(row.accession) || seen.has(row.accession)) continue;
      seen.add(row.accession);
      for (const feature of window.DisclosureInsightTerms.forReport(row)) {
        const name = typeof feature?.term === 'string' ? feature.term.trim().toLowerCase() : '';
        const value = feature?.contribution;
        if (!name || !Number.isFinite(value) || value === 0) continue;
        const terms = value > 0 ? groups.up : groups.down;
        if (!terms.has(name)) terms.set(name,new Map());
        const reports = terms.get(name);
        const earlier = reports.get(row.accession);
        if (!earlier || Math.abs(value) > Math.abs(earlier.feature.contribution)) {
          reports.set(row.accession,{row,feature});
        }
      }
    }
    function rank(terms) {
      return Array.from(terms,([name,reports]) => {
        const entries = [...reports.values()].sort((a,b) =>
          Math.abs(b.feature.contribution) - Math.abs(a.feature.contribution) ||
          a.row.accession.localeCompare(b.row.accession));
        return {name,entries,total:entries.reduce((sum,e) => sum+Math.abs(e.feature.contribution),0)};
      }).sort((a,b) => b.entries.length-a.entries.length || b.total-a.total || a.name.localeCompare(b.name,'en'));
    }
    return {up:rank(groups.up),down:rank(groups.down),count:seen.size};
  }

  function quotation(feature) {
    if (typeof feature.context !== 'string' || !feature.context.trim()) {
      return el('p','di-note','当前公开记录没有保存此词项的原文片段。');
    }
    const quote = el('blockquote','di-quote');
    quote.lang = 'en';
    const context = feature.context;
    const origin = feature.contextStart ?? Math.max(0, feature.start-82);
    const from = feature.start-origin, to = feature.end-origin;
    const fragment = context.slice(from,to);
    const normalized = (fragment.toLowerCase().match(/[\p{L}\p{N}_]{2,}/gu) || []).join(' ');
    if (Number.isInteger(from) && Number.isInteger(to) && from >= 0 && to > from && to <= context.length &&
        normalized === feature.term.trim().toLowerCase()) {
      quote.append(context.slice(0,from),el('mark','',fragment),context.slice(to));
    } else quote.textContent = context;
    return quote;
  }

  function evidence(entry) {
    const {row,feature} = entry;
    const item = el('li','di-filing');
    const heading = el('div','di-filing-head');
    const link = el('a','di-filing-link',row.company || row.accession);
    link.href = '#feed/'+row.accession;
    const sign = feature.contribution > 0 ? '+' : '−';
    const value = sign+Math.abs(feature.contribution).toFixed(4);
    const contribution = el('span','di-contribution','贡献 '+value);
    heading.append(link,contribution);
    const meta = [row.filed];
    if (Number.isFinite(row.percentile) && row.percentile >= 0 && row.percentile <= 100) {
      meta.push('历史分位 '+row.percentile.toFixed(1)+'%');
    }
    item.append(heading,el('p','di-note',meta.filter(Boolean).join(' · ')),quotation(feature));
    return item;
  }

  function mount(container) {
    const panel = el('section','di-panel work-card');
    panel.setAttribute('aria-label','词项贡献与原文');
    panel.innerHTML = `
      <header class="di-header">
        <div><h2>哪些词影响了排序？</h2>
          <p class="di-note">先排除虚词、纯数字和残缺短语，再按贡献大小为每份年报每个方向最多选 6 项。条形表示入选的年报份数，同一份只计一次。</p></div>
        <div class="di-switch" role="group" aria-label="词项贡献方向">
          <button type="button" data-direction="up" aria-pressed="true">推高排序分</button>
          <button type="button" data-direction="down" aria-pressed="false">降低排序分</button>
        </div>
      </header>
      <div class="di-grid">
        <div class="di-term-panel">
          <div class="di-line"><h3>跨年报词项</h3><span class="di-scope di-note"></span></div>
          <ol class="di-bars" aria-label="按进入的年报份数排序"></ol>
          <label class="di-picker">查阅词项<select></select></label>
        </div>
        <div class="di-proof">
          <div class="di-line"><h3 class="di-choice" tabindex="-1"></h3><span class="di-matches di-note"></span></div>
          <ul class="di-evidence"></ul>
          <button type="button" class="di-more quiet-btn" hidden></button>
        </div>
      </div>
      <p class="di-empty di-note" hidden></p>`;
    container.replaceChildren(panel);
    const get = selector => panel.querySelector(selector);
    const bars = get('.di-bars'), picker = get('select'), more = get('.di-more');
    let groups = collect([]), direction = 'up', selectedName = '', shown = evidencePage;

    function render() {
      const active = panel.contains(document.activeElement) ? document.activeElement : null;
      const focusedName = active?.closest('.di-bar')?.dataset.term;
      const focusedHref = active?.closest('.di-filing-link')?.getAttribute('href');
      const terms = groups[direction];
      const selected = terms.find(term => term.name === selectedName) || terms[0];
      if (selectedName !== selected?.name) shown = evidencePage;
      selectedName = selected?.name || '';
      panel.dataset.direction = direction;
      for (const button of panel.querySelectorAll('[data-direction]')) {
        button.setAttribute('aria-pressed',String(button.dataset.direction === direction));
      }
      get('.di-grid').hidden = !selected;
      const empty = get('.di-empty');
      empty.hidden = Boolean(selected);
      if (!selected) {
        bars.replaceChildren();
        picker.replaceChildren();
        get('.di-evidence').replaceChildren();
        selectedName = '';
        empty.textContent = groups.count ? '当前方向没有符合筛选条件的词项。' : '当前筛选范围内没有已评分年报。';
        if (panel.contains(active) && get('.di-grid').contains(active)) {
          get('[data-direction="'+direction+'"]').focus({preventScroll:true});
        }
        return;
      }

      const visible = terms.slice(0,chartSize);
      if (!visible.includes(selected)) visible.push(selected);
      const max = terms[0].entries.length;
      bars.replaceChildren();
      for (const term of visible) {
        const bar = el('button','di-bar');
        bar.type = 'button';
        bar.dataset.term = term.name;
        bar.setAttribute('aria-label',term.name+'，'+term.entries.length+' 份年报');
        bar.setAttribute('aria-pressed',String(term === selected));
        const track = el('span','di-track');
        track.setAttribute('aria-hidden','true');
        const fill = el('i');
        fill.style.width = (100*term.entries.length/max)+'%';
        track.append(fill);
        const label = el('span','di-term',term.name);
        label.lang = 'en';
        bar.append(label,' ',track,el('span','di-count',term.entries.length+' 份'));
        const item = el('li');
        item.append(bar);
        bars.append(item);
      }
      picker.replaceChildren(...terms.map(term => {
        const option = el('option','',term.name+'　·　'+term.entries.length+' 份');
        option.value = term.name;
        return option;
      }));
      picker.value = selectedName;
      get('.di-scope').textContent = '当前 '+groups.count+' 份年报';
      get('.di-choice').textContent = selectedName;
      get('.di-choice').lang = 'en';
      get('.di-matches').textContent = selected.entries.length+' 份原文依据';
      const list = get('.di-evidence');
      list.replaceChildren(...selected.entries.slice(0,shown).map(evidence));
      more.hidden = shown >= selected.entries.length;
      if (!more.hidden) more.textContent = '继续查看 '+Math.min(evidencePage,selected.entries.length-shown)+' 份依据';
      if (focusedName) {
        const next = Array.from(bars.querySelectorAll('button')).find(btn => btn.dataset.term === focusedName);
        (next || picker).focus({preventScroll:true});
      } else if (focusedHref) {
        const next = Array.from(list.querySelectorAll('a')).find(a => a.getAttribute('href') === focusedHref);
        (next || get('.di-choice')).focus({preventScroll:true});
      }
    }

    function choose(name) {
      selectedName = name;
      shown = evidencePage;
      render();
    }
    bars.addEventListener('click',event => {
      const button = event.target.closest('button');
      if (button) choose(button.dataset.term);
    });
    picker.addEventListener('change',() => choose(picker.value));
    get('.di-switch').addEventListener('click',event => {
      const button = event.target.closest('button');
      if (!button || direction === button.dataset.direction) return;
      direction = button.dataset.direction;
      choose('');
    });
    more.addEventListener('click',() => {
      const firstNew = shown;
      shown += evidencePage;
      render();
      get('.di-evidence').children[firstNew]?.querySelector('a')?.focus({preventScroll:true});
    });
    return {update(rows) {
      groups = collect(Array.isArray(rows) ? rows : []);
      render();
    }};
  }
  window.DisclosureInsights = {mount};
})();
