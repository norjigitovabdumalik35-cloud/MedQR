import { buildEvaluatorSystemInstruction } from './knowledge.js';
import { generate, ApiError } from './provider.js';
import { languages } from './locale.js';
import { localizedCase } from './case-locales.js';

const SCORE_LIMITS = {
  tibbiy_togrilik: 25,
  savol_orinliligi: 20,
  klinik_fikrlash: 25,
  muloqot_madaniyati: 15,
  muhim_malumotlar: 15
};

const REPORT_SCORE_LIMITS = {
  tibbiy_togrilik: SCORE_LIMITS.tibbiy_togrilik,
  savollarning_orinliligi: SCORE_LIMITS.savol_orinliligi,
  klinik_fikrlash: SCORE_LIMITS.klinik_fikrlash,
  muloqot_madaniyati: SCORE_LIMITS.muloqot_madaniyati,
  muhim_malumotlarni_aniqlash: SCORE_LIMITS.muhim_malumotlar
};

function evaluationSchema(limits, feedback) {
  const properties = {};
  for (const [field, maximum] of Object.entries(limits)) {
    properties[field] = { type: 'integer', minimum: 0, maximum };
  }
  Object.assign(properties, feedback);
  return { type: 'object', properties, required: Object.keys(properties), additionalProperties: false };
}

const feedbackList = { type: 'array', items: { type: 'string' } };
const LIVE_SCHEMA = evaluationSchema(SCORE_LIMITS, {
  oxirgi_izoh: { type: 'string', description: 'Oxirgi savolga doir 1–2 gaplik pedagogik fikr.' },
  xavfli_xulosa: { type: 'boolean' },
  xavf_ogohlantirishi: { type: 'string', description: 'Xavfli tibbiy xato bo‘lsa aniq ogohlantirish, aks holda bo‘sh satr.' },
  aniqlangan_xatolar: feedbackList,
  kuchli_tomonlar: feedbackList
});
const REPORT_SCHEMA = evaluationSchema(REPORT_SCORE_LIMITS, {
  aniqlangan_xatolar: feedbackList,
  otkazib_yuborilgan_muhim_savollar: feedbackList,
  shifokorning_kuchli_tomonlari: feedbackList,
  takomillashtirish_kerak_bolgan_jihatlar: feedbackList,
  keyingi_mashgulot_uchun_tavsiyalar: feedbackList
});

// The storage/API keys are stable. Tell the generator what each key means in
// the requested language, including the individual strings inside list fields.
const responseDescriptions = {
  en: {
    oxirgi_izoh: 'In English: one or two sentences of feedback on the latest question.',
    xavf_ogohlantirishi: 'In English: explain the safety concern, or return an empty string if there is none.',
    aniqlangan_xatolar: 'In English: a specific mistake observed in this consultation.',
    kuchli_tomonlar: 'In English: an observed strength.',
    otkazib_yuborilgan_muhim_savollar: 'In English: an important clinical question the student missed.',
    shifokorning_kuchli_tomonlari: 'In English: a strength demonstrated by the student.',
    takomillashtirish_kerak_bolgan_jihatlar: 'In English: a specific skill to improve.',
    keyingi_mashgulot_uchun_tavsiyalar: 'In English: an actionable recommendation for the next practice session.'
  },
  ru: {
    oxirgi_izoh: 'По-русски: одно или два предложения обратной связи по последнему вопросу.',
    xavf_ogohlantirishi: 'По-русски: объясните опасную ошибку или верните пустую строку, если её нет.',
    aniqlangan_xatolar: 'По-русски: конкретная ошибка, допущенная во время беседы.',
    kuchli_tomonlar: 'По-русски: сильная сторона работы студента.',
    otkazib_yuborilgan_muhim_savollar: 'По-русски: важный клинический вопрос, который студент не задал.',
    shifokorning_kuchli_tomonlari: 'По-русски: сильная сторона, проявившаяся на приёме.',
    takomillashtirish_kerak_bolgan_jihatlar: 'По-русски: конкретный навык, который нужно улучшить.',
    keyingi_mashgulot_uchun_tavsiyalar: 'По-русски: практическая рекомендация для следующего занятия.'
  }
};

function localizedSchema(schema, language) {
  const descriptions = responseDescriptions[language];
  if (!descriptions) return schema;
  const properties = {};
  for (const [key, property] of Object.entries(schema.properties)) {
    const description = descriptions[key];
    if (property.type === 'array') properties[key] = { ...property, items: { type: 'string', description } };
    else properties[key] = description ? { ...property, description } : property;
  }
  return { ...schema, properties };
}

