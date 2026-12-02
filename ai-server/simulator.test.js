import assert from 'node:assert/strict';
import test from 'node:test';
import { cases, buildPatientSystemInstruction } from './knowledge.js';

// The test runner isolates this file in its own process.
Object.assign(process.env, {
  GEMINI_API_KEY: 'test-key', GEMINI_MODEL: 'gemini-3.5-flash-lite',
  AI_MAX_CONCURRENT: '1', AI_MAX_REQUESTS_PER_MINUTE: 'unlimited', AI_MAX_REQUESTS_PER_DAY: 'unlimited'
});

test('each virtual patient knows the vital signs shown on their card', () => {
  for (const item of cases) {
    assert.ok(item.vitalsSummary);
    assert.ok(buildPatientSystemInstruction(item).includes(item.vitalsSummary), item.id);
  }
});

test('a non-streaming provider reply must finish before it can be recorded', async t => {
  const { generate } = await import('./provider.js');
  const candidate = { content: { parts: [{ text: 'Assalomu alaykum.' }] } };
  t.mock.method(globalThis, 'fetch', async () => Response.json({ candidates: [candidate] }));
  const args = { systemInstruction: 'Test', contents: [{ role: 'user', parts: [{ text: 'Salom' }] }] };
  await assert.rejects(generate(args), { code: 'INCOMPLETE_REPLY' });
  candidate.finishReason = 'STOP';
  assert.equal(await generate(args), 'Assalomu alaykum.');
});

test('live and final grades each request the fields their consumers need', async t => {
  const { createInitialEvaluation, runDoctorEvaluation, runFinalSessionReport } = await import('./evaluation.js');
  const message = 'Qachondan beri?';
  const session = {
    caseData: cases.at(-1), messages: [{ role: 'doctor', text: message }],
    evaluation: createInitialEvaluation()
  };
  const live = {
    tibbiy_togrilik: 2, savol_orinliligi: 4, klinik_fikrlash: 1, muloqot_madaniyati: 3,
    muhim_malumotlar: 1, oxirgi_izoh: 'Aniq savol.', xavfli_xulosa: false,
    xavf_ogohlantirishi: '', aniqlangan_xatolar: [], kuchli_tomonlar: ['Qisqa savol.']
  };
  const report = {
    tibbiy_togrilik: 3, savollarning_orinliligi: 4, klinik_fikrlash: 1,
    muloqot_madaniyati: 3, muhim_malumotlarni_aniqlash: 1, aniqlangan_xatolar: [],
    otkazib_yuborilgan_muhim_savollar: ['Allergiya so‘ralmagan.'], shifokorning_kuchli_tomonlari: [],
    takomillashtirish_kerak_bolgan_jihatlar: [], keyingi_mashgulot_uchun_tavsiyalar: []
  };
  let responseData = live;
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    requests.push(JSON.parse(options.body).generationConfig);
    const candidate = { finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(responseData) }] } };
    return Response.json({ candidates: [candidate] });
  });
  assert.equal((await runDoctorEvaluation(session, message)).umumiy_ball, 11);
  responseData = report;
  assert.equal((await runFinalSessionReport(session)).umumiy_ball, 12);
  for (const [index, fields] of [live, report].entries()) {
    const { responseMimeType, responseJsonSchema: schema } = requests[index];
    assert.equal(responseMimeType, 'application/json');
    assert.deepEqual(schema.required.toSorted(), Object.keys(fields).toSorted());
    for (const [field, value] of Object.entries(fields)) {
      const expectedType = Array.isArray(value) ? 'array' : Number.isInteger(value) ? 'integer' : typeof value;
      assert.equal(schema.properties[field].type, expectedType, field);
      if (Array.isArray(value)) assert.equal(schema.properties[field].items.type, 'string', field);
    }
    assert.equal(schema.properties.tibbiy_togrilik.maximum, 25);
  }

  responseData = { ...report, tibbiy_togrilik: 26 };
  await assert.rejects(runFinalSessionReport(session), { code: 'INVALID_EVALUATION' });
  responseData = { ...report, otkazib_yuborilgan_muhim_savollar: undefined };
  await assert.rejects(runFinalSessionReport(session), { code: 'INVALID_EVALUATION' });
});
