/* Learning Deck: versioned content model. No DOM or storage dependencies. */
(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DeckModel = api;
})(globalThis, function() {
  'use strict';
  const VERSION = 1;
  const idPattern = /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/;
  const fail = message => { throw new Error(message); };
  function obj(value, where) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) fail(`${where}: expected an object.`);
  }
  function id(value, seen, where) {
    if (typeof value !== 'string' || !idPattern.test(value)) fail(`${where}: invalid ID.`);
    if (seen.has(value)) fail(`${where}: duplicate ID ${value}.`);
    seen.add(value); return value;
  }
  function text(value, where, limit, optional = false) {
    if (optional && value == null) return '';
    if (typeof value !== 'string' || (!optional && !value.trim()) || value.length > limit) fail(`${where}: ${optional ? 'text' : 'nonempty text'} required (maximum ${limit} characters).`);
    return value;
  }
  function validate(value) {
    obj(value, 'Library');
    if (value.schemaVersion !== VERSION) fail('Unsupported library schema version.');
    if (!Array.isArray(value.decks)) fail('Library: expected decks array.');
    const deckIds = new Set(), cardIds = new Set();
    return { schemaVersion: VERSION, decks: value.decks.map((d, i) => {
      const where = `Deck ${i + 1}`; obj(d, where);
      const deckId = id(d.id, deckIds, where);
      const title = text(d.title, `${where} title`, 200);
      if (!Array.isArray(d.cards)) fail(`${where}: expected cards array.`);
      return { id: deckId, title, cards: d.cards.map((c, j) => {
        const at = `${where}, card ${j + 1}`; obj(c, at);
        return { id: id(c.id, cardIds, at), category: text(c.category, `${at} category`, 200, true), question: text(c.question, `${at} question`, 20000), answer: text(c.answer, `${at} answer`, 20000) };
      }) };
    }) };
  }
  const empty = () => ({ schemaVersion: VERSION, decks: [] });
  function fromLegacy(cards) {
    if (!Array.isArray(cards)) fail('Expected a legacy card array.');
    return validate({schemaVersion: VERSION, decks: [{id: 'legacy-deck', title: 'Original deck', cards}]});
  }
  function parse(raw) {
    if (typeof raw !== 'string' || raw.length > 5_000_000) fail('Import must be JSON text under 5 MB.');
    let value; try { value = JSON.parse(raw); } catch { fail('Invalid JSON.'); }
    return Array.isArray(value) ? fromLegacy(value) : validate(value);
  }
  const serialize = value => JSON.stringify(validate(value), null, 2) + '\n';
  function legacyScript(value) {
    const cards = validate(value).decks.flatMap(d => d.cards);
    // Export is inert text. Never execute imported JSON as JavaScript.
    return 'window.LEARNING_DECK = ' + JSON.stringify(cards, null, 2).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029') + ';\n';
  }
  return { VERSION, empty, validate, fromLegacy, parse, serialize, legacyScript };
});
