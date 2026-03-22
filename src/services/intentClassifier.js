// Intent classifier using weighted keyword matching with synonym expansion
// Input: natural text
// Output: { intent, confidence, extractedSymptoms, severity, duration, isTagalog, isMentalHealthCrisis }

import { SYNONYM_MAP, BODY_SYMPTOM_MAP } from './synonymMap'

// --- FULL SYMPTOM CATEGORY DATABASE ---
export const SYMPTOM_CATEGORIES = {

  respiratory: {
    label: 'Respiratory',
    doctorType: 'Pulmonologist or General Practitioner',
    bodyParts: ['lungs', 'throat', 'nose', 'airways', 'bronchi',
      'trachea', 'diaphragm', 'sinuses'],
    seedKeywords: {
      primary: [
        'cough', 'dry cough', 'wet cough', 'persistent cough',
        'coughing', 'shortness of breath', 'breathless',
        'difficulty breathing', 'hard to breathe', 'wheezing',
        'chest tightness', 'chest congestion', 'phlegm', 'mucus',
        'runny nose', 'stuffy nose', 'blocked nose', 'congestion',
        'sore throat', 'scratchy throat', 'hoarse voice', 'lost voice',
        'sneezing', 'postnasal drip', 'throat clearing',
        'rapid breathing', 'shallow breathing', 'gasping',
        'coughing at night', 'morning cough', 'productive cough',
      ],
      secondary: [
        'asthma', 'bronchitis', 'pneumonia', 'sinusitis', 'rhinitis',
        'tuberculosis', 'tb', 'covid', 'influenza', 'flu', 'cold',
        'copd', 'emphysema', 'pleurisy', 'pulmonary embolism',
        'lung infection', 'upper respiratory', 'lower respiratory',
        'whooping cough', 'pertussis', 'croup', 'bronchiolitis',
        'lung cancer', 'mesothelioma', 'pulmonary fibrosis',
        'sleep apnea', 'respiratory infection',
      ],
    },
    conversationalPhrases: [
      'my nose wont stop running', 'i keep sneezing',
      'my throat feels scratchy', 'i sound hoarse', 'my voice is gone',
      'i cant stop coughing', 'my chest feels heavy',
      'i cant catch my breath', 'i feel like im suffocating',
      'my breathing feels weird', 'there is mucus in my throat',
      'my nose is blocked', 'i have post nasal drip',
      'my lungs feel tight', 'i wheeze when i breathe',
      'i feel like something is stuck in my throat',
      'my throat is killing me', 'i woke up with a cold',
      'i think i have the flu', 'i feel feverish and have a cough',
    ],
    conditions: [
      'Common Cold', 'Influenza (Flu)', 'COVID-19', 'Asthma',
      'Bronchitis (Acute)', 'Bronchitis (Chronic)', 'Pneumonia',
      'Sinusitis', 'Allergic Rhinitis', 'COPD', 'Emphysema',
      'Tuberculosis (TB)', 'Pulmonary Embolism', 'Pleurisy',
      'Whooping Cough (Pertussis)', 'Croup', 'Bronchiolitis',
      'Lung Cancer', 'Pulmonary Fibrosis', 'Sleep Apnea',
      'Laryngitis', 'Pharyngitis', 'Tonsillitis', 'Epiglottitis',
    ],
    selfCare: [
      'Rest and drink at least 8-10 glasses of water daily',
      'Use steam inhalation for 10 minutes to relieve congestion',
      'Gargle with warm salt water for sore throat',
      'Use a humidifier to add moisture to the air',
      'Elevate your head with an extra pillow while sleeping',
      'Avoid smoking and secondhand smoke',
      'Take honey and lemon in warm water to soothe irritation',
      'Avoid cold drinks and ice cream',
      'Wear a mask in dusty or polluted environments',
      'Do breathing exercises to strengthen your lungs',
    ],
    urgencyRules: {
      EMERGENCY: ['cannot breathe', 'not breathing', 'lips blue',
        'fingertips blue', 'coughing blood', 'choking'],
      HIGH: ['difficulty breathing at rest', 'breathless while talking',
        'severe wheezing', 'rapid breathing in child'],
      MEDIUM: ['persistent cough more than 3 weeks', 'fever with cough',
        'coughing with chest pain', 'night sweats with cough'],
      LOW: ['mild cough', 'runny nose', 'sore throat', 'sneezing',
        'congestion', 'common cold symptoms'],
    },
  },

  cardiovascular: {
    label: 'Cardiovascular (Heart & Blood Vessels)',
    doctorType: 'Cardiologist or General Practitioner',
    bodyParts: ['heart', 'arteries', 'veins', 'blood vessels',
      'aorta', 'coronary arteries', 'valves', 'pericardium'],
    seedKeywords: {
      primary: [
        'chest pain', 'chest tightness', 'chest pressure', 'chest heaviness',
        'heart pain', 'heart racing', 'palpitations', 'heart pounding',
        'irregular heartbeat', 'skipping beats', 'fast heartbeat',
        'slow heartbeat', 'shortness of breath on exertion',
        'shortness of breath lying down', 'ankle swelling', 'leg swelling',
        'foot swelling', 'fatigue on exertion', 'extreme tiredness',
        'dizziness on standing', 'fainting', 'syncope',
        'pain radiating to arm', 'left arm pain', 'jaw pain',
        'upper back pain', 'shoulder pain with chest',
        'cold sweats', 'clammy skin', 'pale skin', 'bluish lips',
        'high blood pressure', 'low blood pressure', 'hypertension',
      ],
      secondary: [
        'heart attack', 'myocardial infarction', 'angina', 'arrhythmia',
        'atrial fibrillation', 'afib', 'heart failure', 'cardiac arrest',
        'hypertension', 'hypotension', 'atherosclerosis', 'arteriosclerosis',
        'coronary artery disease', 'peripheral artery disease',
        'deep vein thrombosis', 'dvt', 'pulmonary embolism',
        'aortic aneurysm', 'endocarditis', 'pericarditis', 'myocarditis',
        'valve disease', 'mitral valve', 'aortic stenosis',
        'heart murmur', 'cardiomyopathy', 'stroke', 'tia',
        'anemia', 'blood clot', 'varicose veins', 'raynaud',
      ],
    },
    conversationalPhrases: [
      'my heart is beating really fast', 'i can feel my heart pounding',
      'my heart skips a beat', 'i feel like my heart is fluttering',
      'my chest feels tight', 'there is pressure on my chest',
      'my left arm feels heavy', 'i feel like i am having a heart attack',
      'my blood pressure is high', 'i feel dizzy when i stand up',
      'my ankles are swollen', 'my feet are swollen',
      'i get tired easily', 'i cannot climb stairs without getting tired',
      'i feel like i am going to pass out', 'my heart races for no reason',
      'i have hypertension', 'my bp is high', 'i feel cold and sweaty',
    ],
    conditions: [
      'Hypertension (High Blood Pressure)', 'Hypotension',
      'Heart Attack (Myocardial Infarction)', 'Angina Pectoris',
      'Atrial Fibrillation', 'Heart Failure (Congestive)',
      'Coronary Artery Disease', 'Peripheral Artery Disease',
      'Deep Vein Thrombosis (DVT)', 'Pulmonary Embolism',
      'Aortic Aneurysm', 'Endocarditis', 'Pericarditis',
      'Myocarditis', 'Cardiomyopathy', 'Heart Valve Disease',
      'Anemia', 'Varicose Veins', "Raynaud's Disease",
      'Atherosclerosis', 'Arrhythmia', 'Cardiac Arrest',
    ],
    selfCare: [
      'Rest immediately and avoid any physical exertion',
      'Monitor blood pressure at home if you have a BP monitor',
      'Follow a low sodium low fat heart healthy diet',
      'Avoid caffeine alcohol and smoking',
      'Take all prescribed heart medications consistently',
      'Do light walking as recommended by your doctor',
      'Manage stress through relaxation techniques',
      'Maintain a healthy weight',
      'Monitor for changes in swelling or breathing',
      'Keep a symptom diary to share with your cardiologist',
    ],
    urgencyRules: {
      EMERGENCY: ['chest pain', 'heart attack', 'cardiac arrest',
        'cannot breathe with chest pain', 'left arm pain',
        'jaw pain with chest', 'cold sweat with chest pain'],
      HIGH: ['new palpitations', 'heart racing above 150',
        'fainting with heart symptoms', 'severe shortness of breath',
        'sudden severe leg pain and swelling'],
      MEDIUM: ['mild palpitations', 'occasional dizziness',
        'mild ankle swelling', 'fatigue on exertion',
        'newly diagnosed high blood pressure'],
      LOW: ['mild fatigue', 'occasional skipped beats',
        'mild swelling', 'mild blood pressure elevation'],
    },
  },

  neurological: {
    label: 'Neurological (Brain & Nerves)',
    doctorType: 'Neurologist or General Practitioner',
    bodyParts: ['brain', 'spinal cord', 'nerves', 'cerebellum',
      'brainstem', 'cerebral cortex', 'peripheral nerves',
      'cranial nerves', 'meninges'],
    seedKeywords: {
      primary: [
        'headache', 'head pain', 'head hurts', 'migraine',
        'throbbing head', 'tension headache', 'cluster headache',
        'dizziness', 'dizzy', 'vertigo', 'lightheaded', 'spinning',
        'room spinning', 'off balance', 'unsteady', 'coordination problems',
        'numbness', 'tingling', 'pins and needles', 'burning sensation',
        'nerve pain', 'shooting pain', 'electric shock pain',
        'tremor', 'shaking', 'trembling', 'twitching', 'muscle spasm',
        'seizure', 'convulsion', 'fits', 'epileptic episode',
        'fainting', 'blacked out', 'passed out', 'loss of consciousness',
        'memory loss', 'forgetfulness', 'confusion', 'disoriented',
        'difficulty concentrating', 'brain fog', 'cognitive decline',
        'blurred vision', 'double vision', 'vision changes',
        'slurred speech', 'difficulty speaking', 'word finding',
        'drooping face', 'facial weakness', 'drooping eyelid',
        'weakness one side', 'arm weakness', 'leg weakness',
        'paralysis', 'cannot move', 'stiff neck', 'neck rigidity',
      ],
      secondary: [
        'stroke', 'tia', 'mini stroke', 'epilepsy', 'parkinson',
        'alzheimer', 'dementia', 'multiple sclerosis', 'ms',
        'meningitis', 'encephalitis', 'brain tumor', 'glioma',
        'concussion', 'traumatic brain injury', 'tbi',
        'neuropathy', 'peripheral neuropathy', 'diabetic neuropathy',
        'carpal tunnel', 'sciatica', "bell's palsy", 'trigeminal neuralgia',
        'guillain barre', 'myasthenia gravis', 'huntington',
        'cerebral palsy', 'hydrocephalus', 'brain aneurysm',
        'subarachnoid hemorrhage', 'subdural hematoma', 'migraine aura',
      ],
    },
    conversationalPhrases: [
      'my head is pounding', 'i have a splitting headache',
      'my head feels like its going to explode', 'the room is spinning',
      'i feel like i might faint', 'i keep forgetting things',
      'my mind feels foggy', 'i cannot focus', 'i have brain fog',
      'my hands feel numb', 'my feet are asleep',
      'i feel pins and needles', 'my face feels numb',
      'i am having a seizure', 'i blacked out earlier',
      'i feel confused', 'i cannot think straight',
      'my vision is blurry', 'i see double', 'lights bother my eyes',
      'i have a migraine', 'my neck is stiff',
      'i have a tension headache', 'my head aches when i move',
    ],
    conditions: [
      'Tension Headache', 'Migraine', 'Cluster Headache',
      'Vertigo (BPPV)', 'Stroke', 'TIA (Mini Stroke)',
      'Epilepsy', 'Concussion', 'Meningitis', 'Encephalitis',
      "Parkinson's Disease", "Alzheimer's Disease", 'Dementia',
      'Multiple Sclerosis', 'Peripheral Neuropathy', "Bell's Palsy",
      'Trigeminal Neuralgia', 'Guillain-Barr\u00e9 Syndrome',
      'Brain Tumor', 'Brain Aneurysm', 'Subarachnoid Hemorrhage',
      'Carpal Tunnel Syndrome', 'Sciatica', 'Myasthenia Gravis',
      'Hydrocephalus', 'Normal Pressure Hydrocephalus',
    ],
    selfCare: [
      'Rest in a quiet dark room for headaches and migraines',
      'Apply cold or warm compress to your head or neck',
      'Stay well hydrated as dehydration causes headaches',
      'Avoid bright screens and loud noises during headaches',
      'Practice stress management and relaxation techniques',
      'Maintain a consistent sleep schedule',
      'Avoid known migraine triggers like certain foods or stress',
      'Do gentle neck stretches for tension headaches',
      'Keep a headache diary noting triggers and patterns',
      'Avoid alcohol caffeine and processed foods',
    ],
    urgencyRules: {
      EMERGENCY: ['stroke', 'seizure', 'face drooping', 'unconscious',
        'sudden severe headache worst ever', 'sudden vision loss',
        'sudden arm or leg weakness', 'slurred speech suddenly',
        'stiff neck with fever and headache', 'convulsion',
        'brain aneurysm', 'subarachnoid hemorrhage'],
      HIGH: ['new onset seizure', 'sudden confusion', 'sudden numbness',
        'sudden coordination loss', 'first ever severe headache',
        'head injury with confusion', 'progressive weakness'],
      MEDIUM: ['frequent headaches', 'persistent dizziness',
        'tingling lasting days', 'memory concerns',
        'recurring vertigo', 'tremor affecting daily life'],
      LOW: ['occasional mild headache', 'mild dizziness',
        'occasional tingling', 'mild forgetfulness'],
    },
  },

  gastrointestinal: {
    label: 'Gastrointestinal (Digestive System)',
    doctorType: 'Gastroenterologist or General Practitioner',
    bodyParts: ['stomach', 'intestines', 'colon', 'rectum', 'esophagus',
      'liver', 'gallbladder', 'pancreas', 'small intestine',
      'large intestine', 'appendix', 'bowel'],
    seedKeywords: {
      primary: [
        'stomach ache', 'stomach pain', 'abdominal pain', 'belly pain',
        'tummy ache', 'stomach cramps', 'cramping', 'bloating',
        'gas', 'flatulence', 'burping', 'belching',
        'nausea', 'feeling sick', 'queasy', 'nauseous',
        'vomiting', 'throwing up', 'puking', 'retching',
        'diarrhea', 'loose stool', 'watery stool', 'frequent bowel',
        'constipation', 'cannot poop', 'hard stool', 'no bowel movement',
        'heartburn', 'acid reflux', 'indigestion', 'upset stomach',
        'loss of appetite', 'no appetite', 'not hungry',
        'blood in stool', 'black stool', 'tarry stool', 'rectal bleeding',
        'difficulty swallowing', 'painful swallowing', 'food stuck',
        'jaundice', 'yellow skin', 'yellow eyes',
        'right upper abdomen pain', 'right lower abdomen pain',
        'left lower abdomen pain', 'pain after eating',
        'pain before eating', 'pain relieved by eating',
      ],
      secondary: [
        'gastritis', 'ulcer', 'peptic ulcer', 'gerd', 'acid reflux',
        'ibs', 'irritable bowel', 'ibd', 'crohn', 'colitis',
        'ulcerative colitis', 'appendicitis', 'diverticulitis',
        'gallstone', 'gallbladder', 'pancreatitis', 'hepatitis',
        'liver disease', 'cirrhosis', 'fatty liver', 'nash',
        'celiac', 'gluten intolerance', 'lactose intolerance',
        'food poisoning', 'gastroenteritis', 'stomach flu',
        'hernia', 'hemorrhoids', 'piles', 'anal fissure',
        'colon cancer', 'colorectal cancer', 'bowel cancer',
        'esophageal cancer', 'stomach cancer', 'liver cancer',
        'pancreatic cancer', 'cholecystitis',
      ],
    },
    conversationalPhrases: [
      'my stomach feels weird', 'my tummy hurts',
      'i feel like throwing up', 'i keep running to the bathroom',
      'my stomach wont stop gurgling', 'i have an upset stomach',
      'i feel bloated', 'i cant keep food down',
      'everything i eat makes me sick', 'i have been vomiting all day',
      'i have loose bowel movement', 'my poop is watery',
      'i havent pooped in days', 'i have lbm',
      'i feel nauseous after eating', 'my stomach is making noises',
      'i have pasma', 'my abdomen feels hard',
      'i have acid', 'my stomach is burning',
      'i feel full after eating small amount', 'i have difficulty digesting',
    ],
    conditions: [
      'Gastritis', 'Peptic Ulcer Disease', 'GERD (Acid Reflux)',
      'Irritable Bowel Syndrome (IBS)', 'Inflammatory Bowel Disease',
      "Crohn's Disease", 'Ulcerative Colitis', 'Appendicitis',
      'Gallstones (Cholelithiasis)', 'Cholecystitis',
      'Pancreatitis (Acute)', 'Pancreatitis (Chronic)',
      'Hepatitis A/B/C', 'Liver Cirrhosis', 'Fatty Liver Disease',
      'Celiac Disease', 'Lactose Intolerance', 'Food Poisoning',
      'Gastroenteritis', 'Diverticulitis', 'Hemorrhoids',
      'Anal Fissure', 'Hernia', 'Colorectal Cancer',
      'Esophageal Varices', 'Intestinal Obstruction',
    ],
    selfCare: [
      'Eat small frequent meals instead of large portions',
      'Follow a bland diet: rice, bananas, toast, boiled chicken',
      'Stay hydrated especially with diarrhea or vomiting',
      'Avoid spicy fatty fried and acidic foods',
      'Avoid alcohol caffeine and carbonated drinks',
      'Do not lie down immediately after eating',
      'Chew food slowly and thoroughly',
      'Keep a food diary to identify trigger foods',
      'Try probiotics like yogurt to restore gut bacteria',
      'Apply warm compress to abdomen for cramping relief',
    ],
    urgencyRules: {
      EMERGENCY: ['vomiting blood', 'blood in vomit', 'black tarry stool',
        'severe sudden abdominal pain', 'rigid hard abdomen',
        'signs of appendicitis', 'cannot keep anything down 24h'],
      HIGH: ['blood in stool', 'severe abdominal pain',
        'persistent vomiting', 'signs of jaundice',
        'sudden severe right lower abdominal pain'],
      MEDIUM: ['persistent nausea', 'recurring stomach pain',
        'alternating diarrhea and constipation',
        'unexplained weight loss with GI symptoms'],
      LOW: ['mild bloating', 'occasional heartburn', 'mild indigestion',
        'mild nausea', 'occasional constipation'],
    },
  },

  musculoskeletal: {
    label: 'Musculoskeletal (Bones, Joints & Muscles)',
    doctorType: 'Orthopedic Doctor, Rheumatologist, or General Practitioner',
    bodyParts: ['bones', 'joints', 'muscles', 'tendons', 'ligaments',
      'cartilage', 'spine', 'vertebrae', 'discs', 'bursa',
      'shoulders', 'knees', 'hips', 'ankles', 'wrists',
      'elbows', 'fingers', 'toes'],
    seedKeywords: {
      primary: [
        'back pain', 'lower back pain', 'upper back pain', 'mid back pain',
        'spine pain', 'joint pain', 'knee pain', 'hip pain',
        'shoulder pain', 'neck pain', 'wrist pain', 'ankle pain',
        'elbow pain', 'finger pain', 'toe pain', 'foot pain',
        'muscle pain', 'muscle ache', 'muscle soreness', 'myalgia',
        'muscle weakness', 'muscle stiffness', 'morning stiffness',
        'joint stiffness', 'stiff joints', 'swollen joint',
        'swollen knee', 'swollen ankle', 'joint swelling',
        'joint redness', 'warm joint', 'tender joint',
        'cramp', 'muscle cramp', 'leg cramp', 'charlie horse',
        'sprain', 'strain', 'pulled muscle', 'torn muscle',
        'fracture', 'broken bone', 'stress fracture',
        'difficulty walking', 'limping', 'cannot walk',
        'cannot lift arm', 'limited range of motion',
        'clicking joint', 'popping joint', 'grinding joint',
        'shooting pain down leg', 'shooting pain down arm',
        'pain worse in morning', 'pain worse at night',
        'pain after exercise', 'pain with movement',
      ],
      secondary: [
        'arthritis', 'rheumatoid arthritis', 'osteoarthritis',
        'gout', 'pseudogout', 'lupus', 'fibromyalgia',
        'osteoporosis', 'osteopenia', 'sciatica', 'herniated disc',
        'slipped disc', 'bulging disc', 'spinal stenosis',
        'spondylosis', 'spondylitis', 'ankylosing spondylitis',
        'scoliosis', 'kyphosis', 'lordosis', 'sacroiliac',
        'tendinitis', 'tendinopathy', 'bursitis', 'rotator cuff',
        'frozen shoulder', 'adhesive capsulitis', 'tennis elbow',
        'golfer elbow', 'carpal tunnel', 'trigger finger',
        'plantar fasciitis', 'achilles tendinitis', 'shin splints',
        'stress fracture', 'avascular necrosis', 'osteomyelitis',
        'bone cancer', 'sarcoma', 'myositis', 'rhabdomyolysis',
      ],
    },
    conversationalPhrases: [
      'my back is killing me', 'i cannot stand up straight',
      'my knees hurt when i walk', 'my joints are swollen',
      'i woke up stiff', 'i cannot move my neck',
      'my shoulder is locked', 'i pulled a muscle',
      'i twisted my ankle', 'my bones ache',
      'i feel weak in my legs', 'my arms feel heavy',
      'i have pain when i move', 'my spine hurts',
      'i have sciatica', 'my lower back is spasming',
      'i cannot lift anything', 'my fingers are stiff in the morning',
      'my hips hurt when i walk', 'i have arthritis pain',
      'my muscles are sore',
    ],
    conditions: [
      'Osteoarthritis', 'Rheumatoid Arthritis', 'Gout',
      'Fibromyalgia', 'Osteoporosis', 'Sciatica',
      'Herniated Disc', 'Spinal Stenosis', 'Ankylosing Spondylitis',
      'Rotator Cuff Injury', 'Frozen Shoulder', 'Tennis Elbow',
      'Carpal Tunnel Syndrome', 'Plantar Fasciitis',
      'Tendinitis', 'Bursitis', 'Muscle Strain', 'Ligament Sprain',
      'Stress Fracture', 'Osteomyelitis', 'Lupus (MSK symptoms)',
      'Scoliosis', 'Kyphosis', 'Sacroiliac Joint Dysfunction',
    ],
    selfCare: [
      'Apply ice for first 48 hours then switch to heat',
      'Rest the affected area and avoid aggravating activities',
      'Elevate swollen limbs above heart level',
      'Use compression bandage for sprains and strains',
      'Do gentle range of motion exercises daily',
      'Maintain good posture especially when sitting',
      'Use ergonomic furniture and proper lifting technique',
      'Warm up before and cool down after exercise',
      'Maintain healthy weight to reduce joint stress',
      'Sleep on a supportive mattress for back pain',
    ],
    urgencyRules: {
      EMERGENCY: ['bone visibly deformed', 'open fracture',
        'cannot move limb after injury', 'severe swelling after trauma',
        'numbness after back injury', 'loss of bladder control',
        'loss of bowel control with back pain'],
      HIGH: ['sudden severe joint pain', 'joint locked cannot move',
        'severe swelling and bruising after injury',
        'cannot bear weight on leg'],
      MEDIUM: ['persistent joint pain more than 2 weeks',
        'recurring muscle cramps', 'morning stiffness lasting hours',
        'joint pain with fever', 'multiple joint swelling'],
      LOW: ['mild muscle soreness after exercise',
        'occasional back pain', 'mild joint stiffness',
        'minor sprain or strain'],
    },
  },

  dermatological: {
    label: 'Dermatological (Skin, Hair & Nails)',
    doctorType: 'Dermatologist or General Practitioner',
    bodyParts: ['skin', 'epidermis', 'dermis', 'hair', 'nails',
      'scalp', 'sweat glands', 'sebaceous glands'],
    seedKeywords: {
      primary: [
        'rash', 'skin rash', 'body rash', 'facial rash',
        'itching', 'itchy skin', 'itchy all over', 'pruritus',
        'hives', 'urticaria', 'welts', 'red bumps',
        'redness', 'skin redness', 'erythema', 'flushing',
        'blisters', 'fluid filled bumps', 'vesicles', 'bullae',
        'dry skin', 'flaky skin', 'scaly skin', 'peeling skin',
        'cracked skin', 'chapped skin',
        'acne', 'pimples', 'blackheads', 'whiteheads', 'cysts',
        'boil', 'abscess', 'carbuncle', 'skin infection',
        'wound', 'cut', 'laceration', 'abrasion', 'ulcer',
        'bruise', 'contusion', 'hematoma',
        'swelling under skin', 'lump under skin', 'cyst',
        'mole', 'changing mole', 'new mole', 'dark spot',
        'wart', 'skin growth', 'skin tag',
        'jaundice', 'yellow skin', 'orange skin',
        'pale skin', 'loss of skin color', 'white patches',
        'dark patches', 'hyperpigmentation', 'melasma',
        'hair loss', 'thinning hair', 'bald patches', 'alopecia',
        'nail changes', 'yellow nails', 'brittle nails',
        'nail fungus', 'ingrown nail',
      ],
      secondary: [
        'eczema', 'atopic dermatitis', 'psoriasis', 'seborrheic dermatitis',
        'contact dermatitis', 'allergic dermatitis', 'urticaria',
        'cellulitis', 'erysipelas', 'impetigo', 'folliculitis',
        'ringworm', 'tinea', 'fungal infection', 'candidiasis',
        'scabies', 'lice', 'pediculosis', 'chickenpox', 'varicella',
        'shingles', 'herpes zoster', 'cold sore', 'herpes simplex',
        'molluscum', 'warts', 'hpv skin', 'kaposi',
        'melanoma', 'basal cell carcinoma', 'squamous cell carcinoma',
        'rosacea', 'vitiligo', 'melasma', 'pityriasis',
        'pemphigus', 'bullous pemphigoid', 'scleroderma',
        'lupus skin', 'dermatomyositis', 'erythema multiforme',
        'stevens johnson syndrome',
      ],
    },
    conversationalPhrases: [
      'i have a rash all over', 'my skin is so itchy',
      'i cannot stop scratching', 'i broke out in hives',
      'my skin is peeling', 'i have red patches on my skin',
      'my face is breaking out', 'i have a pimple that wont go away',
      'there is a lump under my skin', 'my wound is infected',
      'my cut is not healing', 'i have a rash after taking medicine',
      'my skin is very dry and cracking', 'i have white patches on my skin',
      'my mole is changing color', 'i have bumps all over',
      'my skin is yellow', 'i am losing my hair',
      'my nails are turning yellow', 'i have fungal infection on my skin',
    ],
    conditions: [
      'Eczema (Atopic Dermatitis)', 'Psoriasis', 'Acne Vulgaris',
      'Seborrheic Dermatitis', 'Contact Dermatitis',
      'Urticaria (Hives)', 'Cellulitis', 'Impetigo',
      'Ringworm (Tinea Corporis)', "Athlete's Foot (Tinea Pedis)",
      'Nail Fungus (Onychomycosis)', 'Scabies', 'Chickenpox',
      'Shingles (Herpes Zoster)', 'Rosacea', 'Vitiligo',
      'Melasma', 'Alopecia Areata', 'Androgenic Alopecia',
      'Melanoma', 'Basal Cell Carcinoma', 'Squamous Cell Carcinoma',
      'Stevens-Johnson Syndrome', 'Pemphigus', 'Scleroderma',
      'Folliculitis', 'Boils (Furuncles)', 'Pityriasis Rosea',
    ],
    selfCare: [
      'Keep skin clean and moisturized with fragrance free products',
      'Avoid scratching even if itchy to prevent infection',
      'Use gentle unscented soap and lukewarm water',
      'Apply cool compress to relieve itching and inflammation',
      'Wear loose breathable cotton clothing',
      'Avoid known allergens and irritants',
      'Use sunscreen SPF 30 or higher daily',
      'Keep nails short to avoid scratching skin',
      'Change bedsheets and clothing frequently',
      'Stay hydrated to maintain skin moisture',
    ],
    urgencyRules: {
      EMERGENCY: ['rash spreading rapidly with difficulty breathing',
        'throat swelling with rash', 'anaphylaxis with rash',
        'rash after medication whole body',
        'stevens johnson syndrome symptoms',
        'infected wound with red streaks spreading'],
      HIGH: ['rapidly spreading rash', 'rash with high fever',
        'suspected skin cancer changing mole',
        'severe allergic skin reaction',
        'cellulitis spreading up limb'],
      MEDIUM: ['persistent unexplained rash', 'infected skin wound',
        'recurring hives', 'hair loss in patches',
        'changing mole or new dark lesion'],
      LOW: ['mild dry skin', 'minor acne', 'small insect bite',
        'mild sunburn', 'minor cut or bruise'],
    },
  },

  mental_health: {
    label: 'Mental Health & Psychiatry',
    doctorType: 'Psychiatrist, Psychologist, or Mental Health Professional',
    bodyParts: ['brain', 'mind', 'nervous system', 'limbic system',
      'prefrontal cortex', 'amygdala'],
    seedKeywords: {
      primary: [
        'anxiety', 'anxious', 'nervous', 'worried', 'panic',
        'panic attack', 'heart racing with fear', 'shortness of breath with anxiety',
        'depression', 'depressed', 'sad', 'hopeless', 'worthless',
        'empty', 'numb', 'crying all the time', 'cannot stop crying',
        'stress', 'stressed', 'overwhelmed', 'burnout', 'exhausted',
        'insomnia', 'cannot sleep', 'trouble sleeping', 'waking at night',
        'sleeping too much', 'hypersomnia', 'fatigue', 'no energy',
        'no motivation', 'lack of interest', 'anhedonia',
        'mood swings', 'irritable', 'angry', 'rage', 'emotional',
        'hallucinations', 'hearing voices', 'seeing things',
        'paranoia', 'suspicious', 'feel being watched',
        'suicidal thoughts', 'suicidal', 'want to die',
        'self harm', 'cutting', 'hurting myself',
        'eating too much', 'eating too little', 'body image issues',
        'memory problems', 'concentration problems', 'brain fog',
        'dissociation', 'feeling detached', 'not real',
        'obsessive thoughts', 'compulsive behavior', 'rituals',
        'phobia', 'fear of', 'social anxiety', 'agoraphobia',
        'post traumatic', 'flashbacks', 'nightmares', 'trauma',
      ],
      secondary: [
        'depression', 'major depressive disorder', 'mdd',
        'bipolar disorder', 'manic episode', 'mania', 'hypomania',
        'schizophrenia', 'psychosis', 'psychotic episode',
        'anxiety disorder', 'gad', 'generalized anxiety',
        'panic disorder', 'social anxiety disorder',
        'ocd', 'obsessive compulsive', 'ptsd', 'trauma',
        'adhd', 'attention deficit', 'autism', 'asd',
        'eating disorder', 'anorexia', 'bulimia', 'binge eating',
        'personality disorder', 'bpd', 'borderline',
        'narcissistic', 'antisocial', 'histrionic',
        'substance abuse', 'addiction', 'alcoholism',
        'grief', 'bereavement', 'adjustment disorder',
        'seasonal affective disorder', 'premenstrual dysphoria',
      ],
    },
    conversationalPhrases: [
      'i feel so sad all the time', 'i dont want to do anything',
      'i have no energy to get up', 'i feel hopeless',
      'nothing makes me happy anymore', 'i am so stressed out',
      'i feel like i am going crazy', 'i cannot calm down',
      'i feel like something bad is going to happen',
      'i have been crying for no reason', 'i feel empty inside',
      'i cannot sleep at all', 'i wake up at 3am every night',
      'i sleep too much', 'i feel worthless', 'i do not see the point',
      'i am having panic attacks', 'my anxiety is really bad',
      'i feel disconnected from reality', 'i hear things that arent there',
      'i am so burnt out', 'i feel overwhelmed all the time',
      'i have been really irritable lately', 'i snap at everyone',
    ],
    conditions: [
      'Major Depressive Disorder', 'Persistent Depressive Disorder',
      'Bipolar Disorder Type 1', 'Bipolar Disorder Type 2',
      'Generalized Anxiety Disorder', 'Panic Disorder',
      'Social Anxiety Disorder', 'Specific Phobias',
      'OCD (Obsessive-Compulsive Disorder)', 'PTSD',
      'Schizophrenia', 'Schizoaffective Disorder',
      'ADHD', 'Autism Spectrum Disorder',
      'Anorexia Nervosa', 'Bulimia Nervosa', 'Binge Eating Disorder',
      'Borderline Personality Disorder',
      'Seasonal Affective Disorder', 'Burnout Syndrome',
      'Adjustment Disorder', 'Grief / Bereavement',
      'Substance Use Disorder', 'Insomnia Disorder',
    ],
    selfCare: [
      'Talk to someone you trust about how you are feeling',
      'Practice deep breathing: inhale 4 counts hold 4 exhale 4',
      'Maintain a regular sleep and wake schedule',
      'Exercise for at least 30 minutes daily',
      'Limit social media and news consumption',
      'Practice mindfulness or meditation for 10 minutes daily',
      'Write in a journal to process your thoughts and feelings',
      'Connect with supportive friends and family',
      'Avoid alcohol drugs and excessive caffeine',
      'Seek professional help — it is a sign of strength not weakness',
    ],
    urgencyRules: {
      EMERGENCY: ['suicidal', 'want to die', 'kill myself',
        'end my life', 'self harm', 'hurting myself',
        'hurt others', 'hearing voices commanding harm',
        'complete break from reality', 'psychotic episode'],
      HIGH: ['active suicidal ideation without plan',
        'severe depression unable to function',
        'first psychotic episode', 'severe self harm',
        'unable to care for self'],
      MEDIUM: ['moderate depression affecting daily life',
        'anxiety attacks several times a week',
        'significant sleep disturbance', 'trauma symptoms',
        'mood swings affecting relationships'],
      LOW: ['mild stress', 'occasional anxiety', 'mild sadness',
        'minor sleep difficulties', 'occasional mood changes'],
    },
    crisisResponse:
      'I hear you and I care about your safety. Please reach out now:\n\n' +
      '\uD83C\uDD98 Hopeline Philippines: 1553 (24/7 free call)\n' +
      '\uD83C\uDD98 In-Touch Crisis Line: (02) 8893-7603\n' +
      '\uD83C\uDD98 NCMH Crisis Hotline: 1800-10-USAPAN (1800-10-8727-26)\n' +
      '\uD83C\uDD98 Emergency Services: 911\n\n' +
      'You are not alone. Please tell someone how you feel right now.',
  },

  endocrine: {
    label: 'Endocrine & Metabolic',
    doctorType: 'Endocrinologist or General Practitioner',
    bodyParts: ['thyroid', 'pancreas', 'adrenal glands', 'pituitary',
      'hypothalamus', 'ovaries', 'testes', 'parathyroid',
      'pineal gland'],
    seedKeywords: {
      primary: [
        'excessive thirst', 'always thirsty', 'polydipsia',
        'frequent urination', 'urinating a lot', 'polyuria',
        'unexplained weight loss', 'losing weight without trying',
        'unexplained weight gain', 'gaining weight easily',
        'fatigue', 'always tired', 'extreme tiredness',
        'blurred vision from sugar', 'slow healing wounds',
        'tingling in feet', 'tingling in hands', 'numbness in feet',
        'hair loss', 'hair thinning', 'brittle hair',
        'dry skin', 'very dry skin', 'rough skin',
        'always cold', 'cold intolerance', 'cold hands and feet',
        'always hot', 'heat intolerance', 'excessive sweating',
        'night sweats', 'hot flashes',
        'irregular period', 'missed period', 'heavy period',
        'mood changes', 'brain fog', 'memory issues',
        'muscle weakness', 'muscle cramps', 'bone pain',
        'increased hunger', 'always hungry',
        'neck swelling', 'goiter', 'throat swelling',
        'heart racing from thyroid', 'trembling hands',
      ],
      secondary: [
        'diabetes', 'type 1 diabetes', 'type 2 diabetes',
        'prediabetes', 'gestational diabetes', 'insulin resistance',
        'hypothyroidism', 'underactive thyroid', 'hashimoto',
        'hyperthyroidism', 'overactive thyroid', 'graves disease',
        'goiter', 'thyroid nodule', 'thyroid cancer',
        'cushing syndrome', 'addison disease', 'adrenal insufficiency',
        'pcos', 'polycystic ovary syndrome',
        'hyperparathyroidism', 'hypoparathyroidism',
        'acromegaly', 'gigantism', 'dwarfism',
        'metabolic syndrome', 'obesity', 'hypoglycemia',
        'hyperglycemia', 'diabetic ketoacidosis', 'dka',
        'hyperosmolar state', 'thyroid storm',
        'pheochromocytoma', 'carcinoid syndrome',
      ],
    },
    conversationalPhrases: [
      'i am always thirsty no matter how much i drink',
      'i pee so much especially at night',
      'i lost a lot of weight without trying',
      'i feel tired all the time and shaky',
      'my hands wont stop trembling',
      'i gained weight even though i barely eat',
      'my neck looks swollen',
      'i feel cold all the time even in hot weather',
      'i am sweating so much for no reason',
      'i am so fatigued i can barely function',
      'my hair is falling out and my skin is dry',
      'i get dizzy when i stand up too fast',
      'my blood sugar keeps dropping',
      'i feel jittery and my heart races',
      'i have dark patches on my skin',
      'my periods are irregular and i have acne',
      'i keep getting yeast infections',
      'my wounds take forever to heal',
      'i have numbness in my feet',
      'i feel hungry all the time even after eating',
    ],
    conditions: [
      'Type 1 Diabetes', 'Type 2 Diabetes', 'Prediabetes',
      'Gestational Diabetes', 'Hypoglycemia', 'Diabetic Ketoacidosis',
      'Hypothyroidism', "Hashimoto's Thyroiditis",
      'Hyperthyroidism', "Graves' Disease", 'Goiter',
      'Thyroid Nodules', 'Thyroid Cancer',
      "Cushing's Syndrome", "Addison's Disease",
      'PCOS (Polycystic Ovary Syndrome)', 'Metabolic Syndrome',
      'Hyperparathyroidism', 'Hypoparathyroidism',
      'Adrenal Insufficiency', 'Pheochromocytoma',
      'Growth Hormone Disorders', 'Prolactinoma',
    ],
    selfCare: [
      'Monitor blood sugar regularly if diabetic',
      'Follow a low glycemic index diet',
      'Exercise regularly to help regulate hormones',
      'Take prescribed hormone medications consistently',
      'Avoid processed foods sugary drinks and refined carbs',
      'Maintain a healthy weight through diet and exercise',
      'Get adequate sleep as it affects hormone levels',
      'Manage stress as cortisol affects blood sugar',
      'Carry fast acting sugar if prone to hypoglycemia',
      'Attend regular endocrinology follow up appointments',
    ],
    urgencyRules: {
      EMERGENCY: ['diabetic unconscious', 'blood sugar above 400',
        'blood sugar below 50', 'dka symptoms',
        'thyroid storm', 'adrenal crisis',
        'severely shaking from low sugar'],
      HIGH: ['blood sugar consistently above 300',
        'newly uncontrolled diabetes', 'severe hypoglycemia',
        'rapid heart rate from thyroid'],
      MEDIUM: ['newly diagnosed diabetes symptoms',
        'thyroid symptoms affecting daily life',
        'irregular periods with other symptoms',
        'unexplained weight changes'],
      LOW: ['mild fatigue', 'slightly irregular periods',
        'mild dry skin', 'occasional mood changes'],
    },
  },

  urinary: {
    label: 'Urinary & Kidney',
    doctorType: 'Urologist or Nephrologist',
    bodyParts: ['kidneys', 'bladder', 'urethra', 'ureter', 'prostate',
      'renal pelvis', 'nephrons', 'collecting ducts'],
    seedKeywords: {
      primary: [
        'painful urination', 'burning when urinating', 'dysuria',
        'burning sensation when peeing', 'pain when peeing',
        'frequent urination', 'urinating too often', 'urgency to urinate',
        'cannot hold urine', 'urine leaking', 'incontinence',
        'blood in urine', 'pink urine', 'red urine', 'hematuria',
        'cloudy urine', 'murky urine', 'turbid urine',
        'dark urine', 'brown urine', 'cola colored urine',
        'strong smelling urine', 'foul smelling urine',
        'foamy urine', 'bubbly urine', 'proteinuria',
        'lower back pain', 'flank pain', 'kidney area pain',
        'side pain', 'pain under ribs',
        'pelvic pain', 'lower abdominal pain',
        'cannot urinate', 'no urine output', 'urinary retention',
        'weak urine stream', 'dribbling', 'incomplete emptying',
        'swollen face', 'swollen eyes morning', 'puffy eyes',
        'swollen legs with reduced urine', 'edema',
        'high blood pressure with kidney', 'headache with kidney',
      ],
      secondary: [
        'uti', 'urinary tract infection', 'cystitis', 'bladder infection',
        'pyelonephritis', 'kidney infection', 'kidney stones',
        'renal calculi', 'nephrolithiasis', 'ureteral stone',
        'bladder stones', 'prostatitis', 'bph', 'enlarged prostate',
        'benign prostatic hyperplasia', 'prostate cancer',
        'bladder cancer', 'kidney cancer', 'renal cell carcinoma',
        'glomerulonephritis', 'nephrotic syndrome', 'nephritic syndrome',
        'chronic kidney disease', 'ckd', 'renal failure',
        'acute kidney injury', 'aki', 'dialysis',
        'polycystic kidney disease', 'pkd', 'hydronephrosis',
        'urethritis', 'urethral stricture', 'vesicoureteral reflux',
        'overactive bladder', 'interstitial cystitis',
      ],
    },
    conversationalPhrases: [
      'it burns when i pee',
      'i have to pee every five minutes',
      'there is blood in my urine',
      'my lower back hurts and i have a fever',
      'i cannot hold my urine',
      'it feels like i still have to go after i just went',
      'my urine is cloudy and smells bad',
      'i have pain in my side near my kidney',
      'i keep waking up at night to pee',
      'i feel pressure in my lower belly',
      'it hurts in my groin when i urinate',
      'i am peeing way more than usual',
      'i have a constant urge to urinate',
      'my urine is really dark colored',
      'i have pain below my belly button',
      'i dribble after i finish peeing',
      'i have trouble starting to urinate',
      'my stream is really weak',
    ],
    conditions: [
      'Urinary Tract Infection (UTI)', 'Cystitis (Bladder Infection)',
      'Pyelonephritis (Kidney Infection)', 'Kidney Stones',
      'Prostatitis', 'Benign Prostatic Hyperplasia (BPH)',
      'Prostate Cancer', 'Bladder Cancer', 'Kidney Cancer',
      'Chronic Kidney Disease (CKD)', 'Acute Kidney Injury',
      'Glomerulonephritis', 'Nephrotic Syndrome',
      'Polycystic Kidney Disease', 'Overactive Bladder',
      'Urinary Incontinence', 'Urethritis', 'Hydronephrosis',
      'Interstitial Cystitis', 'Vesicoureteral Reflux',
    ],
    selfCare: [
      'Drink 2-3 liters of water daily to flush the urinary tract',
      'Urinate frequently and do not hold urine',
      'Wipe front to back after using the toilet',
      'Urinate after sexual intercourse to flush bacteria',
      'Avoid caffeine alcohol and spicy foods',
      'Wear breathable cotton underwear',
      'Take cranberry supplements which may prevent UTIs',
      'Avoid harsh soaps and feminine products near urethra',
      'Monitor urine color daily as a health indicator',
      'Keep blood pressure controlled to protect kidneys',
    ],
    urgencyRules: {
      EMERGENCY: ['no urine output for 12 hours',
        'blood in urine with severe pain',
        'complete urinary retention',
        'high fever with severe kidney pain',
        'swollen face legs with no urine'],
      HIGH: ['blood in urine', 'kidney infection symptoms',
        'severe flank pain kidney stone',
        'unable to urinate at all'],
      MEDIUM: ['uti symptoms', 'frequent painful urination',
        'recurring kidney stones', 'prostate symptoms'],
      LOW: ['mild burning urination', 'slight urgency',
        'occasional frequency', 'mild flank discomfort'],
    },
  },

  reproductive: {
    label: 'Reproductive & Sexual Health',
    doctorType: 'OB-GYN (for females) or Urologist (for males)',
    bodyParts: ['uterus', 'ovaries', 'fallopian tubes', 'vagina',
      'cervix', 'vulva', 'penis', 'testes', 'epididymis',
      'prostate', 'seminal vesicles', 'breasts'],
    seedKeywords: {
      primary: [
        'irregular period', 'missed period', 'late period',
        'heavy menstrual bleeding', 'painful period', 'menstrual cramps',
        'spotting between periods', 'post menopausal bleeding',
        'vaginal discharge', 'abnormal discharge', 'yellow discharge',
        'green discharge', 'foul smelling discharge', 'thick discharge',
        'vaginal itching', 'vaginal burning', 'vaginal dryness',
        'vaginal pain', 'pain during sex', 'painful intercourse',
        'pelvic pain', 'lower pelvic pain', 'ovarian pain',
        'uterine pain', 'cramping not during period',
        'testicular pain', 'testicular swelling', 'testicular lump',
        'scrotal pain', 'scrotal swelling',
        'breast lump', 'breast pain', 'breast tenderness',
        'nipple discharge', 'breast changes', 'dimpling breast',
        'erectile dysfunction', 'cannot get erection',
        'premature ejaculation', 'delayed ejaculation',
        'fertility issues', 'cannot get pregnant', 'infertility',
        'pregnancy symptoms', 'nausea pregnancy', 'missed period pregnant',
      ],
      secondary: [
        'pcos', 'endometriosis', 'fibroids', 'uterine fibroids',
        'ovarian cyst', 'polycystic ovary', 'adenomyosis',
        'cervical cancer', 'ovarian cancer', 'uterine cancer',
        'breast cancer', 'testicular cancer', 'prostate cancer',
        'ectopic pregnancy', 'miscarriage', 'preeclampsia',
        'placenta previa', 'gestational diabetes',
        'std', 'sti', 'sexually transmitted',
        'chlamydia', 'gonorrhea', 'syphilis', 'hpv',
        'herpes', 'genital herpes', 'genital warts',
        'trichomoniasis', 'bacterial vaginosis', 'bv',
        'yeast infection', 'candidiasis vaginal',
        'menopause', 'perimenopause', 'premature menopause',
        'vaginitis', 'vulvodynia', 'vaginismus',
        'hydrocele', 'varicocele', 'epididymitis', 'orchitis',
      ],
    },
    conversationalPhrases: [
      'my period is really heavy and painful',
      'i missed my period and i am not pregnant',
      'i have cramps that make me cry',
      'there is unusual discharge down there',
      'i have a lump in my breast',
      'it hurts during sex',
      'i have been trying to get pregnant for a year',
      'my periods are really irregular',
      'i have hot flashes and night sweats',
      'i think i might be going through menopause early',
      'i have itching and burning down below',
      'i noticed a sore on my private area',
      'my testicle is swollen and painful',
      'i have pain during my period that spreads to my back',
      'i have spotting between periods',
      'i cannot get an erection',
      'i have pelvic pain that wont go away',
      'my breast is tender and swollen',
      'i have a thick white discharge',
      'i had unprotected sex and now i have symptoms',
      'i have lower abdominal pain after intercourse',
    ],
    conditions: [
      'PCOS (Polycystic Ovary Syndrome)', 'Endometriosis',
      'Uterine Fibroids', 'Ovarian Cysts', 'Cervical Cancer',
      'Ovarian Cancer', 'Uterine/Endometrial Cancer',
      'Breast Cancer', 'Ectopic Pregnancy', 'Miscarriage',
      'Preeclampsia', 'Gestational Diabetes',
      'Bacterial Vaginosis', 'Vaginal Yeast Infection',
      'Chlamydia', 'Gonorrhea', 'Syphilis', 'Genital Herpes',
      'Genital Warts (HPV)', 'Trichomoniasis',
      'Erectile Dysfunction', 'Testicular Cancer',
      'Epididymitis', 'Orchitis', 'Varicocele',
      'Menopause', 'Premature Ovarian Insufficiency',
      'Vaginismus', 'Vulvodynia', 'Prostatitis',
    ],
    selfCare: [
      'Track your menstrual cycle with an app',
      'Practice safe sex to prevent STIs',
      'Do monthly self breast examination',
      'Attend regular Pap smear and gynecological checkups',
      'Maintain good genital hygiene',
      'Wear breathable cotton underwear',
      'Avoid douching as it disrupts natural bacteria',
      'Take folic acid if planning pregnancy',
      'Attend prenatal checkups regularly if pregnant',
      'Report any unusual lumps changes or bleeding to your doctor',
    ],
    urgencyRules: {
      EMERGENCY: ['severe sudden pelvic pain possibly ectopic',
        'heavy bleeding soaking more than one pad per hour',
        'testicular pain sudden severe with swelling',
        'signs of ectopic pregnancy rupture',
        'pregnancy with heavy bleeding'],
      HIGH: ['abnormal uterine bleeding', 'suspected ectopic pregnancy',
        'testicular torsion symptoms', 'severe pelvic inflammatory disease',
        'new breast lump'],
      MEDIUM: ['irregular periods', 'abnormal discharge',
        'pelvic pain not severe', 'sexual health concerns',
        'fertility concerns'],
      LOW: ['mild menstrual cramps', 'mild breast tenderness',
        'minor vaginal discomfort', 'routine sexual health questions'],
    },
  },

  eent: {
    label: 'Eye, Ear, Nose & Throat (EENT)',
    doctorType: 'ENT Specialist or Ophthalmologist',
    bodyParts: ['eyes', 'ears', 'nose', 'throat', 'sinuses',
      'cornea', 'retina', 'cochlea', 'eardrum',
      'nasal passages', 'larynx', 'pharynx', 'tonsils'],
    seedKeywords: {
      primary: [
        'eye pain', 'eye hurts', 'eye ache', 'painful eye',
        'eye redness', 'red eyes', 'pink eye', 'bloodshot eyes',
        'itchy eyes', 'burning eyes', 'watery eyes', 'tearing',
        'eye discharge', 'crusty eyes', 'eye boogers',
        'blurred vision', 'vision problems', 'cannot see clearly',
        'double vision', 'diplopia', 'seeing floaters', 'black spots',
        'flashes of light', 'halos around lights', 'light sensitivity',
        'eye swelling', 'swollen eyelid', 'drooping eyelid', 'ptosis',
        'ear pain', 'earache', 'ear hurts', 'otalgia',
        'ear discharge', 'ear drainage', 'fluid from ear',
        'ringing in ears', 'tinnitus', 'buzzing in ears',
        'hearing loss', 'cannot hear well', 'muffled hearing',
        'blocked ears', 'ear fullness', 'ear pressure',
        'dizziness from ear', 'balance problems from ear',
        'nosebleed', 'bleeding from nose', 'epistaxis',
        'loss of smell', 'cannot smell', 'anosmia',
        'loss of taste', 'cannot taste', 'ageusia',
        'nasal congestion', 'blocked nose', 'stuffy nose',
        'runny nose', 'postnasal drip', 'nasal drip',
        'sore throat', 'throat pain', 'throat hurts',
        'difficulty swallowing', 'painful swallowing', 'dysphagia',
        'hoarse voice', 'voice changes', 'lost voice',
        'swollen tonsils', 'tonsil stones', 'white patches throat',
        'swollen lymph nodes neck', 'neck lumps',
      ],
      secondary: [
        'conjunctivitis', 'pink eye', 'keratitis', 'uveitis',
        'glaucoma', 'cataracts', 'macular degeneration', 'retinal detachment',
        'diabetic retinopathy', 'optic neuritis', 'strabismus',
        'otitis media', 'otitis externa', "swimmer's ear",
        'mastoiditis', 'cholesteatoma', 'acoustic neuroma',
        'meniere disease', 'labyrinthitis', 'vestibular neuritis',
        'sinusitis', 'rhinitis', 'deviated septum', 'nasal polyps',
        'adenoids', 'tonsillitis', 'peritonsillar abscess',
        'laryngitis', 'epiglottitis', 'pharyngitis',
        'sleep apnea', 'snoring', 'vocal cord nodules',
        'thyroid in neck', 'parotid gland', 'salivary gland',
      ],
    },
    conversationalPhrases: [
      'my eyes are red and itchy',
      'i cannot see clearly anymore',
      'there is ringing in my ears',
      'my ear is clogged and i cannot hear well',
      'my throat is so sore i cannot swallow',
      'my nose is stuffed and i cannot breathe',
      'i have a runny nose that wont stop',
      'my sinuses feel like they will explode',
      'i keep getting nosebleeds',
      'my eyes are watery and sensitive to light',
      'i have ear pain especially when i pull on it',
      'everything sounds muffled',
      'i have a lump in my throat',
      'my voice is hoarse and scratchy',
      'i have sores in my mouth',
      'my tonsils are huge and covered in white spots',
      'my gums are bleeding when i brush',
      'i have pressure behind my eyes',
      'my jaw clicks and hurts when i chew',
      'i snore really loud and stop breathing at night',
      'i have a constant post nasal drip',
      'my ear is draining fluid',
    ],
    conditions: [
      'Conjunctivitis (Pink Eye)', 'Dry Eye Syndrome',
      'Glaucoma', 'Cataracts', 'Macular Degeneration',
      'Retinal Detachment', 'Uveitis', 'Keratitis',
      'Otitis Media (Ear Infection)', 'Otitis Externa',
      'Tinnitus', 'Hearing Loss (Sensorineural)',
      'Hearing Loss (Conductive)', "Meniere's Disease",
      'Labyrinthitis', 'Sinusitis (Acute)', 'Sinusitis (Chronic)',
      'Allergic Rhinitis', 'Nasal Polyps', 'Deviated Septum',
      'Tonsillitis', 'Pharyngitis', 'Laryngitis',
      'Peritonsillar Abscess', 'Epiglottitis',
      'Acoustic Neuroma', 'Cholesteatoma', 'Mastoiditis',
    ],
    selfCare: [
      'Do not rub your eyes if irritated',
      'Use warm compress for eye or ear pain for 10 minutes',
      'Gargle with warm salt water for sore throat 3 times daily',
      'Use saline nasal spray to rinse nasal passages',
      'Avoid inserting objects into ears or nose',
      'Avoid loud noises and use ear protection',
      'Stay hydrated to keep throat and nasal passages moist',
      'Use steam inhalation for nasal congestion',
      'Elevate head while sleeping for sinus drainage',
      'Avoid allergens that trigger eye and nasal symptoms',
    ],
    urgencyRules: {
      EMERGENCY: ['sudden complete vision loss', 'eye injury with object',
        'chemical in eye', 'retinal detachment symptoms',
        'sudden hearing loss one ear', 'throat swelling breathing difficult',
        'epiglottitis symptoms', 'peritonsillar abscess'],
      HIGH: ['sudden vision changes', 'eye trauma', 'severe ear pain with fever',
        'severe nosebleed cannot stop', 'difficulty swallowing saliva'],
      MEDIUM: ['persistent ear infection', 'hearing loss gradual',
        'chronic sinusitis', 'recurring tonsillitis',
        'persistent hoarse voice more than 2 weeks'],
      LOW: ['mild sore throat', 'minor earache', 'mild eye irritation',
        'stuffy nose', 'minor nosebleed that stopped'],
    },
  },

  infectious: {
    label: 'Infectious Disease',
    doctorType: 'Infectious Disease Specialist or General Practitioner',
    bodyParts: ['whole body', 'blood', 'lymph nodes', 'immune system',
      'liver', 'spleen', 'lungs', 'skin', 'brain'],
    seedKeywords: {
      primary: [
        'fever', 'high temperature', 'elevated temperature',
        'temperature above 38', 'pyrexia', 'febrile',
        'chills', 'rigors', 'shivering', 'feeling cold with fever',
        'body ache', 'myalgia', 'joint ache', 'bone pain',
        'sweating', 'profuse sweating', 'drenching sweats',
        'night sweats', 'sweating at night',
        'fatigue', 'weakness', 'malaise', 'feeling unwell',
        'loss of appetite', 'not eating', 'anorexia',
        'swollen lymph nodes', 'swollen glands', 'enlarged nodes',
        'rash with fever', 'spots with fever',
        'headache with fever', 'stiff neck with fever',
        'vomiting with fever', 'diarrhea with fever',
        'weight loss unexplained', 'night sweats and weight loss',
        'recurring fever', 'fever coming and going',
        'travel related illness', 'sick after travel',
      ],
      secondary: [
        'dengue', 'dengue fever', 'breakbone fever',
        'malaria', 'plasmodium', 'cerebral malaria',
        'typhoid', 'enteric fever', 'typhoid fever',
        'cholera', 'rice water stool',
        'tuberculosis', 'tb', 'pulmonary tb', 'extrapulmonary tb',
        'covid', 'covid-19', 'coronavirus', 'sars-cov-2',
        'influenza', 'flu', 'h1n1', 'h3n2',
        'hepatitis a', 'hepatitis b', 'hepatitis c', 'hepatitis e',
        'hiv', 'aids', 'human immunodeficiency virus',
        'leptospirosis', 'weil disease', 'rat urine',
        'rabies', 'animal bite', 'dog bite',
        'tetanus', 'lockjaw', 'clostridium tetani',
        'measles', 'rubeola', 'koplik spots',
        'mumps', 'parotitis', 'orchitis from mumps',
        'rubella', 'german measles', 'congenital rubella',
        'chickenpox', 'varicella zoster',
        'ebola', 'marburg', 'viral hemorrhagic fever',
        'sepsis', 'septicemia', 'blood poisoning',
        'meningitis bacterial', 'meningococcal',
        'encephalitis viral', 'west nile',
        'zika', 'chikungunya', 'hand foot mouth disease',
      ],
    },
    conversationalPhrases: [
      'i have a really high fever that wont break',
      'i have been bitten by mosquitoes and now i am sick',
      'i have a fever and spots on my body',
      'everyone in my house is sick',
      'i ate something and now i have terrible diarrhea',
      'i think i have dengue my platelets are dropping',
      'i traveled abroad and now i feel sick',
      'i have night sweats and a persistent cough',
      'i was exposed to someone with tuberculosis',
      'my eyes turned yellow',
      'i have a fever and my body aches everywhere',
      'i got scratched by a stray animal',
      'i have chills and then sweating over and over',
      'there are red spots all over and they dont blanch',
      'i have swollen glands and a sore throat',
      'i have a rash that started on my face and spread',
      'i have blisters that are really itchy',
      'i feel like i have the worst flu of my life',
      'my child has a fever and a rash',
      'i have watery diarrhea and i am dehydrated',
    ],
    conditions: [
      'Dengue Fever', 'Severe Dengue (Dengue Hemorrhagic Fever)',
      'Malaria', 'Typhoid Fever', 'Cholera',
      'Tuberculosis (Pulmonary)', 'Tuberculosis (Extrapulmonary)',
      'COVID-19', 'Influenza', 'Hepatitis A', 'Hepatitis B',
      'Hepatitis C', 'HIV/AIDS', 'Leptospirosis',
      'Rabies', 'Tetanus', 'Measles', 'Mumps', 'Rubella',
      'Chickenpox (Varicella)', 'Shingles (Herpes Zoster)',
      'Sepsis', 'Bacterial Meningitis', 'Viral Encephalitis',
      'Zika Virus', 'Chikungunya', 'Hand Foot and Mouth Disease',
      'Infectious Mononucleosis (Mono)', 'Ebola Virus Disease',
    ],
    selfCare: [
      'Rest completely and stay well hydrated',
      'Monitor temperature every 4-6 hours',
      'Take paracetamol for fever do not take aspirin',
      'Eat light easily digestible foods',
      'Isolate yourself if you suspect a contagious illness',
      'Wash hands frequently with soap and water',
      'Seek medical attention if fever lasts more than 3 days',
      'Use mosquito repellent and nets for mosquito borne illness',
      'Report to doctor if you recently traveled abroad',
      'Keep vaccinations up to date',
    ],
    urgencyRules: {
      EMERGENCY: ['fever with stiff neck and headache',
        'fever with skin bleeding or bruising',
        'fever with severe confusion',
        'fever with difficulty breathing',
        'fever in infant under 3 months',
        'suspected sepsis', 'fever above 40 celsius',
        'dengue warning signs bleeding'],
      HIGH: ['fever above 39.5 not responding to paracetamol',
        'fever more than 5 days', 'fever with rash',
        'fever after travel to malaria area',
        'suspected dengue with low platelets'],
      MEDIUM: ['fever 38-39.5 responding to paracetamol',
        'fever with body ache and fatigue',
        'suspected flu or covid', 'swollen lymph nodes with fever'],
      LOW: ['mild fever below 38.5', 'fever first day of cold or flu',
        'mild body ache', 'mild fatigue'],
    },
  },

  oncology: {
    label: 'Cancer & Oncology',
    doctorType: 'Oncologist \u2014 Please see a doctor immediately for evaluation',
    bodyParts: ['any organ or tissue in the body'],
    seedKeywords: {
      primary: [
        'lump', 'new lump', 'growing lump', 'hard lump',
        'unexplained weight loss', 'losing weight without trying',
        'night sweats with weight loss', 'fatigue with weight loss',
        'persistent fatigue', 'extreme fatigue',
        'pain that does not go away', 'chronic pain',
        'change in bowel habits', 'change in bladder habits',
        'blood in stool', 'blood in urine', 'coughing blood',
        'unusual bleeding', 'unexplained bleeding',
        'non healing wound', 'wound that does not heal',
        'changing mole', 'irregular mole', 'growing mole',
        'white patches in mouth', 'red patches in mouth',
        'difficulty swallowing getting worse',
        'persistent hoarse voice', 'voice change lasting weeks',
        'swollen lymph nodes not going away',
        'abdominal mass', 'feeling full quickly',
        'breast lump', 'nipple discharge', 'breast skin changes',
      ],
      secondary: [
        'cancer', 'tumor', 'malignancy', 'carcinoma',
        'lymphoma', 'leukemia', 'sarcoma', 'melanoma',
        'lung cancer', 'breast cancer', 'colon cancer',
        'prostate cancer', 'cervical cancer', 'ovarian cancer',
        'stomach cancer', 'liver cancer', 'pancreatic cancer',
        'brain tumor', 'glioma', 'glioblastoma',
        'thyroid cancer', 'kidney cancer', 'bladder cancer',
        'testicular cancer', 'esophageal cancer', 'skin cancer',
        'multiple myeloma', 'hodgkin lymphoma', 'non hodgkin',
        'acute leukemia', 'chronic leukemia', 'metastasis',
        'chemotherapy', 'radiation therapy', 'immunotherapy',
      ],
    },
    conditions: [
      'Lung Cancer', 'Breast Cancer', 'Colorectal Cancer',
      'Prostate Cancer', 'Cervical Cancer', 'Ovarian Cancer',
      'Stomach Cancer', 'Liver Cancer', 'Pancreatic Cancer',
      'Brain Tumor (Glioma)', 'Thyroid Cancer', 'Kidney Cancer',
      'Bladder Cancer', 'Testicular Cancer', 'Esophageal Cancer',
      'Melanoma', 'Leukemia (Acute)', 'Leukemia (Chronic)',
      'Hodgkin Lymphoma', 'Non-Hodgkin Lymphoma',
      'Multiple Myeloma', 'Sarcoma',
    ],
    selfCare: [
      'See a doctor immediately \u2014 do not delay evaluation',
      'Keep a detailed record of all symptoms and timeline',
      'Attend all scheduled medical appointments',
      'Maintain good nutrition to support your immune system',
      'Avoid smoking alcohol and processed foods',
      'Seek emotional support from family friends or counselor',
      'Ask your doctor about cancer screening tests',
      'Follow your treatment plan exactly as prescribed',
      'Join a cancer support group for emotional wellbeing',
      'Report any new or worsening symptoms to your oncologist immediately',
    ],
    urgencyRules: {
      EMERGENCY: ['severe uncontrolled pain', 'coughing large amounts of blood',
        'cannot breathe from tumor', 'spinal cord compression symptoms',
        'tumor bleeding severely'],
      HIGH: ['new lump anywhere in body', 'unexplained bleeding',
        'unexplained weight loss more than 5kg',
        'non healing wound', 'changing mole'],
      MEDIUM: ['persistent symptoms lasting more than 3 weeks',
        'family history of cancer with new symptoms',
        'screening overdue'],
      LOW: ['general cancer prevention questions',
        'screening information', 'risk factor questions'],
    },
  },

  pediatric: {
    label: 'Pediatric (Children\'s Health)',
    doctorType: 'Pediatrician',
    bodyParts: ['all body systems in children aged 0-18'],
    seedKeywords: {
      primary: [
        'child has fever', 'baby has fever', 'infant fever',
        'child vomiting', 'baby vomiting', 'child diarrhea',
        'baby diarrhea', 'child rash', 'baby rash',
        'child cough', 'baby cough', 'infant cough',
        'child not eating', 'baby not eating', 'feeding problems',
        'baby crying excessively', 'inconsolable crying',
        'child ear pain', 'baby pulling ear',
        'child sore throat', 'child stomach ache',
        'child headache', 'child dizziness',
        'delayed development', 'not walking yet', 'not talking yet',
        'child seizure', 'febrile seizure', 'fit in child',
        'child allergic reaction', 'child swallowed something',
        'child difficulty breathing', 'child blue lips',
        'newborn jaundice', 'baby yellow skin',
        'diaper rash', 'cradle cap', 'colic',
        'child growth concerns', 'underweight child',
        'overweight child', 'child behavioral concerns',
      ],
      secondary: [
        'croup', 'rsv', 'bronchiolitis', 'kawasaki disease',
        'roseola', 'rubella', 'measles in child', 'mumps in child',
        'chickenpox in child', 'hand foot mouth', 'fifth disease',
        'scarlet fever', 'whooping cough in child',
        'intussusception', 'pyloric stenosis', 'hirschsprung',
        'adhd in child', 'autism spectrum', 'developmental delay',
        'cerebral palsy in child', 'down syndrome',
        'sickle cell', 'hemophilia', 'thalassemia',
        'type 1 diabetes in child', 'childhood asthma',
        'juvenile arthritis', 'nephrotic syndrome in child',
      ],
    },
    conditions: [
      'Fever in Children', 'Febrile Seizures',
      'Croup', 'Bronchiolitis (RSV)', 'Childhood Asthma',
      'Otitis Media (Ear Infection)', 'Strep Throat',
      'Scarlet Fever', 'Kawasaki Disease', 'Hand Foot Mouth Disease',
      'Roseola', 'Fifth Disease', 'Chickenpox in Children',
      'Measles', 'Mumps', 'Whooping Cough in Children',
      'Gastroenteritis in Children', 'Intussusception',
      'ADHD', 'Autism Spectrum Disorder', 'Developmental Delay',
      'Childhood Type 1 Diabetes', 'Juvenile Arthritis',
      'Sickle Cell Disease', 'Thalassemia',
    ],
    selfCare: [
      'Monitor temperature and give paracetamol for fever',
      'Keep child well hydrated with water or oral rehydration solution',
      'Do not give aspirin to children under 16',
      'Dress child lightly during fever do not bundle',
      'Seek medical attention for fever in infants under 3 months',
      'Keep immunizations up to date',
      'Monitor for signs of dehydration in children',
      'Ensure child gets adequate rest when sick',
      'Use age appropriate dosing for all medications',
      'Consult pediatrician before giving any medication to infant',
    ],
    urgencyRules: {
      EMERGENCY: ['infant under 3 months with any fever',
        'child with seizure', 'child not breathing',
        'child with blue lips', 'child unresponsive',
        'child with severe allergic reaction',
        'child swallowed foreign object or poison'],
      HIGH: ['fever above 39.5 in child', 'child very lethargic',
        'child with stiff neck', 'persistent vomiting child',
        'child with signs of dehydration'],
      MEDIUM: ['fever in child 3 months to 2 years',
        'child ear infection symptoms',
        'persistent child cough', 'child rash with fever'],
      LOW: ['mild child cold', 'minor child stomach upset',
        'mild child cough', 'diaper rash', 'teething'],
    },
  },

  geriatric: {
    label: 'Geriatric (Elderly Health)',
    doctorType: 'Geriatrician or General Practitioner',
    bodyParts: ['all body systems in elderly patients 65+'],
    seedKeywords: {
      primary: [
        'elderly confusion', 'sudden confusion in elderly',
        'elderly falling', 'frequent falls', 'balance problems elderly',
        'memory loss elderly', 'forgetfulness elderly',
        'dementia symptoms', 'alzheimer symptoms',
        'elderly weakness', 'frailty', 'muscle loss elderly',
        'bone pain elderly', 'osteoporosis symptoms',
        'elderly incontinence', 'unable to control bladder elderly',
        'elderly depression', 'social isolation elderly',
        'elderly not eating', 'weight loss elderly',
        'elderly constipation', 'elderly dizziness',
        'elderly shortness of breath', 'elderly chest pain',
        'pressure sore', 'bedsore', 'skin breakdown',
        'elderly medication side effects', 'polypharmacy',
      ],
      secondary: [
        'dementia', 'alzheimer', 'vascular dementia', 'lewy body',
        'parkinson elderly', 'stroke in elderly',
        'hip fracture', 'vertebral fracture osteoporosis',
        'elder abuse', 'geriatric depression', 'late onset anxiety',
        'delirium', 'acute confusion elderly',
        'macular degeneration elderly', 'cataracts elderly',
        'hearing loss elderly', 'presbycusis',
        'urinary incontinence elderly', 'fecal incontinence',
        'pressure ulcers', 'skin tears elderly',
        'aspiration pneumonia', 'elder care', 'palliative care',
      ],
    },
    conditions: [
      "Alzheimer's Disease", 'Vascular Dementia', 'Lewy Body Dementia',
      "Parkinson's Disease (Elderly)", 'Delirium',
      'Hip Fracture', 'Vertebral Compression Fracture',
      'Osteoporosis in Elderly', 'Sarcopenia (Muscle Loss)',
      'Falls and Balance Disorders', 'Urinary Incontinence',
      'Pressure Ulcers (Bedsores)', 'Aspiration Pneumonia',
      'Polypharmacy Complications', 'Elder Depression',
      'Age-Related Macular Degeneration', 'Presbycusis (Hearing Loss)',
      'Cataracts in Elderly', 'Frailty Syndrome',
    ],
    selfCare: [
      'Ensure safe home environment to prevent falls',
      'Use grab bars non slip mats and good lighting',
      'Stay physically active with gentle exercises',
      'Maintain social connections to prevent isolation',
      'Take all medications as prescribed at correct times',
      'Attend regular health checkups and screenings',
      'Maintain good nutrition and adequate protein intake',
      'Stay mentally active with reading puzzles and learning',
      'Monitor for medication side effects and interactions',
      'Ensure regular vision and hearing checkups',
    ],
    urgencyRules: {
      EMERGENCY: ['sudden confusion in elderly', 'fall with head injury',
        'hip fracture suspected', 'elderly chest pain',
        'elderly stroke symptoms'],
      HIGH: ['sudden memory changes', 'first fall with injury',
        'signs of elder abuse', 'severe dehydration elderly'],
      MEDIUM: ['gradual memory decline', 'recurrent falls',
        'increasing confusion', 'unexplained weight loss elderly'],
      LOW: ['mild forgetfulness', 'minor mobility issues',
        'minor incontinence', 'general aging concerns'],
    },
  },
}

