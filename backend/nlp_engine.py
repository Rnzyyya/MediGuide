import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.naive_bayes import MultinomialNB
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import LabelEncoder
import re

# Try loading spaCy — optional, fallback to regex-based extraction
try:
    import spacy
    nlp = spacy.load("en_core_web_sm")
    HAS_SPACY = True
except Exception:
    HAS_SPACY = False

# ═══════════════════════════════════════════════════
# TRAINING DATA
# Each tuple is (symptom_description, category)
# ═══════════════════════════════════════════════════

TRAINING_DATA = [

    # RESPIRATORY
    ("i have a cough", "respiratory"),
    ("i keep coughing", "respiratory"),
    ("dry cough", "respiratory"),
    ("wet cough with phlegm", "respiratory"),
    ("i cannot stop coughing", "respiratory"),
    ("shortness of breath", "respiratory"),
    ("difficulty breathing", "respiratory"),
    ("i cant breathe well", "respiratory"),
    ("my chest feels tight", "respiratory"),
    ("wheezing when i breathe", "respiratory"),
    ("runny nose", "respiratory"),
    ("stuffy nose", "respiratory"),
    ("blocked nose", "respiratory"),
    ("congestion", "respiratory"),
    ("sore throat", "respiratory"),
    ("my throat hurts", "respiratory"),
    ("scratchy throat", "respiratory"),
    ("hoarse voice", "respiratory"),
    ("i lost my voice", "respiratory"),
    ("sneezing", "respiratory"),
    ("i have phlegm", "respiratory"),
    ("mucus in throat", "respiratory"),
    ("i think i have flu", "respiratory"),
    ("i have cold symptoms", "respiratory"),
    ("my lungs feel heavy", "respiratory"),
    ("i have asthma attack", "respiratory"),
    ("bronchitis", "respiratory"),
    ("i have pneumonia symptoms", "respiratory"),
    ("persistent cough for weeks", "respiratory"),
    ("coughing at night", "respiratory"),
    ("my nose wont stop running", "respiratory"),
    ("postnasal drip", "respiratory"),
    ("sinusitis", "respiratory"),
    ("my sinuses are blocked", "respiratory"),
    ("umuubo ako", "respiratory"),
    ("may sipon ako", "respiratory"),
    ("may ubo at sipon", "respiratory"),
    ("hirap huminga", "respiratory"),
    ("barado ang ilong", "respiratory"),
    ("masakit ang lalamunan", "respiratory"),
    ("paos ako", "respiratory"),

    # GASTROINTESTINAL
    ("stomach ache", "gastrointestinal"),
    ("my stomach hurts", "gastrointestinal"),
    ("abdominal pain", "gastrointestinal"),
    ("tummy ache", "gastrointestinal"),
    ("stomach cramps", "gastrointestinal"),
    ("nausea", "gastrointestinal"),
    ("i feel like vomiting", "gastrointestinal"),
    ("vomiting", "gastrointestinal"),
    ("throwing up", "gastrointestinal"),
    ("diarrhea", "gastrointestinal"),
    ("loose stool", "gastrointestinal"),
    ("watery stool", "gastrointestinal"),
    ("constipation", "gastrointestinal"),
    ("cannot poop", "gastrointestinal"),
    ("bloating", "gastrointestinal"),
    ("gas and flatulence", "gastrointestinal"),
    ("heartburn", "gastrointestinal"),
    ("acid reflux", "gastrointestinal"),
    ("indigestion", "gastrointestinal"),
    ("loss of appetite", "gastrointestinal"),
    ("i cannot eat", "gastrointestinal"),
    ("blood in stool", "gastrointestinal"),
    ("black stool", "gastrointestinal"),
    ("difficulty swallowing", "gastrointestinal"),
    ("jaundice yellow skin", "gastrointestinal"),
    ("my stomach feels weird", "gastrointestinal"),
    ("i keep running to the bathroom", "gastrointestinal"),
    ("food poisoning", "gastrointestinal"),
    ("stomach flu", "gastrointestinal"),
    ("lbm", "gastrointestinal"),
    ("i have loose bowel movement", "gastrointestinal"),
    ("sumasakit ang tiyan", "gastrointestinal"),
    ("nagtatae ako", "gastrointestinal"),
    ("nagsusuka ako", "gastrointestinal"),
    ("naduduwal ako", "gastrointestinal"),
    ("may lbm ako", "gastrointestinal"),
    ("kabag", "gastrointestinal"),

    # NEUROLOGICAL
    ("headache", "neurological"),
    ("my head hurts", "neurological"),
    ("migraine", "neurological"),
    ("severe headache", "neurological"),
    ("throbbing head pain", "neurological"),
    ("tension headache", "neurological"),
    ("dizziness", "neurological"),
    ("i feel dizzy", "neurological"),
    ("vertigo", "neurological"),
    ("the room is spinning", "neurological"),
    ("lightheaded", "neurological"),
    ("i feel like fainting", "neurological"),
    ("numbness in hands", "neurological"),
    ("numbness in feet", "neurological"),
    ("tingling sensation", "neurological"),
    ("pins and needles", "neurological"),
    ("tremor", "neurological"),
    ("my hands are shaking", "neurological"),
    ("seizure", "neurological"),
    ("i blacked out", "neurological"),
    ("loss of consciousness", "neurological"),
    ("memory loss", "neurological"),
    ("confusion", "neurological"),
    ("brain fog", "neurological"),
    ("blurred vision", "neurological"),
    ("double vision", "neurological"),
    ("slurred speech", "neurological"),
    ("my face is drooping", "neurological"),
    ("weakness on one side", "neurological"),
    ("stiff neck", "neurological"),
    ("my head is pounding", "neurological"),
    ("i have a splitting headache", "neurological"),
    ("i cannot concentrate", "neurological"),
    ("sumasakit ang ulo ko", "neurological"),
    ("nahihilo ako", "neurological"),
    ("nalulula ako", "neurological"),
    ("nangangalay ang kamay", "neurological"),
    ("migranya", "neurological"),

    # CARDIOVASCULAR
    ("chest pain", "cardiovascular"),
    ("my chest hurts", "cardiovascular"),
    ("heart racing", "cardiovascular"),
    ("palpitations", "cardiovascular"),
    ("my heart is pounding", "cardiovascular"),
    ("irregular heartbeat", "cardiovascular"),
    ("heart skipping beats", "cardiovascular"),
    ("shortness of breath on exertion", "cardiovascular"),
    ("ankle swelling", "cardiovascular"),
    ("leg swelling", "cardiovascular"),
    ("high blood pressure", "cardiovascular"),
    ("hypertension", "cardiovascular"),
    ("low blood pressure", "cardiovascular"),
    ("i feel faint when standing", "cardiovascular"),
    ("pain radiating to left arm", "cardiovascular"),
    ("jaw pain with chest tightness", "cardiovascular"),
    ("cold sweat", "cardiovascular"),
    ("i think i am having a heart attack", "cardiovascular"),
    ("my heart beats too fast", "cardiovascular"),
    ("my blood pressure is high", "cardiovascular"),
    ("altapresyon", "cardiovascular"),
    ("mataas ang blood pressure", "cardiovascular"),
    ("mabilis ang tibok ng puso", "cardiovascular"),
    ("sumasakit ang dibdib", "cardiovascular"),
    ("masakit ang puso", "cardiovascular"),

    # MUSCULOSKELETAL
    ("back pain", "musculoskeletal"),
    ("lower back pain", "musculoskeletal"),
    ("my back is killing me", "musculoskeletal"),
    ("joint pain", "musculoskeletal"),
    ("knee pain", "musculoskeletal"),
    ("hip pain", "musculoskeletal"),
    ("shoulder pain", "musculoskeletal"),
    ("neck pain", "musculoskeletal"),
    ("muscle pain", "musculoskeletal"),
    ("muscle ache", "musculoskeletal"),
    ("muscle stiffness", "musculoskeletal"),
    ("morning stiffness", "musculoskeletal"),
    ("swollen joint", "musculoskeletal"),
    ("joint swelling", "musculoskeletal"),
    ("muscle cramp", "musculoskeletal"),
    ("leg cramp", "musculoskeletal"),
    ("sprain", "musculoskeletal"),
    ("i twisted my ankle", "musculoskeletal"),
    ("pulled muscle", "musculoskeletal"),
    ("i cannot walk", "musculoskeletal"),
    ("difficulty walking", "musculoskeletal"),
    ("arthritis pain", "musculoskeletal"),
    ("gout", "musculoskeletal"),
    ("sciatica", "musculoskeletal"),
    ("herniated disc", "musculoskeletal"),
    ("my bones ache", "musculoskeletal"),
    ("i woke up stiff", "musculoskeletal"),
    ("sumasakit ang likod", "musculoskeletal"),
    ("masakit ang tuhod", "musculoskeletal"),
    ("masakit ang kasukasuan", "musculoskeletal"),
    ("nangangalay ang paa", "musculoskeletal"),
    ("napilay", "musculoskeletal"),

    # DERMATOLOGICAL
    ("skin rash", "dermatological"),
    ("rash all over body", "dermatological"),
    ("itchy skin", "dermatological"),
    ("i cannot stop scratching", "dermatological"),
    ("hives", "dermatological"),
    ("skin redness", "dermatological"),
    ("blisters on skin", "dermatological"),
    ("dry flaky skin", "dermatological"),
    ("acne", "dermatological"),
    ("pimples", "dermatological"),
    ("boil on skin", "dermatological"),
    ("infected wound", "dermatological"),
    ("wound not healing", "dermatological"),
    ("bruise", "dermatological"),
    ("lump under skin", "dermatological"),
    ("changing mole", "dermatological"),
    ("warts", "dermatological"),
    ("yellow skin", "dermatological"),
    ("pale skin", "dermatological"),
    ("white patches on skin", "dermatological"),
    ("hair loss", "dermatological"),
    ("alopecia", "dermatological"),
    ("yellow nails", "dermatological"),
    ("nail fungus", "dermatological"),
    ("eczema", "dermatological"),
    ("psoriasis", "dermatological"),
    ("ringworm", "dermatological"),
    ("may pantal ako", "dermatological"),
    ("nangangati ang balat", "dermatological"),
    ("namumula ang balat", "dermatological"),
    ("may bukol sa balat", "dermatological"),
    ("naglalaglag ang buhok", "dermatological"),

    # MENTAL HEALTH
    ("i feel anxious", "mental_health"),
    ("anxiety", "mental_health"),
    ("panic attack", "mental_health"),
    ("i feel depressed", "mental_health"),
    ("depression", "mental_health"),
    ("i feel sad all the time", "mental_health"),
    ("hopeless", "mental_health"),
    ("worthless", "mental_health"),
    ("i have no motivation", "mental_health"),
    ("stress", "mental_health"),
    ("i feel overwhelmed", "mental_health"),
    ("burnout", "mental_health"),
    ("insomnia", "mental_health"),
    ("i cannot sleep", "mental_health"),
    ("i sleep too much", "mental_health"),
    ("mood swings", "mental_health"),
    ("i am always irritable", "mental_health"),
    ("i hear voices", "mental_health"),
    ("paranoia", "mental_health"),
    ("i feel disconnected from reality", "mental_health"),
    ("i want to hurt myself", "mental_health"),
    ("suicidal thoughts", "mental_health"),
    ("eating disorder", "mental_health"),
    ("i feel empty inside", "mental_health"),
    ("i cry for no reason", "mental_health"),
    ("social anxiety", "mental_health"),
    ("phobia", "mental_health"),
    ("ptsd flashbacks", "mental_health"),
    ("malungkot ako", "mental_health"),
    ("depressed ako", "mental_health"),
    ("stressed ako", "mental_health"),
    ("hindi makatulog", "mental_health"),
    ("nag aalala ako", "mental_health"),
    ("ayoko na", "mental_health"),

    # ENDOCRINE
    ("excessive thirst", "endocrine"),
    ("i am always thirsty", "endocrine"),
    ("frequent urination from diabetes", "endocrine"),
    ("unexplained weight loss", "endocrine"),
    ("unexplained weight gain", "endocrine"),
    ("always tired and cold", "endocrine"),
    ("cold intolerance", "endocrine"),
    ("heat intolerance", "endocrine"),
    ("excessive sweating", "endocrine"),
    ("hair thinning", "endocrine"),
    ("dry skin and fatigue", "endocrine"),
    ("neck swelling", "endocrine"),
    ("goiter", "endocrine"),
    ("diabetes symptoms", "endocrine"),
    ("high blood sugar", "endocrine"),
    ("low blood sugar", "endocrine"),
    ("i feel shaky when i dont eat", "endocrine"),
    ("thyroid problems", "endocrine"),
    ("hypothyroidism", "endocrine"),
    ("hyperthyroidism", "endocrine"),
    ("pcos symptoms", "endocrine"),
    ("irregular periods and weight gain", "endocrine"),
    ("palagi akong nauuhaw", "endocrine"),
    ("mataas ang blood sugar", "endocrine"),
    ("may diabetes ako", "endocrine"),
    ("may thyroid ako", "endocrine"),
    ("namamaga ang leeg", "endocrine"),

    # URINARY
    ("painful urination", "urinary"),
    ("burning when urinating", "urinary"),
    ("it burns when i pee", "urinary"),
    ("frequent urination", "urinary"),
    ("i urinate too often", "urinary"),
    ("blood in urine", "urinary"),
    ("pink urine", "urinary"),
    ("dark urine", "urinary"),
    ("cloudy urine", "urinary"),
    ("foul smelling urine", "urinary"),
    ("foamy urine", "urinary"),
    ("i cannot urinate", "urinary"),
    ("urinary retention", "urinary"),
    ("weak urine stream", "urinary"),
    ("urine leaking", "urinary"),
    ("incontinence", "urinary"),
    ("kidney pain", "urinary"),
    ("flank pain", "urinary"),
    ("pelvic pain", "urinary"),
    ("i think i have uti", "urinary"),
    ("urinary tract infection", "urinary"),
    ("kidney stones", "urinary"),
    ("swollen face and legs reduced urine", "urinary"),
    ("masakit pag ihi", "urinary"),
    ("may dugo sa ihi", "urinary"),
    ("madalas umii", "urinary"),
    ("may UTI ako", "urinary"),
    ("masakit ang bato", "urinary"),

    # REPRODUCTIVE
    ("irregular period", "reproductive"),
    ("missed period", "reproductive"),
    ("heavy menstrual bleeding", "reproductive"),
    ("painful periods", "reproductive"),
    ("menstrual cramps", "reproductive"),
    ("abnormal vaginal discharge", "reproductive"),
    ("vaginal itching", "reproductive"),
    ("pain during intercourse", "reproductive"),
    ("pelvic pain", "reproductive"),
    ("breast lump", "reproductive"),
    ("breast pain", "reproductive"),
    ("nipple discharge", "reproductive"),
    ("erectile dysfunction", "reproductive"),
    ("testicular pain", "reproductive"),
    ("testicular swelling", "reproductive"),
    ("infertility", "reproductive"),
    ("i think i am pregnant", "reproductive"),
    ("pregnancy symptoms", "reproductive"),
    ("hot flashes", "reproductive"),
    ("menopause symptoms", "reproductive"),
    ("i may have an std", "reproductive"),
    ("irregular ang regla", "reproductive"),
    ("masakit ang regla", "reproductive"),
    ("may bukol sa suso", "reproductive"),
    ("baka buntis ako", "reproductive"),
    ("may pcos ako", "reproductive"),

    # EENT
    ("eye pain", "eent"),
    ("red eyes", "eent"),
    ("pink eye", "eent"),
    ("itchy eyes", "eent"),
    ("blurred vision", "eent"),
    ("seeing floaters", "eent"),
    ("eye discharge", "eent"),
    ("eye swelling", "eent"),
    ("ear pain", "eent"),
    ("earache", "eent"),
    ("ear discharge", "eent"),
    ("ringing in ears", "eent"),
    ("tinnitus", "eent"),
    ("hearing loss", "eent"),
    ("blocked ears", "eent"),
    ("nosebleed", "eent"),
    ("loss of smell", "eent"),
    ("loss of taste", "eent"),
    ("nasal congestion", "eent"),
    ("sinus pain", "eent"),
    ("sore throat", "eent"),
    ("swollen tonsils", "eent"),
    ("difficulty swallowing", "eent"),
    ("hoarse voice", "eent"),
    ("masakit ang mata", "eent"),
    ("namumula ang mata", "eent"),
    ("sumasakit ang tenga", "eent"),
    ("may ingay sa tenga", "eent"),
    ("nagdudugo ang ilong", "eent"),
    ("wala akong amoy", "eent"),
    ("namamaga ang tonsil", "eent"),

    # INFECTIOUS
    ("fever", "infectious"),
    ("high temperature", "infectious"),
    ("i have a high fever", "infectious"),
    ("chills and fever", "infectious"),
    ("body ache with fever", "infectious"),
    ("sweating with fever", "infectious"),
    ("night sweats", "infectious"),
    ("swollen lymph nodes", "infectious"),
    ("rash with fever", "infectious"),
    ("i think i have dengue", "infectious"),
    ("dengue symptoms", "infectious"),
    ("fever for 3 days", "infectious"),
    ("malaria symptoms", "infectious"),
    ("typhoid symptoms", "infectious"),
    ("i was bitten by mosquito and have fever", "infectious"),
    ("i went through flood water and now have fever", "infectious"),
    ("leptospirosis symptoms", "infectious"),
    ("covid symptoms", "infectious"),
    ("i may have covid", "infectious"),
    ("flu symptoms", "infectious"),
    ("loss of appetite with fever", "infectious"),
    ("my fever wont go down", "infectious"),
    ("recurring fever", "infectious"),
    ("nilalagnat ako", "infectious"),
    ("may lagnat ako", "infectious"),
    ("lagnat at ubo", "infectious"),
    ("nanginginig ako", "infectious"),
    ("masakit ang buong katawan", "infectious"),
    ("may dengue symptoms ako", "infectious"),
]

