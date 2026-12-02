import { language, languageLink } from './language.js';
import { t, inAllLanguages } from './atlas-copy.js';
import { systems, subjects, topics, models, findSystem, findSubject, getTopic } from './data.js';

/** Known catalog routes are validated so bookmarks, reloads and browser history agree. */
export function parse(hash = window.location.hash) {
  const raw = String(hash).replace(/^#/, '');
  const queryAt = raw.indexOf('?');
  const path = queryAt < 0 ? raw : raw.slice(0, queryAt);
  const query = new URLSearchParams(queryAt < 0 ? '' : raw.slice(queryAt + 1));
  if (!path || path === '/') return { page: 'home' };
  let parts;
  try {
    parts = path.replace(/^\//, '').replace(/\/$/, '').split('/').map(decodeURIComponent);
  } catch {
    return { page: 'not-found' };
  }
  const [prefix, systemId, subjectId, topicId, view] = parts;
  if (prefix !== 'system' || parts.length > 5 || !findSystem(systemId)) return { page: 'not-found' };
  if (parts.length === 2) return { page: 'system', systemId };
  if (!findSubject(subjectId)) return { page: 'not-found' };
  if (parts.length === 3) return { page: 'subject', systemId, subjectId };
  const topic = getTopic(systemId, subjectId, topicId);
  if (!topic) return { page: 'not-found' };
  if (parts.length === 4) return { page: 'topic', systemId, subjectId, topicId };
  if (view !== 'model' || !topic.modelId) return { page: 'not-found' };
  const requested = query.get('part');
  const item = requested && models[topic.modelId]?.items?.find(
    entry => entry.id === requested || String(entry.n) === requested
  );
  return { page: 'model', systemId, subjectId, topicId, part: item?.id || null };
}

export function href(route) {
  if (!route || route.page === 'home') return '#/';
  if (route.page === 'simulator') return languageLink('ai/');
  if (route.page === 'not-found') return '#/not-found';
  const segments = ['system', route.systemId];
  if (['subject', 'topic', 'model'].includes(route.page)) segments.push(route.subjectId);
  if (['topic', 'model'].includes(route.page)) segments.push(route.topicId);
  if (route.page === 'model') segments.push('model');
  const suffix = route.page === 'model' && route.part != null && route.part !== ''
    ? '?part=' + encodeURIComponent(route.part)
    : '';
  return '#/' + segments.map(encodeURIComponent).join('/') + suffix;
}

export function go(route) {
  const target = href(route);
  if (window.location.hash === target) return false;
  window.location.assign(target);
  return true;
}

/** Registers once. Cleanup is available for remounts and tests. */
export function start(onRoute) {
  const handle = () => onRoute(parse());
  window.addEventListener('hashchange', handle);
  handle();
  return () => window.removeEventListener('hashchange', handle);
}

function normalize(value) {
  return String(value || '').toLowerCase().normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’‘`ʻʼʹ´]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function indexEntry(type, title, subtitle, context, route, names) {
  const fields = names.flatMap(inAllLanguages).map(normalize).filter(Boolean);
  return { type, title: t(title), subtitle: t(subtitle), context: t(context), route, href: href(route), fields, words: fields.join(' ').split(' ') };
}

const entries = [
  indexEntry('simulator', 'MedQR AI', 'Klinik simulyator', 'Virtual bemor bilan suhbat',
    { page: 'simulator' }, ['MedQR AI', 'AI', 'Klinik simulyator', 'Klinik mashq', 'Virtual bemor'])
];
for (const system of systems) {
  const route = { page: 'system', systemId: system.id };
  entries.push(indexEntry('system', system.title, 'Tizim', '', route, [system.sourceTitle]));
  for (const subject of subjects) {
    const route = { page: 'subject', systemId: system.id, subjectId: subject.id };
    entries.push(indexEntry('subject', subject.title, 'Fan', system.title, route, [subject.sourceTitle, ...['uz', 'ru', 'en'].map(lang => t(system.sourceTitle, lang) + ' ' + t(subject.sourceTitle, lang))]));
  }
}
for (const topic of topics) {
  const context = findSystem(topic.systemId).title + ' · ' + findSubject(topic.subjectId).title;
  const route = { page: 'topic', systemId: topic.systemId, subjectId: topic.subjectId, topicId: topic.id };
  entries.push(indexEntry('topic', topic.title, 'Mavzu', context, route, [topic.sourceTitle]));
  for (const item of models[topic.modelId]?.items || []) {
    const modelRoute = { ...route, page: 'model', part: item.id };
    const subtitle = item.la === item.en ? item.la : [item.la, item.en].filter(Boolean).join(' · ');
    entries.push(indexEntry('structure', item[language], subtitle, topic.title, modelRoute, [item.uz, item.la, item.en, item.ru, item.latinSynonym]));
  }
}

function score(entry, query, tokens) {
  if (entry.fields.includes(query)) return 100;
  if (entry.fields.some(field => field.startsWith(query))) return 80;
  if (entry.fields.some(field => field.includes(query))) return 60;
  if (tokens.every(token => entry.words.some(word => word.startsWith(token)))) return 45;
  if (tokens.every(token => entry.fields.some(field => field.includes(token)))) return 20;
  return 0;
}

export function search(value, limit = Infinity) {
  const query = normalize(value);
  if (!query) return [];
  const tokens = query.split(' ');
  return entries.map(entry => ({ entry, rank: score(entry, query, tokens) }))
    .filter(hit => hit.rank > 0)
    .sort((a, b) => b.rank - a.rank)
    .slice(0, limit)
    .map(({ entry: { fields, words, ...result } }) => result);
}

let searchCount = 0;

/** The input retains focus. Arrow keys move its active descendant; links also support touch and new tabs. */
export function bindSearch({ input, listbox, onNavigate, onClose }) {
  const unique = ++searchCount;
  const controller = new AbortController();
  const { signal } = controller;
  const doc = input.ownerDocument;
  const win = doc.defaultView;
  if (!listbox.id) listbox.id = 'medqr-search-' + unique;
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-controls', listbox.id);
  input.setAttribute('aria-expanded', 'false');
  input.setAttribute('autocomplete', 'off');
  listbox.setAttribute('role', 'listbox');
  listbox.setAttribute('aria-label', t('Qidiruv natijalari'));
  listbox.hidden = true;
  let results = [];
  let active = -1;
  let blurTimer;

  function close() {
    const wasOpen = !listbox.hidden;
    listbox.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    if (active >= 0) listbox.children[active]?.setAttribute('aria-selected', 'false');
    active = -1;
    if (wasOpen) onClose?.();
  }

  function select(index) {
    if (index < 0 || index >= results.length) return;
    if (active >= 0) listbox.children[active]?.setAttribute('aria-selected', 'false');
    active = index;
    const option = listbox.children[index];
    option.setAttribute('aria-selected', 'true');
    input.setAttribute('aria-activedescendant', option.id);
    option.scrollIntoView({ block: 'nearest' });
  }

  function navigate(result) {
    close();
    const changed = go(result.route);
    onNavigate?.(result, changed);
  }

  function refresh() {
    if (!normalize(input.value)) { close(); return; }
    results = search(input.value);
    active = -1;
    input.removeAttribute('aria-activedescendant');
    const fragment = doc.createDocumentFragment();
    results.forEach((result, index) => {
      const link = doc.createElement('a');
      link.className = 'search-result';
      link.setAttribute('role', 'option');
      link.setAttribute('aria-selected', 'false');
      link.tabIndex = -1;
      link.id = listbox.id + '-opt-' + index;
      link.href = result.href;
      link.dataset.index = String(index);
      for (const [key, tag] of [['title','span'], ['subtitle','span'], ['context','small']]) {
        if (!result[key]) continue;
        const label = doc.createElement(tag);
        label.className = 'search-result-' + key;
        label.textContent = result[key];
        link.append(label);
      }
      fragment.append(link);
    });
    if (!results.length) {
      const empty = doc.createElement('p');
      empty.className = 'search-empty';
      empty.setAttribute('role','status');
      empty.textContent = t('Natija topilmadi');
      fragment.append(empty);
    }
    listbox.replaceChildren(fragment);
    listbox.scrollTop = 0;
    listbox.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  }

  input.addEventListener('input', refresh, { signal });
  input.addEventListener('focus', refresh, { signal });
  input.addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (event.key === 'Escape') {
      if (!listbox.hidden) { event.preventDefault(); close(); }
      return;
    }
    if (event.key === 'Tab') { close(); return; }
    if (!['ArrowDown', 'ArrowUp', 'Enter'].includes(event.key)) return;
    if (listbox.hidden && event.key !== 'Enter') refresh();
    if (listbox.hidden || !results.length) return;
    event.preventDefault();
    if (event.key === 'Enter') { navigate(results[Math.max(0,active)]); return; }
    const next = event.key === 'ArrowDown' ? active + 1 : active < 0 ? results.length - 1 : active - 1;
    select((next + results.length) % results.length);
  }, { signal });
  listbox.addEventListener('click', event => {
    const link = event.target.closest('a[data-index]');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    const item = results[Number(link.dataset.index)];
    if (item) { event.preventDefault(); navigate(item); }
  }, { signal });
  doc.addEventListener('pointerdown', event => {
    if (event.target !== input && !listbox.contains(event.target)) close();
  }, { signal });
  const handleBlur = () => {
    win.clearTimeout(blurTimer);
    blurTimer = win.setTimeout(() => {
      if (doc.activeElement !== input && !listbox.contains(doc.activeElement)) close();
    }, 0);
  };
  input.addEventListener('blur', handleBlur, { signal });
  listbox.addEventListener('focusout', handleBlur, { signal });
  return { close, refresh, destroy() { win.clearTimeout(blurTimer); controller.abort(); close(); } };
}
