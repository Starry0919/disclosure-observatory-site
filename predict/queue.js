/* Store one summary per key so that two open tabs can add different predictions independently. */
(() => {
  'use strict';
  const prefix = 'disclosure-observatory.review.v1:';
  const records = new Map();
  const pending = new Map();
  let storageReadable = true;
  let redraw = null;

  function summary(source) {
    const id = String(source.id ?? '');
    const mode = source.mode;
    if (!id || !['annual', 'quarter'].includes(mode)) throw new Error('复核记录缺少有效编号或模型。');
    const numbers = {};
    for (const field of ['score', 'percentile', 'rank', 'rankEnd', 'referenceN']) {
      const value = source[field];
      if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error('复核记录的数值不完整。');
      numbers[field] = value;
    }
    const year = mode === 'annual' ? Number(source.year) : null;
    if (mode === 'annual' && !Number.isInteger(year)) throw new Error('请选择年度参照。');
    const when = new Date(source.createdAt ?? Date.now());
    if (!Number.isFinite(when.getTime())) throw new Error('复核记录的保存时间无效。');
    return {id, name: String(source.name || '未命名分析'), mode, year, ...numbers, createdAt: when.toISOString()};
  }

  function readStored() {
    const stored = new Map();
    try {
      const db = window.localStorage;
      for (let i = 0; i < db.length; i++) {
        const key = db.key(i);
        if (!key || !key.startsWith(prefix)) continue;
        try {
          const row = summary(JSON.parse(db.getItem(key)));
          if (key === prefix + row.id) stored.set(row.id, row);
        } catch { /* Ignore unrelated or damaged records while retaining other summaries. */ }
      }
    } catch {
      storageReadable = false;
      return;
    }
    storageReadable = true;
    records.clear();
    for (const [id, row] of stored) records.set(id, row);
    for (const [id, row] of pending) {
      if (row) records.set(id, row);
      else records.delete(id);
    }
  }

  function persist() {
    for (const [id, row] of pending) {
      try {
        if (row) window.localStorage.setItem(prefix + id, JSON.stringify(row));
        else window.localStorage.removeItem(prefix + id);
        pending.delete(id);
      } catch {
        // Keep the requested edit in memory and retry when a subsequent edit is made.
      }
    }
    return storageReadable && !pending.size;
  }
  function notify() {
    if (redraw) redraw();
    window.dispatchEvent(new CustomEvent('queuechange', {detail: {count: records.size}}));
  }
  function add(source) {
    const row = summary(source);
    readStored();
    if (!records.has(row.id)) {
      records.set(row.id, row);
      pending.set(row.id, row);
    }
    const persistent = persist();
    notify();
    return {persistent};
  }
  function remove(id) {
    records.delete(id);
    pending.set(id, null);
    persist();
    notify();
  }
  function sorted() {
    return [...records.values()].sort((a, b) => a.mode.localeCompare(b.mode) ||
      (b.year || 0) - (a.year || 0) || b.score - a.score ||
      a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  }

  function csvField(value) {
    if (typeof value === 'number') return String(value);
    let s = String(value ?? '');
    // Quoting alone does not stop spreadsheet formulas. Protect untrusted text fields.
    if (/^[\t\r\n]|^[\s\p{Cc}\p{Cf}]*[=+\-@＝＋－＠]/u.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  }
  function download() {
    const rows = [['样本名称', '模型', '参照年份', '排序分', '高于参照记录（%）', '位置起', '位置止', '参照记录数', '加入时间（UTC）', '编号']];
    for (const r of sorted()) rows.push([r.name, r.mode === 'annual' ? '年度文本' : '季度联合',
      r.year, r.score, r.percentile, r.rank, r.rankEnd, r.referenceN, r.createdAt, r.id]);
    const csv = rows.map(row => row.map(csvField).join(',')).join('\r\n') + '\r\n';
    const blob = new Blob(['\ufeff', csv], {type: 'text/csv;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const link = element('a');
    link.href = url;
    link.download = '披露观测台_复核队列.csv';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function element(tag, text = '', cls = '') {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }
  function groupTable(rows) {
    const scroll = element('div', '', 'table-wrap');
    scroll.tabIndex = 0;
    scroll.style.maxHeight = '32rem';
    scroll.style.overflow = 'auto';
    scroll.setAttribute('role', 'region');
    scroll.setAttribute('aria-label', '复核记录，按排序分从高到低排列');
    const table = element('table', '', 'queue-table');
    const tr = table.createTHead().insertRow();
    for (const name of ['样本名称', '排序分', '高于参照记录', '插入位置', '操作']) {
      const th = element('th', name);
      th.scope = 'col';
      tr.append(th);
    }
    const body = table.createTBody();
    for (const r of rows) {
      const row = body.insertRow();
      const range = r.rank === r.rankEnd ? String(r.rank) : r.rank + '–' + r.rankEnd;
      for (const s of [r.name, r.score.toFixed(6), r.percentile.toFixed(1) + '%', range]) {
        row.insertCell().textContent = s;
      }
      const btn = element('button', '移除', 'quiet-btn');
      btn.type = 'button';
      btn.setAttribute('aria-label', '移除 ' + r.name);
      btn.addEventListener('click', () => remove(r.id));
      row.insertCell().append(btn);
    }
    scroll.append(table);
    return scroll;
  }
  function mount(container) {
    readStored();
    const view = element('section');
    container.replaceChildren(view);
    const render = () => {
      // The SPA reuses the main container when leaving the queue.
      if (view.parentNode !== container) {
        redraw = null;
        return;
      }
      const heading = element('header', '', 'work-heading');
      heading.append(element('h1', '复核队列'), element('p', '按模型与参照年份分组，每组优先列出排序分较高的样本。'));
      const card = element('section', '', 'work-card work-queue');
      const title = element('div', '', 'work-card-head');
      const exportBtn = element('button', '导出 CSV', 'quiet-btn');
      exportBtn.type = 'button';
      exportBtn.disabled = !records.size;
      exportBtn.addEventListener('click', download);
      title.append(element('h2', '待复核样本（' + records.size + '）'), exportBtn);
      card.append(title);
      if (pending.size || !storageReadable) {
        const warning = element('p', '浏览器当前无法保存队列更改。本页已保留结果，关闭或刷新前可导出 CSV。', 'queue-note');
        warning.setAttribute('role', 'status');
        card.append(warning);
      }
      if (!records.size) {
        const paragraph = element('p', '计算预测后，可以将需要比较的样本加入这里。', 'hint');
        const start = element('a', '前往风险预测', 'quiet-btn');
        start.href = '#predict';
        card.append(paragraph, start);
      } else {
        const groups = new Map();
        for (const row of sorted()) {
          const key = row.mode === 'annual' ? '年度文本 · ' + row.year + ' 年参照' : '季度财务＋文本 · 历史测试参照';
          if (!groups.has(key)) groups.set(key, []);
          groups.get(key).push(row);
        }
        for (const [label, rows] of groups) {
          const n = rows[0].referenceN.toLocaleString('zh-CN');
          card.append(element('h3', label), element('p', n + ' 条参照记录 · ' + rows.length + ' 个待复核样本', 'hint'), groupTable(rows));
        }
        card.append(element('p', '插入位置表示把样本放入历史参照队列时的位置，并列分数显示可占据的范围。队列仅保存预测摘要。', 'hint queue-note'));
      }
      view.replaceChildren(heading, card);
    };
    redraw = render;
    render();
  }
  readStored();
  window.addEventListener('storage', event => {
    if (event.key !== null && !event.key.startsWith(prefix)) return;
    readStored();
    notify();
  });
  window.ReviewQueue = {add, has: id => records.has(String(id)), count: () => records.size, mount};
})();
