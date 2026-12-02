import { anatomyNamesRu } from './anatomy-names-ru.js';
import { heartRu } from './heart-ru.js';
import { brainRu } from './brain-ru.js';
import { modelData } from './model-data.js';

const labels = {
  uz: {
    list: 'Tuzilmalar', info: 'Ma’lumot', search: 'Nomi yoki raqami bo‘yicha qidiring',
    noMatches: 'Mos tuzilma topilmadi.', number: 'Belgi', listLabel: 'Anatomik tuzilmalar',
    overview: 'Tavsif', structure: 'Tuzilishi', topography: 'Joylashuvi', function: 'Vazifasi',
    vascular: 'Qon ta’minoti va venoz oqim', innervation: 'Innervatsiyasi', lymph: 'Limfa oqimi',
    clinical: 'Klinik ahamiyati', remember: 'Eslab qolish uchun', references: 'Manbalar',
    additional: 'Batafsil ma’lumot', parts: 'Bog‘liq tuzilmalar', latin: 'Lotincha nomi',
    tools: 'Modelni boshqarish', zoomIn: 'Yaqinlashtirish', zoomOut: 'Uzoqlashtirish',
    reset: 'Boshlang‘ich ko‘rinish', fit: 'Sig‘dirish', center: 'Markazga olish',
    markers: 'Raqamlar', levels: 'Belgilar darajasi', all: 'Barcha darajalar',
    l1: 'Butun a’zo', l2: 'Asosiy qismlar', l3: 'Mayda qismlar',
    stage: 'Interaktiv 3D model', error: '3D model ochilmadi.', retry: 'Qayta yuklash',
    loading: '3D model yuklanmoqda…', focus: 'Modelda ko‘rish', language: 'Izoh tili'
  },
  ru: {
    list: 'Структуры', info: 'Описание', search: 'Поиск по названию или номеру',
    noMatches: 'Структура не найдена.', number: 'Метка', listLabel: 'Анатомические структуры',
    overview: 'Общие сведения', structure: 'Строение', topography: 'Расположение', function: 'Функция',
    vascular: 'Кровоснабжение и венозный отток', innervation: 'Иннервация', lymph: 'Лимфоотток',
    clinical: 'Клиническое значение', remember: 'Что запомнить', references: 'Источники',
    additional: 'Подробнее', parts: 'Связанные структуры', latin: 'Латинское название',
    tools: 'Управление моделью', zoomIn: 'Приблизить', zoomOut: 'Отдалить', reset: 'Исходный вид',
    fit: 'Вписать', center: 'По центру', markers: 'Номера', levels: 'Уровень меток',
    all: 'Все уровни', l1: 'Весь орган', l2: 'Основные части', l3: 'Мелкие структуры',
    stage: 'Интерактивная 3D-модель', error: 'Не удалось открыть 3D-модель.', retry: 'Повторить',
    loading: 'Загрузка 3D-модели…', focus: 'Показать на модели', language: 'Язык описаний'
  },
  en: {
    list: 'Structures', info: 'Information', search: 'Search by name or number',
    noMatches: 'No matching structures.', number: 'Marker', listLabel: 'Anatomical structures',
    overview: 'Description', structure: 'Structure', topography: 'Location', function: 'Function',
    vascular: 'Blood supply and venous drainage', innervation: 'Innervation', lymph: 'Lymphatic drainage',
    clinical: 'Clinical significance', remember: 'Study notes', references: 'References',
    additional: 'More information', parts: 'Related structures', latin: 'Latin name',
    tools: 'Model controls', zoomIn: 'Zoom in', zoomOut: 'Zoom out',
    reset: 'Reset view', fit: 'Fit', center: 'Center', markers: 'Numbers', levels: 'Marker level',
    all: 'All levels', l1: 'Whole organ', l2: 'Main structures', l3: 'Smaller structures',
    stage: 'Interactive 3D model', error: 'The 3D model could not be opened.', retry: 'Retry',
    loading: 'Loading 3D model…', focus: 'Show on model', language: 'Annotation language'
  },
};

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(className, text, click) {
  const node = element('button', className, text);
  node.type = 'button';
  node.addEventListener('click', click);
  return node;
}

