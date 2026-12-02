import { t as tr, countLabel } from './atlas-copy.js';
import { language, languageLink } from './language.js';
import { systems, subjects, findSystem, findSubject, getTopics, getTopic, models, pendingMessage } from './data.js';
import { href, start, bindSearch } from './navigation.js';

const main = document.querySelector('#main-content');
const query = document.querySelector('#global-query');
const demoDialog = document.querySelector('#demo-dialog');
const searchBox = bindSearch({
  input: query,
  listbox: document.querySelector('#search-results'),
  onNavigate(result, changed) {
    query.value = '';
    if (!changed) render(result.route);
  }
});
const home = { page: 'home' };
const modelSystems = { heart: 'cardiovascular', brain: 'nervous' };
const systemsText = {
  locomotor: 'Suyaklar, bo‘g‘imlar va mushaklar',
  cardiovascular: 'Yurak, arteriyalar va venalar',
  respiratory: 'Nafas yo‘llari va o‘pkalar',
  urinary: 'Buyraklar va siydik yo‘llari',
  nervous: 'Bosh miya, orqa miya va nervlar',
  lymphatic: 'Limfa tomirlari, tugunlari va a’zolari'
};
const subjectDetails = {
  anatomy: ['book', 'A’zolarning shakli va makroskopik tuzilishi.'],
  histology: ['microscope', 'To‘qimalar va hujayralarning mikroskopik tuzilishi.'],
  topography: ['map', 'A’zolarning joylashuvi va qo‘shni tuzilmalar bilan munosabati.'],
  physiology: ['pulse', 'A’zolar qanday ishlashi va ularning faoliyati.']
};
const topicText = {
  heart: 'Yurakning tashqi yuzalari, kameralari va yirik tomirlarini o‘rganing.',
  brain: 'Miya yarimsharlari, bo‘laklari, egatlari va miya ustunini o‘rganing.'
};
let revision = 0;
let unmount = null;
let activeOrgan = null;
let scrollToModels = false;

function icon(name) {
  return '<svg aria-hidden="true" class="ui-icon"><use href="assets/icons/interface.svg#' + name + '"></use></svg>';
}

