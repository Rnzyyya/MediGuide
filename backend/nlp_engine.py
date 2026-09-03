import csv
import os
import re
from collections import Counter, defaultdict
from pathlib import Path

import joblib
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import FeatureUnion, Pipeline


DATASET_PATH = Path(
    os.getenv(
        "ORTHO_DATASET_PATH",
        Path(__file__).resolve().parent / "data" / "orthopedic_dataset_curated.csv",
    )
)
MODEL_PATH = Path(
    os.getenv(
        "ORTHO_MODEL_PATH",
        Path(__file__).resolve().parent / "data" / "orthopedic_nlp.joblib",
    )
)
SUPPLEMENTAL_DATASET_PATH = Path(
    os.getenv(
        "ORTHO_UTTERANCE_DATASET_PATH",
        Path(__file__).resolve().parent / "data" / "orthopedic_utterances_bilingual.csv",
    )
)
MODEL_VERSION = 2

RED_FLAGS = [
    "bone sticking out",
    "open fracture",
    "severe bleeding",
    "cannot feel",
    "numb after injury",
    "limb is blue",
    "cannot move",
    "cannot walk",
    "deformed",
    "deformity",
    "loss of bladder",
    "loss of bowel",
    "car accident",
    "after accident",
    "hindi makalakad",
    "hindi maigalaw",
    "nakalabas ang buto",
    "malakas ang pagdurugo",
]

RED_FLAG_PATTERNS = [
    r"\bbone (?:is )?sticking out\b",
    r"\bopen fracture\b",
    r"\b(?:heavy|severe|uncontrolled) bleeding\b",
    r"\b(?:limb|arm|hand|leg|foot|finger|toe).{0,18}\b(?:blue|pale|cold)\b",
    r"\b(?:blue|pale|cold).{0,18}\b(?:limb|arm|hand|leg|foot|finger|toe)\b",
    r"\b(?:cannot|can't|unable to) (?:move|walk|stand)\b.{0,30}\b(?:injury|fall|fell|accident|hit|twisted)\b",
    r"\b(?:injury|fall|fell|accident|hit|twisted)\b.{0,30}\b(?:cannot|can't|unable to) (?:move|walk|stand)\b",
    r"\b(?:deformed|deformity|odd angle|changed shape)\b.{0,30}\b(?:injury|fall|accident|hit)\b",
    r"\b(?:loss|lost|difficulty|unable).{0,15}\b(?:bladder|bowel)\b",
    r"\b(?:bladder|bowel).{0,15}\b(?:trouble|difficulty|loss|control|retention)\b",
    r"\b(?:saddle|groin|inner thigh).{0,15}\b(?:numb|numbness)\b",
    r"\b(?:hindi|di) (?:ako )?(?:maka)?lakad\b.{0,35}\b(?:aksidente|nahulog|nadulas|madulas|injury)\b",
    r"\b(?:aksidente|nahulog|nadulas|madulas|injury)\b.{0,35}\b(?:hindi|di) (?:ako )?(?:maka)?lakad\b",
    r"\b(?:hindi|di) (?:ko )?maigalaw\b.{0,35}\b(?:aksidente|nahulog|nadulas|injury)\b",
    r"\b(?:tabingi|baluktot).{0,30}\b(?:aksidente|nahulog|nadulas|injury)\b",
    r"\b(?:nakalabas|lumalabas) ang buto\b",
    r"\bmalakas ang pagdurugo\b",
    r"\b(?:hindi|di) (?:ko )?(?:maramdaman|makapa)\b.{0,30}\b(?:kamay|braso|binti|paa|daliri)\b",
    r"\b(?:kamay|braso|binti|paa|daliri)\b.{0,30}\b(?:namumutla|nangingitim|nanlalamig)\b",
    r"\b(?:walang|nawalan ng|hindi makontrol ang)\b.{0,20}\b(?:ihi|pag-ihi|dumi|pagdumi)\b",
    r"\b(?:manhid|pamamanhid|namamanhid)\b.{0,20}\b(?:singit|hita|puwitan)\b",
    r"\b(?:lost|loss of|cannot|can't) (?:all )?(?:feeling|sensation)\b.{0,30}\b(?:arm|hand|leg|foot|finger|toe)\b",
    r"\b(?:maputla|malamig|nanlalamig|nangingitim)\b.{0,25}\b(?:kamay|braso|binti|paa|daliri)\b",
]

