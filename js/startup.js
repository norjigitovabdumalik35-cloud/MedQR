import { t } from './atlas-copy.js';
import { language, setLanguage, languageLink } from './language.js';

document.documentElement.lang = language;
for (const node of document.querySelectorAll('[data-translate]')) node.textContent = t(node.textContent);
for (const node of document.querySelectorAll('[data-translate-attrs]')) {
  for (const attr of node.dataset.translateAttrs.split(' ')) node.setAttribute(attr, t(node.getAttribute(attr)));
}
const selector = document.querySelector('#site-language');
selector.value = language;
selector.addEventListener('change', () => {
  setLanguage(selector.value);
  location.reload();
});
document.querySelector('.topnav a[href="ai/"]').href = languageLink('ai/');

const main = document.querySelector('#main-content');
const message = document.createElement('p');
message.setAttribute('role', 'status');
message.textContent = t('Atlas yuklanmoqda…');
main.append(message);

import('./app.js').catch(() => {
  message.setAttribute('role', 'alert');
  message.textContent = t('Atlas yuklanmadi. Internet aloqasini tekshirib, sahifani qayta yuklang.');
  const reload = document.createElement('button');
  reload.type = 'button';
  reload.className = 'btn primary';
  reload.textContent = t('Qayta yuklash');
  reload.addEventListener('click', () => location.reload());
  main.replaceChildren(message, reload);
});
