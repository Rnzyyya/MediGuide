// Synonym mappings for fuzzy/partial matching in intent classification
// Maps common phrases and colloquial terms to canonical symptom keywords

export const SYNONYM_MAP = {
  // Pain synonyms
  'hurts': ['pain', 'ache', 'sore', 'tender', 'discomfort'],
  'hurt': ['pain', 'ache', 'sore', 'tender'],
  'hurting': ['pain', 'ache', 'sore'],
  'painful': ['pain', 'ache', 'sore', 'tender'],
  'aching': ['pain', 'ache', 'sore'],
  'pounding': ['headache', 'pain'],
  'throbbing': ['pain', 'headache', 'migraine'],
  'sore': ['pain', 'ache'],
  'tender': ['pain'],

  // Severity synonyms
  'really bad': ['severe', 'extreme'],
  'not that bad': ['mild', 'slight'],
  'kind of': ['mild', 'moderate'],
  'super': ['severe', 'extreme'],
  'a little': ['mild', 'slight'],

  // Dizziness
  'dizzy': ['dizziness', 'vertigo'],
  'lightheaded': ['dizziness', 'vertigo'],
  'light headed': ['dizziness', 'vertigo'],

  // Nausea & vomiting
  'throwing up': ['vomiting', 'nausea'],
  'threw up': ['vomiting', 'nausea'],
  'throw up': ['vomiting', 'nausea'],
  'puking': ['vomiting', 'nausea'],
  'puked': ['vomiting'],
  'nauseous': ['nausea'],
  'queasy': ['nausea'],

  // Sleep
  "can't sleep": ['insomnia', 'trouble sleeping'],
  'cannot sleep': ['insomnia', 'trouble sleeping'],
  "can't fall asleep": ['insomnia', 'trouble sleeping'],
  'trouble sleeping': ['insomnia'],

  // Fatigue
  'tired': ['fatigue', 'malaise'],
  'exhausted': ['fatigue', 'malaise'],
  'no energy': ['fatigue', 'malaise'],
  'feel weak': ['weakness', 'fatigue', 'malaise'],
  'weak': ['weakness', 'fatigue'],

  // Burning
  'burning': ['heartburn', 'inflammation'],
  'burns': ['heartburn', 'inflammation'],

  // Breathing
  'hard to breathe': ['shortness of breath', 'difficulty breathing'],
  "can't breathe": ['difficulty breathing', 'shortness of breath'],
  'breathless': ['shortness of breath'],

  // Nasal
  'stuffy nose': ['congestion', 'runny nose'],
  'blocked nose': ['congestion'],
  'runny nose': ['congestion', 'runny nose'],
  'runny': ['runny nose', 'congestion'],
  'sneezing': ['congestion'],
  'coughing': ['cough'],

  // GI
  'tummy ache': ['stomach ache', 'abdominal pain'],
  'belly ache': ['stomach ache', 'abdominal pain'],
  'stomach hurts': ['stomach ache', 'abdominal pain'],
  'cramping': ['cramp', 'abdominal pain'],

  // Mental health
  'anxious': ['anxiety'],
  'nervous': ['anxiety'],
  'worried': ['anxiety', 'stress'],
  'depressed': ['depression'],
  'sad': ['depression'],
  'down': ['depression'],
  'stressed': ['stress'],
  'panicking': ['panic attack'],

  // Skin
  'itchy': ['itching', 'pruritus'],
  'swollen': ['swelling', 'edema'],
  'stiff': ['stiffness'],

  // Fever
  'feverish': ['fever'],
  'hot': ['fever', 'high temperature'],
  'feel hot': ['fever', 'high temperature'],
  'shivering': ['chills'],

  // Neurological
  'numb': ['numbness'],
  'tingly': ['tingling'],
  'blurry vision': ['blurred vision'],
  'seeing blurry': ['blurred vision'],
  'passed out': ['fainting', 'loss of consciousness'],
  'fainted': ['fainting', 'loss of consciousness'],
  'blacked out': ['fainting', 'loss of consciousness'],

  // Symptom shorthand
  'heart racing': ['palpitations', 'fast heartbeat'],
  'peeing a lot': ['frequent urination'],
  'pee burns': ['painful urination', 'burning urination'],

  // Body part synonyms
  'tummy': ['stomach', 'abdomen'],
  'belly': ['stomach', 'abdomen'],
  'noggin': ['head'],
  'ticker': ['heart'],

  // --- Medical Jargon Synonyms ---
  'myalgia': ['muscle pain', 'muscle ache'],
  'arthralgia': ['joint pain'],
  'cephalgia': ['headache', 'head pain'],
  'dyspnea': ['shortness of breath', 'difficulty breathing'],
  'dyspnoea': ['shortness of breath', 'difficulty breathing'],
  'dysuria': ['painful urination', 'burning urination'],
  'hematuria': ['blood in urine'],
  'hemoptysis': ['coughing blood'],
  'haemoptysis': ['coughing blood'],
  'hematemesis': ['blood in vomit', 'vomiting blood'],
  'haematemesis': ['blood in vomit', 'vomiting blood'],
  'dysphagia': ['difficulty swallowing', 'painful swallowing'],
  'odynophagia': ['painful swallowing'],
  'syncope': ['fainting', 'loss of consciousness', 'passed out'],
  'pyrexia': ['fever', 'high temperature'],
  'pruritus': ['itching', 'itchy skin'],
  'edema': ['swelling', 'swollen'],
  'oedema': ['swelling', 'swollen'],
  'epistaxis': ['nosebleed', 'bleeding from nose'],
  'tinnitus': ['ringing in ears', 'buzzing in ears'],
  'vertigo': ['dizziness', 'spinning', 'room spinning'],
  'tachycardia': ['fast heartbeat', 'heart racing', 'palpitations'],
  'bradycardia': ['slow heartbeat'],
  'arrhythmia': ['irregular heartbeat', 'skipping beats'],
  'cyanosis': ['blue lips', 'bluish skin', 'lips blue'],
  'diaphoresis': ['excessive sweating', 'cold sweat'],
  'malaise': ['feeling unwell', 'fatigue', 'weakness'],
  'anorexia': ['loss of appetite', 'not eating'],
  'polyuria': ['frequent urination', 'urinating a lot'],
  'polydipsia': ['excessive thirst', 'always thirsty'],
  'polyphagia': ['excessive hunger', 'always hungry'],
  'alopecia': ['hair loss', 'thinning hair', 'bald patches'],
  'urticaria': ['hives', 'welts', 'red bumps'],
  'erythema': ['redness', 'skin redness'],
  'petechiae': ['skin spots', 'red spots under skin'],
  'purpura': ['skin bruising', 'purple spots'],
  'ecchymosis': ['bruise', 'bruising'],
  'diplopia': ['double vision'],
  'photophobia': ['light sensitivity', 'sensitivity to light'],
  'phonophobia': ['sound sensitivity', 'noise sensitivity'],
  'anosmia': ['loss of smell', 'cannot smell'],
  'ageusia': ['loss of taste', 'cannot taste'],
  'dysgeusia': ['altered taste', 'metallic taste'],
  'paresthesia': ['tingling', 'numbness', 'pins and needles'],
  'ataxia': ['coordination problems', 'unsteady', 'off balance'],
  'aphasia': ['difficulty speaking', 'word finding', 'slurred speech'],
  'dyspepsia': ['indigestion', 'upset stomach'],
  'flatulence': ['gas', 'bloating'],
  'melena': ['black stool', 'tarry stool'],
  'hematochezia': ['blood in stool', 'rectal bleeding'],
  'ascites': ['abdominal fluid', 'abdominal swelling'],
  'jaundice': ['yellow skin', 'yellow eyes'],
  'icterus': ['yellow skin', 'yellow eyes', 'jaundice'],
  'cachexia': ['severe weight loss', 'wasting'],
  'rigors': ['chills', 'shivering', 'shaking chills'],
  'myoclonus': ['muscle jerking', 'muscle twitching'],
  'fasciculation': ['muscle twitching'],
  'ptosis': ['drooping eyelid'],
  'nystagmus': ['involuntary eye movement'],
  'stridor': ['noisy breathing', 'high pitched breathing'],
  'orthopnea': ['shortness of breath lying down'],
  'claudication': ['leg pain when walking', 'calf pain walking'],
  'lymphadenopathy': ['swollen lymph nodes', 'swollen glands'],

  // --- Additional Filipino / Tagalog Synonyms ---
  'masakit': ['pain', 'hurts', 'painful'],
  'nahihilo': ['dizzy', 'dizziness', 'vertigo'],
  'nilalagnat': ['fever', 'high temperature'],
  'sumasakit ang ulo': ['headache', 'head pain'],
  'sumasakit ang tiyan': ['stomach ache', 'abdominal pain'],
  'ubo': ['cough'],
  'sipon': ['runny nose', 'congestion', 'cold'],
  'nahihirapang huminga': ['difficulty breathing', 'shortness of breath'],
  'pananakit ng kasukasuan': ['joint pain', 'arthralgia'],
  'pananakit ng kalamnan': ['muscle pain', 'myalgia'],
  'dugo sa ihi': ['blood in urine', 'hematuria'],
  'dugo sa dumi': ['blood in stool', 'rectal bleeding'],
  'pagiging dilaw': ['jaundice', 'yellow skin'],
  'mataas ang bp': ['high blood pressure', 'hypertension'],
  'mababa ang bp': ['low blood pressure', 'hypotension'],
  'mataas ang sugar': ['high blood sugar', 'hyperglycemia'],
  'mababa ang sugar': ['low blood sugar', 'hypoglycemia'],
  'namamaga': ['swelling', 'swollen', 'edema'],
  'nangangati': ['itching', 'itchy skin', 'pruritus'],
  'hirap lumunok': ['difficulty swallowing', 'dysphagia'],
  'nanghihina': ['weakness', 'fatigue', 'malaise'],
  'paos': ['hoarse voice', 'lost voice'],
  'singaw': ['mouth sores', 'oral ulcers'],
  'kabag': ['bloating', 'gas', 'flatulence'],
  'paninigas ng dumi': ['constipation', 'hard stool'],
  'pagtatae': ['diarrhea', 'loose stool'],
  'pagsusuka': ['vomiting', 'throwing up'],
  'pamamanhid': ['numbness', 'tingling'],
  'panginginig': ['tremor', 'shaking', 'trembling'],
  'pantal': ['rash', 'skin rash'],
  'sugat': ['wound', 'cut', 'ulcer'],
  'pigsa': ['boil', 'abscess'],
  'almoranas': ['hemorrhoids', 'piles'],
  'bato sa bato': ['kidney stones', 'renal calculi'],
  'impeksyon sa pantog': ['bladder infection', 'uti'],
}