# ═══════════════════════════════════════════════════
# CATEGORY INFORMATION
# ═══════════════════════════════════════════════════

CATEGORIES = {
    "respiratory": {
        "label": "Respiratory",
        "doctor": "Pulmonologist or General Practitioner",
        "conditions": [
            "Common Cold", "Influenza", "COVID-19", "Asthma",
            "Bronchitis", "Pneumonia", "Sinusitis", "Allergic Rhinitis",
            "COPD", "Tuberculosis", "Whooping Cough", "Laryngitis",
        ],
        "self_care": [
            "Rest and drink at least 8-10 glasses of water daily",
            "Use steam inhalation to relieve congestion",
            "Gargle with warm salt water for sore throat",
            "Use a humidifier in your room",
            "Elevate your head while sleeping",
            "Avoid smoke and pollutants",
            "Take honey and lemon in warm water",
        ],
        "urgency_keywords": {
            "EMERGENCY": [
                "cannot breathe", "not breathing", "lips blue",
                "coughing blood", "choking",
            ],
            "HIGH": [
                "difficulty breathing at rest", "breathless talking",
                "severe wheezing",
            ],
            "MEDIUM": [
                "persistent cough weeks", "fever with cough",
                "night sweats with cough",
            ],
        },
    },
    "gastrointestinal": {
        "label": "Gastrointestinal",
        "doctor": "Gastroenterologist or General Practitioner",
        "conditions": [
            "Gastritis", "Peptic Ulcer", "GERD", "IBS",
            "Food Poisoning", "Gastroenteritis", "Appendicitis",
            "Gallstones", "Hepatitis", "Crohn's Disease",
            "Ulcerative Colitis", "Pancreatitis",
        ],
        "self_care": [
            "Eat small frequent meals",
            "Follow a bland diet: rice bananas toast",
            "Stay hydrated especially with diarrhea",
            "Avoid spicy fatty and acidic foods",
            "Do not lie down after eating",
            "Try probiotics like yogurt",
        ],
        "urgency_keywords": {
            "EMERGENCY": [
                "vomiting blood", "blood in vomit",
                "black tarry stool", "rigid abdomen",
            ],
            "HIGH": [
                "blood in stool", "severe abdominal pain",
                "cannot keep food down 24 hours",
            ],
            "MEDIUM": [
                "persistent nausea", "recurring stomach pain",
                "unexplained weight loss",
            ],
        },
    },
    "neurological": {
        "label": "Neurological",
        "doctor": "Neurologist or General Practitioner",
        "conditions": [
            "Tension Headache", "Migraine", "Vertigo",
            "Stroke", "TIA", "Epilepsy", "Concussion",
            "Meningitis", "Parkinson's Disease", "Multiple Sclerosis",
            "Peripheral Neuropathy", "Bell's Palsy",
        ],
        "self_care": [
            "Rest in a quiet dark room for migraines",
            "Apply cold or warm compress to head",
            "Stay hydrated",
            "Avoid bright screens and loud noises",
            "Practice stress management",
            "Maintain regular sleep schedule",
        ],
        "urgency_keywords": {
            "EMERGENCY": [
                "stroke", "seizure", "face drooping",
                "unconscious", "sudden severe headache",
                "sudden vision loss", "sudden arm weakness",
            ],
            "HIGH": [
                "sudden confusion", "sudden numbness",
                "first ever severe headache", "head injury",
            ],
            "MEDIUM": [
                "frequent headaches", "persistent dizziness",
                "tingling lasting days", "memory concerns",
            ],
        },
    },
    "cardiovascular": {
        "label": "Cardiovascular",
        "doctor": "Cardiologist or General Practitioner",
        "conditions": [
            "Hypertension", "Heart Attack", "Angina",
            "Arrhythmia", "Heart Failure", "DVT",
            "Anemia", "Atherosclerosis", "Pericarditis",
            "Cardiomyopathy",
        ],
        "self_care": [
            "Rest and avoid physical exertion",
            "Monitor blood pressure at home",
            "Follow a low sodium low fat diet",
            "Avoid caffeine alcohol and smoking",
            "Take prescribed medications consistently",
            "Manage stress through relaxation",
        ],
        "urgency_keywords": {
            "EMERGENCY": [
                "chest pain", "heart attack", "cannot breathe chest",
                "left arm pain", "jaw pain chest", "cold sweat chest",
            ],
            "HIGH": [
                "heart racing above 150", "fainting heart",
                "severe shortness of breath", "sudden leg pain",
            ],
            "MEDIUM": [
                "mild palpitations", "occasional dizziness",
                "mild ankle swelling", "newly diagnosed hypertension",
            ],
        },
    },
    "musculoskeletal": {
        "label": "Musculoskeletal",
        "doctor": "Orthopedic Doctor or Rheumatologist",
        "conditions": [
            "Osteoarthritis", "Rheumatoid Arthritis", "Gout",
            "Fibromyalgia", "Sciatica", "Herniated Disc",
            "Muscle Strain", "Ligament Sprain", "Osteoporosis",
            "Tendinitis", "Bursitis", "Plantar Fasciitis",
        ],
        "self_care": [
            "Apply ice first 48 hours then heat",
            "Rest the affected area",
            "Elevate swollen limbs",
            "Do gentle range of motion exercises",
            "Maintain good posture",
            "Use proper lifting technique",
        ],
        "urgency_keywords": {
            "EMERGENCY": [
                "bone deformed", "open fracture",
                "cannot move limb after injury",
                "loss of bladder control back pain",
            ],
            "HIGH": [
                "sudden severe joint pain", "joint locked",
                "severe swelling bruising after injury",
            ],
            "MEDIUM": [
                "persistent joint pain weeks",
                "morning stiffness lasting hours",
                "joint pain with fever",
            ],
        },
    },
    "dermatological": {
        "label": "Dermatological",
        "doctor": "Dermatologist or General Practitioner",
        "conditions": [
            "Eczema", "Psoriasis", "Acne", "Urticaria",
            "Cellulitis", "Ringworm", "Chickenpox",
            "Shingles", "Rosacea", "Vitiligo",
            "Melanoma", "Contact Dermatitis",
        ],
        "self_care": [
            "Keep skin clean and moisturized",
            "Avoid scratching",
            "Use gentle unscented soap",
            "Apply cool compress for itching",
            "Wear loose breathable clothing",
            "Avoid known allergens",
        ],
        "urgency_keywords": {
            "EMERGENCY": [
                "rash spreading with difficulty breathing",
                "throat swelling with rash",
                "rash after medication whole body",
            ],
            "HIGH": [
                "rapidly spreading rash", "rash with high fever",
                "infected wound red streaks spreading",
            ],
            "MEDIUM": [
                "persistent unexplained rash",
                "infected skin wound", "changing mole",
            ],
        },
    },
    "mental_health": {
        "label": "Mental Health",
        "doctor": "Psychiatrist or Psychologist",
        "conditions": [
            "Major Depressive Disorder", "Anxiety Disorder",
            "Panic Disorder", "Bipolar Disorder",
            "OCD", "PTSD", "Schizophrenia",
            "ADHD", "Insomnia", "Burnout",
            "Social Anxiety", "Eating Disorders",
        ],
        "self_care": [
            "Talk to someone you trust",
            "Practice deep breathing exercises",
            "Maintain regular sleep schedule",
            "Exercise for at least 30 minutes daily",
            "Limit social media consumption",
            "Seek professional help — it is a sign of strength",
        ],
        "urgency_keywords": {
            "EMERGENCY": [
                "suicidal", "want to die", "kill myself",
                "end my life", "hurt myself", "self harm",
            ],
            "HIGH": [
                "severe depression cannot function",
                "first psychotic episode",
                "complete loss of touch with reality",
            ],
            "MEDIUM": [
                "moderate depression daily life",
                "anxiety attacks weekly",
                "significant sleep disturbance",
            ],
        },
    },
    "endocrine": {
        "label": "Endocrine and Metabolic",
        "doctor": "Endocrinologist or General Practitioner",
        "conditions": [
            "Type 1 Diabetes", "Type 2 Diabetes",
            "Hypothyroidism", "Hyperthyroidism",
            "PCOS", "Cushing Syndrome",
            "Addison Disease", "Goiter",
            "Metabolic Syndrome", "Hypoglycemia",
        ],
        "self_care": [
            "Monitor blood sugar regularly",
            "Follow a low glycemic index diet",
            "Exercise regularly",
            "Take medications consistently",
            "Maintain healthy weight",
            "Get adequate sleep",
        ],
        "urgency_keywords": {
            "EMERGENCY": [
                "blood sugar above 400", "blood sugar below 50",
                "diabetic unconscious", "thyroid storm",
            ],
            "HIGH": [
                "blood sugar consistently above 300",
                "severe hypoglycemia", "rapid heart rate thyroid",
            ],
            "MEDIUM": [
                "newly diagnosed diabetes symptoms",
                "thyroid symptoms daily life",
                "unexplained weight changes",
            ],
        },
    },
    "urinary": {
        "label": "Urinary and Kidney",
        "doctor": "Urologist or Nephrologist",
        "conditions": [
            "Urinary Tract Infection", "Kidney Stones",
            "Kidney Infection", "Bladder Infection",
            "Prostatitis", "Chronic Kidney Disease",
            "Overactive Bladder", "Urinary Incontinence",
            "Bladder Cancer", "Kidney Cancer",
        ],
        "self_care": [
            "Drink 2-3 liters of water daily",
            "Urinate frequently do not hold",
            "Wipe front to back",
            "Urinate after intercourse",
            "Avoid caffeine and alcohol",
            "Wear breathable cotton underwear",
        ],
        "urgency_keywords": {
            "EMERGENCY": [
                "no urine output 12 hours",
                "complete urinary retention",
                "high fever severe kidney pain",
            ],
            "HIGH": [
                "blood in urine", "kidney infection symptoms",
                "severe flank pain kidney stone",
            ],
            "MEDIUM": [
                "uti symptoms", "frequent painful urination",
                "recurring kidney stones",
            ],
        },
    },
    "reproductive": {
        "label": "Reproductive Health",
        "doctor": "OB-GYN or Urologist",
        "conditions": [
            "PCOS", "Endometriosis", "Uterine Fibroids",
            "Ovarian Cysts", "Cervical Cancer",
            "Breast Cancer", "Ectopic Pregnancy",
            "STI STD", "Erectile Dysfunction",
            "Testicular Cancer", "Vaginitis",
        ],
        "self_care": [
            "Track menstrual cycle",
            "Practice safe sex",
            "Do monthly self breast examination",
            "Attend regular checkups",
            "Maintain good hygiene",
            "Take folic acid if planning pregnancy",
        ],
        "urgency_keywords": {
            "EMERGENCY": [
                "severe sudden pelvic pain ectopic",
                "heavy bleeding pad per hour",
                "testicular pain sudden severe",
            ],
            "HIGH": [
                "abnormal uterine bleeding",
                "suspected ectopic pregnancy",
                "new breast lump",
            ],
            "MEDIUM": [
                "irregular periods", "abnormal discharge",
                "pelvic pain not severe",
            ],
        },
    },
    "eent": {
        "label": "Eye Ear Nose and Throat",
        "doctor": "ENT Specialist or Ophthalmologist",
        "conditions": [
            "Conjunctivitis", "Glaucoma", "Cataracts",
            "Otitis Media", "Tinnitus", "Hearing Loss",
            "Sinusitis", "Tonsillitis", "Laryngitis",
            "Meniere Disease", "Nasal Polyps",
            "Retinal Detachment",
        ],
        "self_care": [
            "Do not rub eyes if irritated",
            "Use warm compress for eye or ear pain",
            "Gargle warm salt water for sore throat",
            "Use saline nasal spray",
            "Avoid loud noises",
            "Stay hydrated",
        ],
        "urgency_keywords": {
            "EMERGENCY": [
                "sudden complete vision loss",
                "eye injury object embedded",
                "throat swelling cannot breathe",
            ],
            "HIGH": [
                "sudden vision changes", "eye trauma",
                "severe ear pain with fever",
                "severe nosebleed cannot stop",
            ],
            "MEDIUM": [
                "persistent ear infection",
                "gradual hearing loss",
                "chronic sinusitis",
            ],
        },
    },
    "infectious": {
        "label": "Infectious Disease",
        "doctor": "Infectious Disease Specialist or General Practitioner",
        "conditions": [
            "Dengue Fever", "Malaria", "Typhoid Fever",
            "COVID-19", "Influenza", "Hepatitis",
            "Leptospirosis", "Tuberculosis",
            "Chickenpox", "Measles", "Sepsis",
            "HIV AIDS",
        ],
        "self_care": [
            "Rest and stay well hydrated",
            "Monitor temperature every 4-6 hours",
            "Take paracetamol for fever not aspirin",
            "Eat light easily digestible foods",
            "Isolate if contagious illness suspected",
            "Wash hands frequently",
        ],
        "urgency_keywords": {
            "EMERGENCY": [
                "fever stiff neck headache",
                "fever skin bleeding",
                "fever infant under 3 months",
                "suspected sepsis", "fever above 40",
            ],
            "HIGH": [
                "fever above 39.5 not responding",
                "fever more than 5 days",
                "fever after travel malaria area",
            ],
            "MEDIUM": [
                "fever 38 to 39.5",
                "fever body ache fatigue",
                "suspected flu or covid",
            ],
        },
    },
}