function bindDemoAccount() {
  const trigger = document.querySelector('#demo-account');
  const label = document.querySelector('#demo-label');
  const title = document.querySelector('#demo-title');
  const description = document.querySelector('#demo-description');
  const action = document.querySelector('#demo-action');
  const dismiss = document.querySelector('#demo-dismiss');
  const storeKey = 'medqr.demoAccount';
  let active = false;
  try { active = sessionStorage.getItem(storeKey) === 'on'; } catch { /* Private browsing can disable storage. */ }

  function update() {
    label.textContent = active ? tr('Demo hisob') : tr('Demo kirish');
    trigger.classList.toggle('is-active', active);
    title.textContent = active ? tr('Demo hisob faol') : tr('Demo hisobga kirish');
    description.textContent = active ? tr('Taqdimot hisobi shu brauzer varag‘ida ochiq.') : tr('Taqdimot uchun tayyor hisobga bir tugma bilan kiring.');
    action.textContent = active ? tr('Hisobdan chiqish') : tr('Demo hisob bilan kirish');
    dismiss.textContent = active ? tr('Yopish') : tr('Mehmon bo‘lib davom etish');
  }

  trigger.addEventListener('click', () => demoDialog.showModal());
  demoDialog.querySelector('form').addEventListener('submit', event => {
    if (event.submitter !== action) return;
    active = !active;
    try {
      if (active) sessionStorage.setItem(storeKey, 'on');
      else sessionStorage.removeItem(storeKey);
    } catch { /* Keep the current page usable without storage. */ }
    update();
  });
  update();
  trigger.hidden = false;
}
function modelRoute(id, page = 'model', part = null) {
  return {page, systemId: modelSystems[id], subjectId: 'anatomy', topicId: id, part};
}
function goToSection(id) {
  const section = document.getElementById(id);
  if (!section) return;
  const heading = section.querySelector('h2');
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
  section.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
function modelSection() {
  return `<section class="catalog-section" id="ready-models"><div class="section-heading"><h2>${tr('3D modellar')}</h2><span>${tr('2 ta model')}</span></div><div class="model-cards">` +
    Object.entries(modelSystems).map(([k, system]) => {
      const title = getTopic(system, 'anatomy', k).title;
      return `<a class="model-card" href="${href(modelRoute(k, 'topic'))}">
        <div class="model-thumb"><img loading="lazy" src="assets/images/${k}-preview.webp" alt=""></div>
        <div><small>${findSystem(system).title}</small><h3>${title}</h3><p>${countLabel(models[k].items.length, 'markers')}</p></div>
        <span class="go-icon">${icon('arrow')}</span></a>`;
    }).join('') + '</div></section>';
}
function systemCards() {
  return systems.map(s => `<a class="system-card" data-system="${s.id}" href="${href({page:'system',systemId:s.id})}">
    <span class="system-icon c-${s.id}">${icon(s.id)}</span>
    <div class="card-body"><h3>${s.title}</h3><p>${tr(systemsText[s.id])}</p></div><span class="card-arrow">${icon('chevron')}</span>
  </a>`).join('');
}
function landing() {
  return `<section class="hero">
    <div class="hero-copy"><h1>${tr('Interaktiv')}<br><span>${tr('anatomiya atlasi')}</span></h1>
    <p>${tr('Organizm tizimlarini o‘rganing. Organlarni 3D modelda aylantiring va har bir belgi orqali anatomik tuzilma bilan tanishing.')}</p>
    <div class="hero-buttons"><button class="btn primary" id="browse-systems">${icon('grid')}${tr('Tizimlarni ko‘rish')}</button><a class="text-action" href="${href(modelRoute('heart'))}">${tr('Yurakni 3D ko‘rish')} ${icon('arrow')}</a></div></div>
    <div class="hero-art"><figure class="hero-specimen">
    <img src="assets/images/heart-preview.webp" fetchpriority="high" alt="${tr('Yurakning old yuzasi, aorta ravog‘i va chap qorincha')}">
    <a class="figure-note note-arch" href="${href(modelRoute('heart','model','arch'))}"><span class="pin-center"></span><span class="figure-label">${tr('Aorta ravog‘i')}<i>Arcus aortae</i></span></a>
    <a class="figure-note note-lv" href="${href(modelRoute('heart','model','lv'))}"><span class="pin-center"></span><span class="figure-label">${tr('Chap qorincha')}<i>Ventriculus sinister</i></span></a>
    </figure></div>
  </section>
  <section id="catalog-systems" class="catalog-section"><div class="section-heading"><h2>${tr('Organizm tizimlari')}</h2><span>${tr('6 ta tizim')}</span></div><div class="system-cards">${systemCards()}</div></section>
  ${modelSection()}
  <section class="catalog-section simulator-section">
    <div><h2>${tr('MedQR AI · Klinik simulyator')}</h2>
      <p>${tr('Virtual bemor bilan suhbatlashing va anamnez yig‘ish bo‘yicha fikr-mulohaza oling.')}</p></div>
    <a class="btn primary" href="${languageLink('ai/')}">${tr('Klinik mashqni boshlash')} ${icon('arrow')}</a>
  </section>`;
}
function routeChain(route) {
  const chain = [[tr('Asosiy menyu'),home]];
  if(route.systemId) chain.push([findSystem(route.systemId).title,{page:'system',systemId:route.systemId}]);
  if(route.subjectId) chain.push([findSubject(route.subjectId).title,{page:'subject',systemId:route.systemId,subjectId:route.subjectId}]);
  if(route.topicId) chain.push([getTopic(route.systemId,route.subjectId,route.topicId).title,{page:'topic',systemId:route.systemId,subjectId:route.subjectId,topicId:route.topicId}]);
  if(route.page==='model') chain.push([tr('3D model'),route]);
  if(route.page==='not-found') chain.push([tr('Sahifa topilmadi'),route]);
  return chain;
}
function innerNavigation(route) {
  const chain=routeChain(route);
  const crumbs=chain.map(([s,r],i)=>i===chain.length-1?`<span aria-current="page">${s}</span>`:`<a href="${href(r)}">${s}</a>${icon('chevron')}`).join('');
  return `<div class="inner-nav"><a class="back-link" href="${href(chain.at(-2)[1])}">${icon('back')} ${tr('Orqaga')}</a><nav class="crumbs" aria-label="${tr('Sahifa yo‘li')}">${crumbs}</nav></div>`;
}
function pending() {
  return `<div class="pending"><span class="pending-symbol">${icon('clock')}</span><h2>${pendingMessage}</h2><p>${tr('Ushbu mavzu uchun material tayyorlanmoqda.')}</p></div>`;
}
function titleBlock(title,subtitle,art) {
  return `<header class="page-heading">${art||''}<div><h1>${title}</h1>${subtitle?`<p>${subtitle}</p>`:''}</div></header>`;
}
function systemPage(route) {
  return titleBlock(findSystem(route.systemId).title,tr('O‘rganmoqchi bo‘lgan fan bo‘limini tanlang.'),`<span class="system-icon large c-${route.systemId}">${icon(route.systemId)}</span>`) +
    `<section class="catalog-section inner-section"><div class="section-heading"><h2>${tr('Fan bo‘limlari')}</h2><span>${tr('4 ta bo‘lim')}</span></div><div class="discipline-cards">` +
    subjects.map(s=>`<a class="discipline" href="${href({...route,page:'subject',subjectId:s.id})}"><span class="discipline-icon">${icon(subjectDetails[s.id][0])}</span><h3>${s.title}</h3><p>${tr(subjectDetails[s.id][1])}</p><span class="go-icon">${icon('arrow')}</span></a>`).join('')+'</div></section>';
}
function subjectPage(route) {
  const topics = getTopics(route.systemId,route.subjectId);
  return titleBlock(findSubject(route.subjectId).title,findSystem(route.systemId).title) + (!topics.length?pending():
    `<section class="inner-section"><div class="section-heading"><h2>${tr('Anatomik mavzular')}</h2><span>${countLabel(topics.length, 'topics')}</span></div><div class="topic-list">` +
    topics.map(t => `<a class="topic-row" href="${href({...route,page:'topic',topicId:t.id})}"><span class="topic-icon">${icon(t.modelId?'cube':'book')}</span><span><strong>${t.title}</strong><small>${t.modelId?tr('Interaktiv 3D model'):pendingMessage}</small></span><span class="card-arrow">${icon('chevron')}</span></a>`).join('')+'</div></section>');
}
function topicPage(route) {
  const t=getTopic(route.systemId,route.subjectId,route.topicId);
  if(!t.modelId) return titleBlock(t.title,findSubject(route.subjectId).title)+pending();
  const m=models[t.modelId];
  return `<section class="topic-hero"><div><p class="topic-category">${icon('book')} ${findSystem(route.systemId).title} · ${tr('Anatomiya')}</p>
    <h1>${t.title}</h1><p class="topic-summary">${tr(topicText[t.modelId])}</p><p class="meta-line">${icon('layers')} ${countLabel(m.items.length, 'markers')} <span>·</span> ${tr('O‘zbekcha, ruscha va inglizcha')}</p>
    <a class="btn primary" href="${href({...route,page:'model'})}">${icon('cube')} ${tr('3D modelni ochish')} ${icon('arrow')}</a></div>
    <img src="assets/images/${t.modelId}-preview.webp" alt="${m.names[language]}"></section>`;
}
function modelCredits(organ) {
  const credit = organ === 'brain'
    ? '<a href="https://sketchfab.com/3d-models/human-brain-e073c2590bc24daaa7323f4daa5b7784">Human Brain</a> · Yash_Dandavate · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>'
    : 'Grab3D · <a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0 1.0</a>';
  return `<details class="model-credits"><summary>${tr('Model manbasi')}</summary><p>${credit}</p><p>${tr('MedQR modelga anatomik belgilar va uch tildagi izohlarni qo‘shgan.')}</p></details>`;
}

function placeFocus(route, moved) {
  if (scrollToModels && route.page === 'home') {
    scrollToModels = false;
    goToSection('ready-models');
  } else if (moved) {
    main.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

async function render(route) {
  const moved = revision !== 0;
  const generation = ++revision;
  const organ = route.page === 'model' ? getTopic(route.systemId, route.subjectId, route.topicId).modelId : null;
  searchBox.close();

  if (organ && organ === activeOrgan && unmount) {
    unmount.select(route.part, { updateUrl: false, showPanel: false });
    placeFocus(route, moved);
    return;
  }

  unmount?.();
  unmount = null;
  activeOrgan = null;
  main.classList.toggle('viewer-page', Boolean(organ));
  document.querySelector('#nav-home').setAttribute('aria-current', route.page === 'home' ? 'page' : 'false');

  if (route.page === 'home') {
    main.innerHTML = landing();
    document.querySelector('#browse-systems').onclick = () => goToSection('catalog-systems');
    document.title = tr('MedQR · Anatomiya atlasi');
  } else {
    const chain = routeChain(route);
    const title = organ ? chain.at(-2)[0] : chain.at(-1)[0];
    document.title = title + (organ ? ' · 3D' : '') + ' · MedQR';
    let page;
    switch (route.page) {
      case 'system': page = systemPage(route); break;
      case 'subject': page = subjectPage(route); break;
      case 'topic': page = topicPage(route); break;
      case 'model':
        page = `<header class="model-heading"><h1>${title}</h1><span>${icon('cube')}${tr('3D model')}</span></header>
          <div id="model-workspace"><p role="status">${tr('Atlas yuklanmoqda…')}</p></div>${modelCredits(organ)}`;
        break;
      default: page = titleBlock(tr('Sahifa topilmadi'), tr('Asosiy menyu orqali tizim yoki mavzuni tanlang.'));
    }
    main.innerHTML = innerNavigation(route) + page;
  }

  placeFocus(route, moved);
  if (!organ) return;

  const host = document.querySelector('#model-workspace');
  try {
    const { mountAnatomy } = await import('./anatomy.js');
    if (generation !== revision) return;
    unmount = mountAnatomy(host, { organ, id: route.part, lang: language });
    activeOrgan = organ;
  } catch {
    if (generation !== revision) return;
    host.innerHTML = `<div class="pending" role="alert"><p>${tr('3D atlas yuklanmadi. Internet aloqasini tekshirib, qayta urining.')}</p><button class="btn primary" type="button">${tr('Qayta yuklash')}</button></div>`;
    host.querySelector('button').onclick = () => location.reload();
  }
}
document.querySelector('#nav-models').onclick=()=>{
  if(document.getElementById('ready-models'))goToSection('ready-models');
  else{scrollToModels=true;window.location.hash=href(home);}
};
document.querySelector('.skip').onclick=e=>{e.preventDefault();main.focus();};
document.querySelectorAll('[href="#/"]').forEach(link=>link.addEventListener('click',()=>{
  if(document.getElementById('ready-models'))window.scrollTo(0,0);
}));
document.addEventListener('keydown',e=>{
  if(e.key==='/'&&!demoDialog.open&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.target.closest('input,textarea,select,[contenteditable="true"]')){e.preventDefault();query.focus();}
});
bindDemoAccount();
start(render);
