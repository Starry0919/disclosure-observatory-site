(() => {
  'use strict';
  const main = document.querySelector('#content');
  const annual = window.ANNUAL_ENGINE;
  const quarter = window.QuarterPredictor;
  const modeNames = {annual:'年度年报', quarter:'季度财报'};
  const pageNames = {agent:'调查 Agent',feed:'最新披露', dashboard:'数据看板', predict:'手动预测', queue:'复核队列', investigate:'原文调查'};
  const samples = {annual:annual.samples, quarter:quarter.examples};
  const drafts = {};
  let mode = 'quarter';
  let page = '';
  let leavePage;
  let editVersion = 0;

  const escape = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  })[ch]);
  const fmt = value => value.toLocaleString('zh-CN');
  const signed = value => (value >= 0 ? '+' : '−') + Math.abs(value).toFixed(4);
  const byId = id => document.getElementById(id);
  const isAnnual = () => mode === 'annual';
  const current = () => drafts[mode];

  const commonFields = {
    ratio_ReturnOnAssets:'资产收益率（ROA）',
    ratio_CurrentRatio:'流动比率',
    ratio_DebtToAssetsRatio:'债务资产比',
    ratio_NetProfitMargin:'净利率',
    ratio_OperatingMargin:'营业利润率',
    ratio_CashRatio:'现金比率'
  };
  const financialLabels = {...commonFields,
    agg_LONG_TERM_DEBT:'长期债务汇总',agg_EQUITY:'权益汇总',agg_TOTAL_DEBT:'债务总额',
    agg_DEF_TAX_EXPENSE:'递延所得税费用',agg_ACCRUALS:'应计项目',agg_EBIT:'息税前利润',
    agg_EBIDTA:'息税折旧摊销前利润',agg_NET_CASH_FLOW:'净现金流',agg_ACCOUNT_RECEIVABLES:'应收账款',
    diff_WC_Accruals:'营运资本应计变动',diff_Inventories:'存货变动',diff_Receivables:'应收款项变动',
    diff_CashSales:'现金销售变动',diff_CashMargin:'现金利润率变动',diff_DefTaxExpense:'递延所得税费用变动',
    diff_Earnings:'盈利变动',diff_AverageAssets:'平均资产变动',diff_Revenues:'营收变动',diff_Cash:'现金变动',
    diff_EBIT:'息税前利润变动',diff_EBITDA:'息税折旧摊销前利润变动',diff_NetCashFlow:'净现金流变动',
    diff_Depreciation:'折旧变动',diff_Assets:'资产变动',diff_Equity:'权益变动',
    ratio_GrossProfitMargin:'毛利率',ratio_EBITMargin:'息税前利润率',ratio_EBITDAMargin:'EBITDA 利润率',
    ratio_CashFlowMargin:'现金流利润率',ratio_ReturnOnEquity:'净资产收益率',ratio_QuickRatio:'速动比率',
    ratio_WorkingCapitalToTotalAssets:'营运资本资产比',ratio_DebtToEquityRatio:'债务权益比',
    ratio_InterestCoverageRatio:'利息保障比率',ratio_TotalLiabilitiesToAssets:'总负债资产比',
    ratio_AssetTurnover:'总资产周转率',ratio_FixedAssetTurnover:'固定资产周转率',
    ratio_ReceivablesTurnover:'应收账款周转率',ratio_InventoryTurnover:'存货周转率',ratio_SalesTurnover:'销售周转率',
    ratio_EquityMultiplier:'权益乘数',ratio_SGARatio:'销售及管理费用率',ratio_GoodwilltoAssets:'商誉资产比',
    ratio_CashFlowToDebtRatio:'现金流债务比',ratio_CashFlowFinancingActivities:'筹资活动现金流指标',
    ratio_CashFlowOperatingActivities:'经营活动现金流指标',ratio_EquityRatio:'权益比率',
    ratio_OperatingCashFlowToCurrentLiabilities:'经营现金流与流动负债比',ratio_CashFlowToRevenue:'现金流营收比',
    ratio_CashFlowCoverageRatio:'现金流保障比率',ratio_NetWorkingCapital:'净营运资本指标',
    ratio_LongTermDebtToEquity:'长期债务权益比',ratio_DegreeOfFinancialLeverage:'财务杠杆系数',
    ratio_InvestedCapitalRatio:'投入资本比率',ratio_CashToTotalAsset:'现金资产比',ratio_DebtServiceCoverage:'偿债保障比率',
    ratio_FinancialLeverageIndex:'财务杠杆指数',ratio_TimesInterestEarnedRatio:'已获利息倍数',
    ratio_CurrentAssetToRevenues:'流动资产营收比',ratio_CurrentLiabilitiesToRevenues:'流动负债营收比',
    ratio_ShortTermDebtToRevenue:'短期债务营收比',ratio_IntangibleAssetToRevenue:'无形资产营收比',
    ratio_LongtermLeverage:'长期杠杆指标',ratio_CFF:'CFF 比率',
    Beneish_PROBM:'Beneish 综合指标',Beneish_ACCRUALS:'Beneish 应计项',Beneish_DSR:'Beneish 应收款项指数',
    Beneish_GMI:'Beneish 毛利率指数',Beneish_AQI:'Beneish 资产质量指数',Beneish_SGI:'Beneish 销售增长指数',
    Beneish_DEPI:'Beneish 折旧指数',Beneish_SGAI:'Beneish 销售管理费用指数',Beneish_LEVI:'Beneish 杠杆指数'
  };
  function featureLabel(raw) {
    const key=raw.split('（')[0];
    return Object.hasOwn(financialLabels,key) ? financialLabels[key] + raw.slice(key.length) : raw;
  }
  function emptyDraft() {
    return {sample:'', name:'', text:'', year:2022, values:{}, result:null, lastError:''};
  }
  function sampleDraft(type, sample) {
    return {...emptyDraft(), sample:sample.id, name:sample.label || (sample.title + ' · ' + sample.filed),
      text:sample.text, values:{...sample.values}, year:sample.year || 2022};
  }
  function getScore() {
    const d = current();
    const cjk = d.text.match(/[\u3400-\u9fff]/g)?.length || 0;
    const latin = d.text.match(/[a-z]/ig)?.length || 0;
    if (cjk > 4 && cjk > latin) {
      throw new Error(isAnnual() ? '当前年度模型使用英文 MD&A。请换成英文年报正文。' :
        '季度文本模型使用英文摘要。请换成英文摘要，或清空文本后用财务指标计算。');
    }
    let result;
    if (isAnnual()) {
      const r = annual.predict(d.text, d.year);
      if (!r.ok) throw new Error(r.message);
      result = {...r, terms:r.features, factors:r.features.map(x => ({name:x.term,value:x.contribution}))};
    } else {
      const r = quarter.score({text:d.text,values:d.values});
      result = {...r, referenceN:r.referenceCount, factors:r.contributions.slice(0,6)};
    }
    const createdAt = d.result?.createdAt || new Date().toISOString();
    const id = d.sample ? [mode,d.sample,isAnnual()?d.year:'quarter'].join('-') :
      d.result?.id || globalThis.crypto?.randomUUID?.() || createdAt + '-' + Math.random().toString(36).slice(2);
    d.result = {...result, id,
      createdAt, name:d.name.trim() || '自定义' + modeNames[mode]};
    d.lastError = '';
  }
  function selectSample(id, compute = false) {
    const sample = samples[mode].find(item => item.id === id);
    drafts[mode] = sample ? sampleDraft(mode,sample) : emptyDraft();
    editVersion++;
    if (sample && compute) getScore();
  }
  function intro(title, tag, text) {
    return `<header class="work-heading"><div class="eyebrow">${tag}</div><h1>${title}</h1><p>${text}</p></header>`;
  }
  function fieldInput(name) {
    const label = featureLabel(name);
    const d = current();
    return `<label title="${escape(name)}">${escape(label)}<input type="number" step="any" inputmode="decimal" data-fin="${escape(name)}" value="${escape(d.values[name])}" placeholder="未提供"></label>`;
  }
  function filledCount() {
    return Object.values(current().values).filter(v => v !== '' && v != null).length;
  }
  function financialFields() {
    const extra = quarter.columns.filter(k => !Object.hasOwn(commonFields,k));
    return `<details class="fin-detail" id="fin-editor"><summary>财务指标 · <span id="filled-count">${filledCount()}</span> / ${quarter.columns.length} 项已填</summary>
      <p class="hint">按原数据字段口径输入数值，保留原始数量级。留空时沿用模型的训练期填补规则，零值会作为观测值。</p>
      <div class="finance-grid">${Object.keys(commonFields).map(fieldInput).join('')}</div>
      <details class="fin-detail"><summary>其他 ${extra.length} 项财务字段</summary><div class="finance-grid">${extra.map(fieldInput).join('')}</div></details>
      <div class="metric-tools"><button type="button" class="text-btn" data-act="template">下载字段模板</button>
      <label class="read-files">导入财务 JSON<input type="file" id="financial-file" accept=".json,application/json" aria-label="导入财务 JSON"></label></div>
      </details>`;
  }
  function formMarkup() {
    const d = current();
    const options = samples[mode].map(sample => `<option value="${escape(sample.id)}" ${sample.id===d.sample?'selected':''}>${escape(sample.label || (sample.title + ' · ' + sample.filed))}</option>`);
    const textLabel = isAnnual() ? '英文年报 MD&A 正文' : '英文季度披露摘要';
    return `<form id="prediction-form" class="work-card">
      <div class="work-card-head"><h2>输入披露材料</h2><button type="button" class="quiet-btn" data-act="new">新建预测</button></div>
      <div class="mode-switch" role="group" aria-label="预测模型">${['quarter','annual'].map(k => `<button type="button" data-mode="${k}" aria-pressed="${mode===k}">${modeNames[k]}预测</button>`).join('')}</div>
      <div class="form-row">
      <div class="field-group"><label class="form-label" for="sample">载入历史样例</label>
      <select id="sample"><option value="">自定义材料</option>${options.join('')}</select></div>
      <div class="field-group"><label class="form-label" for="issuer">公司或材料名称</label><input id="issuer" maxlength="150" value="${escape(d.name)}" placeholder="例如：公司名 · 披露期间"></div></div>
      ${isAnnual() ? `<div class="field-group"><label class="form-label" for="ref-year">历史参照年份</label><select id="ref-year">${annual.years.map(y=>`<option ${y===d.year?'selected':''}>${y}</option>`).join('')}</select></div>` : ''}
      <div class="field-group"><div class="form-title-row"><label class="form-label" for="filing-text">${textLabel}</label>
      <label class="read-files">导入 TXT<input type="file" id="text-file" accept=".txt,.md,text/plain" aria-label="导入披露文本"></label></div>
      <textarea id="filing-text" lang="en" spellcheck="false" placeholder="${isAnnual()?'粘贴 10-K 的英文管理层讨论与分析正文…':'粘贴英文季度摘要，也可仅填写财务指标…'}">${escape(d.text)}</textarea>
      <div class="assist-row"><span class="hint">${isAnnual()?'美国 SEC 年报 · 24 个月事件观察窗':'季度历史测试口径 · 财务与文本可分别缺失'}</span><span class="hint num" id="char-count">${fmt(d.text.length)} 字符</span></div></div>
      ${isAnnual()?'':financialFields()}
      <div class="form-error" id="input-error" role="alert">${escape(d.lastError)}</div>
      <div class="form-actions"><span class="hint">模型在当前浏览器计算</span><button type="submit" class="primary-btn" id="run-prediction">计算风险排序 →</button></div>
    </form>`;
  }
  function quoteMarkup(item, text) {
    const start = Math.max(0,item.start-65), end = Math.min(text.length,item.end+65);
    return `<article><p class="hint"><b>${escape(item.term)}</b> · 出现 ${fmt(item.count)} 次 · 首处字符 [${fmt(item.start)}, ${fmt(item.end)})</p>
      <blockquote lang="en">${start?'…':''}${escape(text.slice(start,item.start))}<mark>${escape(text.slice(item.start,item.end))}</mark>${escape(text.slice(item.end,end))}${end<text.length?'…':''}</blockquote></article>`;
  }
  function factorRows(factors) {
    const shown = factors.slice(0,5);
    const max = Math.max(...shown.map(x => Math.abs(x.value)),Number.EPSILON);
    return shown.map(f => `<div class="factor ${f.value<0?'negative':''}"><span title="${escape(f.name)}">${escape(featureLabel(f.name))}</span>
      <span class="track" aria-hidden="true"><i style="width:${100*Math.abs(f.value)/max}%"></i></span><b>${signed(f.value)}</b></div>`).join('');
  }
  function resultMarkup() {
    const d = current(), r = d.result;
    if (!r) return `<div class="work-card-head"><h2>预测结果</h2><span class="work-status">待计算</span></div>
      <div class="empty-results"><h3>使用当前材料生成排序分</h3><p class="hint">点击“计算风险排序”，这里会显示历史参照位置、主要贡献和对应文本。</p></div>`;
    const n = r.referenceN;
    const range = fmt(r.rank) + (r.rankEnd>r.rank?'–'+fmt(r.rankEnd):'');
    const ranked = isAnnual() ? d.year+' 年同折年报' : '历史季度测试记录';
    const added = window.ReviewQueue.has(r.id);
    return `<div class="work-card-head"><h2>预测结果</h2><span class="work-status">${d.sample?'历史样例 · 已计算':'自定义输入 · 已计算'}</span></div>
      <p class="result-intro"><b>${escape(r.name)}</b> · ${isAnnual()?'全文 TF-IDF':'财务＋TF-IDF'}</p>
      <div class="score-tile"><p>分数高于历史参照的</p><div class="rank-number">${r.percentile.toFixed(2)}<small>%</small></div>
      <div class="meter" aria-hidden="true"><i style="width:${r.percentile}%"></i></div><div class="meter-scale"><span>低分</span><span>高分优先复核</span></div></div>
      <dl class="result-stats"><div><dt>模型排序分</dt><dd id="model-score">${r.score.toFixed(6)}</dd></div><div><dt>插入参照后的名次</dt><dd>${range}<small> / ${fmt(n+1)}</small></dd></div></dl>
      <p class="hint">参照为 ${fmt(n)} 条${ranked}。百分位衡量复核优先位置，模型分数未经违规概率校准。同分时显示名次范围。</p>
      <div class="explain-head"><h3>哪些输入影响了分数？</h3><p class="hint">按绝对贡献排列。正值推高排序分，负值拉低排序分。</p></div>
      ${factorRows(r.factors)}
      <details class="quote-detail" id="quotes"><summary>查看命中词项的原文位置 · ${fmt(r.matchedTerms)} 个不同词项</summary>
      ${r.terms.length?r.terms.slice(0,5).map(x=>quoteMarkup(x,d.text)).join(''):'<p class="hint">此次排序使用财务输入，当前文本没有词表命中。</p>'}</details>
      <details class="methods"><summary>查看模型和输入口径</summary>
      <p class="hint">${isAnnual()?'使用年度 24 个月模型冻结的第 0 折预测器。参照年份只改变排名基准。同折同年比较，避免混用不同模型的原始分数。':
        `训练文本为数据发布方生成的英文季度摘要。沿用训练时的财务变换、缺失标记及词表。本次提供 ${r.providedFinancial} / 79 项财务指标。截距 ${r.intercept.toFixed(4)}，财务和来源块贡献 ${signed(r.financialContribution)}，文本块贡献 ${signed(r.textContribution)}。`}
      <a class="text-link" href="research.html#models/${mode}" target="_blank" rel="noopener">查看实验评价 ↗</a></p></details>
      <div class="result-footer"><button class="quiet-btn" type="button" data-act="enqueue" ${added?'disabled':''}>${added?'已加入复核队列':'＋ 加入复核队列'}</button><a href="#queue" class="detail-link">查看队列 →</a></div><p class="hint" id="save-note" role="status"></p>`;
  }
  function renderPredict() {
    main.innerHTML = intro('上市公司违规风险预测','披露分析工作台',
      '输入英文披露材料或季度财务指标，计算风险排序，并核对影响分数的原文和财务特征。') +
      `<div class="workspace-grid">${formMarkup()}<section class="work-card" id="prediction-result" aria-label="预测结果">${resultMarkup()}</section></div>
      <div class="sr-only" id="run-status" role="status"></div>`;
  }
  function renderResult() {
    byId('prediction-result').innerHTML = resultMarkup();
    byId('input-error').textContent = current().lastError;
  }
  function invalidate(detachSample = true) {
    const d = current();
    const repaint = !!d.result || !!d.lastError;
    editVersion++;
    d.lastError = '';
    d.result = null;
    if (detachSample && d.sample) {d.sample=''; byId('sample').value=''}
    if (repaint) renderResult();
  }
  function run() {
    try { getScore() }
    catch (error) { current().result = null; current().lastError = error.message }
    renderResult();
    if (current().result) {
      byId('run-status').textContent = '已计算，模型排序分 ' + current().result.score.toFixed(6);
      if (matchMedia('(max-width:760px)').matches) byId('prediction-result').scrollIntoView({block:'start'});
    }
  }
  function queueResult() {
    const d = current(), r = d.result;
    if (!r) return;
    const saved = window.ReviewQueue.add({id:r.id,name:r.name,mode,year:isAnnual()?d.year:null,score:r.score,
      percentile:r.percentile,rank:r.rank,rankEnd:r.rankEnd,referenceN:r.referenceN,createdAt:r.createdAt});
    renderResult();
    byId('save-note').textContent = saved.persistent ? '排序摘要已保存到本机队列。' : '浏览器存储不可用，摘要已加入本次打开的队列，可导出 CSV。';
  }
  function downloadTemplate() {
    const json = JSON.stringify(Object.fromEntries(quarter.columns.map(k=>[k,null])),null,2);
    const url = URL.createObjectURL(new Blob([json],{type:'application/json;charset=utf-8'}));
    const a = document.createElement('a');
    a.href=url; a.download='季度财务指标模板.json'; a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  async function importFile(input) {
    const file = input.files?.[0];
    if (!file) return;
    const tag = ++editVersion;
    const financial = input.id === 'financial-file';
    try {
      if (file.size>8*1024*1024) throw new Error('单个文件超过 8 MB。请提取本次预测的披露章节或单条财务记录再导入。');
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (tag!==editVersion) return;
      let encoding='utf-8';
      if (bytes[0]===255 && bytes[1]===254) encoding='utf-16le';
      if (bytes[0]===254 && bytes[1]===255) encoding='utf-16be';
      let content;
      try {content = new TextDecoder(encoding,{fatal:true}).decode(bytes)}
      catch {throw new Error('请将文件另存为 UTF-8 文本后再导入。')}
      if (content.includes('\0') || content.startsWith('%PDF-')) throw new Error('请导入可阅读的纯文本文件。');
      let values;
      if (financial) {
        let source;
        try {source=JSON.parse(content)} catch {throw new Error('JSON 格式有误，请对照字段模板。')}
        if (!source || Array.isArray(source) || typeof source!=='object') throw new Error('财务 JSON 需要是一条按字段名称填写的记录。');
        values={};
        for (const [key,value] of Object.entries(source)) {
          if (!quarter.columns.includes(key)) throw new Error('未识别的财务字段：'+key);
          if (value===null) continue;
          if (typeof value!=='number' || !Number.isFinite(value)) throw new Error(key+' 需填写数值或 null。');
          values[key]=value;
        }
      } else if (!content.trim()) throw new Error('文件中没有披露文本。');
      invalidate();
      if (financial) current().values=values;
      else current().text=content;
      if (!current().name) current().name=file.name.slice(0,150);
      renderPredict();
      if (financial) byId('fin-editor').open=true;
      byId('run-status').textContent='已导入 '+file.name+'，可开始计算。';
    } catch(error) {
      if (tag===editVersion) {current().lastError=error.message; byId('input-error').textContent=error.message}
    } finally {input.value=''}
  }
  main.addEventListener('submit',event=>{
    if (event.target.id!=='prediction-form') return;
    event.preventDefault();
    run();
  });
  main.addEventListener('click',event=>{
    if (page!=='predict') return;
    const toggle=event.target.closest('button[data-mode]');
    if (toggle) {
      if (mode!==toggle.dataset.mode) {
        mode=toggle.dataset.mode; editVersion++;
        if (!drafts[mode]) selectSample(samples[mode][0].id,true);
        renderPredict();
        main.querySelector('button[data-mode="'+mode+'"]').focus({preventScroll:true});
      }
      return;
    }
    const action=event.target.closest('[data-act]')?.dataset.act;
    if (action==='new') {selectSample(''); renderPredict(); byId('issuer').focus()}
    if (action==='template') downloadTemplate();
    if (action==='enqueue') queueResult();
  });
  main.addEventListener('input',event=>{
    if (page!=='predict') return;
    const el=event.target;
    if (el.id==='issuer') {
      current().name=el.value;
      invalidate();
    } else if (el.id==='filing-text') {
      current().text=el.value;
      invalidate();
      byId('char-count').textContent=fmt(el.value.length)+' 字符';
    } else if (el.dataset.fin) {
      current().values[el.dataset.fin]=el.value;
      invalidate();
      byId('filled-count').textContent=filledCount();
    }
  });
  main.addEventListener('change',event=>{
    if (page!=='predict') return;
    const el=event.target;
    if (el.id==='sample') {selectSample(el.value,!!el.value); renderPredict(); byId('sample').focus({preventScroll:true})}
    if (el.id==='ref-year') {current().year=Number(el.value); invalidate(false)}
    if (el.id==='financial-file' || el.id==='text-file') importFile(el);
  });
  function queueSize() {byId('queue-size').textContent=window.ReviewQueue.count()}
  function mountDashboard(section) {
    let snapshot = window.DISCLOSURE_FEED;
    const view = window.DisclosureDashboard.mount(main,snapshot,section);
    let cancelRead;
    function refresh() {
      if (cancelRead || document.visibilityState === 'hidden') return;
      cancelRead = window.DisclosureFeedView.readSnapshot(next => {
        cancelRead = null;
        if (!next || (snapshot?.updatedAt && next.updatedAt === snapshot.updatedAt)) return;
        snapshot = next;
        view.update(next);
      });
    }
    refresh();
    const timer = window.setInterval(refresh,60000);
    document.addEventListener('visibilitychange',refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange',refresh);
      cancelRead?.();
    };
  }
  function navigate() {
    leavePage?.();
    leavePage = null;
    const key=location.hash.slice(1) || 'dashboard';
    const filingLink = /^feed\/(\d{10}-\d{2}-\d{6})$/.exec(key);
    const historyPage = key === 'dashboard/history';
    const agentLink = /^agent(?:\/(replay|[a-zA-Z0-9_-]+))?$/.exec(key);
    const archiveLink = /^investigate\/([a-zA-Z0-9_-]+)$/.exec(key);
    page=archiveLink ? 'investigate' : agentLink ? 'agent' : filingLink ? 'feed' : historyPage ? 'dashboard' : Object.hasOwn(pageNames,key) ? key : 'feed';
    editVersion++;
    document.title=(historyPage ? '历史年报检索' : pageNames[page])+' · 披露观测台';
    for (const a of document.querySelectorAll('.main-nav a')) {
      if (a.hash==='#'+page) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current');
    }
    if (page==='feed') leavePage=window.DisclosureFeedView.mount(main,{accession:filingLink?.[1]});
    if (page==='dashboard') leavePage=mountDashboard(historyPage ? 'history' : 'live');
    if (page==='predict') {
      if (!drafts[mode]) selectSample(samples[mode][0].id,true);
      renderPredict();
    }
    if (page==='queue') window.ReviewQueue.mount(main);
    if (page==='investigate') window.EvidenceWorkspace.mount(main,archiveLink?.[1]);
    if (page==='agent') leavePage=window.AgentWorkspace.mount(main, agentLink[1]);
    queueSize();
  }
  document.querySelector('.skip-link').addEventListener('click',event=>{event.preventDefault();main.focus()});
  window.addEventListener('queuechange',queueSize);
  window.addEventListener('hashchange',()=>{navigate();main.focus({preventScroll:true});window.scrollTo(0,0)});
  navigate();
})();
