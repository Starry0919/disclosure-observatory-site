/* Verified historical investigation. The four source passages already ship in evidence-data.js. */
(() => {
  'use strict';
  const accession = '0001213900-23-067217';
  const quoteRanges = [[485,716], [1692,1970], [1971,2126], [2127,2354]];
  const steps = [
    ['21:30:31','财务初筛','程序按同一家公司、同一期间的财务事实做初筛。提问限定为内控披露，所以后续只对内控章节取证。'],
    ['21:30:37','检索支持材料','检索与内控问题相关的表述，命中两个片段。接下来需要查找可能削弱这一判断的证据。'],
    ['21:30:41','检索反方材料','从相反方向检索，命中的是同样两个片段。两次检索共涉及两段原文，仍只有一份申报。'],
    ['21:30:44','补读上下文','将第二段的阅读范围扩至原文字符 [834, 2737)，核对业务合并对财务报告内部控制的影响。'],
    ['21:30:47','第一次复核','已阅读的内容覆盖 2,621 个字符。对照披露控制与财务报告内部控制的口径，并标记两次检索重合的段落。'],
    ['21:30:50','补读前文','将开头一段扩读至 [0, 1168)，新增 116 个此前未覆盖的字符。第一次复核尚未涵盖这些材料，需要更新。'],
    ['21:30:53','第二次复核','重新核对覆盖的 2,737 个字符。已用完 6 次模型行动额度，完成规定检查后停止。报告保留 4 条可定位引句，语义仍待人工复核。']
  ];

  function node(tag, text, className) {
    const item = document.createElement(tag);
    if (className) item.className = className;
    if (text != null) item.textContent = text;
    return item;
  }

  function mount(container) {
    const record = window.EvidenceArchive?.find(row => row.filing?.accession === accession);
    const quotes = record?.verified;
    if (quotes?.length !== quoteRanges.length || !quoteRanges.every(([start,end],i) => {
      const q = quotes[i], passage = record.passages?.[q?.evidence_id];
      return q?.start === start && q.end === end && passage?.channel === 'controls' &&
        Array.from(passage.text).slice(start - passage.start, end - passage.start).join('') === q.quote;
    })) {
      container.replaceChildren(node('p','回放引句未能与已归档的内控原文对应。请刷新页面后重试。','hint'));
      return;
    }
    const root = node('section',null,'work-card inv-replay');
    const heading = node('h2','Qwen 历史调查回放');
    heading.style.marginBottom = '8px';
    const meta = node('p','Near Intelligence · 2023 年第二季度 10-Q · 内控披露');
    const caption = node('p','2026 年 12 月 26 日由 Qwen2.5:7B 执行，以下按运行记录回放。程序先做初筛，模型随后选择 6 次工具调用。','hint');
    const progress = node('div');
    progress.setAttribute('role','group');
    progress.setAttribute('aria-label','按时间查看调查步骤');
    progress.style.cssText = 'display:flex;gap:7px;flex-wrap:wrap;margin:18px 0 12px';
    const detail = node('div');
    detail.setAttribute('aria-live','polite');
    detail.setAttribute('aria-atomic','true');
    detail.style.cssText = 'padding:15px 18px;background:var(--light);border-radius:9px;line-height:1.7;font-size:.92rem';
    const controls = node('div');
    controls.style.cssText = 'display:flex;gap:9px;align-items:center;margin-top:12px';
    function button(label,run) {
      const btn = node('button',label,'quiet-btn');
      btn.type = 'button';
      btn.addEventListener('click',run);
      return btn;
    }
    let position = 0;
    const prev = button('上一步',() => show(position-1));
    const next = button('下一步',() => show(position+1));
    const buttons = steps.map(([,title],i) =>
      button((i ? i+'　' : '')+title,() => show(i)));
    progress.append(...buttons);
    controls.append(prev,next);
    function show(i) {
      if (!steps[i]) return;
      position = i;
      buttons.forEach((btn,n) => {
        btn.className = n === i ? 'primary-btn' : 'quiet-btn';
        btn.setAttribute('aria-pressed',String(n === i));
      });
      const [time,title,body] = steps[i];
      detail.replaceChildren(node('strong',time+'　'+title),node('p',body));
      prev.disabled = i === 0;
      next.disabled = i === steps.length-1;
    }
    const evidence = node('details');
    evidence.style.cssText = 'margin-top:20px;padding-top:14px;border-top:1px solid var(--line)';
    const summary = node('summary','核对 4 条引句与 SEC 出处');
    summary.style.cssText = 'font-weight:650;cursor:pointer;color:var(--green)';
    evidence.append(summary,node('p','引句与原文位置已核对。披露控制和财务报告内部控制适用范围不同，需人工判断两组材料的含义。','hint'));
    quotes.forEach((q,i) => {
      const item = node('blockquote',q.quote);
      item.lang = 'en';
      item.style.cssText = 'margin:13px 0 4px;padding:2px 0 2px 12px;border-left:3px solid #83ae99;line-height:1.65;font-size:.9rem;overflow-wrap:anywhere';
      evidence.append(item,node('p','引句 '+(i+1)+' · Item 4 · 归档章节字符 ['+q.start+', '+q.end+')','hint'));
    });
    const source = node('a','查看 SEC 申报原件 ↗','quiet-btn');
    source.href = 'https://www.sec.gov/Archives/edgar/data/1826671/000121390023067217/f10q0623_nearintell.htm';
    source.target = '_blank';
    source.rel = 'noopener noreferrer';
    source.style.marginTop = '14px';
    evidence.append(source);
    root.append(heading,meta,caption,progress,detail,controls,evidence);
    container.replaceChildren(root);
    show(0);
  }

  window.InvestigatorReplay = Object.freeze({mount});
})();