// --- EMERGENCY KEYWORDS (strict list — matched as whole phrases only) ---
export const EMERGENCY_KEYWORDS = [
  // Cardiac
  'chest pain', 'heart attack', 'pain in my chest',
  'chest tightness with sweating', 'left arm pain with chest',
  // Respiratory
  'cannot breathe', "can't breathe", 'not breathing',
  'stopped breathing', 'lips turning blue', 'choking',
  // Neurological
  'stroke', 'face drooping', 'sudden vision loss',
  'seizure', 'convulsion', 'unconscious', 'unresponsive',
  'sudden severe headache worst of my life',
  // Bleeding
  'severe bleeding', "bleeding won't stop", 'coughing blood',
  'vomiting blood', 'blood in vomit',
  // Mental health crisis
  'suicidal', 'want to die', 'kill myself', 'end my life',
  'hurt myself',
  // Allergic reaction
  'throat closing', 'throat swelling', 'anaphylaxis',
  // Poisoning
  'overdose', 'poisoning', 'swallowed poison',
]

const MENTAL_HEALTH_CRISIS_KEYWORDS = [
  'suicidal', 'want to die', 'kill myself', 'end my life',
  'self harm', 'hurt myself',
]

// --- TAGALOG SYMPTOM TRANSLATIONS ---
export const TAGALOG_SYMPTOMS = {
  'sumasakit ang dibdib': 'chest pain',
  'mataas ang blood pressure': 'hypertension high blood pressure',
  'mababa ang blood pressure': 'low blood pressure hypotension',
  'mataas ang blood sugar': 'high blood sugar diabetes',
  'nahihirapang huminga': 'difficulty breathing shortness of breath',
  'sumasakit ang tiyan': 'stomach ache abdominal pain',
  'sumasakit ang ulo': 'headache head pain',
  'masakit ang tiyan': 'stomach ache abdominal pain',
  'hindi makatulog': 'insomnia trouble sleeping',
  'masakit ang ulo': 'headache head pain',
  'sakit sa dibdib': 'chest pain',
  'sakit sa likod': 'back pain',
  'hirap huminga': 'difficulty breathing',
  'nanlalamig': 'chills cold sweats',
  'nanginginig': 'tremor shaking',
  'nilalagnat': 'fever high temperature',
  'nanghihina': 'weakness fatigue',
  'nangangati': 'itching',
  'namumutla': 'pale skin',
  'pagsusuka': 'vomiting',
  'nahihilo': 'dizziness vertigo',
  'pamamaga': 'swelling',
  'pagtatae': 'diarrhea',
  'nalulula': 'vertigo dizziness',
  'may sugat': 'wound',
  'sipon': 'runny nose congestion cold',
  'ubo': 'cough',
}