function normalized(value) {
  return String(value ?? '').normalize('NFKD').replace(/[‘’ʼʻ'`´]/g, '').toLowerCase().trim();
}

function referenceTitle(url) {
  const host = url.hostname.replace(/^www\./, '');
  if (/FIPAT/i.test(url.href)) return 'FIPAT · Terminologia Anatomica';
  if (host === 'openstax.org') return 'OpenStax · Anatomy and Physiology';
  if (host === 'pubmed.ncbi.nlm.nih.gov') {
    const pmid = url.pathname.match(/^\/(\d+)\/?$/)?.[1];
    return pmid ? 'PubMed · PMID ' + pmid : 'PubMed';
  }
  if (host === 'pmc.ncbi.nlm.nih.gov') {
    const pmcid = url.pathname.match(/\bPMC\d+\b/i)?.[0];
    return pmcid ? 'PubMed Central · ' + pmcid : 'PubMed Central';
  }
  if (host === 'ncbi.nlm.nih.gov' && url.pathname.includes('/books/')) {
    const accession = url.pathname.match(/\bNBK\d+\b/i)?.[0];
    return accession ? 'NCBI Bookshelf · ' + accession : 'NCBI Bookshelf';
  }
  if (host.includes('umich.edu') || url.href.includes('umich.edu/')) return 'University of Michigan · BlueLink';
  return host;
}

/** Mount the atlas into the main content beneath the current topic heading. */
export function mountAnatomy(container, options = {}) {
  const organ = options.organ || 'heart';
  const model = modelData[organ];
  if (!model) throw new Error('Unknown organ: ' + organ);
  let lang = Object.hasOwn(labels, options.lang) ? options.lang : 'uz';
  const russianSections = organ === 'heart' ? heartRu : brainRu;
  let t = labels[lang];
  let disposed = false;
  let viewer;
  let loadVersion = 0;
  let moduleFailed = false;
  let ready = false;
  let numbers = true;
  let level = model.defaultLevel ?? 2;
  let query = '';
  let panelMode = 'list';
  let selected = null;
  const byId = new Map(model.items.map(item => [item.id, item]));
  const searchable = model.items.map(item => ({
    item,
    text: normalized([item.uz, item.en, anatomyNamesRu[item.id], item.la, item.latinSynonym || '', item.id.replaceAll('_', ' ')].join(' ')),
  }));
  const layout = element('div', 'anatomy-layout');
  layout.lang = lang;
  const panel = element('aside', 'anatomy-panel');
  panel.setAttribute('aria-label', t.listLabel);
  const stageWrap = element('section', 'anatomy-stage-wrap');
  const stage = element('div', 'anatomy-stage');
  stage.setAttribute('role', 'region');
  stage.setAttribute('aria-label', t.stage);
  const preview = element('img', 'anatomy-preview');
  preview.loading = 'lazy';
  preview.src = new URL('../assets/images/' + organ + '-preview.webp', import.meta.url).href;
  preview.alt = localized({ ...model.names, id: organ });
  preview.style.cssText = 'display:block;width:100%;height:100%;object-fit:contain;padding:12px;';
  preview.hidden = true;
  stage.append(preview);
  const toolbar = element('div', 'anatomy-toolbar');
  toolbar.setAttribute('role', 'group');
  const status = element('div', 'anatomy-status');
  status.setAttribute('role', 'status');
  status.hidden = true;
  const stageShell = element('div', 'anatomy-stage-shell');
  stageShell.append(stage);
  stageWrap.append(stageShell, toolbar, status);
  layout.append(panel, stageWrap);
  container.replaceChildren(layout);

  function localized(item) {
    if (lang === 'ru') return anatomyNamesRu[item.id];
    return item[lang] || item.uz || item.en || item.la;
  }

  function pin(item) {
    return element('span', 'anatomy-pin', String(item.n));
  }

  function writePart(part) {
    if (options.onPartChange) {
      options.onPartChange(part);
      return;
    }
    const [route, params = ''] = location.hash.split('?');
    if (!route) return;
    const search = new URLSearchParams(params);
    if (part) search.set('part', part);
    else search.delete('part');
    const encoded = search.toString();
    history.replaceState(history.state, '', route + (encoded ? '?' + encoded : ''));
  }

  function showPanelIfNeeded() {
    if (!matchMedia('(max-width: 760px)').matches) return;
    const rect = panel.getBoundingClientRect();
    if (rect.top >= 0 && rect.top < window.innerHeight * 0.55) return;
    panel.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  }

  function select(id, { viaCanvas = false, updateUrl = true, showPanel = true, focusInfo = false } = {}) {
    const item = byId.get(id);
    if (disposed) return;
    if (!item) {
      const focusList = panel.contains(document.activeElement);
      selected = null;
      panelMode = 'list';
      query = '';
      viewer?.reset();
      drawPanel();
      if (focusList) panel.querySelector('.anatomy-search')?.focus({ preventScroll: true });
      if (updateUrl) writePart(null);
      return;
    }
    const moveFocus = focusInfo || panel.contains(document.activeElement);
    selected = item;
    panelMode = 'info';
    if (level !== null && level !== item.level) {
      level = item.level;
      viewer?.setLevel(level);
      drawToolbar();
    }
    if (ready && !viaCanvas) viewer.select(id, { focus: true, notify: false });
    drawPanel();
    if (moveFocus) panel.querySelector('.anatomy-title')?.focus({ preventScroll: true });
    if (updateUrl) writePart(id);
    if (showPanel) showPanelIfNeeded();
  }

  function drawResults(results) {
    const wanted = normalized(query);
    const numeric = wanted.match(/^#?\s*(\d+)$/);
    const terms = wanted.split(/\s+/).filter(Boolean);
    const matches = searchable.filter(({ item, text }) => {
      if (numeric) return item.n === Number(numeric[1]);
      return terms.every(word => text.includes(word));
    });
    results.replaceChildren();
    if (!matches.length) {
      results.append(element('p', 'anatomy-empty', t.noMatches));
      return;
    }
    for (const { item } of matches) {
      const row = button('anatomy-item', undefined, () => select(item.id));
      row.dataset.part = item.id;
      if (selected?.id === item.id) row.setAttribute('aria-current', 'true');
      const names = element('span', 'anatomy-item-names');
      names.append(element('strong', '', localized(item)), element('i', '', item.la));
      row.append(pin(item), names);
      results.append(row);
    }
  }

  function drawSection(key) {
    const text = lang === 'ru' ? russianSections[selected.id]?.[key] : selected.sections[key]?.[lang];
    if (!text) return null;
    const section = element('section', 'anatomy-sect');
    section.append(element('h4', 'anatomy-subhead', t[key]), element('p', '', text));
    return section;
  }

  function drawPanel() {
    panel.replaceChildren();
    const head = element('div', 'anatomy-pane-head');
    const tabs = element('div', 'anatomy-pane-tabs');
    tabs.setAttribute('role', 'group');
    tabs.setAttribute('aria-label', t.listLabel);
    for (const [mode, title] of [['list', t.list], ['info', t.info]]) {
      const tab = button('anatomy-tab', title, () => {
        panelMode = mode;
        drawPanel();
        panel.querySelector('.anatomy-tab.is-active')?.focus({ preventScroll: true });
      });
      tab.disabled = mode === 'info' && !selected;
      tab.setAttribute('aria-pressed', panelMode === mode ? 'true' : 'false');
      tab.classList.toggle('is-active', panelMode === mode);
      tabs.append(tab);
    }
    const row = element('div', 'anatomy-pane-controls');
    const languages = element('div', 'anatomy-languages');
    languages.setAttribute('role', 'group');
    languages.setAttribute('aria-label', t.language);
    for (const [code, title] of [['uz', 'O‘zbekcha'], ['ru', 'Русский'], ['en', 'English']]) {
      const langButton = button('anatomy-lang', code.toUpperCase(), () => {
        setLanguage(code);
        panel.querySelector('.anatomy-lang[aria-pressed="true"]')?.focus({ preventScroll: true });
      });
      langButton.lang = code;
      langButton.title = title;
      langButton.setAttribute('aria-label', code.toUpperCase() + ' · ' + title);
      langButton.setAttribute('aria-pressed', String(lang === code));
      languages.append(langButton);
    }
    row.append(tabs, languages);
    head.append(row);
    const scroll = element('div', 'anatomy-scroll');
    panel.append(head, scroll);
    if (panelMode === 'list' || !selected) {
      const input = element('input', 'anatomy-search');
      input.type = 'search';
      input.placeholder = t.search;
      input.setAttribute('aria-label', t.search);
      input.value = query;
      const results = element('div', 'anatomy-results');
      input.addEventListener('input', () => { query = input.value; drawResults(results); });
      head.append(input);
      scroll.append(results);
      drawResults(results);
      return;
    }
    const heading = element('div', 'anatomy-detail-heading');
    const title = element('h3', 'anatomy-title', localized(selected));
    title.tabIndex = -1;
    const latin = element('i', 'anatomy-latin', selected.la);
    latin.lang = 'la';
    const nameBlock = element('div', 'anatomy-detail-names');
    nameBlock.append(title, latin);

    heading.append(pin(selected), nameBlock);
    scroll.append(heading);
    const focusModel = button('anatomy-tool anatomy-show-model', t.focus, () => {
      viewer?.focus(selected.id);
      stage.querySelector('canvas')?.focus({ preventScroll: true });
      stage.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    });
    focusModel.hidden = !ready;
    scroll.append(focusModel);
    for (const key of ['overview', 'structure', 'topography', 'function']) {
      const section = drawSection(key);
      if (section) scroll.append(section);
    }
    const extra = element('details', 'anatomy-more');
    extra.append(element('summary', '', t.additional));
    for (const key of ['vascular', 'innervation', 'lymph', 'clinical', 'remember']) {
      const section = drawSection(key);
      if (section) extra.append(section);
    }
    if (selected.sources?.length) {
      const referenceList = element('ul', 'anatomy-reference-list');
      for (const value of new Set(selected.sources)) {
        try {
          const url = new URL(value);
          if (!['http:', 'https:'].includes(url.protocol)) continue;
          const link = element('a', '', referenceTitle(url));
          link.href = url.href;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          const li = element('li');
          li.append(link);
          referenceList.append(li);
        } catch { /* Ignore a malformed source entry. */ }
      }
      if (referenceList.childElementCount) extra.append(element('h4', 'anatomy-subhead', t.references), referenceList);
    }
    scroll.append(extra);
    const children = model.items.filter(item => item.parent === selected.id);
    if (children.length) {
      const links = element('div', 'anatomy-related');
      links.append(element('h4', 'anatomy-subhead', t.parts));
      for (const child of children) {
        const link = button('anatomy-related-item', undefined, () => select(child.id));
        link.append(pin(child), document.createTextNode(localized(child)));
        links.append(link);
      }
      scroll.append(links);
    }
  }

  function drawToolbar() {
    toolbar.replaceChildren();
    toolbar.setAttribute('aria-label', t.tools);
    const createTool = (label, text, callback) => {
      const control = button('anatomy-tool', text, callback);
      control.title = label;
      control.setAttribute('aria-label', label);
      control.disabled = !ready;
      return control;
    };
    const movement = element('div', 'anatomy-toolbar-group');
    movement.append(
      createTool(t.zoomIn, '+', () => viewer.zoom(1.2)),
      createTool(t.zoomOut, '−', () => viewer.zoom(1 / 1.2)),
      createTool(t.fit, t.fit, () => viewer.fit()),
      createTool(t.center, t.center, () => viewer.center()),
      createTool(t.reset, '↺', () => select(null, { showPanel: false })),
    );
    const markers = element('div', 'anatomy-toolbar-group');
    const markerToggle = createTool(t.markers, t.markers, () => {
      numbers = !numbers;
      viewer.setNumbers(numbers);
      markerToggle.setAttribute('aria-pressed', String(numbers));
    });
    markerToggle.setAttribute('aria-pressed', String(numbers));
    const levelSelect = element('select', 'anatomy-level');
    levelSelect.setAttribute('aria-label', t.levels);
    levelSelect.title = t.levels;
    for (const [n, title] of [['all', t.all], ['1', t.l1], ['2', t.l2], ['3', t.l3]]) {
      levelSelect.add(new Option(title, n));
    }
    levelSelect.value = level == null ? 'all' : String(level);
    levelSelect.disabled = !ready;
    levelSelect.addEventListener('change', () => {
      level = levelSelect.value === 'all' ? null : Number(levelSelect.value);
      viewer.setLevel(level);
    });
    markers.append(levelSelect, markerToggle);
    toolbar.append(movement, markers);
  }

  async function load() {
    const token = ++loadVersion;
    const current = () => !disposed && token === loadVersion;
    viewer?.dispose();
    viewer = null;
    ready = false;
    moduleFailed = false;
    drawToolbar();
    const focusModel = panel.querySelector('.anatomy-show-model');
    if (focusModel) focusModel.hidden = true;
    preview.hidden = true;
    status.textContent = t.loading;
    status.hidden = false;
    try {
      const { createModelViewer } = await import('./model-viewer.js');
      if (!current()) return;
      viewer = createModelViewer(stage, {
        language: lang,
        onSelect: (item, trigger) => select(item.id, { viaCanvas: true, focusInfo: trigger?.keyboard }),
        onRetry: load,
        onStatus: event => {
          if (!current()) return;
          preview.hidden = event.state !== 'error';
          const isReady = event.state === 'ready';
          if (ready !== isReady) {
            ready = isReady;
            if (ready) {
              viewer.setLevel(level);
              viewer.setNumbers(numbers);
              if (selected) viewer.select(selected.id, { focus: true, notify: false });
            }
            drawToolbar();
            const focusButton = panel.querySelector('.anatomy-show-model');
            if (focusButton) focusButton.hidden = !ready;
          }
        },
      });
      status.hidden = true;
      await viewer.load({ modelUrl: new URL('../' + model.url, import.meta.url).href, organ });
    } catch (error) {
      // After the renderer mounts, its in-canvas retry owns subsequent loads.
      if (!current() || viewer) return;
      moduleFailed = true;
      preview.hidden = false;
      showModuleError();
    }
  }

  function showModuleError() {
    // A browser can cache failed module imports for the current document.
    status.replaceChildren(document.createTextNode(t.error + ' '), button('anatomy-tool', t.retry, () => location.reload()));
    status.hidden = false;
  }

  const requested = options.id || options.part || new URLSearchParams(location.hash.split('?')[1]).get('part');
  if (requested && byId.has(requested)) select(requested, { updateUrl: false, showPanel: false });
  else drawPanel();
  load();

  const cleanup = () => {
    disposed = true;
    viewer?.dispose();
    layout.remove();
  };
  cleanup.select = select;
  function setLanguage(language) {
    lang = Object.hasOwn(labels, language) ? language : 'uz';
    t = labels[lang];
    layout.lang = lang;
    stage.setAttribute('aria-label', t.stage);
    panel.setAttribute('aria-label', t.listLabel);
    preview.alt = localized({ ...model.names, id: organ });
    if (moduleFailed) showModuleError();
    viewer?.setLanguage(lang);
    drawPanel();
    drawToolbar();
  }
  cleanup.setLanguage = setLanguage;
  return cleanup;
}
