const supported = ['uz', 'ru', 'en'];
const key = 'medqr.language';
const params = new URLSearchParams(globalThis.location?.search);
const explicit = params.get('lang');
let saved;
try { saved = globalThis.localStorage?.getItem(key); } catch { /* Storage may be disabled. */ }

export let language = supported.includes(explicit) ? explicit : supported.includes(saved) ? saved : 'uz';
if (supported.includes(explicit)) {
  try { globalThis.localStorage?.setItem(key, language); } catch { /* The URL still carries the preference. */ }
}

export function setLanguage(value) {
  if (!supported.includes(value)) return;
  language = value;
  try { globalThis.localStorage?.setItem(key, value); } catch { /* The URL still carries the preference. */ }
  const url = new URL(location.href);
  url.searchParams.set('lang', value);
  history.replaceState(history.state, '', url);
}

export function languageLink(path, lang = language) {
  return lang === 'uz' ? path : path + '?lang=' + encodeURIComponent(lang);
}