// Maps body-part + verb combos to symptom keywords
export const BODY_SYMPTOM_MAP = {
  'head': ['headache', 'migraine'],
  'stomach': ['stomach ache', 'abdominal pain', 'nausea'],
  'chest': ['chest pain', 'chest tightness', 'palpitations'],
  'throat': ['sore throat', 'difficulty swallowing'],
  'back': ['back pain', 'lower back pain', 'upper back pain'],
  'neck': ['neck pain', 'stiff neck'],
  'joint': ['joint pain', 'joint stiffness', 'swollen joint'],
  'muscle': ['muscle ache', 'muscle pain', 'muscle weakness'],
  'knee': ['knee pain', 'joint pain', 'swollen knee'],
  'hip': ['hip pain', 'joint pain'],
  'shoulder': ['shoulder pain', 'frozen shoulder'],
  'ankle': ['ankle pain', 'sprain', 'ankle swelling'],
  'wrist': ['wrist pain', 'carpal tunnel'],
  'eye': ['eye pain', 'blurred vision', 'eye redness', 'vision problems'],
  'ear': ['ear pain', 'earache', 'hearing loss', 'tinnitus'],
  'abdomen': ['abdominal pain', 'stomach ache', 'bloating'],
  'pelvis': ['pelvic pain', 'lower pelvic pain'],
  'kidney': ['kidney pain', 'flank pain', 'kidney area pain'],
  'heart': ['chest pain', 'palpitations', 'heart racing'],
  'liver': ['right upper abdomen pain', 'jaundice'],
  'lung': ['shortness of breath', 'chest tightness', 'cough'],
  'brain': ['headache', 'confusion', 'dizziness'],
  'spine': ['back pain', 'spine pain', 'stiffness'],
  'bladder': ['frequent urination', 'painful urination'],
  'prostate': ['difficulty urinating', 'weak urine stream'],
  'breast': ['breast lump', 'breast pain', 'nipple discharge'],
  'skin': ['rash', 'itching', 'redness', 'lesion'],
  'nose': ['nasal congestion', 'nosebleed', 'runny nose'],
  'tooth': ['toothache', 'tooth pain'],
  'finger': ['finger pain', 'numbness', 'tingling'],
  'toe': ['toe pain', 'numbness', 'gout'],
  'elbow': ['elbow pain', 'tennis elbow'],
  'foot': ['foot pain', 'plantar fasciitis', 'numbness'],
  'leg': ['leg pain', 'leg weakness', 'leg cramp', 'leg swelling'],
  'arm': ['arm pain', 'arm weakness', 'arm numbness'],
}

