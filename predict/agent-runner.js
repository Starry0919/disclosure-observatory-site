// Browser execution of the project's bounded financial evidence investigation.
(() => {
  'use strict';

  const topics = [
    {key:'liquidity', label:'流动性与偿债', ask:/流动性|偿债|流动比率|借款|债务|融资|资金|liquidity|debt|financing|working capital/i,
      check:'对照到期债务、可用现金和融资到账时间，区分授信额度与实际到账。'},
    {key:'earnings_cash', label:'盈利与现金流', ask:/盈利|利润|亏损|现金流|经营现金|earnings|profit|cash flow/i,
      check:'核对同期间经营现金、营运资本和非现金调整，区分单季度和年初至今。'},
    {key:'receivables', label:'应收与收入确认', ask:/应收|回款|收入|营收|坏账|receivable|revenue|collection/i,
      check:'查阅应收账龄、期后收款凭据和坏账准备，核对收入确认期间。'},
    {key:'controls', label:'内控与披露', ask:/内控|控制|整改|重大缺陷|披露|internal control|disclosure|remediat/i,
      check:'区分披露控制和财务报告内控，核对适用期间、合并范围及整改完成依据。'},
    {key:'legal', label:'诉讼与或有事项', ask:/诉讼|法律|或有|诉求|索赔|litigation|legal|contingen/i,
      check:'核查事项主体、案号、案件阶段与预计影响，区分未决事项和已结案件。'}
  ];
  const cues = {
    liquidity: [/working capital deficit|(?:not|may not) (?:have |generate )?sufficient cash|substantial doubt|defaulted|insufficient liquidity/i,
      /unrestricted cash|cash and cash equivalents|secured financing|credit facility|raised (?:additional )?capital|sufficient liquidity/i],
    earnings_cash: [/negative cash flows|net loss|operating losses|net cash used (?:in|by) operating/i,
      /positive cash flows|net cash provided by operating|improved operating cash/i],
    receivables: [/past.due|credit loss|doubtful accounts|uncollectible|impairment/i,
      /subsequently collected|payments received|collection improved/i],
    controls: [/material weakness|ineffective|not effective|no longer applicable|not comprehensive enough|significant deficienc/i,
      /(?:were|was|are|is|remained) effective|remediated|remediation completed/i],
    legal: [/material litigation|adverse judgment|significant claims|pending litigation/i,
      /no material litigation|no legal proceedings|dismissed|settled/i]
  };
  const scope = {
    liquidity:/liquidity|cash|debt|financ|borrow|obligation|working capital/i,
    earnings_cash:/cash flow|operating activities|net loss|net income|working capital|profit/i,
    receivables:/receivabl|revenue|recognition|allowance|credit|collect/i,
    controls:/control|disclosure|weakness|remediat|ineffective/i,
    legal:/litigation|legal|proceeding|court|claim|contingen/i
  };
  const intentNames = {support:'风险',counter:'缓释'};
  const format = new Intl.NumberFormat('zh-CN',{maximumFractionDigits:3});
  const countChars = text => Array.from(text).length;
  const clip = (text,n) => text.length <= n ? text : text.slice(0,n)+'…';

  function screening(record) {
    const all = window.InvestigatorFacts?.cases;
    const pack = all?.[record.input_id];
    const metrics = [], leads = [], gaps = [...(pack?.gaps || [])];
    if (!record.input_id) {
      gaps.push((record.agentEvidence ? '年报调查只覆盖归档的管理层讨论与分析片段' : '本轮仅覆盖年报中的评分词项上下文')+'，缺少同一期间的成对财务事实。');
    } else if (!pack) {
      gaps.push('本期财务事实尚未载入。');
    }
    for (const pair of pack?.computed || []) {
      const [left,right] = pair.evidence_ids.map(id=>pack.facts.find(f=>f.id===id));
      const ratio = pair.metric === 'current_ratio';
      const compatible = left && right && ['accession','filed','start','end'].every(k=>left[k]===right[k]) &&
        left.accession && left.accession===record.filing?.accession && left.filed===record.filing.filed &&
        left.unit === 'USD' && right.unit === 'USD' &&
        [left.value,right.value].every(Number.isFinite);
      if (!compatible || (ratio && right.value<=0)) {
        gaps.push('指标的财务事实配对未通过核对。');
        continue;
      }
      const value = ratio ? left.value/right.value : left.value-right.value;
      if (value !== pair.value) {
        gaps.push('归档指标与原始金额复算不符。');
        continue;
      }
      const label = ratio ? '流动比率' : '净利润减经营现金流';
      const ids = pair.evidence_ids;
      const triggered = ratio ? value<1 : right.value<0 || (left.value>0 && value>0);
      const lead = pack.anomaly_leads.find(l=>l.evidence_ids.every(id=>ids.includes(id)));
      if (triggered && lead) leads.push(lead);
      const calculation = format.format(left.value)+(ratio?' ÷ ':' − (')+format.format(right.value)+(ratio?'':')');
      const period = [left.start,left.end].filter(Boolean).join(' 至 ');
      metrics.push({label,value:format.format(value)+(ratio?'':' 美元'),
        note:[period,calculation,triggered && lead?.observation].filter(Boolean).join(' · '),
        facts:[left,right],triggered});
    }
    return {metrics,leads,gaps};
  }

  function plan({record,question='',topics:chosen=[],budget}={}) {
    if (!record || !record.company) throw new Error('请先选择一份申报。');
    const screen = screening(record);
    const query = question.trim();
    const recognized = topics.filter(t=>t.ask.test(query)).map(t=>t.key);
    const exclusive = /(?:^|[，。；;])\s*(?:请|本次|这次)?\s*(?:只|仅)(?:查|看|分析|核查|检查|关注|调查)|^\s*(?:please\s+)?only\b/i.test(query);
    if (chosen.some(key=>!topics.some(t=>t.key===key))) throw new Error('请选择可用的调查主题。');
    if (!chosen.length && query && !recognized.length && !/全面|综合|风险|财务|异常|初筛|自动|调查|分析|检查|复核/.test(query)) {
      throw new Error('请说明想核对的财务主题，或使用下方主题选项。');
    }
    if (exclusive && !chosen.length && !recognized.length) throw new Error('请明确要单独调查的主题。');
    const keys = new Set(chosen.length ? chosen : [...recognized,...(exclusive?[]:screen.leads.map(l=>l.topic))]);
    if (!keys.size) keys.add('liquidity');
    const selected = [...keys].map(key=>topics.find(t=>t.key===key));
    const limit = budget ?? Math.max(6,selected.length*3);
    if (!Number.isInteger(limit) || limit<1 || limit>20) throw new Error('工具预算必须是 1 到 20 之间的整数。');
    return {...screen, topics:selected.map(({key,label})=>({key,label})), budget:limit, mode:'浏览器规则调度'};
  }

  // Preserve the Python archive's Unicode code-point offsets for SEC sections.
  // The older annual model snippets use UTF-16, unlike annual/quarterly chapter archives.
  function windows(record,key,intent) {
    const archive = record.input_id ? record : record.agentEvidence;
    if (archive) {
      return (archive.results?.[key]?.[intent] || []).slice(0,2).map(id=>{
        const p = archive.passages?.[id];
        if (!p || typeof p.text!=='string' || p.end-p.start!==countChars(p.text) ||
            [p.channel,p.start,p.end].join(':')!==id || p.start<0 || !Number.isInteger(p.start) ||
            !Number.isInteger(p.end) || (record.input_id ? !(p.end<=record.sections?.[p.channel]) : p.channel!=='MDA')) return null;
        return p;
      }).filter(Boolean);
    }
    const candidates = new Map();
    for (const term of [...(record.insightTerms || []),...(record.terms || [])]) {
      if (!term.context || !Number.isInteger(term.contextStart) || term.contextStart<0) continue;
      const start = term.contextStart;
      if (term.start<start || term.end<=term.start || term.end>start+term.context.length) continue;
      const channel = record.sectionLabel || 'MD&A';
      candidates.set(start,{channel,start,end:start+term.context.length,text:term.context,before:'',after:''});
    }
    const i = intent==='support' ? 0 : 1;
    const score = p => Number(cues[key][i].test(p.text))*2 + Number(scope[key].test(p.text));
    return [...candidates.values()].filter(p=>scope[key].test(p.text)).sort((a,b)=>score(b)-score(a)).slice(0,2);
  }

  function directionOf(text,key) {
    const [risk,mitigation] = cues[key];
    const clean = text.replace(/\b(?:(?:no|without)\s+(?:(?:identified|reported)\s+)?|(?:did|have|has)\s+not\s+identify\w*\s+(?:any\s+)?)material weakness(?:es)?\b|\bno material litigation\b/gi,'');
    const up = risk.test(clean), down = mitigation.test(text) || clean !== text;
    return up===down ? 'neutral' : up ? 'support' : 'counter';
  }

  function catalogue(record,passages,key) {
    const year = record.period?.slice(0,4);
    const useCharacters = record.input_id || record.agentEvidence;
    const offsets = useCharacters ? countChars : text => text.length;
    const found = new Map();
    for (const p of passages) {
      const years = s=>s.match(/\b(?:19|20)\d{2}\b/g) || [];
      let contextYears = years(p.text);
      if (year && contextYears.length && !contextYears.includes(year)) continue;
      // Only whole sentences that occur in observed text qualify as quotes.
      for (const hit of p.text.matchAll(/(?:^|(?<=[.!?])\s+|\n\s*\n)([A-Z“"(][\s\S]*?[.!?。][”")]*)(?=\s+[A-Z“"(]|\s*\n\s*\n|\s*$)/gu)) {
        const text = hit[1];
        const dates = years(text);
        if (dates.length) contextYears = dates;
        if (year && contextYears.length && !contextYears.includes(year)) continue;
        if (text.length<40 || text.length>650 || !scope[key].test(text) || /\n\s*\n/.test(text)) continue;
        const index = hit.index+hit[0].length-text.length;
        const start = p.start+offsets(p.text.slice(0,index));
        const end = start+offsets(text);
        const selected = useCharacters ?
          Array.from(p.text).slice(start-p.start,end-p.start).join('') : p.text.slice(start-p.start,end-p.start);
        if (selected!==text || end>p.end) continue;
        const direction = directionOf(text,key);
        const quote = {text,channel:p.channel,start,end,direction,verified:true,
          before:p.text.slice(0,index),after:p.text.slice(index+text.length)};
        found.set([p.channel,start,end].join(':'),quote);
      }
    }
    // Prefer previously audited examples only if this run independently located them.
    const audited = q => !!record.verified?.some(v=>v.quote===q.text && v.start===q.start &&
      v.end===q.end && v.evidence_id.startsWith(q.channel+':'));
    return [...found.values()].sort((a,b)=>Number(audited(b))-Number(audited(a)));
  }

  function review(state,record,complete) {
    const {key:topic,label} = state;
    const candidates = catalogue(record,state.windows.values(),topic);
    const quotes = [], gaps = [];
    for (const direction of ['support','counter','neutral']) {
      const quote = candidates.find(q=>q.direction===direction);
      if (quote) quotes.push(quote);
      else if (direction !== 'neutral') gaps.push('未取得含'+intentNames[direction]+'线索的完整原句。');
    }
    if (!complete) gaps.unshift('行动预算内未完成双向检索与复核。');
    const risks = quotes.some(q=>q.direction==='support');
    const mitigations = quotes.some(q=>q.direction==='counter');
    const summary = !complete ? '本主题的证据尚未完成复核。' :
      risks && mitigations ? '检出风险与缓释两侧表述，需要核对适用期间和范围。' :
      risks ? '检出风险侧线索，尚缺对应的缓释依据。' :
      mitigations ? '检出可能的缓释表述，需核实是否已经落实。' :
      quotes.length ? '检出相关表述，方向尚不明确。' : '现有材料不足以支持方向判断。';
    return {topic,label,summary,status:complete && quotes.length?'review':'unresolved',quotes,gaps,
      nextCheck:topics.find(t=>t.key===topic).check};
  }

  function* investigate(options) {
    const {record,question=''} = options;
    const result = plan(options);
    const state = result.topics.map(t=>({...t,windows:new Map(),searched:new Set(),read:new Set(),reviewed:false}));
    const steps = [{action:'inspect_metrics',topic:'',intent:'',title:'财务初筛',
      detail:result.metrics.length ? result.metrics.length+' 项指标已复算，触发 '+result.leads.length+' 项核查线索。' : '财务事实不足，仅核查已归档文字。',
      observation:result.leads.map(l=>l.observation).join('；')}];
    let remaining = result.budget;
    while (remaining && state.some(t=>!t.reviewed)) {
      const reserved = state.reduce((n,t)=>n+2-t.searched.size+Number(!t.reviewed),0);
      const choices = [];
      for (const t of state) {
        if (t.reviewed) continue;
        const add = (action,intent,title,passageId='') => {
          choices.push({action,topic:t.key,intent,title:t.label+' · '+title,passageId});
        };
        for (const intent of ['support','counter']) {
          if (!t.searched.has(intent)) add('search_filings',intent,'检索'+intentNames[intent]+'线索');
        }
        if (t.searched.size<2) continue;
        const available = [...t.windows].find(([id,p])=>!t.read.has(id) && (p.before || p.after) &&
          p.contextStart>=0 && p.contextStart+countChars(p.before)===p.start && p.end+countChars(p.after)===p.contextEnd);
        if (available && remaining>reserved) add('read_context','','补读上下文',available[0]);
        add('inspect_evidence_balance','','复核引句与证据方向');
      }
      if (!choices.length) break;
      const choice = yield {choices,steps,question};
      if (!Number.isInteger(choice) || !choices[choice]) throw new Error('决策未选中合法工具，调查已停止。');
      const step = choices[choice];
      const t = state.find(item=>item.key===step.topic);
      if (step.action==='search_filings') {
        const hits = windows(record,t.key,step.intent);
        t.searched.add(step.intent);
        const old = t.windows.size;
        for (const p of hits) t.windows.set([p.channel,p.start,p.end].join(':'),p);
        step.detail = '命中 '+hits.length+' 段，新增 '+(t.windows.size-old)+' 段。';
        step.observation = hits.map(p=>clip(p.text,170)).join(' / ');
      } else if (step.action==='read_context') {
        const p = t.windows.get(step.passageId);
        const expanded = {...p,start:p.contextStart,end:p.contextEnd,text:p.before+p.text+p.after};
        if (expanded.end-expanded.start!==countChars(expanded.text)) throw new Error('补读片段的归档位置校验失败。');
        t.windows.set(step.passageId,expanded);
        t.read.add(step.passageId);
        step.detail = p.channel+' ['+expanded.start+', '+expanded.end+')，补读 '+(expanded.end-expanded.start-p.end+p.start)+' 个字符。';
        step.observation = clip(p.before,100)+' … '+clip(p.after,100);
      } else {
        t.reviewed = true;
        t.result = review(t,record,true);
        step.detail = t.result.summary+' 定位 '+t.result.quotes.length+' 条引句。';
      }
      steps.push(step);
      remaining--;
    }
    const findings = state.map(t=>t.result || review(t,record,false));
    const stopReason = state.some(t=>!t.reviewed) ? 'tool_budget_exhausted' : 'required_checks_completed';
    return {...result,steps,findings,stopReason};
  }

  function run(options) {
    const engine = investigate(options);
    let turn = engine.next();
    while (!turn.done) turn = engine.next(0);
    return turn.value;
  }

  async function runAsync(options) {
    if (typeof options.decide !== 'function') return run(options);
    const engine = investigate(options);
    let turn = engine.next();
    while (!turn.done) {
      const index = await options.decide(structuredClone(turn.value));
      turn = engine.next(index);
    }
    return {...turn.value,mode:'模型选择工具 · 浏览器核验'};
  }

  window.FinancialInvestigator = {topics:topics.map(({key,label})=>({key,label})),plan,run,runAsync};
})();
