import { language, setLanguage, languageLink } from '../js/language.js';
import { t, locales, sessionLanguageLabel, formatAge, questionCount, translatePage } from './i18n.js';

(() => {
  const tr = (key, values) => t(language, key, values);
  const languageSelect = document.getElementById('languageSelect');

  function displayLanguage() {
    translatePage(language);
    languageSelect.value = language;
    document.querySelector('.atlas-link').href = languageLink('../');
  }
  displayLanguage();

  // ==========================================================================
  // MedQR AI 1.0.0 — Frontend Mantiqi (XSS-xavfsiz, API kalitsiz)
  // ==========================================================================
  const state = {
    sessionId: null,
    sessionLanguage: null,
    resumeBlocked: false,
    currentCase: null,
    cases: [],
    busy: '',
    report: null,
    completedTurns: 0,
    retryMessage: null,
    retry: null,
    providerReady: false
  };

  // DOM elementlari
  const els = {
    globalAlert: document.getElementById('globalAlert'),
    globalAlertText: document.getElementById('globalAlertText'),
    btnCloseAlert: document.getElementById('btnCloseAlert'),

    btnSelectCase: document.getElementById('btnSelectCase'),
    btnHistory: document.getElementById('btnHistory'),
    historyModal: document.getElementById('historyModal'),
    historyList: document.getElementById('historyList'),
    historyStatus: document.getElementById('historyStatus'),
    btnRetryHistory: document.getElementById('btnRetryHistory'),
    btnResetSession: document.getElementById('btnResetSession'),
    btnFinishSession: document.getElementById('btnFinishSession'),
    btnToggleEvalMobile: document.getElementById('btnToggleEvalMobile'),
    btnCloseEvalMobile: document.getElementById('btnCloseEvalMobile'),
    mobileScoreBadge: document.getElementById('mobileScoreBadge'),
    evaluatorPanel: document.getElementById('evaluatorPanel'),

    patientAvatar: document.getElementById('patientAvatar'),
    patientName: document.getElementById('patientName'),
    patientDemographics: document.getElementById('patientDemographics'),
    patientSpecialty: document.getElementById('patientSpecialty'),
    patientDifficulty: document.getElementById('patientDifficulty'),
    caseTitle: document.getElementById('caseTitle'),
    caseComplaint: document.getElementById('caseComplaint'),
    caseVitals: document.getElementById('caseVitals'),

    chatHeaderTitle: document.getElementById('chatHeaderTitle'),
    chatHeaderSub: document.getElementById('chatHeaderSub'),
    thinkingIndicator: document.getElementById('thinkingIndicator'),
    thinkingText: document.getElementById('thinkingText'),
    chatMessages: document.getElementById('chatMessages'),
    chatForm: document.getElementById('chatForm'),
    messageInput: document.getElementById('messageInput'),
    charCounter: document.getElementById('charCounter'),
    btnSend: document.getElementById('btnSend'),

    totalScoreValue: document.getElementById('totalScoreValue'),
    scoreLevelLabel: document.getElementById('scoreLevelLabel'),
    evalStatusBadge: document.getElementById('evalStatusBadge'),
    safetyAlertBox: document.getElementById('safetyAlertBox'),
    safetyAlertText: document.getElementById('safetyAlertText'),

    scoreTibbiy: document.getElementById('scoreTibbiy'),
    barTibbiy: document.getElementById('barTibbiy'),
    scoreSavol: document.getElementById('scoreSavol'),
    barSavol: document.getElementById('barSavol'),
    scoreFikrlash: document.getElementById('scoreFikrlash'),
    barFikrlash: document.getElementById('barFikrlash'),
    scoreMuloqot: document.getElementById('scoreMuloqot'),
    barMuloqot: document.getElementById('barMuloqot'),
    scoreMalumot: document.getElementById('scoreMalumot'),
    barMalumot: document.getElementById('barMalumot'),

    evalLastComment: document.getElementById('evalLastComment'),
    liveErrorsSection: document.getElementById('liveErrorsSection'),
    liveErrorsList: document.getElementById('liveErrorsList'),
    liveStrengthsSection: document.getElementById('liveStrengthsSection'),
    liveStrengthsList: document.getElementById('liveStrengthsList'),

    caseModal: document.getElementById('caseModal'),
    btnCloseCaseModal: document.getElementById('btnCloseCaseModal'),
    casesGrid: document.getElementById('casesGrid'),

    reportModal: document.getElementById('reportModal'),
    btnCloseReportModal: document.getElementById('btnCloseReportModal'),
    reportCaseDiagnosis: document.getElementById('reportCaseDiagnosis'),
    reportBody: document.getElementById('reportBody'),
    btnReportRestart: document.getElementById('btnReportRestart'),
    btnReportNewCase: document.getElementById('btnReportNewCase')
  };

  // --- Yordamchi funksiyalar ---
  const retryButton = document.getElementById('btnRetry');
  const evalDialog = document.getElementById('mobileEvalDialog');
  const serviceNotice = document.getElementById('serviceNotice');
  const checkConnection = document.getElementById('checkConnection');

  function showAlert(message, retry = null) {
    state.retry = retry;
    retryButton.classList.toggle('hidden', !retry);
    els.globalAlertText.textContent = message;
    els.globalAlert.classList.remove('hidden');
  }

  function hideAlert() {
    state.retry = null;
    els.globalAlert.classList.add('hidden');
    els.globalAlertText.textContent = '';
  }

  function formatTime(isoString) {
    try {
      const date = isoString ? new Date(isoString) : new Date();
      return date.toLocaleTimeString(locales[language], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  }

  function getScoreLevel(total) {
    if (total < 40) return tr('unsatisfactory');
    if (total < 60) return tr('beginner');
    if (total < 75) return tr('satisfactory');
    if (total < 90) return tr('good');
    return tr('excellent');
  }

  function syncControls() {
    const idle = !state.busy;
    const canWrite = Boolean(state.currentCase && !state.resumeBlocked && !state.report && state.providerReady);
    const status = { message: tr('patientResponding'), evaluation: tr('evaluating'), resume: tr('opening') }[state.busy];
    els.thinkingIndicator.classList.toggle('hidden', !status);
    if (status) els.thinkingText.textContent = status;
    languageSelect.disabled = !idle;
    els.messageInput.disabled = !canWrite || !idle;
    els.btnSend.disabled = els.messageInput.disabled || !els.messageInput.value.trim();
    els.btnResetSession.disabled = !idle || !state.sessionId;
    els.btnSelectCase.disabled = !idle || !state.cases.length;
    els.btnHistory.disabled = !idle || !state.cases.length;
    els.btnFinishSession.disabled = !idle || (!state.report && (!canWrite || !state.completedTurns));
    els.btnFinishSession.textContent = state.report ? tr('viewReport') :
      state.busy === 'finish' ? tr('preparingReport') : tr('finish');
  }

  function setBusy(action) {
    state.busy = action;
    syncControls();
  }

  function resetDraft(value = '') {
    els.messageInput.value = value;
    els.charCounter.textContent = value.length + ' / 2000';
    els.messageInput.style.height = 'auto';
    syncControls();
  }

  function patientAvatar(card) {
    const filename = String(card?.avatar || '').split('/').pop();
    const known = ['patient-male.svg', 'patient-female.svg', 'patient-child.svg'];
    return 'assets/patient/' + (known.includes(filename) ? filename : 'patient-male.svg');
  }

  function scrollChatToBottom() {
    els.chatMessages.scrollTop = els.chatMessages.scrollHeight;
  }

  // --- XSS-xavfsiz xabar qo'shish (faqat textContent ishlatiladi!) ---
  function appendMessageElement(role, text, timestamp) {
    const row = document.createElement('div');
    row.className = `msg-row ${role}`;

    const avatar = document.createElement('img');
    avatar.className = 'msg-avatar';
    avatar.alt = '';
    avatar.src =
      role === 'doctor'
        ? 'assets/doctor/doctor-avatar.svg'
        : patientAvatar(state.currentCase);

    const contentWrap = document.createElement('div');

    const bubble = document.createElement('div');
    bubble.className = 'msg-bubble';
    bubble.textContent = text;
    bubble.lang = state.sessionLanguage || language;

    const meta = document.createElement('div');
    meta.className = 'msg-meta';
    meta.textContent = `${role === 'doctor' ? tr('doctor') : state.currentCase?.patientName || tr('patient')} • ${formatTime(timestamp)}`;

    contentWrap.appendChild(bubble);
    contentWrap.appendChild(meta);
    row.appendChild(avatar);
    row.appendChild(contentWrap);

    els.chatMessages.appendChild(row);
    scrollChatToBottom();

    return { row, bubble, meta };
  }

  function renderPatientCard(card) {
    state.currentCase = card;
    els.patientAvatar.src = patientAvatar(card);
    els.patientName.textContent = card.patientName;
    els.patientDemographics.textContent = `${formatAge(language, card.age)} • ${card.gender}`;
    els.patientSpecialty.textContent = card.specialty;
    els.patientDifficulty.textContent = card.difficulty;
    els.caseTitle.textContent = card.title;
    els.caseComplaint.textContent = card.chiefComplaintBrief;
    els.caseVitals.textContent = card.vitalsSummary;

    els.chatHeaderTitle.textContent = card.patientName;
    const context = [card.specialty, tr('consultationType')];
    if (state.sessionLanguage && state.sessionLanguage !== language) {
      context.push(sessionLanguageLabel(language, state.sessionLanguage));
    }
    els.chatHeaderSub.textContent = context.join(' • ');
  }

  function renderStringList(ulEl, sectionEl, items) {
    ulEl.textContent = '';
    if (!Array.isArray(items) || items.length === 0) {
      sectionEl.classList.add('hidden');
      return;
    }
    for (const item of items) {
      const li = document.createElement('li');
      li.textContent = item;
      ulEl.appendChild(li);
    }
    sectionEl.classList.remove('hidden');
  }

  function renderEvaluation(evaluation) {
    if (!evaluation) return;
    const total = Number(evaluation.umumiy_ball) || 0;
    const m = evaluation.mezonlar || {};

    els.totalScoreValue.textContent = String(total);
    els.mobileScoreBadge.textContent = String(total);
    els.scoreLevelLabel.textContent = getScoreLevel(total);
    els.evalStatusBadge.textContent = tr('updated');

    const setBar = (valEl, barEl, val, max) => {
      const num = Number(val) || 0;
      valEl.textContent = String(num);
      const pct = Math.max(0, Math.min(100, Math.round((num / max) * 100)));
      barEl.style.width = `${pct}%`;
    };

    setBar(els.scoreTibbiy, els.barTibbiy, m.tibbiy_togrilik, 25);
    setBar(els.scoreSavol, els.barSavol, m.savol_orinliligi, 20);
    setBar(els.scoreFikrlash, els.barFikrlash, m.klinik_fikrlash, 25);
    setBar(els.scoreMuloqot, els.barMuloqot, m.muloqot_madaniyati, 15);
    setBar(els.scoreMalumot, els.barMalumot, m.muhim_malumotlar, 15);

    const contentLanguage = state.sessionLanguage || language;
    for (const el of [els.evalLastComment, els.safetyAlertText, els.liveErrorsList, els.liveStrengthsList]) el.lang = contentLanguage;
    els.evalLastComment.textContent =
      evaluation.oxirgi_izoh || tr('questionReviewed');

    if (evaluation.xavfli_xulosa && evaluation.xavf_ogohlantirishi) {
      els.safetyAlertText.textContent = evaluation.xavf_ogohlantirishi;
      els.safetyAlertBox.classList.remove('hidden');
    } else {
      els.safetyAlertBox.classList.add('hidden');
      els.safetyAlertText.textContent = '';
    }

    renderStringList(els.liveErrorsList, els.liveErrorsSection, evaluation.aniqlangan_xatolar);
    renderStringList(els.liveStrengthsList, els.liveStrengthsSection, evaluation.kuchli_tomonlar);
  }

  // --- API bilan aloqa ---
  async function checkedResponse(response) {
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      const failure = new Error(error.error || tr('failedRequest', { status: response.status }));
      failure.status = response.status;
      failure.code = error.code;
      throw failure;
    }
    return response;
  }

  function errorText(error) {
    if (error instanceof TypeError) return tr('networkFailure');
    if (error instanceof SyntaxError) return tr('unexpectedResponse');
    return error.message || tr('unexpectedResponse');
  }

  async function apiJson(path, body, uiLanguage = language) {
    const headers = { 'Accept-Language': uiLanguage };
    const options = { headers, cache: 'no-store' };
    if (body !== undefined) {
      options.method = 'POST';
      headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }
    return (await checkedResponse(await fetch('api/' + path, options))).json();
  }

  async function checkHealth() {
    const requestedLanguage = language;
    checkConnection.disabled = true;
    try {
      const health = await apiJson('health');
      if (requestedLanguage !== language) return;
      state.providerReady = Boolean(health.apiConfigured && health.modelValid && health.knowledgeBase?.loaded);
      let notice = '';
      if (!state.providerReady) notice = tr('notConnected');
      else if (health.providerStatus === 'unavailable') notice = tr('previousNoReply');
      document.getElementById('modeLabel').textContent = notice;
      serviceNotice.hidden = !notice;
    } catch {
      if (requestedLanguage !== language) return;
      state.providerReady = false;
      document.getElementById('modeLabel').textContent = tr('healthUnknown');
      serviceNotice.hidden = false;
    } finally {
      if (requestedLanguage === language) checkConnection.disabled = false;
      syncControls();
    }
  }

  async function loadCases() {
    const data = await apiJson('cases');
    state.cases = data.cases;
    renderCasesModal();
  }

  function renderCasesModal() {
    els.casesGrid.textContent = '';
    for (const c of state.cases) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const selected = state.currentCase?.caseId === c.caseId;
      btn.className = selected ? 'case-option active' : 'case-option';
      if (selected) btn.setAttribute('aria-current', 'true');

      const top = document.createElement('div');
      top.className = 'case-option-top';

      const img = document.createElement('img');
      img.src = patientAvatar(c);
      img.alt = '';

      const titleWrap = document.createElement('div');
      const h3 = document.createElement('h3');
      h3.textContent = c.title;
      const meta = document.createElement('p');
      meta.textContent = `${c.specialty} • ${c.difficulty}`;

      titleWrap.appendChild(h3);
      titleWrap.appendChild(meta);
      top.appendChild(img);
      top.appendChild(titleWrap);

      const desc = document.createElement('p');
      desc.textContent = `${formatAge(language, c.age)} • ${c.gender} — ${c.chiefComplaintBrief}`;

      btn.appendChild(top);
      btn.appendChild(desc);

      btn.addEventListener('click', async () => {
        els.caseModal.close();
        if (!selected) await changeSession(c.caseId);
      });

      els.casesGrid.appendChild(btn);
    }
  }

  const sessionKey = 'medqr.ai.session';
  const previewKey = 'medqr.ai.previewCase';
  let historyReady = false;
  let historyRequest = 0;

  async function loadHistory() {
    async function read() {
      const data = await apiJson('session/history');
      historyReady = true;
      return data.sessions;
    }
    // Two new tabs must see the same HttpOnly browser cookie before either starts a session.
    return navigator.locks ? navigator.locks.request('medqr.ai.history', read) : read();
  }


  async function openHistory() {
    if (state.busy) return;
    const request = ++historyRequest;
    els.historyList.replaceChildren();
    els.btnRetryHistory.hidden = true;
    els.historyStatus.textContent = tr('loadingHistory');
    if (!els.historyModal.open) els.historyModal.showModal();
    try {
      const sessions = await loadHistory();
      if (request !== historyRequest || !els.historyModal.open) return;
      els.historyStatus.textContent = sessions.length ? '' : tr('emptyHistory');
      const rows = document.createDocumentFragment();
      const historyDate = new Intl.DateTimeFormat(locales[language], { dateStyle: 'medium', timeStyle: 'short' });
      for (const session of sessions) {
        const card = state.cases.find(item => item.caseId === session.caseId);
        const row = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        const current = session.sessionId === state.sessionId;
        if (current) button.setAttribute('aria-current', 'true');
        const title = document.createElement('strong');
        title.textContent = card?.title || tr('session');
        const details = document.createElement('small');
        const date = historyDate.format(new Date(session.updatedAt));
        const status = session.finished ? tr('finished') : tr('canContinue');
        details.textContent = [date, questionCount(language, session.turnCount), sessionLanguageLabel(language, session.language || 'uz'),
          status, current ? tr('currentSession') : ''].filter(Boolean).join(' · ');
        button.append(title, details);
        button.addEventListener('click', () => {
          els.historyModal.close();
          const changed = session.turnCount !== state.completedTurns || session.finished !== Boolean(state.report);
          if (!current || changed || state.resumeBlocked) resumeSession(session.sessionId);
        });
        row.append(button);
        rows.append(row);
      }
      els.historyList.replaceChildren(rows);
    } catch {
      if (request !== historyRequest || !els.historyModal.open) return;
      els.historyStatus.textContent = tr('historyError');
      els.btnRetryHistory.hidden = false;
    }
  }

  function rememberSession(id, previewCaseId) {
    state.sessionId = id;
    try {
      if (id) sessionStorage.setItem(sessionKey, id);
      else sessionStorage.removeItem(sessionKey);
      if (previewCaseId) sessionStorage.setItem(previewKey, previewCaseId);
      else sessionStorage.removeItem(previewKey);
    } catch { /* The current tab can still run a session with storage disabled. */ }
  }

  function previewCase(card) {
    state.sessionLanguage = null;
    state.resumeBlocked = false;
    state.report = null;
    state.retryMessage = null;
    state.completedTurns = 0;
    els.chatMessages.replaceChildren();
    const hint = document.createElement('p');
    hint.className = 'chat-placeholder';
    hint.textContent = tr('startHint');
    els.chatMessages.append(hint);
    renderPatientCard(card);
    renderEvaluation({ umumiy_ball: 0, oxirgi_izoh: tr('feedbackHint') });
    els.scoreLevelLabel.textContent = tr('ungraded');
    els.evalStatusBadge.textContent = tr('awaitQuestion');
    resetDraft();
    renderCasesModal();
  }

  async function changeSession(caseId) {
    if (state.busy) return;
    const card = state.cases.find(item => item.caseId === caseId) || state.cases[0];
    hideAlert();
    setBusy('session');
    try {
      if (state.sessionId) {
        try {
          await apiJson('session/reset', { sessionId: state.sessionId, discard: true });
        } catch (err) {
          if (err.code !== 'SESSION_NOT_FOUND') throw err;
        }
      }
      rememberSession(null, card.caseId);
      previewCase(card);
    } catch (err) {
      showAlert(errorText(err), () => changeSession(caseId));
    } finally {
      setBusy('');
    }
  }

  async function startOnFirstQuestion() {
    if (state.sessionId) return;
    if (!historyReady) await loadHistory();
    const data = await apiJson('session/start', { caseId: state.currentCase.caseId });
    rememberSession(data.sessionId);
    state.sessionLanguage = data.language || language;
    renderPatientCard(data.patientCard);
    els.chatMessages.replaceChildren();
    if (data.openingMessage) appendMessageElement('patient', data.openingMessage.text, data.openingMessage.timestamp);
  }

  function applyFinalScore(report) {
    state.report = report;
    renderEvaluation({
      umumiy_ball: report.umumiy_ball,
      mezonlar: {
        tibbiy_togrilik: report.tibbiy_togrilik,
        savol_orinliligi: report.savollarning_orinliligi,
        klinik_fikrlash: report.klinik_fikrlash,
        muloqot_madaniyati: report.muloqot_madaniyati,
        muhim_malumotlar: report.muhim_malumotlarni_aniqlash
      },
      oxirgi_izoh: tr('reportHint'),
      aniqlangan_xatolar: report.aniqlangan_xatolar,
      kuchli_tomonlar: report.shifokorning_kuchli_tomonlari
    });
    els.evalLastComment.lang = language;
    els.evalStatusBadge.textContent = tr('finalScore');
  }

  function expiredSession() {
    rememberSession(null, state.currentCase.caseId);
    previewCase(state.currentCase);
    showAlert(tr('missingSession'), openHistory);
  }

  async function resumeSession(sessionId = state.sessionId) {
    if (state.busy || !sessionId) return;
    setBusy('resume');
    if (sessionId === state.sessionId) state.resumeBlocked = true;
    hideAlert();
    try {
      let data;
      do {
        data = await apiJson('session/resume', { sessionId });
        if (data.busy) {
          els.thinkingText.textContent = tr('waitingPrevious');
          await new Promise(resolve => setTimeout(resolve, 2200));
        }
      } while (data.busy);
      rememberSession(sessionId);
      previewCase(data.patientCard);
      state.sessionLanguage = data.language || 'uz';
      renderPatientCard(data.patientCard);
      els.chatMessages.replaceChildren();
      for (const message of data.messages) appendMessageElement(message.role, message.text, message.timestamp);
      const questions = data.messages.filter(message => message.role === 'doctor');
      state.completedTurns = questions.length;
      if (data.evaluatedTurn) renderEvaluation(data.evaluation);
      if (data.report) applyFinalScore(data.report);
      else if (questions.length > data.evaluatedTurn) {
        els.evalStatusBadge.textContent = tr('outdatedGrade');
        showAlert(tr('gradePending'), () => evaluate(questions.at(-1).text));
      }
    } catch (err) {
      if (err.code === 'SESSION_NOT_FOUND' && sessionId === state.sessionId) expiredSession();
      else showAlert(errorText(err), () => resumeSession(sessionId));
    } finally {
      setBusy('');
    }
  }

  async function evaluate(text) {
    setBusy('evaluation');
    els.evalStatusBadge.textContent = tr('reviewing');
    try {
      const data = await apiJson('doctor/evaluate', { sessionId: state.sessionId, message: text });
      renderEvaluation(data.evaluation);
    } catch (err) {
      if (err.code === 'SESSION_NOT_FOUND') expiredSession();
      else {
        els.evalStatusBadge.textContent = tr('outdatedGrade');
        showAlert(errorText(err), () => evaluate(text));
      }
    } finally {
      setBusy('');
    }
  }

  async function patientReply(text, requestId, chunk) {
    const response = await checkedResponse(await fetch('api/patient/message', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream', 'Accept-Language': language },
      body: JSON.stringify({ sessionId: state.sessionId, message: text, requestId, stream: true })
    }));
    if (!response.headers.get('content-type')?.includes('text/event-stream')) {
      return (await response.json()).patientMessage;
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let event = '';
    let result;
    try {
      while (true) {
        const { value, done } = await reader.read();
        buffer += decoder.decode(value, { stream: !done });
        const lines = buffer.split(/\r?\n/);
        buffer = done ? '' : lines.pop();
        for (const line of lines) {
          if (line.startsWith('event:')) {
            event = line.slice(6).trim();
          } else if (line.startsWith('data:')) {
            const data = JSON.parse(line.slice(5));
            if (event === 'error') {
              const error = new Error(data.error || tr('noReply'));
              error.code = data.code;
              throw error;
            }
            if (event === 'chunk' && data.text) chunk(data.text);
            if (event === 'done') result = data.patientMessage;
          }
        }
        if (done) return result;
      }
    } finally {
      reader.releaseLock();
    }
  }

  function newRequestId() {
    if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
    return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
  }

  async function sendDoctorMessage(text) {
    if (!state.currentCase || state.resumeBlocked || state.busy || state.report || !state.providerReady || !text.trim()) return;
    hideAlert();
    setBusy('message');
    let requestId;
    try {
      requestId = state.retryMessage?.text === text ? state.retryMessage.id : newRequestId();
      await startOnFirstQuestion();
    } catch (err) {
      setBusy('');
      showAlert(errorText(err));
      return;
    }
    const question = appendMessageElement('doctor', text, new Date().toISOString());
    resetDraft();
    state.retryMessage = { text, id: requestId };
    let patient;
    try {
      const reply = await patientReply(text, requestId, part => {
        if (!patient) patient = appendMessageElement('patient', part);
        else patient.bubble.append(document.createTextNode(part));
        scrollChatToBottom();
      });
      if (!reply?.text) throw new Error(tr('incompleteReply'));
      if (patient) patient.bubble.textContent = reply.text;
      else appendMessageElement('patient', reply.text, reply.timestamp);
      state.completedTurns++;
      state.retryMessage = null;
    } catch (err) {
      question.row.remove();
      patient?.row.remove();
      setBusy('');
      if (err.code === 'SESSION_NOT_FOUND') expiredSession();
      else if (err.code === 'SESSION_FINISHED') {
        await resumeSession();
        return;
      } else showAlert(errorText(err));
      resetDraft(text);
      els.messageInput.focus({ preventScroll: true });
      return;
    }
    await evaluate(text);
    els.messageInput.focus({ preventScroll: true });
  }

  // Yakuniy hisobotni chizish (XSS-xavfsiz)
  function renderFinalReport(report) {
    els.reportCaseDiagnosis.textContent = report.klinik_holat_tashxisi
      ? tr('diagnosis', { diagnosis: report.klinik_holat_tashxisi })
      : '';
    els.reportBody.textContent = '';

    // 1. Umumiy natija banneri
    const banner = document.createElement('div');
    banner.className = 'report-summary-banner';

    const left = document.createElement('div');
    const lbl = document.createElement('span');
    lbl.className = 'brief-label';
    lbl.textContent = tr('overall');
    const lvl = document.createElement('h3');
    lvl.textContent = tr('level', { level: getScoreLevel(report.umumiy_ball) });
    left.appendChild(lbl);
    left.appendChild(lvl);

    const bigScore = document.createElement('div');
    bigScore.className = 'report-total-big';
    bigScore.textContent = `${report.umumiy_ball} / 100`;

    banner.appendChild(left);
    banner.appendChild(bigScore);
    els.reportBody.appendChild(banner);

    // 2. 5 ta mezon natijalari
    const scoresGrid = document.createElement('div');
    scoresGrid.className = 'report-scores-grid';
    const scoreItems = [
      [tr('accuracy'), report.tibbiy_togrilik, 25],
      [tr('questionRelevance'), report.savollarning_orinliligi, 20],
      [tr('reasoning'), report.klinik_fikrlash, 25],
      [tr('communication'), report.muloqot_madaniyati, 15],
      [tr('keyInformation'), report.muhim_malumotlarni_aniqlash, 15]
    ];
    for (const [label, val, max] of scoreItems) {
      const box = document.createElement('div');
      box.className = 'report-score-box';
      const s = document.createElement('span');
      s.textContent = label;
      const st = document.createElement('strong');
      st.textContent = `${val} / ${max}`;
      box.appendChild(s);
      box.appendChild(st);
      scoresGrid.appendChild(box);
    }
    els.reportBody.appendChild(scoresGrid);

    // 3. Batafsil tahlil bo'limlari
    const sectionsGrid = document.createElement('div');
    sectionsGrid.className = 'report-sections-grid';

    const sections = [
      [tr('mistakes'), report.aniqlangan_xatolar],
      [tr('missedQuestions'), report.otkazib_yuborilgan_muhim_savollar],
      [tr('doctorStrengths'), report.shifokorning_kuchli_tomonlari],
      [tr('improvements'), report.takomillashtirish_kerak_bolgan_jihatlar],
      [tr('recommendations'), report.keyingi_mashgulot_uchun_tavsiyalar]
    ];

    for (const [title, list] of sections) {
      const sec = document.createElement('div');
      sec.className = 'report-section';
      const h3 = document.createElement('h3');
      h3.textContent = title;
      const ul = document.createElement('ul');

      const hasFeedback = Array.isArray(list) && list.length > 0;
      const items = hasFeedback ? list : [tr('noPoints')];
      ul.lang = hasFeedback ? state.sessionLanguage || language : language;
      for (const item of items) {
        const li = document.createElement('li');
        li.textContent = item;
        ul.appendChild(li);
      }

      sec.appendChild(h3);
      sec.appendChild(ul);
      sectionsGrid.appendChild(sec);
    }

    els.reportBody.appendChild(sectionsGrid);
    els.reportModal.showModal();
  }

  async function finishSession() {
    if (state.busy || !state.sessionId || !state.completedTurns) return;
    if (state.report) { renderFinalReport(state.report); return; }
    hideAlert();
    setBusy('finish');
    try {
      const data = await apiJson('session/finish', { sessionId: state.sessionId });
      applyFinalScore(data.report);
      renderFinalReport(data.report);
    } catch (err) {
      if (err.code === 'SESSION_NOT_FOUND') expiredSession();
      else showAlert(errorText(err), finishSession);
    } finally {
      setBusy('');
    }
  }

  async function changeLanguage(next) {
    if (state.busy || next === language || !Object.hasOwn(locales, next)) return;
    const draft = els.messageInput.value;
    const retryMessage = state.retryMessage;
    const previousCase = state.currentCase?.caseId;
    const sessionId = state.sessionId;
    setBusy('language');
    try {
      const data = await apiJson('cases', undefined, next);
      state.cases = data.cases;
    } catch (error) {
      languageSelect.value = language;
      setBusy('');
      showAlert(errorText(error), () => changeLanguage(next));
      return;
    }
    setLanguage(next);
    displayLanguage();
    hideAlert();
    setBusy('');
    const preview = state.cases.find(card => card.caseId === previousCase) || state.cases[0];
    if (preview) previewCase(preview);
    if (sessionId) await resumeSession(sessionId);
    if (state.sessionId === sessionId && !state.report) {
      state.retryMessage = retryMessage;
      resetDraft(draft);
    }
    checkHealth();
  }

  languageSelect.addEventListener('change', () => changeLanguage(languageSelect.value));
  els.btnCloseAlert.addEventListener('click', hideAlert);
  retryButton.addEventListener('click', () => {
    const retry = state.retry;
    if (!retry || state.busy) return;
    hideAlert();
    retry();
  });
  checkConnection.addEventListener('click', checkHealth);
  els.chatForm.addEventListener('submit', event => {
    event.preventDefault();
    sendDoctorMessage(els.messageInput.value.trim());
  });
  els.messageInput.addEventListener('input', () => {
    els.charCounter.textContent = els.messageInput.value.length + ' / 2000';
    els.messageInput.style.height = 'auto';
    els.messageInput.style.height = Math.min(els.messageInput.scrollHeight, 130) + 'px';
    syncControls();
  });
  els.messageInput.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      els.chatForm.requestSubmit();
    }
  });
  els.btnSelectCase.addEventListener('click', () => els.caseModal.showModal());
  els.btnCloseCaseModal.addEventListener('click', () => els.caseModal.close());
  els.btnHistory.addEventListener('click', openHistory);
  els.btnRetryHistory.addEventListener('click', openHistory);
  document.getElementById('btnCloseHistory').addEventListener('click', () => els.historyModal.close());
  els.btnResetSession.addEventListener('click', () => changeSession(state.currentCase?.caseId));
  els.btnFinishSession.addEventListener('click', finishSession);
  els.btnCloseReportModal.addEventListener('click', () => els.reportModal.close());
  els.btnReportRestart.addEventListener('click', () => {
    els.reportModal.close();
    changeSession(state.currentCase?.caseId);
  });
  els.btnReportNewCase.addEventListener('click', () => {
    els.reportModal.close();
    els.caseModal.showModal();
  });
  const evalCard = els.evaluatorPanel.querySelector('.eval-card');
  els.btnToggleEvalMobile.addEventListener('click', () => {
    evalDialog.append(evalCard);
    evalDialog.showModal();
  });
  evalDialog.addEventListener('close', () => {
    els.evaluatorPanel.append(evalCard);
  });
  els.btnCloseEvalMobile.addEventListener('click', () => evalDialog.close());
  const smallScreen = matchMedia('(max-width: 768px)');
  const caseDetails = document.getElementById('caseDetails');
  caseDetails.open = !smallScreen.matches;
  smallScreen.addEventListener('change', event => { caseDetails.open = !event.matches; });
  matchMedia('(max-width: 1120px)').addEventListener('change', event => {
    if (!event.matches && evalDialog.open) evalDialog.close();
  });

  async function init() {
    setBusy('initializing');
    const [catalog, history] = await Promise.allSettled([loadCases(), loadHistory()]);
    setBusy('');
    if (catalog.status === 'rejected') {
      showAlert(errorText(catalog.reason), init);
      return;
    }
    if (!state.cases.length) {
      showAlert(tr('noCases'), init);
      return;
    }
    let previewId;
    try {
      state.sessionId = sessionStorage.getItem(sessionKey);
      previewId = sessionStorage.getItem(previewKey);
    } catch { /* Storage is optional. */ }
    const preview = state.cases.find(card => card.caseId === previewId);
    previewCase(preview || state.cases[0]);
    const latest = history.status === 'fulfilled' && history.value[0]?.sessionId;
    if (state.sessionId) await resumeSession();
    else if (!preview && latest) await resumeSession(latest);
    else if (history.status === 'rejected') {
      showAlert(tr('historyError'), openHistory);
    }
  }
  checkHealth();
  init();
})();