// Module-level flag for Tagalog detection
let _lastInputTagalog = false

export function wasLastInputTagalog() {
  return _lastInputTagalog
}

export function detectTagalog(text) {
  let translated = text
  let isTagalog = false
  const sorted = Object.entries(TAGALOG_SYMPTOMS).sort((a, b) => b[0].length - a[0].length)
  for (const [tagalog, english] of sorted) {
    const escaped = tagalog.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    if (new RegExp(escaped, 'i').test(translated)) {
      translated = translated.replace(new RegExp(escaped, 'gi'), english)
      isTagalog = true
    }
  }
  return { translated, isTagalog }
}

const PRIMARY_MATCH_WEIGHT = 0.15
const SECONDARY_MATCH_WEIGHT = 0.08
const BODY_PART_MATCH_WEIGHT = 0.10
const CONDITION_NAME_WEIGHT = 0.20
const CONVERSATIONAL_PHRASE_WEIGHT = 0.35
const CONFIDENCE_THRESHOLD = 0.15
const MIN_MATCH_CONFIDENCE = 0.25
const DUAL_CATEGORY_THRESHOLD = 0.1
const SECONDARY_INTENT_MIN = 0.2

// Map obvious single-symptom inputs to intents for instant high-confidence matching
const OBVIOUS_SYMPTOM_MAP = {
  'cough': 'respiratory',
  'coughing': 'respiratory',
  'runny nose': 'respiratory',
  'sore throat': 'respiratory',
  'shortness of breath': 'respiratory',
  'difficulty breathing': 'respiratory',
  'asthma': 'respiratory',
  'headache': 'neurological',
  'migraine': 'neurological',
  'dizzy': 'neurological',
  'dizziness': 'neurological',
  'seizure': 'neurological',
  'chest pain': 'cardiovascular',
  'heart palpitations': 'cardiovascular',
  'high blood pressure': 'cardiovascular',
  'stomach ache': 'gastrointestinal',
  'stomachache': 'gastrointestinal',
  'diarrhea': 'gastrointestinal',
  'nausea': 'gastrointestinal',
  'vomiting': 'gastrointestinal',
  'constipation': 'gastrointestinal',
  'back pain': 'musculoskeletal',
  'joint pain': 'musculoskeletal',
  'knee pain': 'musculoskeletal',
  'rash': 'dermatological',
  'itchy skin': 'dermatological',
  'acne': 'dermatological',
  'anxiety': 'mental_health',
  'depression': 'mental_health',
  'insomnia': 'mental_health',
  'fever': 'infectious',
  'dengue': 'infectious',
  'uti': 'urinary',
  'painful urination': 'urinary',
  'ear pain': 'eent',
  'sore eyes': 'eent',
  'toothache': 'eent',
  'diabetes': 'endocrine',
  'thyroid': 'endocrine',
  'irregular period': 'reproductive',
  'menstrual cramps': 'reproductive',
}

