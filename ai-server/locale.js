export const languages = {
  uz: {
    name: 'Uzbek', assistant: 'MedQR AI yordamchisi', developer: 'Med-Akson jamoasi',
    greeting: 'Assalomu alaykum, doktor. Bezovta bo‘lib keldim.',
    parentGreeting: 'Assalomu alaykum, doktor. O‘g‘limni olib keldim, yo‘talyapti.',
    initialFeedback: 'Suhbat boshlandi. Anamnez yig‘ishni salomlashish va asosiy shikoyatni aniqlashdan boshlang.'
  },
  ru: {
    name: 'Russian', assistant: 'Ассистент MedQR AI', developer: 'Команда Med-Akson',
    greeting: 'Здравствуйте, доктор. Меня кое-что беспокоит.',
    parentGreeting: 'Здравствуйте, доктор. У моего сына кашель, я привела его на приём.',
    initialFeedback: 'Приём начался. Поприветствуйте пациента и уточните его основную жалобу.'
  },
  en: {
    name: 'English', assistant: 'MedQR AI Assistant', developer: 'Med-Akson team',
    greeting: 'Hello, doctor. I came in because I haven’t been feeling well.',
    parentGreeting: 'Hello, doctor. I brought my son in because he’s been coughing.',
    initialFeedback: 'The consultation has started. Greet the patient and ask what brought them in today.'
  }
};

export function requestLanguage(header = '') {
  let best = 'uz', bestQuality = 0;
  for (const part of header.toLowerCase().split(',')) {
    const [tag, ...parameters] = part.trim().split(';');
    const code = tag.trim().split('-')[0];
    if (!Object.hasOwn(languages, code)) continue;
    const qualityParameter = parameters.find(param => param.trim().startsWith('q='));
    const quality = qualityParameter ? Number(qualityParameter.trim().slice(2)) : 1;
    if (quality <= 1 && quality > bestQuality) {
      best = code;
      bestQuality = quality;
    }
  }
  return best;
}

const errors = {
  SERVER_BUSY: ['The server is busy. Try again shortly.', 'Сервер занят. Попробуйте чуть позже.'],
  RATE_LIMIT: ['Too many requests. Please wait before trying again.', 'Слишком много запросов. Подождите и попробуйте снова.'],
  JSON_REQUIRED: ['Send the request in JSON format.', 'Отправьте запрос в формате JSON.'],
  BODY_TOO_LARGE: ['The request is too large.', 'Запрос слишком большой.'],
  INVALID_JSON: ['The request format is invalid.', 'Неверный формат запроса.'],
  INVALID_CASE: ['The selected clinical case was not found.', 'Выбранный клинический случай не найден.'],
  INVALID_MESSAGE: ['Your message must contain 1 to 2,000 characters.', 'Сообщение должно содержать от 1 до 2000 символов.'],
  INVALID_REQUEST_ID: ['Invalid message identifier.', 'Неверный идентификатор сообщения.'],
  MESSAGE_CONFLICT: ['This message does not match the current turn.', 'Это сообщение не соответствует текущему вопросу.'],
  TURN_LIMIT: ['You have asked 30 questions. Open the final report.', 'Вы задали 30 вопросов. Откройте итоговый отчёт.'],
  NOT_FOUND: ['API endpoint not found.', 'Адрес API не найден.'],
  METHOD: ['This request method is not supported.', 'Этот метод запроса не поддерживается.'],
  CROSS_SITE: ['Send the request from the simulation page.', 'Отправьте запрос со страницы симулятора.'],
  SESSION_NOT_FOUND: ['This conversation was not found in this browser’s history.', 'Беседа не найдена в истории этого браузера.'],
  SESSION_FINISHED: ['This conversation is complete. Start a new case.', 'Беседа завершена. Начните новый приём.'],
  SESSION_BUSY: ['Please wait for the previous request to finish.', 'Дождитесь завершения предыдущего запроса.'],
  SESSION_CAPACITY: ['All sessions are busy. Try again shortly.', 'Сейчас все места заняты. Попробуйте чуть позже.'],
  SESSION_LIMIT: ['Open a conversation from history or use the restart button.', 'Откройте беседу из истории или начните её заново.'],
  NO_MESSAGES: ['Ask at least one question first.', 'Сначала задайте хотя бы один вопрос.'],
  STALE_MESSAGE: ['Only the most recent question can be assessed.', 'Можно оценить только последний вопрос беседы.'],
  INVALID_EVALUATION: ['The AI assessment was incomplete. Please try again.', 'ИИ вернул неполную оценку. Попробуйте снова.'],
  PROVIDER_UNCONFIGURED: ['The AI service has not been configured.', 'Сервис ИИ пока не настроен.'],
  PROVIDER_BUSY: ['The AI service is busy. Try again shortly.', 'Сервис ИИ занят. Попробуйте чуть позже.'],
  PROVIDER_BUDGET: ['The AI request limit has been reached. Try again later.', 'Достигнут лимит запросов к ИИ. Попробуйте позже.'],
  BUDGET_UNAVAILABLE: ['The AI service could not be reached. Try again later.', 'Не удалось подключиться к сервису ИИ. Попробуйте позже.'],
  INCOMPLETE_REPLY: ['The AI response was incomplete. Try rephrasing your question.', 'Ответ ИИ не завершён. Попробуйте переформулировать вопрос.'],
  PROVIDER_QUOTA: ['The AI provider’s quota has been reached. Please try again later.', 'Достигнут лимит запросов у провайдера ИИ. Попробуйте позже.'],
  PROVIDER_UNAVAILABLE: ['The AI provider is unavailable. Try again shortly.', 'Провайдер ИИ не отвечает. Попробуйте чуть позже.'],
  PROVIDER_TIMEOUT: ['The AI response timed out. Please try again.', 'Время ожидания ответа ИИ истекло. Попробуйте снова.'],
  PROVIDER_ERROR: ['The AI response could not be retrieved. Please try again.', 'Не удалось получить ответ ИИ. Попробуйте снова.'],
  LEGACY_RETRY: ['The earlier conversation could not be loaded yet. Please try again.', 'Не удалось загрузить прежнюю беседу. Попробуйте снова.'],
  REQUEST_FAILED: ['The request could not be completed. Please try again.', 'Не удалось выполнить запрос. Попробуйте снова.']
};

export function errorMessage(language, code, uzbekMessage) {
  if (language === 'uz') return uzbekMessage;
  return (errors[code] || errors.REQUEST_FAILED)[language === 'ru' ? 1 : 0];
}
