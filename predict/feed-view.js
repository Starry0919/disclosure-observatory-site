(() => {
  "use strict";
  const moduleURL = document.currentScript?.src || new URL("predict/feed-view.js", document.baseURI).href;
  const snapshotURL = new URL("feed-snapshot.js", moduleURL);
  const pageSize = 8;
  const statuses = {ok:"采集完成", partial:"部分披露暂未取得", error:"采集暂时中断", pending:"等待首次采集"};
  const number = new Intl.NumberFormat("zh-CN");
  const dateTime = new Intl.DateTimeFormat("zh-CN", {
    dateStyle:"short", timeStyle:"medium", timeZone:"Asia/Shanghai"
  });
  let releasePrevious;

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function btn(text, style, onClick) {
    const node = el("button", style, text);
    node.type = "button";
    node.addEventListener("click", onClick);
    return node;
  }
  function validSnapshot(value) {
    return value && value.schema === 1 && Object.hasOwn(statuses, value.status) &&
      Array.isArray(value.records) && value.records.every(record =>
        record && typeof record.id === "string" && typeof record.company === "string");
  }
  function timestamp(value) {
    if (!value) return "";
    const time = new Date(value);
    return Number.isFinite(time.valueOf()) ? dateTime.format(time) : String(value);
  }
  function readSnapshot(done) {
    const previous = window.DISCLOSURE_FEED;
    const url = new URL(snapshotURL);
    url.searchParams.set("v",String(Date.now()));
    const script = el("script");
    script.src = url.href;
    function cancel() {
      script.onload = script.onerror = null;
      script.remove();
    }
    script.onload = () => {
      cancel();
      const next = window.DISCLOSURE_FEED;
      done(next !== previous && validSnapshot(next) ? next : null);
    };
    script.onerror = () => { cancel(); done(null); };
    document.head.append(script);
    return cancel;
  }
  function asDay(value) {
    const match = String(value || "").match(/^\d{4}-\d{2}-\d{2}/);
    return match?.[0] || "";
  }
  function score(value, places) {
    return Number.isFinite(value) ? value.toFixed(places) : "—";
  }
  function percent(value) {
    return Number.isFinite(value) ? value.toFixed(1) + "%" : "—";
  }
  function createSourceLink(raw) {
    try {
      const url = new URL(raw);
      const captions = {"www.sec.gov":"查看 SEC 原始申报", "s6y.io":"查看评分用的档案转录",
        "ir.cemtrex.com":"查看发行人发布的原件", "ir.geegroup.com":"查看发行人发布的原件"};
      if (url.protocol !== "https:" || url.username || url.password || !Object.hasOwn(captions,url.host)) return null;
      const link = el("a", "feed-original", captions[url.host] + " ↗");
      link.href = url.href;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      return link;
    } catch { return null; }
  }
  function attachStyle() {
    if (document.getElementById("feed-view-css")) return;
    const link = el("link");
    link.id = "feed-view-css";
    link.rel = "stylesheet";
    link.href = new URL("feed-view.css", moduleURL).href;
    document.head.append(link);
  }
  function excerpt(item) {
    const text = item.context;
    const quote = el("blockquote");
    quote.lang = "en";
    // Earlier snapshots retain an 82-character prefix, truncated at the MD&A start.
    const origin = Number.isInteger(item.contextStart) ? item.contextStart : Math.max(0,item.start-82);
    const from = item.start - origin, to = item.end - origin;
    const fragment = text.slice(from,to);
    const normalized = (fragment.toLowerCase().match(/[\p{L}\p{N}_]{2,}/gu) || []).join(" ");
    if (from >= 0 && to <= text.length && normalized === item.term.toLowerCase()) {
      quote.append(document.createTextNode(text.slice(0,from)),el("mark","",fragment),
        document.createTextNode(text.slice(to)));
    } else quote.textContent = text;
    return quote;
  }
  function renderTerms(container, terms) {
    const rows = Array.isArray(terms) ? terms.filter(item => item && typeof item.term === "string") : [];
    if (!rows.length) {
      container.append(el("p", "hint", "这份快照没有保存词项明细。"));
      return;
    }
    const list = el("div", "feed-terms");
    rows.forEach((item, i) => {
      const details = el("details", "feed-term");
      const summary = el("summary");
      const value = item.contribution;
      const signed = Number.isFinite(value) ? (value < 0 ? "−" : "+") + Math.abs(value).toFixed(4) : "—";
      summary.append(el("span","feed-term-name",item.term),el("span","feed-contrib",signed));
      details.append(summary);
      if (typeof item.context === "string" && item.context.trim()) {
        details.append(excerpt(item));
        if (Number.isInteger(item.start) && Number.isInteger(item.end)) {
          details.append(el("small","feed-evidence-meta","抽取的 MD&A 文本位置 [" + item.start + ", " + item.end + ")"));
        }
        details.open = i === 0;
      } else details.append(el("p","hint","原句上下文未随该词项保存。"));
      list.append(details);
    });
    container.append(list);
  }
  function metric(name, value) {
    const box = el("div", "feed-metric");
    box.append(el("span", "", name), el("strong", "", value));
    return box;
  }
  function field(title, type) {
    const label = el("label");
    const input = el("input","field");
    input.type = type;
    label.append(el("span","form-label",title),input);
    return {label,input};
  }

  function mount(container, options = {}) {
    if (releasePrevious) releasePrevious();
    attachStyle();
    const root = el("div","feed-view");
    container.replaceChildren(root);
    let feed = validSnapshot(window.DISCLOSURE_FEED) ? window.DISCLOSURE_FEED :
      {status:"pending",records:[],message:"尚未读到已发布的采集结果。"};
    let records = feed.records, page = 0, selectedId = "", loading = false;
    let linkedId = options.accession || "";
    let cancelRead = null, timer = null, active = true;
    const hero = el("header","work-heading");
    hero.append(el("h1","","最新披露与风险评分"),el("p","","浏览自动采集的 SEC 年度申报，查看管理层讨论与分析（MD&A）的模型评分和原文依据。"));
    const status = el("section","feed-status");
    status.setAttribute("aria-label","采集状态");
    const statusBody = el("div"), stateTitle = el("strong"), message = el("p","feed-status-message");
    const timing = el("p","feed-timestamps"), coverage = el("p","feed-timestamps"), refreshNotice = el("p","feed-read-status");
    refreshNotice.setAttribute("role","status");
    statusBody.append(stateTitle,message,coverage,timing,refreshNotice);
    const actions = el("div","feed-actions");
    const refresh = btn("刷新最新结果","primary-btn",() => sync(true));
    const manual = el("a","quiet-btn","手动输入预测");
    manual.href = options.manualHref || "#predict";
    actions.append(refresh,manual);
    status.append(statusBody,actions);
    const grid = el("div","feed-grid");
    const panel = el("section","work-card");
    const head = el("div","work-card-head"), matchCount = el("span","hint");
    head.append(el("h2","","已评分披露"),matchCount);
    const filters = el("div","feed-filters");
    const search = field("公司名称或 CIK","search"), start = field("申报起日","date"), end = field("申报止日","date");
    search.input.placeholder = "输入公司名称或编号";
    filters.append(search.label,start.label,end.label);
    const columns = el("div","feed-listhead");
    columns.setAttribute("aria-hidden","true");
    columns.append(el("span","","公司 / 申报日期"),el("span","","排序分"),el("span","","历史分位"));
    const list = el("div","feed-items");
    const foot = el("div","feed-listfoot"), position = el("p","hint");
    const controls = el("div","feed-pages");
    const previous = btn("← 上一页","quiet-btn",() => changePage(-1));
    const next = btn("下一页 →","quiet-btn",() => changePage(1));
    const clear = btn("清除筛选","quiet-btn",() => {
      search.input.value = start.input.value = end.input.value = "";
      filterChanged();
      search.input.focus();
    });
    controls.append(previous,next,clear);
    foot.append(position,controls);
    panel.append(head,filters,columns,list,foot);
    const detail = el("section","work-card feed-detail");
    grid.append(panel,detail);
    root.append(hero,status,grid);

    function statusDisplay(remaining = false) {
      status.dataset.state = feed.status;
      const label = feed.status === "partial" && feed.pendingCount === 0 ? "本次索引覆盖有限" : statuses[feed.status];
      stateTitle.textContent = label + " · " + number.format(records.length) + " 份已评分披露";
      if (Number.isInteger(feed.totalScored) && feed.totalScored > records.length) {
        stateTitle.textContent += "（累计 " + number.format(feed.totalScored) + " 份）";
      }
      message.textContent = typeof feed.message === "string" ? feed.message : "";
      const scope = [];
      const from = asDay(feed.scanFrom), through = asDay(feed.scanThrough);
      if (from && through) scope.push("本次索引扫描范围 " + from + " 至 " + through);
      else if (through) scope.push("索引扫描至 " + through);
      if (Number.isInteger(feed.pendingCount)) scope.push("待处理 " + number.format(feed.pendingCount) + " 份");
      if (typeof feed.source === "string" && feed.source && !feed.source.startsWith("http")) scope.push(feed.source);
      coverage.textContent = scope.join("　·　");
      const lines = [];
      if (feed.updatedAt) lines.push("结果更新（北京时间） " + timestamp(feed.updatedAt));
      if (feed.lastSuccess) lines.push("上次完整核对索引 " + timestamp(feed.lastSuccess));
      if (feed.lastAttempt) lines.push("采集尝试 " + timestamp(feed.lastAttempt));
      if (typeof feed.cadence === "string" && feed.cadence) lines.push(feed.cadence);
      if (typeof feed.schedule === "string" && feed.schedule !== feed.cadence) lines.push(feed.schedule);
      if (remaining) lines.push("列表沿用上次可读记录");
      timing.textContent = lines.join("　·　");
    }
    function matching() {
      const q = search.input.value.trim().toLowerCase();
      const from = start.input.value, through = end.input.value;
      return records.filter(r => {
        const day = asDay(r.filed);
        return (!q || r.company.toLowerCase().includes(q) || String(r.cik || "").includes(q)) &&
          (!from || (day && day >= from)) && (!through || (day && day <= through));
      }).sort((a,b) => asDay(b.filed).localeCompare(asDay(a.filed)) ||
        a.company.localeCompare(b.company,"en") || a.id.localeCompare(b.id));
    }
    function changePage(delta) {
      linkedId = "";
      page += delta;
      selectedId = "";
      draw();
    }
    function filterChanged() {
      linkedId = "";
      page = 0;
      selectedId = "";
      draw();
    }
    function drawDetail(r) {
      detail.replaceChildren();
      if (!r) {
        detail.append(el("h2","","评分依据"),el("p","feed-detail-meta",records.length ?
          "调整左侧筛选条件，选择一份披露查看。" : "首份申报完成评分后，这里将显示模型分位和词项贡献。"));
        return;
      }
      const title = el("h2","",r.company);
      title.tabIndex = -1;
      detail.append(title,el("p","feed-detail-meta",[r.form,asDay(r.filed) && "申报于 " + asDay(r.filed),
        r.cik && "CIK " + r.cik, r.accession && "申报编号 " + r.accession].filter(Boolean).join("　·　")));
      detail.append(el("p","feed-detail-meta",["评分章节 " + (r.sectionLabel || "Item 7 · MD&A"),
        r.analyzedAt && "评分时间 " + timestamp(r.analyzedAt)].filter(Boolean).join("　·　")));
      const metrics = el("div","feed-metrics");
      metrics.append(metric("模型排序分",score(r.score,4)),metric("历史分位",percent(r.percentile)));
      detail.append(metrics);
      const refYear = Number.isInteger(r.referenceYear) ? r.referenceYear : 2022;
      const reference = Number.isInteger(r.referenceN) ? number.format(r.referenceN) + " 份" : "";
      const rank = Number.isFinite(r.rank) ? "插入位置第 " + number.format(r.rank) +
        (Number.isFinite(r.rankEnd) && r.rankEnd !== r.rank ? "–" + number.format(r.rankEnd) : "") + " 位。" : "";
      detail.append(el("p","soft-note","年度全文 TF-IDF 模型使用 24 个月事件窗口。以固定第 0 折评分，参照 " +
        refYear + " 年" + reference + "历史测试申报。" + rank +
        "分位表示得分严格低于本份的历史申报占比，违规概率未经校准。"));
      const detailActions = el("div","feed-detail-actions");
      const source = createSourceLink(r.sourceUrl), official = createSourceLink(r.secUrl || r.sourceUrl);
      if (official) detailActions.append(official);
      if (source && official?.hostname !== source.hostname) detailActions.append(source);
      if (window.ReviewQueue && [r.score,r.rank,r.rankEnd,r.percentile,r.referenceN].every(Number.isFinite)) {
        const queueId = "feed-" + r.id;
        const added = window.ReviewQueue.has(queueId);
        const saved = el("span","hint");
        saved.setAttribute("role","status");
        const add = btn(added ? "已加入复核队列" : "加入复核队列","quiet-btn",() => {
          const outcome = window.ReviewQueue.add({
            id:queueId, name:r.company + " · " + asDay(r.filed), mode:"annual", year:refYear,
            score:r.score, percentile:r.percentile, rank:r.rank, rankEnd:r.rankEnd,
            referenceN:r.referenceN, createdAt:new Date().toISOString()
          });
          add.textContent = "已加入复核队列";
          add.disabled = true;
          saved.textContent = outcome.persistent ? "已保存在本机。" : "本次会话已保存。";
        });
        add.disabled = added;
        detailActions.append(add,saved);
      }
      const investigate = el("a","primary-btn","交给 Agent 调查");
      investigate.href = "#agent/" + r.accession;
      detailActions.prepend(investigate);
      detail.append(detailActions);
      detail.append(el("h3","","影响排序分的主要词项"),el("p","hint",
        (Number.isFinite(r.wordCount) ? "输入约 " + number.format(r.wordCount) + " 个词元（含数字）。" : "") +
        "已过滤虚词、数字和残缺短语。正值推高排序分，负值降低排序分。展开可核对上下文。"));
      const terms = window.DisclosureInsightTerms.forReport(r);
      if (terms.length) renderTerms(detail,terms);
      else detail.append(el("p","hint","这份年报暂无可展示的有效词项。"));
    }
    function draw() {
      const rows = matching();
      const linkedIndex = linkedId ? rows.findIndex(r => r.id === linkedId) : -1;
      if (linkedIndex >= 0) {
        page = Math.floor(linkedIndex / pageSize);
        selectedId = linkedId;
        linkedId = "";
      }
      const limited = !!(search.input.value.trim() || start.input.value || end.input.value);
      const pages = Math.max(1,Math.ceil(rows.length/pageSize));
      page = Math.max(0,Math.min(pages-1,page));
      const offset = page*pageSize, shown = rows.slice(offset,offset+pageSize);
      const selected = linkedId ? null : (shown.find(r => r.id === selectedId) || shown[0]);
      selectedId = selected?.id || "";
      matchCount.textContent = limited ? "匹配 " + rows.length + " / " + records.length + " 份" : "按申报日期从近到远";
      list.replaceChildren();
      columns.hidden = !shown.length;
      if (!shown.length) {
        let empty = "已发布的结果暂无已评分申报。";
        if (start.input.value && end.input.value && start.input.value > end.input.value) empty = "起日晚于止日。请调整申报日期范围。";
        else if (records.length && limited) empty = "没有符合筛选条件的申报。可放宽日期范围或清除筛选。";
        else if (feed.status === "error") empty = "采集来源暂不可用，当前快照中没有可显示的记录。";
        else if (feed.status === "pending") empty = "等待采集程序写入首份已评分年报。";
        list.append(el("p","feed-empty",empty));
      }
      for (const r of shown) {
        const row = btn("","feed-row",() => {
          linkedId = "";
          selectedId = r.id;
          for (const peer of list.children) peer.setAttribute("aria-pressed",String(peer === row));
          drawDetail(r);
          if (window.matchMedia("(max-width:800px)").matches) {
            detail.querySelector("h2").focus({preventScroll:true});
            detail.scrollIntoView({block:"start"});
          }
        });
        const name = el("span");
        name.append(el("span","feed-company",r.company),el("span","feed-sub",[r.form,asDay(r.filed)].filter(Boolean).join("　·　")));
        row.setAttribute("aria-pressed",String(r.id === selectedId));
        row.setAttribute("aria-label",[r.company,asDay(r.filed),"排序分 " + score(r.score,4),"历史分位 " + percent(r.percentile)].join("，"));
        row.append(name,el("span","feed-number",score(r.score,4)),el("span","feed-number",percent(r.percentile)));
        list.append(row);
      }
      previous.disabled = page === 0;
      next.disabled = page >= pages - 1;
      clear.disabled = !limited;
      position.textContent = rows.length ? "第 " + (offset + 1) + "–" + (offset + shown.length) + " 份，共 " + number.format(rows.length) + " 份" : "0 份";
      drawDetail(selected);
      if (linkedId) {
        detail.replaceChildren(el("h2","","未找到这份申报"),
          el("p","feed-detail-meta","当前已发布的评分快照中没有申报编号 " + linkedId + "。可从列表选择其他已评分申报。"));
      } else if (linkedIndex >= 0) {
        requestAnimationFrame(() => {
          if (!root.isConnected) return;
          detail.querySelector("h2")?.focus({preventScroll:true});
          detail.scrollIntoView({block:"start"});
        });
      }
    }
    function sync(manualRead) {
      if (loading || !active) return;
      loading = true;
      refresh.disabled = true;
      if (manualRead) refreshNotice.textContent = "正在读取已发布的结果…";
      cancelRead = readSnapshot(snapshot => {
        cancelRead = null;
        loading = false;
        if (!active || !root.isConnected) return;
        refresh.disabled = false;
        if (!snapshot) {
          refreshNotice.textContent = "暂时无法读取最新快照，保留当前显示。";
          return;
        }
        const unchanged = feed.updatedAt === snapshot.updatedAt && feed.lastAttempt === snapshot.lastAttempt &&
          feed.status === snapshot.status && feed.records.length === snapshot.records.length &&
          JSON.stringify(feed) === JSON.stringify(snapshot);
        const retain = !snapshot.records.length && records.length > 0 && ["partial","error"].includes(snapshot.status);
        feed = snapshot;
        if (!retain) records = snapshot.records;
        statusDisplay(retain);
        if (!unchanged) draw();
        refreshNotice.textContent = manualRead ? (unchanged ? "已读取已发布的结果，暂无更新。" : "已同步最新快照。") : "";
      });
    }
    for (const input of [search.input,start.input,end.input]) input.addEventListener("input",filterChanged);
    statusDisplay();
    draw();
    if (linkedId || !validSnapshot(window.DISCLOSURE_FEED)) sync(false);
    timer = window.setInterval(() => {
      if (!root.isConnected) dispose();
      else if (document.visibilityState === "visible") sync(false);
    },60000);
    function dispose() {
      active = false;
      window.clearInterval(timer);
      cancelRead?.();
      if (releasePrevious === dispose) releasePrevious = null;
    }
    releasePrevious = dispose;
    return dispose;
  }
  window.DisclosureFeedView = {mount, readSnapshot};
})();