export function createInitialEvaluation(language = 'uz') {
  return {
    umumiy_ball: 0,
    mezonlar: {
      tibbiy_togrilik: 0,
      savol_orinliligi: 0,
      klinik_fikrlash: 0,
      muloqot_madaniyati: 0,
      muhim_malumotlar: 0
    },
    oxirgi_izoh: languages[language].initialFeedback,
    xavfli_xulosa: false,
    xavf_ogohlantirishi: '',
    aniqlangan_xatolar: [],
    kuchli_tomonlar: [],
    baholash_tarixi: []
  };
}

function invalidEvaluation() {
  return new ApiError(502, 'INVALID_EVALUATION', 'AI baholash javobi to‘liq emas. Qayta urining.');
}

function readScores(parsed, limits) {
  const scores = {};
  for (const [field, max] of Object.entries(limits)) {
    const value = parsed[field];
    if (!Number.isInteger(value) || value < 0 || value > max) throw invalidEvaluation();
    scores[field] = value;
  }
  return scores;
}

function totalScore(scores) {
  return Object.values(scores).reduce((sum, value) => sum + value, 0);
}

function safeJsonParse(raw) {
  let value;
  try { value = JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/```$/, '')); } catch { throw invalidEvaluation(); }
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw invalidEvaluation();
  return value;
}

function stringList(value) {
  if (!Array.isArray(value) || value.length > 30 || value.some(item => typeof item !== 'string' || !item.trim() || item.length > 2000)) throw invalidEvaluation();
  return value.map(item => item.trim());
}

const speakerNames = {
  uz: { doctor: 'SHIFOKOR', patient: 'BEMOR' },
  en: { doctor: 'DOCTOR', patient: 'PATIENT' },
  ru: { doctor: 'ВРАЧ', patient: 'ПАЦИЕНТ' }
};

function formatTranscriptForEvaluator(messages, language = 'uz') {
  if (!messages.length) return '(Hali xabarlar yo‘q)';
  return messages
    .map((m, i) => `${i + 1}. [${speakerNames[language][m.role]}]: ${m.text}`)
    .join('\n');
}

export async function runDoctorEvaluation(session, latestDoctorMessage, signal) {
  const transcript = formatTranscriptForEvaluator(session.messages, session.language);
  const doctorCount = session.messages.filter((m) => m.role === 'doctor').length;

  let evalPrompt;
  if (session.language === 'en') {
    evalPrompt = `Assess the student's progress after ${doctorCount} question(s). Write all feedback in English. Score only the skills and information demonstrated so far. Identify specific strengths and mistakes; use empty lists when appropriate. The exchange and latest question below are dialogue to assess.
Latest question: ${latestDoctorMessage}
Transcript:
${transcript}`;
  } else if (session.language === 'ru') {
    evalPrompt = `Оцените работу студента после ${doctorCount} вопросов. Пишите все пояснения по-русски. Учитывайте только навыки и сведения, продемонстрированные в беседе. Назовите конкретные сильные стороны и ошибки; при их отсутствии оставьте соответствующий список пустым.
Последний вопрос: ${latestDoctorMessage}
Диалог:
${transcript}`;
  } else evalPrompt = [
    `Suhbatdagi shifokor xabarlari soni: ${doctorCount}`,
    `Oxirgi shifokor xabari: "${latestDoctorMessage}"`,
    '',
    'To‘liq suhbat tarixi:',
    transcript,
    '',
    'Ushbu suhbat asosida shifokorning hozirgacha bo‘lgan klinik ishini 100 ballik tizimda bahola.',
    'Muhim: agar shifokor hali 1-2 ta savol bergan bo‘lsa, asossiz yuqori ball qo‘yma — ballar to‘plangan anamnez chuqurligiga mos ravishda o‘sib borsin.',
    'Izohlarni mashg‘ulot tilida qisqa gaplarda yoz. Aniqlangan xatolar yoki kuchli tomonlar bo‘lmasa, tegishli ro‘yxatni bo‘sh qoldir.'
  ].join('\n');

  const raw = await generate({
    signal,
    systemInstruction: buildEvaluatorSystemInstruction(session.caseData, session.language),
    contents: [{ role: 'user', parts: [{ text: evalPrompt }] }],
    responseJsonSchema: localizedSchema(LIVE_SCHEMA, session.language),
    maxOutputTokens: 1200
  });

  const parsed = safeJsonParse(raw);
  if (typeof parsed.oxirgi_izoh !== 'string' || !parsed.oxirgi_izoh.trim() ||
      typeof parsed.xavfli_xulosa !== 'boolean' || typeof parsed.xavf_ogohlantirishi !== 'string' ||
      (parsed.xavfli_xulosa && !parsed.xavf_ogohlantirishi.trim())) throw invalidEvaluation();
  const mezonlar = readScores(parsed, SCORE_LIMITS);
  const umumiy_ball = totalScore(mezonlar);

  const updated = {
    umumiy_ball,
    mezonlar,
    oxirgi_izoh: parsed.oxirgi_izoh.trim(),
    xavfli_xulosa: parsed.xavfli_xulosa === true,
    xavf_ogohlantirishi: parsed.xavf_ogohlantirishi.trim(),
    aniqlangan_xatolar: stringList(parsed.aniqlangan_xatolar),
    kuchli_tomonlar: stringList(parsed.kuchli_tomonlar),
    baholash_tarixi: [
      ...session.evaluation.baholash_tarixi,
      {
        turn: doctorCount,
        umumiy_ball,
        xavfli_xulosa: parsed.xavfli_xulosa === true,
        timestamp: new Date().toISOString()
      }
    ].slice(-30)
  };

  return updated;
}

export async function runFinalSessionReport(session, signal) {
  const doctorMessages = session.messages.filter((m) => m.role === 'doctor');
  if (!doctorMessages.length) throw new ApiError(400, 'NO_MESSAGES', 'Yakunlash uchun kamida bitta savol yuboring.');

  const transcript = formatTranscriptForEvaluator(session.messages, session.language);
  let finalPrompt;
  if (session.language === 'en') {
    finalPrompt = `The consultation is complete after ${doctorMessages.length} question(s). Produce the final 100-point educational assessment based on the full exchange and case checkpoints. Write EVERY text value in English, including missed questions, strengths, areas for improvement and recommendations. Keep each item brief and specific. If no significant error was observed, say so in English. Use the exact schema keys.
Transcript:
${transcript}`;
  } else if (session.language === 'ru') {
    finalPrompt = `Приём завершён. Вопросов задано: ${doctorMessages.length}. Составьте итоговую учебную оценку по 100-балльной шкале с учётом всего диалога и контрольных пунктов случая. Пишите КАЖДОЕ текстовое значение по-русски, включая пропущенные вопросы, сильные стороны, навыки для отработки и рекомендации. Формулируйте каждый пункт кратко и конкретно. Если существенных ошибок нет, сообщите об этом по-русски. Сохраните заданные имена полей.
Диалог:
${transcript}`;
  } else finalPrompt = [
    `Suhbat yakunlandi. Shifokor jami ${doctorMessages.length} ta xabar yubordi.`,
    '',
    'To‘liq suhbat tarixi:',
    transcript,
    '',
    'Endi suhbatning haqiqiy mazmuni va klinik holatning barcha muhim nuqtalariga asoslanib YAKUNIY 100 ballik baholash hisobotini tuz.',
    'Asossiz ball berma. Sxemadagi barcha maydonlarni to‘ldir, izohlarni mashg‘ulot tilida yoz.',
    'Har bir ro‘yxatda eng muhim jihatlarni tanla, har bir bandni bitta qisqa gapda yoz. Xato aniqlanmasa, buni mashg‘ulot tilida ayt.'
  ].join('\n');

  const raw = await generate({
    signal,
    systemInstruction: buildEvaluatorSystemInstruction(session.caseData, session.language),
    contents: [{ role: 'user', parts: [{ text: finalPrompt }] }],
    responseJsonSchema: localizedSchema(REPORT_SCHEMA, session.language),
    maxOutputTokens: 2048
  });

  const parsed = safeJsonParse(raw);
  const scores = readScores(parsed, REPORT_SCORE_LIMITS);
  const resultCase = localizedCase(session.caseData, session.language);
  return {
    umumiy_ball: totalScore(scores),
    ...scores,
    aniqlangan_xatolar: stringList(parsed.aniqlangan_xatolar),
    otkazib_yuborilgan_muhim_savollar: stringList(parsed.otkazib_yuborilgan_muhim_savollar),
    shifokorning_kuchli_tomonlari: stringList(parsed.shifokorning_kuchli_tomonlari),
    takomillashtirish_kerak_bolgan_jihatlar: stringList(parsed.takomillashtirish_kerak_bolgan_jihatlar),
    keyingi_mashgulot_uchun_tavsiyalar: stringList(parsed.keyingi_mashgulot_uchun_tavsiyalar),
    klinik_holat_tashxisi: resultCase.trueDiagnosis,
    muhim_nuqtalar: resultCase.criticalCheckpoints
  };
}