// Comprehensive Tagalog-to-English translation map for medical terms
export const TAGALOG_TRANSLATION_MAP = {
  // General symptoms
  'masakit': 'pain',
  'sumasakit': 'pain',
  'masakit po': 'pain',
  'masakit ang': 'pain in',
  'nahihilo': 'dizzy',
  'hilo': 'dizzy',
  'nahihimatay': 'fainting',
  'nilalagnat': 'fever',
  'lagnat': 'fever',
  'mainit ang katawan': 'body feels hot fever',
  'nanghihina': 'weakness fatigue',
  'mahina': 'weak',
  'pagod': 'tired fatigue',
  'pagod na pagod': 'very tired extreme fatigue',
  'walang gana': 'no appetite loss of appetite',
  'walang ganang kumain': 'no appetite loss of appetite',
  'payat na payat': 'weight loss losing weight',
  'tumataba': 'weight gain gaining weight',
  'namamaga': 'swelling swollen',
  'maga': 'swollen',
  'pamamaga': 'swelling edema',
  'pananakit': 'pain ache',
  'kirot': 'sharp pain',
  'hapdi': 'stinging burning pain',
  'ngalay': 'numbness tingling',
  'manhid': 'numbness numb',
  'pamamanhid': 'numbness tingling',
  'panginginig': 'trembling shaking tremor',
  'nanginginig': 'shaking tremor shivering',
  'pawis na pawis': 'excessive sweating',
  'pinagpapawisan': 'sweating',

  // Head and neurological
  'sumasakit ang ulo': 'headache head pain',
  'sumasakit ulo ko': 'i have a headache',
  'masakit ang ulo': 'headache head pain',
  'masakit ang ulo ko': 'i have a headache',
  'sakit ng ulo': 'headache',
  'umiikot ang paligid': 'vertigo dizziness room spinning',
  'parang umiikot': 'feels like spinning vertigo',
  'naninigas ang leeg': 'stiff neck',

  // Respiratory
  'ubo': 'cough',
  'inuubo': 'coughing',
  'sipon': 'runny nose cold congestion',
  'sinipon': 'runny nose cold',
  'bahing': 'sneezing',
  'hinahapo': 'shortness of breath breathless',
  'nahihirapang huminga': 'difficulty breathing shortness of breath',
  'hirap huminga': 'difficulty breathing',
  'hingal': 'breathless short of breath',
  'hika': 'asthma',
  'plema': 'phlegm mucus',
  'may plema': 'cough with phlegm productive cough',
  'baradong ilong': 'nasal congestion stuffy nose',

  // Gastrointestinal
  'sumasakit ang tiyan': 'stomach ache abdominal pain',
  'masakit ang tiyan': 'stomach ache abdominal pain',
  'sakit ng tiyan': 'stomach ache abdominal pain',
  'pagtatae': 'diarrhea loose stool',
  'nagtatae': 'diarrhea',
  'pagsusuka': 'vomiting',
  'nagsusuka': 'vomiting throwing up',
  'nasusuka': 'nausea feel like vomiting',
  'nahihilo at nasusuka': 'nausea dizziness',
  'kabag': 'bloating gas flatulence',
  'malakas ang kabag': 'severe bloating gas',
  'paninigas ng dumi': 'constipation',
  'hirap dumumi': 'constipation difficulty passing stool',
  'masakit ang sikmura': 'stomach pain upset stomach',
  'nag-aacidity': 'acid reflux heartburn',
  'maasim ang sikmura': 'acid reflux heartburn',

  // Cardiovascular
  'sumasakit ang dibdib': 'chest pain',
  'masakit ang dibdib': 'chest pain',
  'bumibilis ang tibok ng puso': 'heart palpitations fast heartbeat',
  'mabilis ang tibok': 'fast heartbeat palpitations',
  'parang lalabas ang puso': 'palpitations heart racing',
  'mataas ang bp': 'high blood pressure hypertension',
  'mababa ang bp': 'low blood pressure hypotension',
  'mataas ang presyon': 'high blood pressure',
  'mababa ang presyon': 'low blood pressure',

  // Musculoskeletal
  'sumasakit ang likod': 'back pain',
  'masakit ang likod': 'back pain',
  'sumasakit ang tuhod': 'knee pain',
  'masakit ang tuhod': 'knee pain',
  'pananakit ng kasukasuan': 'joint pain',
  'pananakit ng kalamnan': 'muscle pain',
  'masakit ang buto': 'bone pain',
  'masakit ang balakang': 'hip pain',
  'masakit ang balikat': 'shoulder pain',
  'pilay': 'sprain',
  'nabali': 'fracture broken bone',
  'namamagang kasukasuan': 'swollen joint',

  // Skin
  'pantal': 'rash skin rash',
  'nangangati': 'itching itchy skin',
  'kati': 'itching itch',
  'singaw': 'mouth sores oral ulcers',
  'sugat': 'wound cut ulcer',
  'pigsa': 'boil abscess',
  'tagihawat': 'acne pimples',
  'bungang araw': 'heat rash prickly heat',
  'an-an': 'skin patches fungal infection',
  'buni': 'ringworm fungal infection',
  'alipunga': 'athletes foot fungal infection',
  'kulugo': 'wart',
  'galos': 'scratch wound',
  'paso': 'burn',

  // Mental health
  'malungkot': 'sad depression',
  'malungkot na malungkot': 'very sad severe depression',
  'kinakabahan': 'anxious anxiety',
  'kabado': 'nervous anxiety',
  'natatakot': 'fearful anxious',
  'stressed': 'stress',
  'hindi makatulog': 'insomnia cannot sleep',
  'di makatulog': 'insomnia cannot sleep',
  'walang tulog': 'no sleep insomnia',

  // Urinary
  'masakit umihi': 'painful urination dysuria',
  'hapdi sa pag ihi': 'burning urination painful urination',
  'madalas umihi': 'frequent urination',
  'dugo sa ihi': 'blood in urine hematuria',
  'impeksyon sa pantog': 'bladder infection uti',
  'bato sa bato': 'kidney stones',

  // Reproductive
  'masakit ang regla': 'painful menstruation menstrual cramps',
  'regla': 'menstruation period',
  'hindi regular ang regla': 'irregular period',
  'delayed ang regla': 'missed period delayed menstruation',
  'nagbubuntis': 'pregnant pregnancy',
  'masakit ang suso': 'breast pain',
  'bukol sa suso': 'breast lump',

  // EENT
  'masakit ang mata': 'eye pain sore eyes',
  'namumula ang mata': 'red eyes eye redness conjunctivitis',
  'malabo ang mata': 'blurred vision poor vision',
  'masakit ang tainga': 'ear pain earache',
  'hindi marinig': 'hearing loss difficulty hearing',
  'tumutunog ang tainga': 'ringing in ears tinnitus',
  'masakit ang ngipin': 'toothache tooth pain',
  'masakit ang lalamunan': 'sore throat throat pain',
  'paos': 'hoarse voice lost voice',
  'namamagang tonsil': 'swollen tonsils tonsillitis',

  // Infectious
  'dengue': 'dengue fever',
  'bulutong': 'chickenpox',
  'tigdas': 'measles',
  'beke': 'mumps',
  'rabis': 'rabies',
  'tb': 'tuberculosis',
  'trangkaso': 'flu influenza',
  'natrangkaso': 'flu influenza i have flu',
  'malaria': 'malaria',
  'hepatitis': 'hepatitis',

  // Endocrine
  'diabetes': 'diabetes',
  'diyabetis': 'diabetes',
  'mataas ang sugar': 'high blood sugar hyperglycemia',
  'mababa ang sugar': 'low blood sugar hypoglycemia',
  'thyroid': 'thyroid',
  'uhaw na uhaw': 'excessive thirst polydipsia',
}

/**
 * Translate Tagalog medical input to English.
 * Matches longer phrases first to avoid partial matches.
 * Returns { translated: string, isTagalog: boolean }
 */
export const translateTagalog = (text) => {
  const lower = text.toLowerCase().trim()
  let translated = lower
  let matchCount = 0

  // Sort keys by length descending to match longer phrases first
  const sortedKeys = Object.keys(TAGALOG_TRANSLATION_MAP).sort((a, b) => b.length - a.length)

  for (const tagalog of sortedKeys) {
    if (translated.includes(tagalog)) {
      translated = translated.replace(tagalog, TAGALOG_TRANSLATION_MAP[tagalog])
      matchCount++
    }
  }

  return {
    translated: translated.trim(),
    isTagalog: matchCount > 0,
  }
}
