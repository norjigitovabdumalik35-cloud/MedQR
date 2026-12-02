import { t } from './atlas-copy.js';
import { anatomyNamesRu } from './anatomy-names-ru.js';
import { modelIndex } from './model-index.js';

export const pendingMessage = t('Ma’lumot kiritilmoqda');

function catalogEntry(entry) { return { ...entry, sourceTitle: entry.title, title: t(entry.title) }; }

export const systems = [
  { id: 'locomotor', title: 'Tayanch-harakat tizimi' },
  { id: 'cardiovascular', title: 'Yurak-qon tomir tizimi' },
  { id: 'respiratory', title: 'Nafas olish tizimi' },
  { id: 'urinary', title: 'Siydik chiqarish tizimi' },
  { id: 'nervous', title: 'Nerv sistemasi' },
  { id: 'lymphatic', title: 'Limfa sistemasi' }
].map(catalogEntry);

export const subjects = [
  { id: 'anatomy', title: 'Anatomiya' },
  { id: 'histology', title: 'Gistologiya' },
  { id: 'topography', title: 'Topografiya' },
  { id: 'physiology', title: 'Fiziologiya' }
].map(catalogEntry);

export const topics = [
  { systemId: 'cardiovascular', subjectId: 'anatomy', id: 'heart', title: 'Yurak tuzilishi', modelId: 'heart' },
  { systemId: 'cardiovascular', subjectId: 'anatomy', id: 'arteries', title: 'Arteriyalar', modelId: null },
  { systemId: 'cardiovascular', subjectId: 'anatomy', id: 'veins', title: 'Venalar', modelId: null },
  { systemId: 'cardiovascular', subjectId: 'anatomy', id: 'circulation', title: 'Katta va kichik qon aylanish doirasi', modelId: null },
  { systemId: 'nervous', subjectId: 'anatomy', id: 'brain', title: 'Bosh miya tuzilishi', modelId: 'brain' }
].map(catalogEntry);

export const models = Object.fromEntries(Object.entries(modelIndex).map(([organ, model]) => [
  organ, { names: { ...model.names, ru: anatomyNamesRu[organ] },
    items: model.items.map(item => ({ ...item, ru: anatomyNamesRu[item.id] })) }
]));
export const findSystem = id => systems.find(system => system.id === id);
export const findSubject = id => subjects.find(subject => subject.id === id);
export const getTopics = (systemId, subjectId) =>
  topics.filter(topic => topic.systemId === systemId && topic.subjectId === subjectId);
export const getTopic = (systemId, subjectId, topicId) =>
  topics.find(topic => topic.systemId === systemId && topic.subjectId === subjectId && topic.id === topicId);