/**
 * Check if the input is an obvious single-symptom match.
 * Returns { intent, confidence } or null.
 */
const checkObviousSymptom = (normalizedText) => {
  // Check longer phrases first to avoid partial matches
  const sorted = Object.keys(OBVIOUS_SYMPTOM_MAP).sort((a, b) => b.length - a.length)
  for (const phrase of sorted) {
    if (normalizedText === phrase || normalizedText === `i have ${phrase}` || normalizedText === `i have a ${phrase}`) {
      return { intent: OBVIOUS_SYMPTOM_MAP[phrase], confidence: 0.75 }
    }
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    if (new RegExp(`\\b${escaped}\\b`).test(normalizedText) && normalizedText.split(' ').length <= 6) {
      return { intent: OBVIOUS_SYMPTOM_MAP[phrase], confidence: 0.65 }
    }
  }
  return null
}

// Conjunction tokens for splitting multi-symptom input
const CONJUNCTIONS = /\b(and|also|plus|as well as)\b/i

const NEGATORS = ['no', 'not', "don't", 'dont', "doesn't", 'doesnt', 'never', 'without']

const normalize = (text) => {
  return text
    .toLowerCase()
    .replace(/[.,!?;:()"\[\]\/\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const tokenize = (text) => normalize(text).split(' ').filter(Boolean)

/**
 * Expand text by appending synonym targets so keyword matching can find them.
 */
const synonymExpand = (text) => {
  let expanded = text
  const sortedKeys = Object.keys(SYNONYM_MAP).sort((a, b) => b.length - a.length)
  sortedKeys.forEach((key) => {
    if (expanded.includes(key)) {
      expanded += ' ' + SYNONYM_MAP[key].join(' ')
    }
  })
  return expanded
}

/**
 * Map body-part mentions + pain verbs to canonical symptoms.
 * e.g. "head hurts" → appends "headache migraine"
 */
const expandBodyPartSymptoms = (text) => {
  let extra = ''
  const hasSymptomVerb = /\b(hurt|hurts|hurting|ache|aches|aching|pain|pounding|throbbing|sore)\b/.test(text)
  Object.entries(BODY_SYMPTOM_MAP).forEach(([part, symptoms]) => {
    if (new RegExp(`\\b${part}\\b`).test(text) && hasSymptomVerb) {
      extra += ' ' + symptoms.join(' ')
    }
  })
  return text + extra
}

/**
 * Remove negated tokens from the text before expansion.
 * Marks tokens within 3 positions after a negator as negated,
 * then returns clean text with negated and negator tokens removed.
 */
const removeNegated = (text) => {
  const tokens = tokenize(text)
  const negatedIndices = new Set()

  tokens.forEach((token, i) => {
    if (NEGATORS.includes(token)) {
      for (let j = i + 1; j < Math.min(tokens.length, i + 4); j++) {
        negatedIndices.add(j)
      }
    }
  })

  const cleanTokens = tokens.filter((t, i) => !negatedIndices.has(i) && !NEGATORS.includes(t))
  return cleanTokens.join(' ')
}

/**
 * Check if a seed phrase matches anywhere in the expanded text (substring match).
 */
const phraseMatchesText = (phrase, expandedText) => {
  if (expandedText.includes(phrase)) return true
  const phraseTokens = tokenize(phrase)
  const textTokens = new Set(tokenize(expandedText))
  return phraseTokens.every((t) => textTokens.has(t))
}

/**
 * Check if any emergency keywords match the text using strict word-boundary matching.
 * Multi-word phrases must appear as complete phrases, not as individual tokens.
 */
const checkEmergency = (normalizedText) => {
  const cleaned = removeNegated(normalizedText)
  const matchedKeywords = []
  let isMentalHealthCrisis = false

  for (const keyword of EMERGENCY_KEYWORDS) {
    const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const pattern = new RegExp(`\\b${escaped}\\b`, 'i')
    if (pattern.test(cleaned)) {
      matchedKeywords.push(keyword)
    }
  }

  if (matchedKeywords.length > 0) {
    isMentalHealthCrisis = MENTAL_HEALTH_CRISIS_KEYWORDS.some((k) => {
      const escaped = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      return new RegExp(`\\b${escaped}\\b`, 'i').test(cleaned)
    })
  }

  return { isEmergency: matchedKeywords.length > 0, matchedKeywords, isMentalHealthCrisis }
}

/**
 * Score a single clause against all symptom categories.
 * Uses per-match scoring: primary=0.15, secondary=0.08, bodyPart=0.10, condition=0.20.
 * Negated tokens are removed before synonym/body-part expansion.
 */
const scoreClause = (clauseText) => {
  const cleaned = removeNegated(clauseText)
  const expanded = synonymExpand(expandBodyPartSymptoms(cleaned))
  const intentScores = {}
  const extracted = new Set()
  const primaryMatched = {}

  Object.entries(SYMPTOM_CATEGORIES).forEach(([intent, category]) => {
    let score = 0
    const { primary, secondary } = category.seedKeywords
    let hasPrimaryMatch = false

    primary.forEach((phrase) => {
      if (phraseMatchesText(phrase, expanded)) {
        score += PRIMARY_MATCH_WEIGHT
        extracted.add(phrase)
        hasPrimaryMatch = true
      }
    })

    secondary.forEach((phrase) => {
      if (phraseMatchesText(phrase, expanded)) {
        score += SECONDARY_MATCH_WEIGHT
        extracted.add(phrase)
      }
    })

    // Body part scoring
    if (category.bodyParts) {
      category.bodyParts.forEach((bodyPart) => {
        if (phraseMatchesText(bodyPart, expanded)) {
          score += BODY_PART_MATCH_WEIGHT
        }
      })
    }

    // Condition name scoring
    if (category.conditions) {
      category.conditions.forEach((condition) => {
        const condLower = condition.toLowerCase()
        if (phraseMatchesText(condLower, expanded)) {
          score += CONDITION_NAME_WEIGHT
          extracted.add(condition)
        }
      })
    }

    // Conversational phrase scoring
    if (category.conversationalPhrases) {
      category.conversationalPhrases.forEach((phrase) => {
        if (phraseMatchesText(phrase, expanded)) {
          score += CONVERSATIONAL_PHRASE_WEIGHT
          extracted.add(phrase)
          hasPrimaryMatch = true
        }
      })
    }

    intentScores[intent] = Math.min(1, score)
    primaryMatched[intent] = hasPrimaryMatch
  })

  return { intentScores, extracted, primaryMatched }
}

const scoreIntent = (text) => {
  const normalizedFull = normalize(text)

  // Detect and translate Tagalog before scoring
  const { translated, isTagalog } = detectTagalog(normalizedFull)
  _lastInputTagalog = isTagalog
  const processText = isTagalog ? translated : normalizedFull

  if (!processText || tokenize(processText).length === 0) {
    return { intent: 'unknown', confidence: 0, extractedSymptoms: [], severity: null, duration: null }
  }

  // Emergency pre-check — always runs first
  const emergencyCheck = checkEmergency(processText)
  if (emergencyCheck.isEmergency) {
    return {
      intent: 'emergency',
      confidence: 0.95,
      extractedSymptoms: emergencyCheck.matchedKeywords,
      severity: 'severe',
      duration: null,
    }
  }

  // Obvious symptom shortcut — high confidence for clear single-symptom inputs
  const obvious = checkObviousSymptom(processText)
  if (obvious) {
    const category = SYMPTOM_CATEGORIES[obvious.intent]
    return {
      intent: obvious.intent,
      confidence: obvious.confidence,
      extractedSymptoms: [category ? category.label : obvious.intent],
      severity: null,
      duration: null,
    }
  }

  // Split on conjunctions for multi-symptom handling
  const clauses = processText.split(CONJUNCTIONS).filter((c) => c.trim() && !CONJUNCTIONS.test(c.trim()))
  if (clauses.length === 0) clauses.push(processText)

  // Aggregate scores across all clauses — take the max per intent
  const aggregatedScores = {}
  const allExtracted = new Set()
  const anyPrimaryMatched = {}

  clauses.forEach((clause) => {
    const trimmed = clause.trim()
    if (!trimmed) return
    const { intentScores, extracted, primaryMatched } = scoreClause(trimmed)
    extracted.forEach((s) => allExtracted.add(s))

    Object.entries(intentScores).forEach(([intent, score]) => {
      aggregatedScores[intent] = Math.max(aggregatedScores[intent] || 0, score)
    })
    Object.entries(primaryMatched).forEach(([intent, matched]) => {
      if (matched) anyPrimaryMatched[intent] = true
    })
  })

  // Also score the full text as one unit (catches phrases split across conjunctions)
  const { intentScores: fullScores, extracted: fullExtracted, primaryMatched: fullPrimary } = scoreClause(processText)
  fullExtracted.forEach((s) => allExtracted.add(s))
  Object.entries(fullScores).forEach(([intent, score]) => {
    aggregatedScores[intent] = Math.max(aggregatedScores[intent] || 0, score)
  })
  Object.entries(fullPrimary).forEach(([intent, matched]) => {
    if (matched) anyPrimaryMatched[intent] = true
  })

  // Apply minimum confidence floor if ANY primary keyword matched
  Object.entries(anyPrimaryMatched).forEach(([intent, matched]) => {
    if (matched && aggregatedScores[intent] < MIN_MATCH_CONFIDENCE) {
      aggregatedScores[intent] = MIN_MATCH_CONFIDENCE
    }
  })

  // Sort intents by score descending
  const sorted = Object.entries(aggregatedScores)
    .filter(([, score]) => score > 0)
    .sort((a, b) => b[1] - a[1])

  // Find best intent
  let bestIntent = 'unknown'
  let bestScore = 0
  let secondaryIntent = null
  let secondaryConfidence = 0

  if (sorted.length > 0) {
    bestIntent = sorted[0][0]
    bestScore = sorted[0][1]

    // Dual-category detection: two categories within DUAL_CATEGORY_THRESHOLD of each other
    if (sorted.length > 1) {
      const secondScore = sorted[1][1]
      if (secondScore >= SECONDARY_INTENT_MIN && (bestScore - secondScore) <= DUAL_CATEGORY_THRESHOLD) {
        secondaryIntent = sorted[1][0]
        secondaryConfidence = Number(secondScore.toFixed(2))
      }
    }
  }

  let confidence = bestScore
  confidence = Math.min(1, confidence)

  // If below threshold and no matches, return unknown
  if (confidence < CONFIDENCE_THRESHOLD || allExtracted.size === 0) {
    bestIntent = 'unknown'
    confidence = 0
    secondaryIntent = null
    secondaryConfidence = 0
  }

  // Extract severity and duration
  const severityKeywords = [
    'mild', 'slight', 'a little', 'moderate', 'quite', 'very', 'severe', 'extreme', 'unbearable', 'sharp', 'dull', 'constant', 'intermittent', 'comes and goes'
  ]
  const durationRegex = /(for\s+\d+\s+(seconds?|minutes?|hours?|days?|weeks?|months?)|since\s+(yesterday|today|this morning|last night|this evening|this afternoon)|(for\s+a\s+day|for\s+a\s+week|for\s+a\s+month))/i

  const severity = severityKeywords.find((word) => new RegExp(`\\b${word.replace(/\s+/g, '\\s+')}\\b`, 'i').test(text)) || null
  const durationMatch = text.match(durationRegex)
  const duration = durationMatch ? durationMatch[0] : null

  const result = {
    intent: bestIntent,
    confidence: Number(confidence.toFixed(2)),
    extractedSymptoms: Array.from(allExtracted),
    severity,
    duration,
  }

  // Include secondary intent if dual-category detected
  if (secondaryIntent) {
    result.secondaryIntent = secondaryIntent
    result.secondaryConfidence = secondaryConfidence
  }

  return result
}

export default {
  scoreIntent,
}