URGENT_PATTERNS = [
    r"\b(?:fever|chills)\b.{0,40}\b(?:hot|red|swollen|swelling)\b.{0,20}\b(?:joint|knee|ankle|elbow|wrist|shoulder|hip)\b",
    r"\b(?:hot|red|swollen|swelling)\b.{0,25}\b(?:joint|knee|ankle|elbow|wrist|shoulder|hip)\b.{0,40}\b(?:fever|chills)\b",
    r"\b(?:lagnat|giniginaw)\b.{0,40}\b(?:mainit|mapula|namamaga)\b.{0,25}\b(?:kasukasuan|tuhod|bukong|siko|pulso|balikat|balakang)\b",
    r"\b(?:mainit|mapula|namamaga)\b.{0,25}\b(?:kasukasuan|tuhod|bukong|siko|pulso|balikat|balakang)\b.{0,40}\b(?:lagnat|giniginaw)\b",
    r"\b(?:new|sudden)\b.{0,25}\b(?:weakness|numbness)\b.{0,25}\b(?:arm|leg|hand|foot)\b",
    r"\b(?:biglang|bagong)\b.{0,25}\b(?:nanghina|panghihina|pamamanhid|namamanhid)\b.{0,25}\b(?:braso|binti|kamay|paa)\b",
    r"\b(?:nilalagnat|may lagnat)\b.{0,45}\b(?:mainit|mapula|namamaga|namamagang)\b.{0,25}\b(?:kasukasuan|tuhod|bukong|siko|pulso|balikat|balakang)\b",
    r"\b(?:suddenly)\b.{0,25}\b(?:weak|weakness|numb|numbness)\b.{0,25}\b(?:arm|leg|hand|foot)\b",
]

MENTAL_HEALTH_CRISIS_PHRASES = [
    "suicidal",
    "want to die",
    "kill myself",
    "end my life",
    "hurt myself",
    "self harm",
    "ayoko na mabuhay",
]

TAGALOG_HINTS = [
    "ako",
    "ko",
    "ang",
    "ng",
    "sa",
    "may",
    "masakit",
    "sakit",
    "namamaga",
    "napilay",
    "nabali",
    "buto",
    "tuhod",
    "likod",
    "balikat",
    "kamay",
    "paa",
    "leeg",
    "kasu-kasuan",
    "kasukasuan",
    "kalamnan",
]

BODY_PARTS_TL = {
    "tuhod": "knee",
    "likod": "back",
    "ibabang likod": "low back",
    "leeg": "neck",
    "balikat": "shoulder",
    "braso": "arm",
    "siko": "elbow",
    "pulso": "wrist",
    "kamay": "hand",
    "daliri": "finger",
    "balakang": "hip",
    "hita": "leg",
    "binti": "leg",
    "bukong bukong": "ankle",
    "bukong-bukong": "ankle",
    "paa": "foot",
    "daliri ng paa": "toe",
    "kasukasuan": "joint",
    "kasu-kasuan": "joint",
    "kalamnan": "muscle",
    "buto": "bone",
    "tadyang": "rib",
    "sakong": "heel",
    "panga": "jaw joint",
}

