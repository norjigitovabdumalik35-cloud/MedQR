import { language } from './language.js';

const phrases = {
  "Asosiy tarkibga o‘tish": ["Перейти к содержимому", "Skip to content"],
  "MedQR — asosiy menyu": ["MedQR — главная", "MedQR home"],
  "Asosiy navigatsiya": ["Главная навигация", "Main navigation"],
  "Asosiy menyu": ["Главная", "Home"],
  "3D modellar": ["3D-модели", "3D models"],
  "MedQR AI — klinik simulyator": ["MedQR AI — клинический симулятор", "MedQR AI clinical simulator"],
  "Atlas va klinik simulyatordan qidirish": ["Поиск по атласу и клиническому симулятору", "Search the atlas and clinical simulator"],
  "MedQR bo‘ylab qidiring": ["Поиск по MedQR", "Search MedQR"],
  "Demo kirish": ["Демовход", "Demo sign-in"],
  "Demo hisob": ["Демоаккаунт", "Demo account"],
  "Demo hisob faol": ["Демоаккаунт активен", "Demo account active"],
  "Demo hisobga kirish": ["Вход в демоаккаунт", "Sign in to the demo account"],
  "Taqdimot hisobi shu brauzer varag‘ida ochiq.": ["Демоаккаунт открыт в этой вкладке.", "The demo account is open in this browser tab."],
  "Taqdimot uchun tayyor hisobga bir tugma bilan kiring.": ["Войдите в демоаккаунт для презентации одним нажатием.", "Open the presentation account in one click."],
  "Hisobdan chiqish": ["Выйти", "Sign out"],
  "Demo hisob bilan kirish": ["Войти в демоаккаунт", "Use demo account"],
  "Yopish": ["Закрыть", "Close"],
  "Mehmon bo‘lib davom etish": ["Продолжить как гость", "Continue as guest"],
  "MedQR · Anatomiya atlasi": ["MedQR · Анатомический атлас", "MedQR · Anatomy atlas"],
  "MedQR bilan yurak va bosh miya anatomiyasini 3D modellarda o‘rganing. MedQR AI klinik simulyatorida virtual bemor bilan suhbatni mashq qiling.": ["Изучайте анатомию сердца и головного мозга на 3D-моделях MedQR. Практикуйте общение с виртуальным пациентом в клиническом симуляторе MedQR AI.", "Explore the anatomy of the heart and brain with MedQR 3D models. Practise interviewing a virtual patient in the MedQR AI clinical simulator."],
  "Atlas yuklanmoqda…": ["Загрузка атласа…", "Loading atlas…"],
  "Atlas yuklanmadi. Internet aloqasini tekshirib, sahifani qayta yuklang.": ["Не удалось загрузить атлас. Проверьте подключение к интернету и обновите страницу.", "The atlas could not be loaded. Check your internet connection and reload the page."],
  "Qayta yuklash": ["Обновить", "Reload"],
  "Ma’lumot kiritilmoqda": ["Материал готовится", "Content in preparation"],
  "Tayanch-harakat tizimi": ["Опорно-двигательная система", "Musculoskeletal system"],
  "Yurak-qon tomir tizimi": ["Сердечно-сосудистая система", "Cardiovascular system"],
  "Nafas olish tizimi": ["Дыхательная система", "Respiratory system"],
  "Siydik chiqarish tizimi": ["Мочевыделительная система", "Urinary system"],
  "Nerv sistemasi": ["Нервная система", "Nervous system"],
  "Limfa sistemasi": ["Лимфатическая система", "Lymphatic system"],
  "Anatomiya": ["Анатомия", "Anatomy"],
  "Gistologiya": ["Гистология", "Histology"],
  "Topografiya": ["Топография", "Topography"],
  "Fiziologiya": ["Физиология", "Physiology"],
  "Yurak tuzilishi": ["Строение сердца", "Heart anatomy"],
  "Arteriyalar": ["Артерии", "Arteries"],
  "Venalar": ["Вены", "Veins"],
  "Katta va kichik qon aylanish doirasi": ["Большой и малый круги кровообращения", "Systemic and pulmonary circulation"],
  "Bosh miya tuzilishi": ["Строение головного мозга", "Brain anatomy"],
  "Suyaklar, bo‘g‘imlar va mushaklar": ["Кости, суставы и мышцы", "Bones, joints and muscles"],
  "Yurak, arteriyalar va venalar": ["Сердце, артерии и вены", "Heart, arteries and veins"],
  "Nafas yo‘llari va o‘pkalar": ["Дыхательные пути и лёгкие", "Airways and lungs"],
  "Buyraklar va siydik yo‘llari": ["Почки и мочевыводящие пути", "Kidneys and urinary tract"],
  "Bosh miya, orqa miya va nervlar": ["Головной мозг, спинной мозг и нервы", "Brain, spinal cord and nerves"],
  "Limfa tomirlari, tugunlari va a’zolari": ["Лимфатические сосуды, узлы и органы", "Lymphatic vessels, nodes and organs"],
  "A’zolarning shakli va makroskopik tuzilishi.": ["Форма и макроскопическое строение органов.", "The shape and gross structure of organs."],
  "To‘qimalar va hujayralarning mikroskopik tuzilishi.": ["Микроскопическое строение тканей и клеток.", "The microscopic structure of tissues and cells."],
  "A’zolarning joylashuvi va qo‘shni tuzilmalar bilan munosabati.": ["Расположение органов и их отношения с соседними структурами.", "Where organs lie and how they relate to nearby structures."],
  "A’zolar qanday ishlashi va ularning faoliyati.": ["Функции органов и механизмы их работы.", "How organs function."],
  "Yurakning tashqi yuzalari, kameralari va yirik tomirlarini o‘rganing.": ["Изучите наружные поверхности, камеры сердца и крупные сосуды.", "Explore the surfaces, chambers and great vessels of the heart."],
  "Miya yarimsharlari, bo‘laklari, egatlari va miya ustunini o‘rganing.": ["Изучите полушария, доли, борозды и ствол головного мозга.", "Explore the cerebral hemispheres, lobes, sulci and brainstem."],
  "2 ta model": ["2 модели", "2 models"],
  "Interaktiv": ["Интерактивный", "Interactive"],
  "anatomiya atlasi": ["анатомический атлас", "anatomy atlas"],
  "Organizm tizimlarini o‘rganing. Organlarni 3D modelda aylantiring va har bir belgi orqali anatomik tuzilma bilan tanishing.": ["Изучайте системы организма. Вращайте трёхмерные модели и нажимайте на метки, чтобы узнать больше об анатомических структурах.", "Explore the systems of the body. Rotate each 3D model and select a marker to learn about an anatomical structure."],
  "Tizimlarni ko‘rish": ["К системам организма", "Browse body systems"],
  "Yurakni 3D ko‘rish": ["Сердце в 3D", "View the heart in 3D"],
  "Yurakning old yuzasi, aorta ravog‘i va chap qorincha": ["Передняя поверхность сердца, дуга аорты и левый желудочек", "Anterior surface of the heart, aortic arch and left ventricle"],
  "Aorta ravog‘i": ["Дуга аорты", "Aortic arch"],
  "Chap qorincha": ["Левый желудочек", "Left ventricle"],
  "Organizm tizimlari": ["Системы организма", "Body systems"],
  "6 ta tizim": ["6 систем", "6 systems"],
  "MedQR AI · Klinik simulyator": ["MedQR AI · Клинический симулятор", "MedQR AI · Clinical simulator"],
  "Virtual bemor bilan suhbatlashing va anamnez yig‘ish bo‘yicha fikr-mulohaza oling.": ["Проведите опрос виртуального пациента и получите обратную связь по сбору анамнеза.", "Interview a virtual patient and get feedback on your history-taking skills."],
  "Klinik mashqni boshlash": ["Начать клиническую практику", "Start clinical practice"],
  "3D model": ["3D-модель", "3D model"],
  "Sahifa topilmadi": ["Страница не найдена", "Page not found"],
  "Orqaga": ["Назад", "Back"],
  "Sahifa yo‘li": ["Путь к странице", "Breadcrumbs"],
  "Ushbu mavzu uchun material tayyorlanmoqda.": ["Материал по этой теме готовится.", "Material for this topic is being prepared."],
  "O‘rganmoqchi bo‘lgan fan bo‘limini tanlang.": ["Выберите дисциплину для изучения.", "Choose the discipline you would like to study."],
  "Fan bo‘limlari": ["Дисциплины", "Disciplines"],
  "4 ta bo‘lim": ["4 раздела", "4 sections"],
  "Anatomik mavzular": ["Темы по анатомии", "Anatomy topics"],
  "Interaktiv 3D model": ["Интерактивная 3D-модель", "Interactive 3D model"],
  "O‘zbekcha, ruscha va inglizcha": ["На узбекском, русском и английском", "Uzbek, Russian and English"],
  "3D modelni ochish": ["Открыть 3D-модель", "Open 3D model"],
  "Model manbasi": ["Источник модели", "Model attribution"],
  "MedQR modelga anatomik belgilar va uch tildagi izohlarni qo‘shgan.": ["MedQR добавил анатомические метки и описания на трёх языках.", "MedQR added anatomical markers and descriptions in three languages."],
  "Asosiy menyu orqali tizim yoki mavzuni tanlang.": ["Выберите систему или тему в главном меню.", "Select a system or topic from the main menu."],
  "3D atlas yuklanmadi. Internet aloqasini tekshirib, qayta urining.": ["Не удалось загрузить 3D-атлас. Проверьте подключение к интернету и повторите попытку.", "The 3D atlas could not be loaded. Check your connection and try again."],
  "Klinik simulyator": ["Клинический симулятор", "Clinical simulator"],
  "Virtual bemor bilan suhbat": ["Опрос виртуального пациента", "Virtual patient interview"],
  "Klinik mashq": ["Клиническая практика", "Clinical practice"],
  "Virtual bemor": ["Виртуальный пациент", "Virtual patient"],
  "Tizim": ["Система", "System"],
  "Fan": ["Дисциплина", "Discipline"],
  "Mavzu": ["Тема", "Topic"],
  "Qidiruv natijalari": ["Результаты поиска", "Search results"],
  "Natija topilmadi": ["Ничего не найдено", "No results found"],
  "Til": ["Язык", "Language"],
};

export function t(uz, lang = language) {
  const alternatives = phrases[uz];
  return alternatives && lang !== 'uz' ? alternatives[lang === 'ru' ? 0 : 1] : uz;
}

export function inAllLanguages(uz) {
  return [uz, ...(phrases[uz] || [])];
}

export function countLabel(value, kind) {
  if (language === 'uz') return value + (kind === 'markers' ? ' ta anatomik belgi' : ' ta mavzu');
  if (language === 'en') return value + (kind === 'markers' ? ' anatomical marker' : ' topic') + (value === 1 ? '' : 's');
  const form = new Intl.PluralRules('ru').select(value);
  const words = kind === 'markers'
    ? {one:'анатомическая метка', few:'анатомические метки', many:'анатомических меток'}
    : {one:'тема', few:'темы', many:'тем'};
  return value + ' ' + words[form];
}
