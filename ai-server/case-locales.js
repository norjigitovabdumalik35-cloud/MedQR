// The case IDs and the order of each case's teaching points match CLINICAL_CASES.md.
// Clinical measurements come from the original patient record.
const translations = {
  'case-cardio-01': {
    en: {
      title: 'Pressure-like chest pain', specialty: 'Cardiology',
      chiefComplaintBrief: 'Three days of pressure on the left side of the chest and shortness of breath when walking',
      trueDiagnosis: 'Acute coronary syndrome (unstable angina / risk of myocardial infarction)',
      criticalCheckpoints: [
        'Exact site and character of the pain (pressure or tightness)',
        'Onset and progression (three days, worse at rest today)',
        'Radiation to the left arm or shoulder',
        'Pain severity (7/10) and relation to activity and rest',
        'Associated warning signs (cold sweats, shortness of breath)',
        'Past history of hypertension and high cholesterol',
        'Current medications and missed doses',
        'Allergy history',
        'Family history (father had a myocardial infarction)',
        'Smoking history (20 years)'
      ]
    },
    ru: {
      title: 'Давящая боль в груди', specialty: 'Кардиология',
      chiefComplaintBrief: 'Три дня беспокоят давящая боль в левой половине грудной клетки и одышка при ходьбе',
      trueDiagnosis: 'Острый коронарный синдром (нестабильная стенокардия / риск инфаркта миокарда)',
      criticalCheckpoints: [
        'Точная локализация и характер боли (давящая, сжимающая)',
        'Начало и динамика боли (три дня, сегодня усилилась в покое)',
        'Иррадиация в левую руку или плечо',
        'Интенсивность боли (7/10) и связь с нагрузкой и отдыхом',
        'Сопутствующие тревожные признаки (холодный пот, одышка)',
        'Артериальная гипертензия и повышенный холестерин в анамнезе',
        'Принимаемые препараты и пропуски приёма',
        'Аллергологический анамнез',
        'Семейный анамнез (инфаркт у отца)',
        'Курение в течение 20 лет'
      ]
    }
  },
  'case-surg-02': {
    en: {
      title: 'Right lower abdominal pain', specialty: 'Surgery',
      chiefComplaintBrief: 'Abdominal pain, nausea and loss of appetite since yesterday',
      trueDiagnosis: 'Acute appendicitis',
      criticalCheckpoints: [
        'Pain moving from around the navel to the right iliac region (Kocher’s sign)',
        'Duration of pain (18 hours) and worsening with movement or coughing',
        'Nausea, one episode of vomiting and loss of appetite',
        'Low-grade fever (37.8 °C)',
        'Urinary symptoms and bowel habits for the differential diagnosis',
        'Identifying the penicillin allergy',
        'Assessing pain and arranging urgent surgical assessment without delay'
      ]
    },
    ru: {
      title: 'Боль справа внизу живота', specialty: 'Хирургия',
      chiefComplaintBrief: 'Со вчерашнего дня беспокоят боль в животе, тошнота и потеря аппетита',
      trueDiagnosis: 'Острый аппендицит',
      criticalCheckpoints: [
        'Перемещение боли из околопупочной области в правую подвздошную область (симптом Кохера)',
        'Длительность боли (18 часов) и усиление при движении или кашле',
        'Тошнота, однократная рвота и потеря аппетита',
        'Субфебрильная температура (37,8 °C)',
        'Вопросы о мочеиспускании и стуле для дифференциальной диагностики',
        'Выявление аллергии на пенициллин',
        'Оценка боли и своевременный срочный осмотр хирургом'
      ]
    }
  },
  'case-pulmo-03': {
    en: {
      title: 'High fever and a productive cough', specialty: 'Pulmonology',
      chiefComplaintBrief: 'Four days of high fever, cough and right-sided chest pain when breathing in',
      trueDiagnosis: 'Community-acquired right-sided pneumonia',
      criticalCheckpoints: [
        'Temperature (38.7 °C) and onset with chills',
        'Character of the cough and the colour of the sputum (yellowish, rust-coloured)',
        'Right-sided chest pain that worsens with deep breaths and coughing',
        'Shortness of breath and reduced oxygen saturation',
        'Medicines taken at home (paracetamol, no antibiotics)',
        'Allergy history and possible exposure to tuberculosis'
      ]
    },
    ru: {
      title: 'Высокая температура и кашель с мокротой', specialty: 'Пульмонология',
      chiefComplaintBrief: 'Четыре дня беспокоят высокая температура, кашель и боль справа в грудной клетке при вдохе',
      trueDiagnosis: 'Внебольничная правосторонняя пневмония',
      criticalCheckpoints: [
        'Высота температуры (38,7 °C) и начало заболевания с озноба',
        'Характер кашля и цвет мокроты (желтовато-ржавый)',
        'Боль в правой половине грудной клетки, усиливающаяся при глубоком вдохе и кашле',
        'Одышка и снижение сатурации',
        'Препараты, принятые дома (парацетамол, антибиотики не принимала)',
        'Аллергологический анамнез и возможный контакт с больными туберкулёзом'
      ]
    }
  },
  'case-gastro-04': {
    en: {
      title: 'Upper abdominal pain when the stomach is empty', specialty: 'Gastroenterology',
      chiefComplaintBrief: 'Two weeks of burning upper abdominal pain and heartburn',
      trueDiagnosis: 'NSAID-induced duodenal ulcer',
      criticalCheckpoints: [
        'Relation to meals (pain on an empty stomach and at night, relief after eating)',
        'Heartburn and sour belching',
        'History of NSAID use (diclofenac)',
        'Asking about signs of bleeding (black stools, vomiting blood) and unexplained weight loss',
        'Eating habits, smoking and family history',
        'Discussing the risks of taking baking soda'
      ]
    },
    ru: {
      title: 'Боль в верхней части живота натощак', specialty: 'Гастроэнтерология',
      chiefComplaintBrief: 'Две недели беспокоят жгучая боль в верхней части живота и изжога',
      trueDiagnosis: 'Язва двенадцатиперстной кишки, вызванная приёмом НПВП',
      criticalCheckpoints: [
        'Связь с приёмом пищи (боль натощак и ночью, облегчение после еды)',
        'Изжога и кислая отрыжка',
        'Приём НПВП (диклофенака) в анамнезе',
        'Уточнение признаков кровотечения (чёрный стул, рвота кровью) и необъяснимой потери веса',
        'Режим питания, курение и семейный анамнез',
        'Обсуждение рисков приёма пищевой соды'
      ]
    }
  },
  'case-neuro-05': {
    en: {
      title: 'Severe one-sided headache', specialty: 'Neurology',
      chiefComplaintBrief: 'Severe throbbing pain on the right side of the head and sensitivity to light since this morning',
      trueDiagnosis: 'Migraine with aura',
      criticalCheckpoints: [
        'One-sided, throbbing headache',
        'Visual aura (zigzag lines 20 minutes before the pain)',
        'Sensitivity to light and sound, and nausea',
        'Checking for neurological warning signs (fever, neck stiffness, paralysis, speech disturbance, sudden thunderclap headache)',
        'Frequency of attacks and triggers (sleep loss, stress)',
        'Family history (similar attacks in the mother)'
      ]
    },
    ru: {
      title: 'Сильная односторонняя головная боль', specialty: 'Неврология',
      chiefComplaintBrief: 'С утра беспокоят сильная пульсирующая боль в правой половине головы и светобоязнь',
      trueDiagnosis: 'Мигрень с аурой',
      criticalCheckpoints: [
        'Односторонний и пульсирующий характер головной боли',
        'Зрительная аура (зигзагообразные линии за 20 минут до начала боли)',
        'Светобоязнь, непереносимость звуков и тошнота',
        'Проверка тревожных неврологических признаков (лихорадка, ригидность затылочных мышц, паралич, нарушение речи, внезапная громоподобная головная боль)',
        'Частота приступов и провоцирующие факторы (недосыпание, стресс)',
        'Семейный анамнез (похожие приступы у матери)'
      ]
    }
  },
  'case-pedia-06': {
    en: {
      title: 'Cough, wheezing and difficulty breathing in a child', specialty: 'Paediatrics',
      chiefComplaintBrief: 'Three days of dry coughing spells and wheezing on exhalation',
      trueDiagnosis: 'Acute obstructive bronchitis',
      criticalCheckpoints: [
        'Onset with symptoms of a viral respiratory infection followed by wheezing',
        'Wheezing on exhalation, worse at night',
        'Checking for urgent warning signs (ability to drink, cyanosis, respiratory rate)',
        'Previous episodes and history of atopy (atopic dermatitis, allergy)',
        'Family history (asthma in a paternal uncle)',
        'Vaccination history and possible exposure to infection at nursery'
      ]
    },
    ru: {
      title: 'Кашель со свистящим дыханием и одышка у ребёнка', specialty: 'Педиатрия',
      chiefComplaintBrief: 'Три дня беспокоят приступы сухого кашля и свистящие хрипы на выдохе',
      trueDiagnosis: 'Острый обструктивный бронхит',
      criticalCheckpoints: [
        'Начало с симптомов ОРВИ и последующее появление свистящего дыхания',
        'Свистящие хрипы на выдохе, усиливающиеся ночью',
        'Проверка тревожных признаков у ребёнка (способность пить, цианоз, частота дыхания)',
        'Подобные эпизоды в прошлом и атопический анамнез (диатез, аллергия)',
        'Семейный анамнез (астма у дяди по отцовской линии)',
        'Прививочный анамнез и возможные контакты с заболевшими в детском саду'
      ]
    }
  }
};