# ═══════════════════════════════════════════════════
# EMERGENCY PHRASES
# ═══════════════════════════════════════════════════

EMERGENCY_PHRASES = [
    "chest pain", "heart attack", "cannot breathe",
    "cant breathe", "not breathing", "stopped breathing",
    "lips turning blue", "lips are blue", "choking",
    "stroke", "face drooping", "sudden vision loss",
    "seizure", "convulsion", "unconscious", "unresponsive",
    "severe bleeding", "bleeding wont stop",
    "coughing blood", "vomiting blood",
    "suicidal", "want to die", "kill myself",
    "end my life", "hurt myself", "self harm",
    "throat closing", "throat swelling", "anaphylaxis",
    "overdose", "poisoning", "swallowed poison",
    "baby not breathing", "infant not breathing",
    "fever above 40", "blood sugar very low",
    "diabetic unconscious",
]

MENTAL_HEALTH_CRISIS_PHRASES = [
    "suicidal", "want to die", "kill myself",
    "end my life", "hurt myself", "self harm",
    "cutting myself", "want to end it",
]

# ═══════════════════════════════════════════════════
# TAGALOG TRANSLATION MAP
# ═══════════════════════════════════════════════════

TAGALOG_MAP = {
    "sumasakit ang ulo": "headache head pain",
    "masakit ang ulo": "headache head pain",
    "masakit ulo": "headache",
    "nahihilo ako": "dizzy dizziness",
    "nahihilo": "dizzy dizziness vertigo",
    "nalulula": "vertigo spinning dizzy",
    "migranya": "migraine",
    "umuubo ako": "cough coughing",
    "umuubo": "cough",
    "may ubo ako": "i have a cough",
    "may ubo": "cough",
    "may sipon ako": "runny nose cold congestion",
    "may sipon": "runny nose congestion",
    "barado ang ilong": "blocked nose stuffy nose",
    "hirap huminga": "difficulty breathing shortness of breath",
    "nahihirapan huminga": "shortness of breath",
    "may plema": "phlegm mucus cough",
    "masakit ang lalamunan": "sore throat",
    "paos ako": "hoarse voice",
    "nilalagnat ako": "fever high temperature",
    "nilalagnat": "fever",
    "may lagnat ako": "fever high temperature",
    "may lagnat": "fever",
    "mataas ang lagnat": "high fever",
    "nanginginig ako": "chills shivering fever",
    "nanginginig": "chills",
    "nanghihina ako": "weakness fatigue",
    "nanghihina": "weakness",
    "walang lakas": "fatigue no energy",
    "sumasakit ang tiyan": "stomach ache abdominal pain",
    "masakit ang tiyan": "stomach pain",
    "masakit tiyan": "stomach ache",
    "nagtatae ako": "diarrhea",
    "nagtatae": "diarrhea",
    "may lbm ako": "loose bowel movement diarrhea",
    "may lbm": "diarrhea",
    "lbm": "loose bowel movement diarrhea",
    "nagsusuka ako": "vomiting",
    "nagsusuka": "vomiting",
    "naduduwal ako": "nausea",
    "naduduwal": "nausea",
    "kabag": "bloating gas",
    "sumasakit ang dibdib": "chest pain",
    "masakit ang dibdib": "chest pain",
    "mabilis ang tibok ng puso": "heart racing palpitations",
    "mataas ang blood pressure": "high blood pressure hypertension",
    "mataas ang bp": "hypertension",
    "altapresyon": "hypertension high blood pressure",
    "sumasakit ang likod": "back pain",
    "masakit ang likod": "back pain",
    "masakit ang tuhod": "knee pain",
    "masakit ang balikat": "shoulder pain",
    "masakit ang kasukasuan": "joint pain",
    "pananakit ng kasukasuan": "joint pain arthralgia",
    "pananakit ng kalamnan": "muscle pain myalgia",
    "nangangalay": "numbness tingling",
    "nangangalay ang kamay": "hand numbness",
    "nangangalay ang paa": "foot numbness",
    "napilay": "sprain",
    "may pantal": "rash skin rash",
    "nangangati ang balat": "itchy skin",
    "nangangati": "itching",
    "namumula ang balat": "skin redness",
    "may sugat": "wound",
    "namamaga": "swelling",
    "may bukol": "lump",
    "madilaw ang balat": "jaundice yellow skin",
    "naninilaw": "jaundice",
    "naglalaglag ang buhok": "hair loss",
    "malungkot ako": "sad depressed",
    "malungkot": "sad depression",
    "depressed ako": "depressed depression",
    "stressed ako": "stressed stress",
    "nag aalala ako": "anxious worried anxiety",
    "hindi makatulog": "insomnia cannot sleep",
    "walang tulog": "insomnia",
    "ayoko na": "hopeless giving up depression",
    "palagi akong nauuhaw": "excessive thirst",
    "mataas ang blood sugar": "high blood sugar diabetes",
    "may diabetes ako": "diabetes",
    "may thyroid ako": "thyroid",
    "namamaga ang leeg": "neck swelling goiter",
    "masakit pag ihi": "painful urination burning",
    "madalas umii": "frequent urination",
    "may dugo sa ihi": "blood in urine",
    "may uti ako": "urinary tract infection",
    "masakit ang bato": "kidney pain",
    "irregular ang regla": "irregular period",
    "masakit ang regla": "menstrual cramps",
    "may bukol sa suso": "breast lump",
    "baka buntis": "possibly pregnant",
    "masakit ang mata": "eye pain",
    "namumula ang mata": "red eyes",
    "sumasakit ang tenga": "ear pain",
    "may ingay sa tenga": "tinnitus ringing ears",
    "nagdudugo ang ilong": "nosebleed",
    "wala akong amoy": "loss of smell",
    "namamaga ang tonsil": "swollen tonsils",
    "may dengue symptoms": "dengue fever",
    "baka may dengue": "dengue fever",
    "ubo at sipon": "cough cold respiratory",
    "lagnat at ubo": "fever cough infectious",
}

