import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const site = resolve(process.argv[2] ?? '.');
const { systems, subjects, topics, models } = await import(pathToFileURL(resolve(site, 'js/data.js')));
const { href, parse, search } = await import(pathToFileURL(resolve(site, 'js/navigation.js')));
const { modelData } = await import(pathToFileURL(resolve(site, 'js/model-data.js')));
const { heartRu } = await import(pathToFileURL(resolve(site, 'js/heart-ru.js')));
const { brainRu } = await import(pathToFileURL(resolve(site, 'js/brain-ru.js')));
const translatedSections = { heart: heartRu, brain: brainRu };
let sections = 0;
for (const [organ, { items }] of Object.entries(modelData)) {
  for (const item of items) {
    const russian = translatedSections[organ][item.id];
    assert.ok(russian, item.id);
    assert.deepEqual(Object.keys(russian).sort(), Object.keys(item.sections).sort(), item.id);
    for (const [key, text] of Object.entries(item.sections)) {
      assert.ok(text.uz?.trim() && text.en?.trim() && russian[key]?.trim(), item.id + '/' + key);
      sections++;
    }
  }
}
let count = 0;
function roundTrip(route) {
  assert.deepEqual(parse(href(route)), route);
  count++;
}

roundTrip({page:'home'});
for (const {id:systemId} of systems) {
  roundTrip({page:'system', systemId});
  for (const {id:subjectId} of subjects) roundTrip({page:'subject', systemId, subjectId});
}
for (const {systemId, subjectId, id:topicId, modelId} of topics) {
  roundTrip({page:'topic', systemId, subjectId, topicId});
  if (!modelId) continue;
  const modelRoute = {page:'model', systemId, subjectId, topicId, part:null};
  roundTrip(modelRoute);
  for (const item of models[modelId].items) {
    const expected = {...modelRoute, part:item.id};
    roundTrip(expected);
    assert.deepEqual(parse(href({...modelRoute, part:String(item.n)})), expected);
    for (const name of [item.uz, item.ru, item.en, item.la]) {
      assert.ok(name?.trim(), item.id);
      assert(search(name).some(result => result.href === href(expected)), 'Missing search result: ' + name);
    }
  }
}
for (const bad of ['#/%','invalid','#/system/missing','#/system/nervous/anatomy/brain/unknown','#/system/nervous/anatomy/brain/model/no']) {
  assert.deepEqual(parse(bad), {page:'not-found'}, bad);
}
for (const term of ['MedQR AI', 'AI', 'virtual bemor', 'klinik mashq']) {
  assert.equal(search(term)[0]?.href, 'ai/', term);
}
console.log(count + ' route round trips, UZ/RU/EN/Latin names and ' + sections + ' trilingual annotation sections verified.');
