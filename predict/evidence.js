(() => {
  "use strict";
  const topics = [
    ["controls", "内控与披露", "controls"], ["liquidity", "流动性与偿债", "MDA"],
    ["earnings_cash", "盈利与现金流", "MDA"], ["receivables", "应收与收入确认", "MDA"],
    ["legal", "诉讼与或有事项", "legal"]
  ];
  const channels = {MDA: "管理层讨论与分析", controls: "内控与披露", legal: "法律事项"};

  function el(tag, className, value) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value !== undefined) node.textContent = value;
    return node;
  }
  function button(label, className, click) {
    const node = el("button", className, label);
    node.type = "button";
    node.addEventListener("click", click);
    return node;
  }
  function link(label, url) {
    const node = el("a", "ev-source", label);
    node.href = url;
    node.target = "_blank";
    node.rel = "noopener noreferrer";
    return node;
  }
  function date(value) {
    return value.slice(0, 4) + "-" + value.slice(4, 6) + "-" + value.slice(6);
  }

  function addStyle() {
    if (document.getElementById("evidence-workspace-style")) return;
    const style = el("style");
    style.id = "evidence-workspace-style";
    style.textContent = `
      .ev-root {color:#203c36;min-width:0}
      .ev-root * {box-sizing:border-box}
      .ev-root .ev-panel {padding:clamp(17px,3vw,30px);margin-bottom:14px;border:1px solid #d7e3dc;border-radius:16px;background:#fff;min-width:0}
      .ev-title {font-size:clamp(21px,3vw,29px);line-height:1.35;margin:0 0 8px;color:#143d34}
      .ev-root .ev-lead,.ev-root .ev-note {font-size:14px;line-height:1.7;color:#4c625a;margin:0}
      .ev-selectrow,.ev-evidence-head,.ev-resultfoot {display:flex;align-items:end;gap:16px;justify-content:space-between;flex-wrap:wrap}
      .ev-selectrow {justify-content:flex-start;margin:19px 0 17px;align-items:center}
      .ev-field {display:grid;gap:6px;max-width:100%;min-width:0;font-size:13px;font-weight:650}
      .ev-field select {width:100%;max-width:100%;font:inherit;color:#173c30;padding:9px 33px 9px 11px;border:1px solid #afc3b6;border-radius:7px;background:#fff}
      .ev-company {width:min(100%,460px)}
      .ev-meta,.ev-location,.ev-count {font:500 12px/1.55 ui-monospace,Consolas,monospace;color:#536960;overflow-wrap:anywhere}
      .ev-tabs,.ev-paging {display:flex;gap:6px;flex-wrap:wrap;align-items:center}
      .ev-tab,.ev-btn {font:inherit;background:#fff;color:#2b5140;border:1px solid #c6d8cc;border-radius:7px;cursor:pointer;padding:7px 12px;font-size:13px;line-height:1.5}
      .ev-tab[aria-pressed=true] {background:#174c3e;border-color:#174c3e;color:#fff}
      .ev-btn:hover:not(:disabled),.ev-tab:hover:not([aria-pressed=true]) {border-color:#34745b;background:#ebf5ee}
      .ev-root :is(button,select,summary,a):focus-visible {outline:3px solid #b9873f;outline-offset:2px}
      .ev-btn:disabled {opacity:.45;cursor:default}
      .ev-evidence-head {align-items:center;margin:0 0 13px}
      .ev-subtitle {font-size:18px;line-height:1.5;margin:0;color:#194734}
      .ev-resultfoot {align-items:center;gap:10px;margin-top:15px}
      .ev-counter {margin-left:4px}
      .ev-copy {margin:12px 0 0;border-left:3px solid #72ac8d;padding:13px 16px;background:#f2f7f2;color:#1b352a;white-space:pre-wrap;overflow-wrap:anywhere;font-family:Georgia,"Times New Roman",serif;font-size:16px;line-height:1.6;max-height:280px;overflow:auto}
      .ev-root details {margin:13px 0 0}
      .ev-root summary {cursor:pointer;font-weight:650;color:#235d45;font-size:14px;line-height:1.7}
      .ev-root .ev-source {color:#115c43;font-size:13px;font-weight:650;text-decoration:underline;text-underline-offset:.2em}
      .ev-note + .ev-source {display:inline-block;margin-top:7px}
      .ev-context {padding:11px 13px;margin-top:7px;background:#fafbf8;white-space:pre-wrap;overflow-wrap:anywhere;color:#536458;font:15px/1.7 Georgia,"Times New Roman",serif}
      .ev-context mark {background:#dceedd;color:#142f21}
      .ev-verified {margin-top:16px;padding-top:13px;border-top:1px solid #dce6dc}
      .ev-verified ol {padding-left:23px}
      .ev-verified li {margin:13px 0 18px;padding-left:3px}
      .ev-verified .ev-copy {max-height:none}
      .ev-locator {margin-top:6px}
      .ev-gap {padding:14px 16px;background:#faf7ed;border-left:3px solid #c69e54;margin:15px 0 3px;line-height:1.65}
      @media(max-width:590px){.ev-tabs{gap:5px}.ev-tab{padding:6px 9px}.ev-root .ev-panel{padding:17px 13px}.ev-resultfoot{align-items:flex-start}.ev-location{max-width:100%}.ev-source{overflow-wrap:anywhere}.ev-copy{padding:10px 12px}}
    `;
    document.head.append(style);
  }

  function mount(container, selectedId) {
    addStyle();
    const root = el("section", "ev-root");
    container.replaceChildren(root);
    const cases = window.EvidenceArchive;
    if (!Array.isArray(cases) || !cases.length) {
      root.append(el("p", "ev-gap", "无法读取调查资料，请确认 evidence-data.js 与本页面一同加载。"));
      return;
    }
    let record = cases.find(item=>item.input_id===selectedId) || cases.find((item) => item.input_id === "NEAR2023Q2_3451") || cases[0];
    let topic = topics[0][0], intent = "support", index = 0;
    const filters = el("section", "ev-panel");
    const description = "查询 " + cases.length + " 家公司的已归档财季。每个主题保留风险与缓释两种检索方向，每个方向最多返回两个原文片段。";
    filters.append(el("h2", "ev-title", "财季原文调查"), el("p", "ev-lead", description));
    const selects = el("div", "ev-selectrow");
    const selector = el("label", "ev-field ev-company", "公司与报告期末");
    const companySelect = el("select");
    const ordered = [...cases].sort((left, right) => left.company.localeCompare(right.company, "en"));
    for (const item of ordered) companySelect.add(new Option(item.company + " · " + date(item.period), item.input_id));
    companySelect.value = record.input_id;
    selector.append(companySelect);
    const direction = el("label", "ev-field", "检索方向");
    const directionSelect = el("select");
    directionSelect.add(new Option("查找风险线索", "support"));
    directionSelect.add(new Option("查找缓释线索", "counter"));
    direction.append(directionSelect);
    selects.append(selector, direction);
    const tabs = el("div", "ev-tabs");
    tabs.setAttribute("role", "group");
    tabs.setAttribute("aria-label", "披露主题");
    for (const [id, label] of topics) {
      const tab = button(label, "ev-tab", () => { topic = id; reset(); });
      tab.dataset.topic = id;
      tabs.append(tab);
    }
    const agentLink = el("a", "ev-btn", "让 Agent 调查本期 →");
    filters.append(selects, tabs, agentLink);
    const result = el("section", "ev-panel");
    root.append(filters, result);
    const heading = el("div", "ev-evidence-head");
    const resultTitle = el("h3", "ev-subtitle");
    const count = el("span", "ev-count");
    count.setAttribute("aria-live", "polite");
    heading.append(resultTitle, count);
    const sourceMeta = el("div", "ev-meta");
    const body = el("div");
    const resultFoot = el("div", "ev-resultfoot");
    const paging = el("div", "ev-paging");
    const prev = button("← 上一片段", "ev-btn", () => { index--; showResult(); });
    const next = button("下一片段 →", "ev-btn", () => { index++; showResult(); });
    paging.append(prev, next);
    const sourceLink = el("div");
    resultFoot.append(paging, sourceLink);
    const verified = el("div");
    result.append(heading, sourceMeta, body, resultFoot, verified);

    function reset() {
      index = 0;
      for (const tab of tabs.children) tab.setAttribute("aria-pressed", String(tab.dataset.topic === topic));
      showResult();
    }
    companySelect.addEventListener("change", () => {
      record = cases.find((item) => item.input_id === companySelect.value);
      reset();
    });
    directionSelect.addEventListener("change", () => { intent = directionSelect.value; reset(); });

    function showResult() {
      agentLink.href = "#agent/" + encodeURIComponent(record.input_id);
      const [, label, channel] = topics.find(([key]) => key === topic);
      const ids = record.results[topic][intent];
      const hit = record.passages[ids[index]];
      resultTitle.textContent = record.company + " · " + label;
      count.textContent = ids.length ? "片段 " + (index + 1) + " / " + ids.length : "0 个片段";
      sourceMeta.textContent = "CIK " + record.cik + "　·　报告期末 " + date(record.period);
      prev.disabled = index <= 0;
      next.disabled = index >= ids.length - 1;
      sourceLink.replaceChildren();
      if (record.filing) {
        const title = "查看 SEC 申报原文 ↗";
        const anchor = link(title, record.filing.url);
        anchor.title = record.filing.accession + " · " + record.filing.filed;
        sourceLink.append(anchor);
        sourceMeta.textContent += "　·　申报 " + record.filing.filed + "　·　" + record.filing.accession;
      }
      body.replaceChildren();
      if (!hit) {
        const message = record.sections[channel]
          ? "已归档《" + channels[channel] + "》，本方向未找到含主题词的匹配片段。可切换检索方向，或打开本期申报查看整节。"
          : "这份档案缺少《" + channels[channel] + "》章节，无法判断该主题。可切换公司或主题，查看其他已归档材料。";
        body.append(el("p", "ev-gap", message));
      } else {
        const location = el("div", "ev-location ev-locator", "片段 " + ids[index] + "　·　章节第 " + hit.line + " 行起");
        const quote = el("blockquote", "ev-copy", hit.text);
        quote.lang = "en";
        quote.tabIndex = 0;
        quote.setAttribute("aria-label", "完整命中片段，可滚动阅读");
        body.append(location, quote);
        const context = el("details");
        const summary = el("summary", "", "展开上下文与定位");
        const note = el("p", "ev-note", channels[channel] + "原文 [" + hit.contextStart + ", " + hit.contextEnd + ")，高亮为命中区间 [" + hit.start + ", " + hit.end + ")。字符从 0 起计，结束位置不计入。");
        const ctx = el("div", "ev-context");
        ctx.lang = "en";
        ctx.append(document.createTextNode(hit.before), el("mark", "", hit.text), document.createTextNode(hit.after));
        context.append(summary, note, ctx);
        body.append(context);
      }
      verified.replaceChildren();
      if (record.verified && topic === "controls") showVerified();
    }

    function showVerified() {
      const detail = el("details", "ev-verified");
      detail.append(el("summary", "", "查看历史调查核验的 " + record.verified.length + " 条引句"));
      detail.append(el("p", "ev-note", "引句均出自同一申报的内控章节。历史核验确认了引句和原文位置，解释时须区分披露控制、财报内控与整改计划。"));
      const list = el("ol");
      for (const item of record.verified) {
        const row = el("li");
        const where = "片段 " + item.evidence_id + "　·　字符 [" + item.start + ", " + item.end + ")　·　第 " + item.line + " 行";
        const text = el("blockquote", "ev-copy", item.quote);
        text.lang = "en";
        row.append(el("div", "ev-location", where), text);
        list.append(row);
      }
      detail.append(list);
      verified.append(detail);
    }
    reset();
  }
  window.EvidenceWorkspace = {mount};
})();