TAGALOG_PHRASES = {
    "masakit ang tuhod": "knee pain",
    "sakit ng tuhod": "knee pain",
    "namamaga ang tuhod": "knee swelling",
    "naninigas ang tuhod": "knee stiffness",
    "mahina ang tuhod": "knee weakness",
    "masakit ang likod": "back pain",
    "sakit ng likod": "back pain",
    "masakit ang ibabang likod": "low back pain",
    "sakit ng ibabang likod": "low back pain",
    "pananakit ng likod": "back pain",
    "naninigas ang likod": "back stiffness",
    "masakit ang leeg": "neck pain",
    "sakit ng leeg": "neck pain",
    "naninigas ang leeg": "neck stiffness",
    "masakit ang balikat": "shoulder pain",
    "sakit ng balikat": "shoulder pain",
    "namamaga ang balikat": "shoulder swelling",
    "masakit ang braso": "arm pain",
    "sakit ng braso": "arm pain",
    "namamaga ang braso": "arm swelling",
    "masakit ang siko": "elbow pain",
    "namamaga ang siko": "elbow swelling",
    "masakit ang pulso": "wrist pain",
    "namamaga ang pulso": "wrist swelling",
    "masakit ang kamay": "hand or finger pain",
    "namamaga ang kamay": "hand or finger swelling",
    "masakit ang daliri": "hand or finger pain",
    "namamaga ang daliri": "hand or finger swelling",
    "masakit ang balakang": "hip pain",
    "sakit ng balakang": "hip pain",
    "namamaga ang balakang": "hip swelling",
    "masakit ang binti": "leg pain",
    "sakit ng binti": "leg pain",
    "namamaga ang binti": "leg swelling",
    "masakit ang paa": "foot or toe pain",
    "sakit ng paa": "foot or toe pain",
    "namamaga ang paa": "foot or toe swelling",
    "masakit ang bukong bukong": "ankle pain",
    "masakit ang bukong-bukong": "ankle pain",
    "namamaga ang bukong bukong": "ankle swelling",
    "namamaga ang bukong-bukong": "ankle swelling",
    "masakit ang kasukasuan": "joint pain",
    "pananakit ng kasukasuan": "joint pain",
    "namamaga ang kasukasuan": "joint swelling",
    "naninigas ang kasukasuan": "joint stiffness",
    "masakit ang kalamnan": "muscle pain",
    "pananakit ng kalamnan": "muscle pain",
    "pulikat": "muscle cramps spasms",
    "pinupulikat": "muscle cramps spasms",
    "masakit ang buto": "bones are painful",
    "sakit ng buto": "bones are painful",
    "nabali ang buto": "fracture broken bone",
    "bali ang buto": "fracture broken bone",
    "napilay": "sprain or strain ankle pain",
    "pilay": "sprain or strain",
    "namamaga": "swelling",
    "naninigas": "stiffness",
    "mahina": "weakness",
    "hindi makalakad": "cannot walk problems with movement",
    "hirap maglakad": "problems with movement",
    "hindi maigalaw": "cannot move problems with movement",
    "pamamanhid": "numbness",
    "namamanhid": "numbness",
    "manhid": "numbness",
    "nangangalay": "weakness stiffness",
    "mahina ang hawak": "grip weakness",
    "kumakalat ang sakit": "radiating pain",
    "parang kinukuryente": "tingling",
    "tinutusok tusok": "tingling",
    "tinutusok-tusok": "tingling",
    "hindi makatapak": "cannot bear weight",
    "di makatapak": "cannot bear weight",
    "hindi makatayo": "cannot stand",
    "di makatayo": "cannot stand",
    "hindi makatulog": "cannot sleep",
    "di makatulog": "cannot sleep",
    "palala nang palala": "getting worse",
    "lumalala": "getting worse",
    "tabingi": "deformed",
    "baluktot": "deformed",
    "naaksidente": "after accident",
    "matapos maaksidente": "after accident",
    "pagkatapos madulas": "after fall",
    "matapos madulas": "after fall",
    "nadulas": "fall injury",
    "bukol": "lump or mass",
    "masakit": "pain",
}

BODY_TERMS = [
    "low back",
    "lower back",
    "hand",
    "finger",
    "wrist",
    "elbow",
    "shoulder",
    "neck",
    "back",
    "rib",
    "hip",
    "knee",
    "ankle",
    "foot",
    "toe",
    "leg",
    "arm",
    "joint",
    "muscle",
    "bone",
    "heel",
    "jaw",
    "jaw joint",
]

SYMPTOM_TERMS = [
    "pain",
    "ache",
    "aching",
    "sore",
    "swelling",
    "swollen",
    "stiffness",
    "stiff",
    "weakness",
    "weak",
    "numbness",
    "numb",
    "tingling",
    "cramp",
    "spasm",
    "lump",
    "mass",
    "deformed",
    "movement",
    "click",
    "clicking",
]

INJURY_TERMS = [
    "injury",
    "injured",
    "fracture",
    "broken",
    "sprain",
    "sprained",
    "strain",
    "strained",
    "twisted",
    "fall",
    "fell",
    "accident",
    "hit",
]


def normalize_spaces(text):
    return re.sub(r"\s+", " ", text).strip()


def title_label(text):
    small_words = {"of", "the", "or", "and", "to"}
    words = []
    for index, word in enumerate(text.split()):
        if index > 0 and word in small_words:
            words.append(word)
        else:
            words.append(word.capitalize())
    return " ".join(words)