# ═══════════════════════════════════════════════════
# NLP ENGINE CLASS
# ═══════════════════════════════════════════════════


class MediGuideNLP:
    def __init__(self):
        self.classifier = None
        self.label_encoder = LabelEncoder()
        self.is_trained = False
        self._train()

    def _train(self):
        texts = [item[0] for item in TRAINING_DATA]
        labels = [item[1] for item in TRAINING_DATA]

        encoded_labels = self.label_encoder.fit_transform(labels)

        self.classifier = Pipeline([
            ("tfidf", TfidfVectorizer(
                ngram_range=(1, 3),
                min_df=1,
                max_features=10000,
                sublinear_tf=True,
            )),
            ("clf", MultinomialNB(alpha=0.1)),
        ])

        self.classifier.fit(texts, encoded_labels)
        self.is_trained = True
        print(f"NLP model trained on {len(texts)} examples")
        print(f"Categories: {list(self.label_encoder.classes_)}")

    def translate_tagalog(self, text):
        translated = text.lower().strip()
        was_translated = False

        sorted_phrases = sorted(
            TAGALOG_MAP.keys(),
            key=len,
            reverse=True,
        )

        for phrase in sorted_phrases:
            if phrase in translated:
                translated = translated.replace(
                    phrase,
                    TAGALOG_MAP[phrase],
                )
                was_translated = True

        return translated, was_translated

    def check_emergency(self, text):
        normalized = text.lower()

        for phrase in MENTAL_HEALTH_CRISIS_PHRASES:
            if phrase in normalized:
                return "MENTAL_HEALTH_CRISIS"

        for phrase in EMERGENCY_PHRASES:
            if phrase in normalized:
                return "EMERGENCY"

        return None

    def extract_symptoms(self, text, intent):
        symptoms = []
        skip_words = [
            "i", "me", "my", "we", "you", "it",
            "the", "a", "an", "this", "that",
            "something", "anything", "everything",
        ]

        if HAS_SPACY:
            doc = nlp(text)
            for chunk in doc.noun_chunks:
                chunk_text = chunk.text.lower()
                if chunk_text not in skip_words and len(chunk_text) > 2:
                    symptoms.append(chunk_text)
        else:
            # Fallback: extract meaningful words via regex
            words = re.findall(r'\b[a-z]{3,}\b', text.lower())
            stop = set(skip_words + [
                'have', 'feel', 'been', 'really', 'very',
                'also', 'like', 'just', 'some', 'with',
                'from', 'for', 'and', 'but', 'not',
                'can', 'when', 'what', 'how', 'are',
                'was', 'has', 'had', 'does', 'did',
            ])
            symptoms = [w for w in words if w not in stop][:3]

        if not symptoms:
            symptoms = [text[:50]]

        return symptoms[:3]

    def determine_urgency(self, intent, symptoms_text, severity):
        category = CATEGORIES.get(intent, {})
        urgency_keywords = category.get("urgency_keywords", {})

        combined_text = symptoms_text.lower()

        for trigger in urgency_keywords.get("EMERGENCY", []):
            if trigger in combined_text:
                return "EMERGENCY"

        if severity == "severe":
            high_triggers = urgency_keywords.get("HIGH", [])
            if any(t in combined_text for t in high_triggers):
                return "EMERGENCY"
            return "HIGH"

        if severity == "moderate":
            medium_triggers = urgency_keywords.get("MEDIUM", [])
            if any(t in combined_text for t in medium_triggers):
                return "HIGH"
            return "MEDIUM"

        high_triggers = urgency_keywords.get("HIGH", [])
        if any(t in combined_text for t in high_triggers):
            return "HIGH"

        return "LOW"

    def classify(self, text):
        if not self.is_trained:
            return None

        translated, was_tagalog = self.translate_tagalog(text)

        probabilities = self.classifier.predict_proba([translated])[0]
        predicted_index = np.argmax(probabilities)
        confidence = float(probabilities[predicted_index])
        intent = self.label_encoder.inverse_transform([predicted_index])[0]

        symptoms = self.extract_symptoms(translated, intent)

        top_2_indices = np.argsort(probabilities)[-2:][::-1]
        top_categories = [
            {
                "intent": self.label_encoder.inverse_transform([i])[0],
                "confidence": float(probabilities[i]),
            }
            for i in top_2_indices
        ]

        return {
            "intent": intent,
            "confidence": confidence,
            "extracted_symptoms": symptoms,
            "was_tagalog": was_tagalog,
            "top_categories": top_categories,
            "translated_text": translated if was_tagalog else None,
        }


# Initialize the NLP engine once when Flask starts
mediguide_nlp = MediGuideNLP()
