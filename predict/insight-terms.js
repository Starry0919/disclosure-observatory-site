/* Human-readable labels for model explanations. The scoring vocabulary stays independent. */
(() => {
  'use strict';

  const words = list => new Set(list.trim().split(/\s+/));
  const boundaryWords = words(`
    a an the and or but nor yet so as if than because since until unless when whenever where
    whereas whether while which who whom whose what whatever how why that those this these
    i me my we us our ours you your yours he him his she her hers it its they them their theirs
    myself ourselves itself themselves each every either neither both all any another some such
    no not only also even very too more most less least much many few several same certain
    other others there here then now thus hence however therefore further furthermore accordingly
    to from of on in at by under with without for per about around above across after against
    along among before behind below between beyond during except into off onto out outside
    over through throughout toward towards upon up within including regarding relating
    am is are was were be been being have has had having do does did done may might can
    could shall should will would must as well primarily mainly generally approximately roughly
    respectively significantly particularly currently previously largely
  `);
  const documentWords = words(`
    aforesaid aforementioned caption captions herein hereof hereto hereby hereunder thereof
    thereto thereby therein hereinafter registrant registrants exhibit exhibits appendix
    annex paragraph paragraphs subsection subsections foregoing refer refers referred
    see shown discusses discussed appearing appears pursuant incorporated hereinbelow
    page pages checkbox unaudited consolidatedtable nbsp quot amp xbrl edgar
    dated referenced references reference describes described entitled
  `);
  const units = words(`
    hundred hundreds thousand thousands million millions billion billions trillion trillions
    usd eur gbp cad dollar dollars percent percentage percentages
    zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen
    fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy
    eighty ninety
  `);
  const vagueAlone = words(`
    information management discussion analysis section sections item items table tables
    part parts form forms report reports annual fiscal year years quarter quarters period periods
    month months week weeks day days january february march april may june july august september
    october november december jan feb mar apr jun jul aug sep sept oct nov dec
    company companies corporation corporations incorporated inc corp ltd llc
    following follows including included includes include related applicable accordance
    result results change changes increased increase increases decreasing decreased decrease
    represents represent represented based calculated effective approximately amount amounts
    provided provide provides expected expects proposed incurred reported recognized primarily
    current prior previous next total net gross general additional overall various material
    significant substantial chief former latter financial statement statements business
    number numbers end ended ending first second third fourth underlined writing
    fair series intellectual lived responsibilities responsibility representation
    operations operation planned active driven centralized condition conditions reimbursable
    controlling raise cease weight notice flows generate recognizes ability performed
    project incorporation creation available associated portion remainder concern worked
    working agreed becoming become failed accredited routine recommendations extraordinary
    take takes taken taking intends intend intended written wrote name named rules rule
    interim state states united county
    california colorado florida new texas europe asia china canada canadian
  `);
  const templatePhrases = new Set([
    'management discussion', 'financial condition', 'results operations', 'annual report',
    'financial statements', 'fiscal year', 'quarter ended', 'year ended', 'period ended',
    'increase decrease', 'increases decreases', 'reported net', 'basis points',
    'series preferred', 'generate revenues', 'total operating', 'lived intangible',
    'table contents', 'forward looking', 'risk factors', 'stock based'
  ]);
  // A number can identify a specific standard, statute or benefit plan.
  const numberedConcept = /^(?:(?:asc|topic) [2-9]\d{2}|(?:ifrs|ias|sfas) [1-9]\d{0,2}|(?:level|scope|phase|tier) [1-4]|chapter (?:7|9|11|12|13|15)|(?:rule|section) \d{1,3}[a-z]?|covid 19)$/;
  const alphanumericConcept = /^(?:401k|403b|10b5|144a|sox404|ifrs\d{1,2}|asc[2-9]\d{2}|covid19|3d(?: printing)?|[45]g(?: networks?)?|baa[1-3])$/;
  const qualifiedOther = new Set(['other income','other expense','other expenses','other liabilities','other assets']);
  const incompleteEndings = words('based related overall non various concerning primarily mainly inc corp ltd llc');

  function isEligible(term) {
    if (typeof term !== 'string') return false;
    const label = term.trim().toLowerCase().replace(/\s+/g,' ');
    if (!label || templatePhrases.has(label)) return false;
    if (numberedConcept.test(label) || alphanumericConcept.test(label) || qualifiedOther.has(label)) return true;
    const tokens = label.split(' ');
    // Model features are unigrams and bigrams. Only complete English labels are shown.
    if (tokens.length > 2 || tokens.some(token => !/^[a-z]+$/.test(token) ||
        documentWords.has(token) || units.has(token))) return false;
    const [first, last] = tokens;
    if (!last) return first.length >= 3 && !boundaryWords.has(first) && !vagueAlone.has(first) && first !== 'non';
    if (first === last || boundaryWords.has(last) || incompleteEndings.has(last) ||
        first === 'company' || first === 'companies') return false;
    // Financial negation can carry the very meaning the reader wants to inspect.
    if (first === 'not' || first === 'no') return !vagueAlone.has(last) || last === 'material';
    return !boundaryWords.has(first) && !(vagueAlone.has(first) && vagueAlone.has(last));
  }

  function select(features) {
    if (!Array.isArray(features)) return [];
    const ranked = features.filter(feature => isEligible(feature?.term) &&
      Number.isFinite(feature.contribution) && feature.contribution !== 0)
      .sort((a,b) => Math.abs(b.contribution) - Math.abs(a.contribution));
    const selected = [], seen = new Set();
    let positive = 0, negative = 0;
    for (const feature of ranked) {
      const term = feature.term.trim().toLowerCase().replace(/\s+/g,' ');
      const up = feature.contribution > 0;
      if (seen.has(term) || (up ? positive : negative) >= 6) continue;
      seen.add(term);
      selected.push(feature);
      if (up) positive++;
      else negative++;
      if (positive === 6 && negative === 6) break;
    }
    return selected;
  }

  function forReport(row) {
    return select(row?.insightTerms ?? row?.terms);
  }

  const api = Object.freeze({isEligible,select,forReport});
  if (typeof window !== 'undefined') window.DisclosureInsightTerms = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