const labels = {
  en: {
    'O‘rta': 'Intermediate', Oson: 'Easy', Qiyin: 'Advanced',
    Erkak: 'Male', Ayol: 'Female', 'O‘g‘il bola (onasi javob beradi)': 'Boy (mother speaking)',
    'Qon bosimi': 'Blood pressure', 'Nafas soni': 'Respiratory rate', Puls: 'Pulse',
    Harorat: 'Temperature', 'mm sim. ust.': 'mmHg'
  },
  ru: {
    'O‘rta': 'Средний', Oson: 'Лёгкий', Qiyin: 'Сложный',
    Erkak: 'Мужчина', Ayol: 'Женщина', 'O‘g‘il bola (onasi javob beradi)': 'Мальчик (отвечает мама)',
    'Qon bosimi': 'АД', 'Nafas soni': 'Частота дыхания', Puls: 'Пульс',
    Harorat: 'Температура', 'mm sim. ust.': 'мм рт. ст.'
  }
};

export function localizedCase(original, language = 'uz') {
  const translated = translations[original.id]?.[language];
  if (!translated) return original;
  const vocabulary = labels[language];
  let vitals = original.vitalsSummary.replace(/Qon bosimi|Nafas soni|Puls|Harorat|mm sim\. ust\./g, label => vocabulary[label]);
  if (language === 'ru') vitals = vitals.replaceAll('/min', '/мин').replace(/(\d)\.(\d)/g, '$1,$2');
  return { ...original, ...translated, difficulty: vocabulary[original.difficulty], gender: vocabulary[original.gender], vitalsSummary: vitals };
}
