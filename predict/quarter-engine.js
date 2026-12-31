/* Frozen quarterly financial + TF-IDF logistic regression. Load quarter-model.js first. */
(() => {
  'use strict';
  const model = window.QuarterModel;
  const columns = model.columns;
  const fields = new Set(columns);
  const dictionary = new Map(model.vocabulary.map((term, index) => [term, index]));
  const tolerance = 1e-10;

  function readFinancial(values) {
    if (!values || typeof values !== 'object' || Array.isArray(values)) {
      throw new TypeError('财务指标应按字段名称和数值提供。');
    }
    for (const field of Object.keys(values)) {
      if (!fields.has(field)) throw new Error('无法识别的季度财务字段：' + field);
    }
    return columns.map(name => {
      const raw = values[name];
      if (raw == null || (typeof raw === 'string' && !raw.trim())) return null;
      if (typeof raw !== 'number' && typeof raw !== 'string') throw new Error(name + ' 需要有限数值。');
      if (typeof raw === 'string' && !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw.trim())) {
        throw new Error(name + ' 需要十进制数值。');
      }
      const value = Number(raw);
      if (!Number.isFinite(value)) throw new Error(name + ' 需要有限数值。');
      return value;
    });
  }

  function financialScore(values, hasText) {
    const raw = readFinancial(values);
    const masks = raw.map(value => Number(value !== null));
    const provided = masks.reduce((a, b) => a + b, 0);
    const standardized = raw.map((value, i) => {
      const transformed = value === null ? model.median[i] :
        Math.max(model.low[i], Math.min(model.high[i], Math.sign(value) * Math.log1p(Math.abs(value))));
      return (transformed - model.mean[i]) / model.scale[i];
    });
    const block = [...standardized, ...masks, Number(hasText), Number(provided > 0)];
    const norm = Math.sqrt(block.reduce((total, value) => total + value * value, 0)) || 1;
    const contributions = [];
    let total = 0;
    for (let i = 0; i < block.length; i++) {
      const value = block[i] / norm * model.financialWeights[i];
      total += value;
      if (value === 0) continue;
      let name, kind;
      if (i < columns.length) {
        name = columns[i] + (raw[i] === null ? '（中位数填补）' : '');
        kind = 'financial';
      } else if (i < columns.length * 2) {
        name = columns[i - columns.length] + '（有观测）';
        kind = 'availability';
      } else {
        name = i === columns.length * 2 ? '存在季度文本' : '存在财务指标';
        kind = 'source';
      }
      contributions.push({name, kind, value});
    }
    return {provided, total, contributions};
  }

  // sklearn lowercases before applying its Unicode two-or-more-word-character pattern.
  // Use the original text offsets even for lowercasing that expands a character (e.g. İ).
  function originalOffsets(text, lower) {
    if (text.length === lower.length) return null;
    const positions = [];
    let offset = 0;
    for (const ch of text) {
      for (let i = 0; i < ch.toLowerCase().length; i++) positions.push(offset);
      offset += ch.length;
    }
    positions.push(offset);
    return positions;
  }

  function textScore(text) {
    const lower = text.toLowerCase();
    const offsets = originalOffsets(text, lower);
    const matches = new Map();
    let previous = null, tokenCount = 0;
    function record(term, start, end) {
      const id = dictionary.get(term);
      if (id === undefined) return;
      const found = matches.get(id);
      if (found) found.count += 1;
      else matches.set(id, {term, count: 1, start: offsets ? offsets[start] : start, end: offsets ? offsets[end] : end});
    }
    for (const token of lower.matchAll(/[\p{L}\p{N}_]{2,}/gu)) {
      const word = token[0], start = token.index, end = start + word.length;
      record(word, start, end);
      if (previous) record(previous.word + ' ' + word, previous.start, end);
      previous = {word, start};
      tokenCount++;
    }
    let squaredNorm = 0;
    for (const [id, match] of matches) {
      match.weight = (1 + Math.log(match.count)) * model.idf[id];
      squaredNorm += match.weight * match.weight;
    }
    const norm = Math.sqrt(squaredNorm) || 1;
    const contributions = [], ranked = [];
    let total = 0;
    for (const [id, match] of matches) {
      const contribution = match.weight / norm * model.termWeights[id];
      total += contribution;
      contributions.push({name: match.term, kind: 'term', value: contribution});
      ranked.push({term: match.term, count: match.count, contribution, start: match.start, end: match.end});
    }
    ranked.sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution));
    const terms = ranked.slice(0, 12).map(row => ({
      ...row,
      context: text.slice(Math.max(0, row.start - 58), Math.min(text.length, row.end + 58))
    }));
    return {tokenCount, matchedTerms: matches.size, total, contributions, terms};
  }

  function score({text = '', values = {}} = {}) {
    if (typeof text !== 'string') throw new TypeError('季度披露文本应为字符串。');
    const finance = financialScore(values, Boolean(text.trim()));
    const lexical = textScore(text);
    if (!finance.provided && !lexical.matchedTerms) {
      throw new Error('请填写至少一项财务指标，或提供含模型可识别英文词项的季度披露文本。');
    }
    const value = model.intercept + finance.total + lexical.total;
    let below = 0, above = 0;
    for (const prior of model.reference) {
      if (prior < value - tolerance) below++;
      else if (prior > value + tolerance) above++;
    }
    const referenceCount = model.reference.length;
    const contributions = finance.contributions.concat(lexical.contributions)
      .sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
    return {score: value, referenceCount, percentile: 100 * below / referenceCount,
      rank: above + 1, rankEnd: referenceCount - below + 1, below, above,
      tied: referenceCount - below - above, providedFinancial: finance.provided,
      tokenCount: lexical.tokenCount, matchedTerms: lexical.matchedTerms,
      intercept: model.intercept, financialContribution: finance.total, textContribution: lexical.total,
      contributions, terms: lexical.terms};
  }
  window.QuarterPredictor = {columns: [...columns], examples: model.examples, score};
})();