class OrthoGuideNLP:
    def __init__(self, dataset_path=DATASET_PATH, model_path=MODEL_PATH):
        self.dataset_path = Path(dataset_path)
        self.model_path = Path(model_path)
        self.classifier = None
        self.categories = {}
        self.symptom_vocabulary = []
        self.training_examples = 0
        self.supplemental_examples = 0
        self.dataset_rows = 0
        self.is_trained = False
        if self.model_path.exists():
            try:
                self._load_model()
            except (EOFError, KeyError, OSError, ValueError):
                self._train()
        else:
            self._train()

    def _load_model(self):
        artifact = joblib.load(self.model_path)
        if artifact.get("model_version") != MODEL_VERSION:
            raise ValueError("The saved orthopedic NLP model is outdated.")
        self.classifier = artifact["classifier"]
        self.categories = artifact["categories"]
        self.symptom_vocabulary = artifact["symptom_vocabulary"]
        self.training_examples = artifact["training_examples"]
        self.supplemental_examples = artifact.get("supplemental_examples", 0)
        self.dataset_rows = artifact["dataset_rows"]
        self.is_trained = True

    def save_model(self):
        if not self.is_trained:
            raise RuntimeError("The orthopedic NLP model has not been trained.")

        self.model_path.parent.mkdir(parents=True, exist_ok=True)
        joblib.dump(
            {
                "model_version": MODEL_VERSION,
                "classifier": self.classifier,
                "categories": self.categories,
                "symptom_vocabulary": self.symptom_vocabulary,
                "training_examples": self.training_examples,
                "supplemental_examples": self.supplemental_examples,
                "dataset_rows": self.dataset_rows,
            },
            self.model_path,
            compress=3,
        )
        return self.model_path

    def _train(self):
        if not self.dataset_path.exists():
            raise FileNotFoundError(f"Orthopedic dataset not found: {self.dataset_path}")

        disease_symptoms = defaultdict(Counter)
        dataset_rows = 0

        with self.dataset_path.open(newline="", encoding="utf-8-sig") as handle:
            reader = csv.DictReader(handle)
            for row in reader:
                disease = row.get("diseases", "").strip().lower()
                if not disease:
                    continue

                active_symptoms = self._active_symptoms(row)
                if not active_symptoms:
                    continue

                dataset_rows += 1
                disease_symptoms[disease].update(active_symptoms)

        examples = {}
        for disease, symptom_counter in disease_symptoms.items():
            active_symptoms = [symptom for symptom, _ in symptom_counter.most_common(20)]
            for text in self._training_texts(disease, active_symptoms):
                normalized = self._normalize_for_model(text)
                if normalized:
                    examples[(normalized, disease)] = None

        supplemental_examples = 0
        if SUPPLEMENTAL_DATASET_PATH.exists():
            with SUPPLEMENTAL_DATASET_PATH.open(newline="", encoding="utf-8-sig") as handle:
                reader = csv.DictReader(handle)
                for row in reader:
                    utterance = row.get("utterance", "").strip()
                    disease = row.get("training_label", "").strip().lower()
                    if not utterance or disease not in disease_symptoms:
                        continue
                    normalized = self._normalize_for_model(utterance)
                    if normalized and (normalized, disease) not in examples:
                        examples[(normalized, disease)] = None
                        supplemental_examples += 1

        if not examples:
            raise RuntimeError("No orthopedic training examples were generated.")

        texts = [item[0] for item in examples.keys()]
        labels = [item[1] for item in examples.keys()]

        self.classifier = Pipeline([
            ("features", FeatureUnion([
                ("words", TfidfVectorizer(
                    ngram_range=(1, 3),
                    min_df=1,
                    max_features=10000,
                    sublinear_tf=True,
                )),
                ("characters", TfidfVectorizer(
                    analyzer="char_wb",
                    ngram_range=(3, 5),
                    min_df=1,
                    max_features=12000,
                    sublinear_tf=True,
                )),
            ])),
            ("clf", LogisticRegression(
                max_iter=1000,
                class_weight="balanced",
                solver="lbfgs",
            )),
        ])
        self.classifier.fit(texts, labels)

        self.symptom_vocabulary = sorted(
            {symptom for counter in disease_symptoms.values() for symptom in counter},
            key=len,
            reverse=True,
        )
        self.categories = {
            disease: self._category_info(disease, counter)
            for disease, counter in disease_symptoms.items()
        }
        self.training_examples = len(texts)
        self.supplemental_examples = supplemental_examples
        self.dataset_rows = dataset_rows
        self.is_trained = True

    def _active_symptoms(self, row):
        packed = row.get("_active_orthopedic_symptoms", "")
        if packed:
            return [symptom.strip().lower() for symptom in packed.split(";") if symptom.strip()]

        ignored = {"diseases", "_orthopedic_symptom_count", "_active_orthopedic_symptoms"}
        return [
            column.strip().lower()
            for column, value in row.items()
            if column not in ignored and value == "1"
        ]

    def _training_texts(self, disease, active_symptoms):
        symptoms_text = " ".join(active_symptoms)
        texts = [
            symptoms_text,
            f"i have {symptoms_text}",
            f"orthopedic symptoms {symptoms_text}",
            f"{disease} symptoms {symptoms_text}",
            disease,
        ]

        for symptom in active_symptoms[:8]:
            texts.append(symptom)
            texts.append(f"i have {symptom}")
            texts.append(f"patient has {symptom}")

            if symptom.endswith(" pain"):
                body = symptom.removesuffix(" pain")
                texts.append(f"my {body} hurts")
                texts.append(f"pain in my {body}")

            tagalog = self._tagalog_example_for_symptom(symptom)
            if tagalog:
                texts.append(tagalog)

        return texts

    def _tagalog_example_for_symptom(self, symptom):
        reverse_body = {
            "knee": "tuhod",
            "back": "likod",
            "low back": "ibabang likod",
            "neck": "leeg",
            "shoulder": "balikat",
            "arm": "braso",
            "elbow": "siko",
            "wrist": "pulso",
            "hand or finger": "kamay",
            "hip": "balakang",
            "leg": "binti",
            "ankle": "bukong bukong",
            "foot or toe": "paa",
            "joint": "kasukasuan",
            "muscle": "kalamnan",
            "bones are": "buto",
            "rib": "tadyang",
        }

        for english, tagalog in reverse_body.items():
            if symptom.startswith(english):
                if "swelling" in symptom:
                    return f"namamaga ang {tagalog}"
                if "stiffness" in symptom:
                    return f"naninigas ang {tagalog}"
                if "weakness" in symptom:
                    return f"mahina ang {tagalog}"
                if "cramps" in symptom or "spasms" in symptom:
                    return f"pulikat sa {tagalog}"
                if "pain" in symptom or "painful" in symptom:
                    return f"masakit ang {tagalog}"
        return None

    def _category_info(self, disease, symptom_counter):
        top_symptoms = [symptom for symptom, _ in symptom_counter.most_common(12)]
        english, filipino = self._self_care_for(disease)
        return {
            "label": title_label(disease),
            "doctor": "Orthopedic Specialist",
            "self_care": english,
            "self_care_fil": filipino,
            "top_symptoms": top_symptoms,
        }

    def _self_care_for(self, disease):
        name = disease.lower()

        if "fracture" in name or "bone" in name:
            return (
                [
                    "Keep the injured area still and avoid putting weight on it.",
                    "Do not massage or attempt to realign a possible fracture.",
                    "Use a splint or support only if it can be done safely.",
                    "Seek urgent orthopedic care for deformity, severe pain, or loss of movement.",
                ],
                [
                    "Panatilihing hindi gumagalaw ang apektadong bahagi at iwasang apakan o bigatan ito.",
                    "Huwag imasahe o subukang ituwid ang posibleng bali.",
                    "Gumamit lamang ng suporta kung ligtas itong gawin.",
                    "Magpatingin agad kung may deformity, matinding sakit, o hindi maigalaw ang bahagi.",
                ],
            )

        if any(term in name for term in ["sprain", "strain", "injury", "ligament", "meniscus"]):
            return (
                [
                    "Rest and protect the injured area for the first 24 to 48 hours.",
                    "Apply a cold compress for 15 to 20 minutes at a time.",
                    "Elevate the area and avoid activities that increase pain.",
                    "Schedule a clinic visit if swelling, weakness, or difficulty walking persists.",
                ],
                [
                    "Ipahinga at protektahan ang napinsalang bahagi sa unang 24 hanggang 48 oras.",
                    "Maglagay ng cold compress nang 15 hanggang 20 minuto bawat beses.",
                    "Itaas ang bahagi kung maaari at iwasan ang galaw na nagpapalala ng sakit.",
                    "Magpa-schedule sa clinic kung tuloy-tuloy ang pamamaga, panghihina, o hirap maglakad.",
                ],
            )

        if any(term in name for term in ["back", "spinal", "spondyl", "sciatica", "herniated", "lumbago", "neck"]):
            return (
                [
                    "Avoid heavy lifting, twisting, and prolonged positions that worsen pain.",
                    "Use gentle movement only within a comfortable range.",
                    "Maintain supported posture and take short movement breaks.",
                    "Seek care quickly if pain radiates, numbness appears, or walking becomes difficult.",
                ],
                [
                    "Iwasan ang pagbubuhat, pagpilipit, at matagal na posisyon na nagpapalala ng sakit.",
                    "Gumalaw lamang nang dahan-dahan at hanggang komportable.",
                    "Panatilihin ang maayos na postura at magpahinga sa matagal na pag-upo o pagtayo.",
                    "Magpatingin agad kung kumakalat ang sakit, may pamamanhid, o nahihirapang maglakad.",
                ],
            )

        if any(term in name for term in ["arthritis", "gout", "bursitis", "tendinitis", "joint", "elbow"]):
            return (
                [
                    "Rest the affected joint and avoid repetitive or high-impact activity.",
                    "Use cold compresses for swelling or warmth for stiffness, whichever feels better.",
                    "Keep movement gentle and do not force painful range of motion.",
                    "Consult the orthopedic clinic if pain limits daily activity or keeps recurring.",
                ],
                [
                    "Ipahinga ang apektadong kasukasuan at iwasan ang paulit-ulit o mabigat na aktibidad.",
                    "Gumamit ng cold compress sa pamamaga o warm compress sa paninigas kung mas komportable.",
                    "Dahan-dahan lamang ang galaw at huwag pilitin kung masakit.",
                    "Kumonsulta sa orthopedic clinic kung naaapektuhan ang araw-araw na gawain o paulit-ulit ang sakit.",
                ],
            )

        if any(term in name for term in ["carpal", "nerve", "neuritis", "regional pain"]):
            return (
                [
                    "Avoid repetitive movements that trigger pain, tingling, or weakness.",
                    "Support the affected limb in a comfortable neutral position.",
                    "Monitor numbness, weakness, or spreading pain closely.",
                    "Seek orthopedic evaluation if symptoms affect grip, walking, or daily function.",
                ],
                [
                    "Iwasan ang paulit-ulit na galaw na nagpapasakit, nagpapamanhid, o nagpapahina.",
                    "Suportahan ang apektadong bahagi sa komportableng posisyon.",
                    "Bantayan ang pamamanhid, panghihina, o sakit na kumakalat.",
                    "Magpatingin kung naapektuhan ang paghawak, paglakad, o araw-araw na gawain.",
                ],
            )

        return (
            [
                "Rest the affected area and avoid activities that worsen symptoms.",
                "Use cold compresses for swelling or recent injury.",
                "Keep movement gentle and stop if pain increases.",
                "Consult the partner orthopedic clinic if symptoms persist, worsen, or limit movement.",
            ],
            [
                "Ipahinga ang apektadong bahagi at iwasan ang nagpapalala ng sintomas.",
                "Gumamit ng cold compress kung may pamamaga o bagong injury.",
                "Dahan-dahan lamang ang galaw at itigil kung lumalala ang sakit.",
                "Kumonsulta sa partner orthopedic clinic kung nagpapatuloy, lumalala, o nalilimitahan ang galaw.",
            ],
        )

    def detect_language(self, text):
        lower = text.lower()
        tokens = set(re.findall(r"\b[a-zA-Z-]+\b", lower))
        for hint in TAGALOG_HINTS:
            if " " in hint or "-" in hint:
                if hint in lower:
                    return "filipino"
            elif hint in tokens:
                return "filipino"
        return "english"

    def translate_tagalog(self, text):
        normalized = text.lower()
        was_translated = False

        for phrase, replacement in sorted(TAGALOG_PHRASES.items(), key=lambda item: len(item[0]), reverse=True):
            if phrase in normalized:
                normalized = normalized.replace(phrase, replacement)
                was_translated = True

        for tagalog, english in sorted(BODY_PARTS_TL.items(), key=lambda item: len(item[0]), reverse=True):
            patterns = [
                (rf"masakit (ang |yung |ang aking |yung aking )?{re.escape(tagalog)}", f"{english} pain"),
                (rf"sakit (ng |sa )?{re.escape(tagalog)}", f"{english} pain"),
                (rf"namamaga (ang |yung |ang aking |yung aking )?{re.escape(tagalog)}", f"{english} swelling"),
                (rf"naninigas (ang |yung |ang aking |yung aking )?{re.escape(tagalog)}", f"{english} stiffness"),
                (rf"mahina (ang |yung |ang aking |yung aking )?{re.escape(tagalog)}", f"{english} weakness"),
            ]
            for pattern, replacement in patterns:
                updated = re.sub(pattern, replacement, normalized)
                if updated != normalized:
                    normalized = updated
                    was_translated = True
            updated = re.sub(rf"\b{re.escape(tagalog)}\b", english, normalized)
            if updated != normalized:
                normalized = updated
                was_translated = True

        return normalize_spaces(normalized), was_translated

    def _normalize_for_model(self, text):
        translated, _ = self.translate_tagalog(text)
        normalized = translated.replace("-", " ")
        normalized = normalized.replace("lower back", "low back")
        normalized = re.sub(
            r"\b(?:no|without|walang) (?:recent )?(?:injury|fall|accident)\b",
            " ",
            normalized,
        )
        normalized = re.sub(
            r"\b(fingers|hands|wrists|elbows|shoulders|knees|ankles|feet|toes|"
            r"legs|arms|hips|joints|muscles|bones|ribs)\b",
            lambda match: {
                "fingers": "finger",
                "hands": "hand",
                "wrists": "wrist",
                "elbows": "elbow",
                "shoulders": "shoulder",
                "knees": "knee",
                "ankles": "ankle",
                "feet": "foot",
                "toes": "toe",
                "legs": "leg",
                "arms": "arm",
                "hips": "hip",
                "joints": "joint",
                "muscles": "muscle",
                "bones": "bone",
                "ribs": "rib",
            }[match.group(1)],
            normalized,
        )
        replacements = [
            (r"\b(?:aches|aching|ache|sore|painful)\b", "pain"),
            (r"\b(?:swollen|swells)\b", "swelling"),
            (r"\b(?:stiff|tight)\b", "stiffness"),
            (r"\b(?:weak|weakened)\b", "weakness"),
            (r"\b(?:numb|pins and needles)\b", "numbness"),
            (r"\b(?:shooting|radiates|radiating)\b", "radiating"),
            (r"\b(?:twist|twisted)\b", "sprain injury"),
            (r"\b(?:clicks|clicking|pops|popping)\b", "click"),
            (r"\b(?:cramps|cramping)\b", "cramp"),
            (r"\bspasms\b", "spasm"),
        ]
        for pattern, replacement in replacements:
            normalized = re.sub(pattern, replacement, normalized)

        body_pattern = (
            "knee|back|low back|neck|shoulder|arm|elbow|wrist|hand|finger|"
            "hip|leg|ankle|foot|toe|heel|jaw joint|jaw|joint|muscle|bone|rib"
        )
        normalized = re.sub(rf"\bmy ({body_pattern}) hurts\b", r"\1 pain", normalized)
        normalized = re.sub(rf"\b({body_pattern}) hurts\b", r"\1 pain", normalized)
        normalized = re.sub(rf"\bmy ({body_pattern}) is swollen\b", r"\1 swelling", normalized)
        normalized = re.sub(rf"\b({body_pattern}) is swollen\b", r"\1 swelling", normalized)
        normalized = re.sub(rf"\bmy ({body_pattern}) feels weak\b", r"\1 weakness", normalized)
        normalized = re.sub(rf"\b({body_pattern}) feels weak\b", r"\1 weakness", normalized)

        normalized = re.sub(r"[^a-z0-9\s]", " ", normalized)
        return normalize_spaces(normalized)

    def check_emergency(self, text):
        normalized = text.lower()

        for phrase in MENTAL_HEALTH_CRISIS_PHRASES:
            if phrase in normalized:
                return "MENTAL_HEALTH_CRISIS"

        translated, _ = self.translate_tagalog(text)
        combined = f"{normalized} {translated}"
        for pattern in RED_FLAG_PATTERNS:
            if re.search(pattern, combined):
                return "EMERGENCY"
        for phrase in RED_FLAGS:
            if phrase in combined:
                return "EMERGENCY"

        for pattern in URGENT_PATTERNS:
            if re.search(pattern, combined):
                return "URGENT"

        return None

    def has_orthopedic_signal(self, normalized):
        def contains_any_term(terms):
            return any(
                re.search(rf"\b{re.escape(term)}\b", normalized)
                for term in terms
            )

        has_body_part = contains_any_term(BODY_TERMS)
        has_symptom = contains_any_term(SYMPTOM_TERMS)
        has_injury = contains_any_term(INJURY_TERMS)
        return (has_body_part and has_symptom) or has_injury

    def _care_category(self, normalized, _intent):
        def contains_any_term(terms):
            return any(
                re.search(rf"\b{re.escape(term)}\b", normalized)
                for term in terms
            )

        if contains_any_term(INJURY_TERMS):
            return "injury"
        if contains_any_term([
            "numbness", "tingling", "radiating", "nerve", "sciatica",
            "carpal", "neuritis",
        ]):
            return "nerve"
        if contains_any_term([
            "low back", "back", "neck", "spinal", "spondyl", "disk", "lumbago",
        ]):
            return "spine"
        if contains_any_term(["bone", "rib", "osteoporosis"]):
            return "bone"
        if contains_any_term(["muscle", "cramp", "spasm"]):
            return "muscle"
        return "joint"

    def _display_label(self, normalized, care_category):
        labels = {
            "injury": "Orthopedic injury concern",
            "nerve": "Nerve-related orthopedic concern",
            "spine": "Back or neck concern",
            "bone": "Bone-related concern",
            "muscle": "Muscle or soft-tissue concern",
            "joint": "Joint-related concern",
        }
        body_labels = [
            ("low back", "Lower-back concern"),
            ("knee", "Knee or joint concern"),
            ("ankle", "Ankle or foot concern"),
            ("foot", "Ankle or foot concern"),
            ("toe", "Foot or toe concern"),
            ("shoulder", "Shoulder or arm concern"),
            ("elbow", "Elbow or arm concern"),
            ("wrist", "Wrist or hand concern"),
            ("hand", "Wrist or hand concern"),
            ("finger", "Hand or finger concern"),
            ("hip", "Hip or leg concern"),
            ("neck", "Neck or upper-back concern"),
            ("back", "Back concern"),
        ]
        for term, label in body_labels:
            if re.search(rf"\b{re.escape(term)}\b", normalized):
                if care_category == "injury":
                    return f"{label.removesuffix(' concern')} injury concern"
                return label
        return labels[care_category]

    def extract_body_parts(self, normalized_text):
        matches = []
        for body in sorted(BODY_TERMS, key=len, reverse=True):
            if not re.search(rf"\b{re.escape(body)}\b", normalized_text):
                continue
            if any(body in existing for existing in matches):
                continue
            matches.append(body)
        return matches[:5]

    def guidance_for(self, care_category, language):
        pseudo_conditions = {
            "injury": "sprain injury",
            "nerve": "nerve",
            "spine": "back",
            "bone": "bone",
            "muscle": "strain",
            "joint": "joint",
        }
        english, filipino = self._self_care_for(
            pseudo_conditions.get(care_category, "joint")
        )
        return filipino if language == "filipino" else english

    def classify(self, text):
        if not self.is_trained:
            return None

        language = self.detect_language(text)
        translated, was_tagalog = self.translate_tagalog(text)
        normalized = self._normalize_for_model(translated)

        if not self.has_orthopedic_signal(normalized):
            return None

        probabilities = self.classifier.predict_proba([normalized])[0]
        classes = self.classifier.classes_
        ranked = probabilities.argsort()[-3:][::-1]
        predicted_index = ranked[0]
        confidence = float(probabilities[predicted_index])
        intent = str(classes[predicted_index])

        symptoms = self.extract_symptoms(normalized)
        care_category = self._care_category(normalized, intent)

        if confidence < 0.08 and not symptoms:
            return None

        return {
            "intent": intent,
            "confidence": confidence,
            "extracted_symptoms": symptoms or [normalized[:80]],
            "affected_body_parts": self.extract_body_parts(normalized),
            "was_tagalog": was_tagalog or language == "filipino",
            "language": language,
            "top_categories": [
                {
                    "intent": str(classes[index]),
                    "confidence": float(probabilities[index]),
                }
                for index in ranked
            ],
            "translated_text": translated if was_tagalog else None,
            "care_category": care_category,
            "display_label": self._display_label(normalized, care_category),
        }

    def extract_symptoms(self, normalized_text):
        found = []
        for symptom in self.symptom_vocabulary:
            if symptom in normalized_text:
                if any(symptom in existing or existing in symptom for existing in found):
                    continue
                found.append(symptom)
            if len(found) == 5:
                break

        if found:
            return found

        descriptors = []
        for body in BODY_TERMS:
            if not re.search(rf"\b{re.escape(body)}\b", normalized_text):
                continue
            for symptom in [
                "pain", "swelling", "stiffness", "weakness",
                "numbness", "tingling", "cramp", "spasm",
            ]:
                if re.search(rf"\b{symptom}\w*\b", normalized_text):
                    descriptors.append(f"{body} {symptom}")
        if descriptors:
            return list(dict.fromkeys(descriptors))[:5]

        words = re.findall(r"\b[a-z]{3,}\b", normalized_text)
        stop = {
            "have",
            "feel",
            "with",
            "from",
            "that",
            "this",
            "when",
            "very",
            "really",
            "much",
            "after",
            "and",
            "cannot",
        }
        return [word for word in words if word not in stop][:5]

    def determine_urgency(self, intent, symptoms_text, severity):
        normalized = self._normalize_for_model(f"{intent} {symptoms_text}")

        if any(flag in normalized for flag in RED_FLAGS):
            return "EMERGENCY"

        if "fracture" in intent or "septic arthritis" in intent:
            return "HIGH" if severity != "severe" else "EMERGENCY"

        if severity == "severe":
            return "HIGH"

        if severity == "moderate":
            return "MEDIUM"

        return "LOW"

    def training_summary(self):
        return {
            "dataset_path": str(self.dataset_path),
            "dataset_rows": self.dataset_rows,
            "training_examples": self.training_examples,
            "supplemental_examples": self.supplemental_examples,
            "model_version": MODEL_VERSION,
            "disease_count": len(self.categories),
            "symptom_count": len(self.symptom_vocabulary),
        }


mediguide_nlp = OrthoGuideNLP()
CATEGORIES = mediguide_nlp.categories
