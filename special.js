function renderEvidence() {
  const evidence = window.STUDY_RESULTS.evidence;
  const model = evidence.models.find(item => item.name === ui.encoder) || evidence.models[0];
  const rolesGain = model.gainPP.toFixed(2);
  const inheritanceLoss = (model.rates[1] - model.rates[2]).toFixed(2);
  const selector = segmented(evidence.models.map(item => ({key: item.name, label: item.name})),
    model.name, 'encoder', '证据定位模型');
  const chart = bars(evidence.strategies.map((name, index) => ({name, value: model.rates[index]})),
    {max: 100, ticks: [0, 25, 50, 75, 100], format: value => value.toFixed(2) + '%', unit: '%'});

  return `<section aria-labelledby="evidence-title">
    <header class="page-title">
      <h1 id="evidence-title">原文证据定位</h1>
      <p>同一指标可能属于集团或子公司。核对主体和期间后，模型能否把更多权重分给年报中与目标一致的位置？</p>
    </header>
    <div class="split">
      <section class="panel">
        ${panelHead('三种约束下的参考支持率', '69 家公司 · 224 对指标 · 448 个查询', selector)}
        <div class="panel-body">
          ${chart}
          <p class="inline-note">支持率为模型分配到 XBRL 参考位置的概率份额，先在公司内平均，再对各家公司等权平均。</p>
          <div class="source-line">${pdfLink(32, '正式报告 · 图 7.2')}</div>
        </div>
      </section>
      <aside class="panel">
        ${panelHead('主体与范围', model.name + ' · 相邻策略的支持率变化')}
        <div class="panel-body">
          <div class="insight">
            <h3>主体角色提高 ${rolesGain} 个百分点</h3>
            <p>在相同的目标与候选位置中，补充主体角色后，支持率由 ${model.rates[0].toFixed(2)}% 升至 ${model.rates[1].toFixed(2)}%。</p>
          </div>
          <div class="insight">
            <h3>范围继承降低 ${inheritanceLoss} 个百分点</h3>
            <p>将上层主体关系传给候选位置后，支持率降至 ${model.rates[2].toFixed(2)}%。部分案例把局部标题的主体误用于整体范围。</p>
          </div>
        </div>
      </aside>
    </div>
    <section class="panel section-gap">
      ${panelHead('有多少查询改变了支持状态？', model.name + ' · 从主体角色切换到范围继承，同一批 448 个查询')}
      <div class="panel-body">
        ${table(['查询状态的变化','查询数'], [
          ['由完全支持降为无支持', model.lost],
          ['新达到完全支持', model.newComplete],
          ['完全支持查询净变化', '−' + Math.abs(model.netComplete)]
        ])}
        <p class="inline-note">表中按查询计数。得分为 1 表示全部候选概率落在参考支持位置，得分为 0 表示全部落在其他位置。XBRL 原生参考来自上下文与单位，独立人工语义判定仍有待补充。</p>
        <div class="source-line">${pdfLink(31, '查看状态转移分析')}</div>
      </div>
    </section>
  </section>`;
}

function renderAgent() {
  const agent = window.STUDY_RESULTS.agent;
  const periods = [{key: 'mean', label: '平均'}, {key: '0', label: '划分一'},
    {key: '1', label: '划分二'}, {key: '2', label: '划分三'}];
  const current = periods.find(item => item.key === String(ui.agentMetric)) || periods[0];
  const isMean = current.key === 'mean';
  const series = agent.feedback.map(item => ({
    name: item.name, value: isMean ? item.mean : item.splits[Number(current.key)]
  }));
  const sampleText = isMean ? '三次划分的最终评价 AP 等权平均' :
    `${current.label} · ${agent.splitSizes[Number(current.key)].toLocaleString('zh-CN')} 条评价记录，${agent.splitPositives[Number(current.key)]} 个阳性`;
  const notes = {
    mean: '逐轮反馈组的平均 AP 为 0.076030。与固定搜索和反馈屏蔽分别比较，均只在一次划分中取得更高 AP，未达到预设的两次。',
    0: '逐轮反馈的 AP 为 0.090051。固定搜索为 0.096382，反馈屏蔽组为 0.098573。',
    1: '一次性提案、反馈屏蔽和逐轮反馈选中了同一配置，最终预测相同，AP 均为 0.070052。',
    2: '逐轮反馈的 AP 为 0.067988，高于固定搜索的 0.061297 和反馈屏蔽的 0.062647。'
  };
  const chart = bars(series, {max: 0.10, ticks: [0, 0.025, 0.050, 0.075, 0.100],
    format: value => value.toFixed(6), unit: 'AP'});
  const fragmentRows = agent.fragments.map(item => [item.name, item.correct + '/' + agent.fragmentCount,
    item.f1.toFixed(3), item.invalid, item.seconds === null ? '—' : item.seconds.toFixed(1)]);
  const caseEvidence = agent.case;

  return `<section aria-labelledby="agent-title">
    <header class="page-title">
      <h1 id="agent-title">智能体验证</h1>
      <p>从方案选择、片段分类到原文调查，分别检验反馈能否改善风险排序，以及工具能否完成可复核的查证。</p>
    </header>
    <div class="split">
      <section class="panel">
        ${panelHead('开发反馈与方案选择', sampleText, segmented(periods, current.key, 'agentMetric', '评价划分'))}
        <div class="panel-body">
          ${chart}
          <p class="inline-note">${agent.feedbackScope}</p>
          <div class="source-line">${pdfLink(28, '正式报告 · 表 6.8')}</div>
        </div>
      </section>
      <aside class="panel">
        ${panelHead('选择结果', isMean ? '三次公司隔离划分' : current.label)}
        <div class="panel-body">
          <div class="insight"><h3>${isMean ? '反馈收益未达预设判据' : current.label + '的反馈表现'}</h3><p>${notes[current.key]}</p></div>
          <div class="insight"><h3>各组如何选方案</h3><p>四组共享财务与 TF-IDF 基线，每组每次最多再比较 4 项配置。各组按开发 AP 选定方案、封存预测，再读取最终评价标签。</p></div>
        </div>
      </aside>
    </div>
    <section class="panel section-gap">
      ${panelHead('64 条片段的分类对照', '先用 32 条开发片段检验规则，冻结后在同一批评价片段上一次计分。')}
      <div class="panel-body">
        ${table(['判断方法','正确数','宏 F1','无效数','模型调用耗时（秒）'], fragmentRows)}
        <p class="inline-note">工具智能体正确判断 29 条，同模型直接判断正确 31 条。宏 F1 对各类别等权平均。两种脚本均无模型调用，耗时栏记作“—”。</p>
        <div class="source-line">${pdfLink(25, '正式报告 · 表 6.4')}</div>
      </div>
    </section>
    <section class="panel section-gap">
      ${panelHead('历史调查样例', caseEvidence.company + ' · ' + caseEvidence.period + ' 财季 · ' + caseEvidence.topic)}
      <div class="panel-body">
        ${table(['核验环节','历史记录'], [
          ['工具行动', caseEvidence.steps.map(step => step.name + ' ' + step.count + ' 次').join('、')],
          ['原文定位', caseEvidence.quotes + ' 条引句通过出处及字符位置核验，均来自同一申报的内控章节。'],
          ['调查终点', caseEvidence.stop]
        ])}
        <p class="inline-note">历史核验覆盖 1 个公司期间。另有 ${caseEvidence.tests} 项功能回归通过，其中包含合成场景。</p>
        <div class="source-line">${pdfLink(27, '正式报告 · 表 6.7')}</div>
      </div>
    </section>
  </section>`;
}
