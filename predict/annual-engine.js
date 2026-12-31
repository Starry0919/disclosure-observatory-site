/* Frozen SEC MD&A TF-IDF model. Load annual-model.js before this script. */
(() => {
  'use strict';
  const model = window.ANNUAL_FROZEN_MODEL;
  const vocabulary = new Map(model.terms.map((term, index) => [term, index]));
  const years = Object.keys(model.reference).map(Number);

  // Keep JS string indices for highlighting even when lowercasing expands a character.
  function originalPositions(text, lower) {
    if (text.length === lower.length) return null;
    const positions = [];
    let offset = 0;
    for (const character of text) {
      for (let i = 0; i < character.toLowerCase().length; i++) positions.push(offset);
      offset += character.length;
    }
    positions.push(offset);
    return positions;
  }

  function predict(text, year, {featureLimit = 12} = {}) {
    const reference = model.reference[Number(year)];
    if (!reference) return {ok: false, message: '请选择 2019 至 2022 年中的一个历史参照年份。'};
    if (typeof text !== 'string' || !text.trim()) {
      return {ok: false, message: '请粘贴英文年报的管理层讨论与分析（MD&A）正文。'};
    }
    const lower = text.toLowerCase();
    const positions = originalPositions(text, lower);
    const matches = new Map();
    function record(term, start, end) {
      const index = vocabulary.get(term);
      if (index === undefined) return;
      const previous = matches.get(index);
      if (previous) {
        previous.count++;
      } else {
        const originalStart = positions ? positions[start] : start;
        const originalEnd = positions ? positions[end - 1] + String.fromCodePoint(text.codePointAt(positions[end - 1])).length : end;
        matches.set(index, {term, count: 1, start: originalStart, end: originalEnd});
      }
    }

    // Python CountVectorizer token_pattern=(?u)\b\w\w+\b, ngram_range=(1, 2).
    let previous = null;
    let tokenCount = 0;
    for (const token of lower.matchAll(/[\p{L}\p{N}_]{2,}/gu)) {
      const start = token.index;
      const end = start + token[0].length;
      record(token[0], start, end);
      if (previous) record(previous.term + ' ' + token[0], previous.start, end);
      previous = {term: token[0], start};
      tokenCount++;
    }
    if (matches.size === 0) {
      return {ok: false, message: '这段文字没有命中冻结模型的词表。请换用英文 MD&A 正文，或载入历史样例。'};
    }

    let sumSquares = 0;
    const features = [];
    for (const [index, item] of matches) {
      const weight = (1 + Math.log(item.count)) * model.idf[index];
      sumSquares += weight * weight;
      features.push({...item, contribution: weight * model.coefficients[index]});
    }
    const norm = Math.sqrt(sumSquares);
    let score = model.intercept;
    for (const feature of features) {
      feature.contribution /= norm;
      score += feature.contribution;
    }
    features.sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution));

    // Treat floating-point replay differences as ties. References use original serialized logits.
    const tolerance = 1e-10;
    let below = 0;
    let above = 0;
    for (const logit of reference) {
      if (logit < score - tolerance) below++;
      if (logit > score + tolerance) above++;
    }
    return {
      ok: true, score, year: Number(year), referenceN: reference.length,
      rank: above + 1, rankEnd: reference.length - below + 1,
      percentile: 100 * below / reference.length, features: features.slice(0, featureLimit),
      intercept: model.intercept, base: model.intercept, matchedTerms: matches.size, tokenCount
    };
  }

  window.ANNUAL_ENGINE = {
    modelName: '年度全文 TF-IDF · 24 个月 · 冻结第 0 折',
    years, samples: model.samples, predict
  };
})();
