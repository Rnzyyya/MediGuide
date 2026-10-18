import csv
import os
import re
from collections import Counter, defaultdict
from pathlib import Path

import joblib
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import FeatureUnion, Pipeline
from chat_text import RULES, affirmed_text, general_emergency, saddle_emergency
from chat_anatomy import PARTS as ANATOMY_PARTS, BODY_PATTERN, anatomy_parents, anatomy_warning_text, normalize_anatomy, remove_denied_anatomy
from chat_region_care import region_care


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

RED_FLAGS = RULES["orthopedic_safety"]["RED_FLAGS"]
RED_FLAG_PATTERNS = RULES["orthopedic_safety"]["RED_FLAG_PATTERNS"]
URGENT_PATTERNS = RULES["orthopedic_safety"]["URGENT_PATTERNS"]
MENTAL_HEALTH_CRISIS_PHRASES = RULES["orthopedic_safety"]["MENTAL_HEALTH_CRISIS_PHRASES"]

TAGALOG_HINTS = [
    "ako",
    "ko",
    "ang",
    "ng",
    "sa",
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
    "hita": "thigh",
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
    "napilay": "sprain or strain pain",
    "pilay": "sprain or strain",
    "namamaga": "swelling",
    "pamamaga": "swelling",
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
    "thigh",
    "leg",
    "arm",
    "joint",
    "muscle",
    "bone",
    "heel",
    "jaw",
    "jaw joint",
]
LEGACY_BODY_TERMS = frozenset(BODY_TERMS)
BODY_TERMS.extend(part['key'] for part in ANATOMY_PARTS if part['key'] not in BODY_TERMS)

NON_ANATOMICAL_BODY_PATTERNS = {
    "sole": [r"\bsole[\s-]+(?:purpose|reason|owner|responsibility|provider|source)\b"],
    "thumb": [r"\bthumb[\s-]+(?:drive|drives|nail[\s-]+drive)\b"],
    "back": [
        r"\b(?:send|give|put|take|bring|call|get|come|go|write|reply|print|look|move|switch|turn|navigate|return)(?:\s+\w+){0,4}\s+back\b",
        r"\bback\s+(?:to|again|later|home|there|here|online|button|page|menu)\b",
        r"\b(?:welcome|be|been|coming|going)\s+back\b",
    ],
    "hand": [
        r"\bon\s+the\s+other\s+hand\b",
        r"\b(?:first|second|third|other|one)\s+hand\b",
        r"\bat\s+hand\b",
        r"\bhand\s+(?:me|over|in|out|back)\b",
    ],
    "joint": [r"\bjoint\s+(?:account|venture|effort|project|statement|ownership)\b"],
    "arm": [
        r"\b(?:business|company|research|service)\s+arm\b",
        r"\barm\s+of\s+(?:the|a|an)\s+(?:business|company|chair|sofa|organization)\b",
    ],
    "bone": [r"\bbone\s+to\s+pick\b"],
}


def is_non_anatomical_body_usage(body, normalized_text):
    if body == "back":
        anatomical_back = (
            re.fullmatch(
                r"(?:(?:my|left|right|upper|lower|low|middle|mid|sa|ang|yung|aking)\s+)*back(?:\s+ko)?",
                normalized_text,
            )
            or re.search(
                r"\b(?:my|left|right|upper|lower|low|middle|mid|sa|ang|yung|aking)\s+back\b",
                normalized_text,
            )
            or re.search(
                r"\bback(?:\s+ko)?\s+(?:pain|hurt|hurts|ache|aching|sore|stiff|stiffness|swelling|numbness|tingling|injury|injured|strain|spasm)\b",
                normalized_text,
            )
            or re.search(
                r"\b(?:pain|hurt|hurts|ache|aching|sore|stiffness|swelling|numbness|tingling|injury)\s+(?:in|on|around|near|at)\s+(?:my\s+)?back\b",
                normalized_text,
            )
        )
        if anatomical_back:
            return False
    return any(
        re.search(pattern, normalized_text)
        for pattern in NON_ANATOMICAL_BODY_PATTERNS.get(body, [])
    )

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
    def __init__(
        self,
        dataset_path=DATASET_PATH,
        model_path=MODEL_PATH,
        supplemental_dataset_path=SUPPLEMENTAL_DATASET_PATH,
    ):
        self.dataset_path = Path(dataset_path)
        self.model_path = Path(model_path)
        self.supplemental_dataset_path = Path(supplemental_dataset_path)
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
        if self.supplemental_dataset_path.exists():
            with self.supplemental_dataset_path.open(newline="", encoding="utf-8-sig") as handle:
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

        if any(term in name for term in ["muscle", "cramp", "spasm"]):
            return (
                [
                    "Pause strenuous activity and repetitive movement that increases the muscle pain or cramping.",
                    "Keep the area moving gently within a comfortable range rather than forcing a stretch.",
                    "Use a wrapped cold pack for a recent strain or gentle warmth for stiffness or spasm, if sensation is normal.",
                    "Arrange an assessment if weakness, marked bruising, swelling, or loss of normal movement develops.",
                ],
                [
                    "Itigil muna ang mabigat o paulit-ulit na aktibidad na nagpapalala ng pananakit o pulikat.",
                    "Igalaw nang dahan-dahan ang bahagi hanggang komportable at huwag pilitin ang pag-unat.",
                    "Gumamit ng nakabalot na cold pack sa bagong strain o banayad na init sa paninigas o spasm kung normal ang pakiramdam ng balat.",
                    "Magpasuri kung magkaroon ng panghihina, malaking pasa, pamamaga, o pagkawala ng normal na galaw.",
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
                    "Stay gently active and continue usual daily activities as able; avoid prolonged bed rest.",
                    "Change position regularly and avoid heavy lifting or twisting that clearly worsens pain.",
                    "Use a wrapped cold pack for recent pain or swelling, or gentle warmth for stiffness or spasm if sensation is normal.",
                    "Seek care quickly if pain radiates, numbness appears, or walking becomes difficult.",
                ],
                [
                    "Manatiling banayad na aktibo at ipagpatuloy ang karaniwang gawain ayon sa kaya; iwasang manatili sa kama nang matagal.",
                    "Magpalit ng posisyon nang regular at iwasan ang pagbubuhat o pagpilipit na malinaw na nagpapalala ng sakit.",
                    "Gumamit ng nakabalot na cold pack sa bagong sakit o pamamaga, o banayad na init sa paninigas o spasm kung normal ang pakiramdam ng balat.",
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
        translated, _ = self.translate_tagalog(affirmed_text(text))
        normalized = translated.replace("-", " ")
        normalized = normalized.replace("lower back", "low back")
        # Assessment-only noun-first denials; check_emergency still uses raw text.
        normalized = re.sub(
            r"\b(?:no|without|denies|walang)\s+(?:thigh|leg)s?\s+"
            r"(?:pain|swelling|stiffness|numbness|tingling|weakness)\b",
            " ", normalized,
        )
        normalized = re.sub(
            r"\b(?:no|without|walang) (?:recent )?(?:injury|fall|accident)\b",
            " ",
            normalized,
        )
        normalized = re.sub(
            r"\b(fingers|hands|wrists|elbows|shoulders|knees|ankles|feet|toes|"
            r"thighs|legs|arms|hips|joints|muscles|bones|ribs)\b",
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
                "thighs": "thigh",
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
            (r"\b(?:aches|aching|ache|sore|painful|hurting|sakit)\b", "pain"),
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
            "hip|thigh|leg|ankle|foot|toe|heel|jaw joint|jaw|joint|muscle|bone|rib"
        )
        normalized = re.sub(rf"\bmy ({body_pattern}) hurts\b", r"\1 pain", normalized)
        normalized = re.sub(rf"\b({body_pattern}) hurts?\b", r"\1 pain", normalized)
        normalized = re.sub(rf"\bmy ({body_pattern}) is swollen\b", r"\1 swelling", normalized)
        normalized = re.sub(rf"\b({body_pattern}) is swollen\b", r"\1 swelling", normalized)
        normalized = re.sub(rf"\bmy ({body_pattern}) feels weak\b", r"\1 weakness", normalized)
        normalized = re.sub(rf"\b({body_pattern}) feels weak\b", r"\1 weakness", normalized)
        if re.search(r"\bit hurts?\b", normalized) and self.extract_body_parts(normalized):
            normalized = re.sub(r"\bit hurts?\b", "pain", normalized)

        normalized = re.sub(r"[^a-z0-9\s]", " ", normalized)
        return normalize_spaces(normalized)

    def normalize_assessment(self, text):
        # Location vocabulary must not silently change the trained model's features.
        value = self._normalize_for_model(normalize_anatomy(affirmed_text(text)))
        value = remove_denied_anatomy(value)
        value = re.sub(rf"\b({BODY_PATTERN})(?:\s+ko)?\s+(?:does\s+not|doesn t)\s+(?:hurts?|aches?)\b", r"\1", value)
        value = re.sub(rf"\b({BODY_PATTERN})(?:\s+ko)?\s+(?:hurts?|aches?|is sore)\b", r"\1 pain", value)
        return re.sub(rf"\b(?:painful|sore)\s+({BODY_PATTERN})\b", r"\1 pain", value)

    def check_emergency(self, text):
        normalized = affirmed_text(text)
        if general_emergency(normalized) or saddle_emergency(normalized):
            return "EMERGENCY"

        for phrase in MENTAL_HEALTH_CRISIS_PHRASES:
            if phrase in normalized:
                return "MENTAL_HEALTH_CRISIS"

        translated, _ = self.translate_tagalog(normalized)
        versions = (normalized, anatomy_warning_text(translated))
        for pattern in RED_FLAG_PATTERNS:
            if any(re.search(pattern, value) for value in versions):
                return "EMERGENCY"
        for phrase in RED_FLAGS:
            if any(phrase in value for value in versions):
                return "EMERGENCY"

        for pattern in URGENT_PATTERNS:
            if any(re.search(pattern, value) for value in versions):
                return "URGENT"

        return None

    def has_orthopedic_signal(self, normalized):
        def contains_any_term(terms):
            return any(
                re.search(rf"\b{re.escape(term)}\b", normalized)
                for term in terms
            )

        has_body_part = bool(self.extract_body_parts(normalized))
        has_symptom = contains_any_term(SYMPTOM_TERMS)
        injury_matches = {
            term for term in INJURY_TERMS
            if re.search(rf"\b{re.escape(term)}\b", normalized)
        }
        has_injury = bool(injury_matches - {"broken"}) or (has_body_part and "broken" in injury_matches)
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
        body_parts = set(anatomy_parents(self.extract_body_parts(normalized)))
        if body_parts.intersection({"low back", "lower back", "back", "neck"}) or contains_any_term([
            "spinal", "spondyl", "disk", "lumbago",
        ]):
            return "spine"
        if body_parts.intersection({"bone", "rib"}) or contains_any_term(["osteoporosis"]):
            return "bone"
        if "muscle" in body_parts or contains_any_term(["cramp", "spasm"]):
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
        precise_parts = self.extract_body_parts(normalized)
        if care_category == 'joint' and (any(part not in LEGACY_BODY_TERMS for part in precise_parts)
                                         or region_care(care_category, precise_parts, 'english')):
            return 'Orthopedic concern'
        body_parts = set(anatomy_parents(precise_parts))
        for term, label in body_labels:
            if term in body_parts:
                if care_category == "injury":
                    return f"{label.removesuffix(' concern')} injury concern"
                return label
        return labels[care_category]

    def extract_body_parts(self, normalized_text):
        matches = []
        for body in sorted(BODY_TERMS, key=len, reverse=True):
            if not re.search(rf"\b{re.escape(body)}\b", normalized_text):
                continue
            if is_non_anatomical_body_usage(body, normalized_text):
                continue
            if any(body in existing for existing in matches):
                continue
            matches.append(body)
        return matches[:5]

    def guidance_for(self, care_category, language, body_parts=None, symptoms_text=""):
        conservative = region_care(care_category, body_parts or [], language)
        if conservative:
            return conservative
        body_parts = set(anatomy_parents(body_parts or []))
        normalized = self._normalize_for_model(symptoms_text)
        if care_category == "bone" and not re.search(
            r"\b(fracture|broken|deformity|crack|accident|fall|fell|hit|injury|injured)\b",
            normalized,
        ):
            guidance = (
                [
                    "Reduce impact or loading that clearly increases the localized bone discomfort.",
                    "Protect the area from further knocks and keep nearby joints moving gently if comfortable.",
                    "Do not force movement or massage an area that is sharply painful or newly tender.",
                    "Arrange an in-person assessment if the pain is persistent, worsening, or affecting normal movement or weight bearing.",
                ],
                [
                    "Bawasan ang impact o bigat na malinaw na nagpapalala ng pananakit ng buto.",
                    "Protektahan ang bahagi mula sa dagdag na tama at igalaw nang dahan-dahan ang kalapit na kasukasuan kung komportable.",
                    "Huwag pilitin ang galaw o imasahe ang bahaging matalim ang sakit o bagong maselan.",
                    "Magpasuri nang personal kung nagpapatuloy, lumalala, o nakaaapekto sa normal na galaw o pagtapak ang sakit.",
                ],
            )
            return guidance[1] if language == "filipino" else guidance[0]
        if care_category == "joint":
            if "swelling" in normalized:
                guidance = (
                    [
                        "Reduce load on the swollen joint and avoid activity that clearly increases pain.",
                        "Apply a wrapped cold pack for up to 15 minutes at a time; do not place ice directly on the skin.",
                        "Keep the joint moving gently within a comfortable range and elevate the limb when practical.",
                        "Seek prompt care if the joint is hot or red, fever is present, or swelling or pain is rapidly worsening.",
                    ],
                    [
                        "Bawasan ang bigat sa namamagang kasukasuan at iwasan ang aktibidad na malinaw na nagpapalala ng sakit.",
                        "Maglagay ng nakabalot na cold pack nang hanggang 15 minuto bawat beses; huwag direktang ilagay ang yelo sa balat.",
                        "Igalaw nang dahan-dahan hanggang komportable at itaas ang apektadong braso o binti kung maaari.",
                        "Magpatingin agad kung mainit o mapula ang kasukasuan, may lagnat, o mabilis lumalala ang pamamaga o sakit.",
                    ],
                )
                return guidance[1] if language == "filipino" else guidance[0]
            if "stiffness" in normalized:
                guidance = (
                    [
                        "Use short, gentle movements through a comfortable range to reduce stiffness.",
                        "Gentle warmth for up to 15 minutes may help if the joint is not swollen and skin sensation is normal.",
                        "Pace repetitive or high-impact activity and stop if pain clearly increases.",
                        "Arrange an assessment if stiffness persists, movement becomes limited, or swelling develops.",
                    ],
                    [
                        "Gumamit ng maiikli at banayad na galaw hanggang komportable para mabawasan ang paninigas.",
                        "Maaaring makatulong ang banayad na init nang hanggang 15 minuto kung hindi namamaga at normal ang pakiramdam ng balat.",
                        "Bawasan ang paulit-ulit o mabigat na aktibidad at huminto kung malinaw na lumalala ang sakit.",
                        "Magpasuri kung nagpapatuloy ang paninigas, nalilimitahan ang galaw, o nagkakaroon ng pamamaga.",
                    ],
                )
                return guidance[1] if language == "filipino" else guidance[0]
            if body_parts.intersection({"hip", "knee", "ankle", "foot", "toe", "heel"}):
                guidance = (
                    [
                        "Reduce running, jumping, long walks, and other weight-bearing activity that increases the pain.",
                        "Use a wrapped cold pack for up to 15 minutes if the pain is recent; gentle warmth may help stiffness without swelling.",
                        "Keep the joint moving gently within a comfortable range and do not force painful movement.",
                        "Arrange an assessment if walking or bearing weight is difficult, or if symptoms persist or worsen.",
                    ],
                    [
                        "Bawasan ang pagtakbo, pagtalon, mahabang paglakad, at ibang aktibidad na may bigat kung nagpapalala ng sakit.",
                        "Gumamit ng nakabalot na cold pack nang hanggang 15 minuto kung bago ang sakit; maaaring makatulong ang banayad na init sa paninigas na walang pamamaga.",
                        "Igalaw nang dahan-dahan ang kasukasuan hanggang komportable at huwag pilitin ang masakit na galaw.",
                        "Magpasuri kung mahirap maglakad o tumapak, o kung nagpapatuloy o lumalala ang sintomas.",
                    ],
                )
                return guidance[1] if language == "filipino" else guidance[0]
            if body_parts.intersection({"shoulder", "elbow", "wrist", "hand", "finger", "arm"}):
                guidance = (
                    [
                        "Pause lifting, pushing, strong gripping, and repetitive arm or hand activity that increases the pain.",
                        "Use a wrapped cold pack for up to 15 minutes if the pain is recent; gentle warmth may help stiffness without swelling.",
                        "Support the area comfortably and use only gentle movement within a pain-limited range.",
                        "Arrange an assessment if grip weakens, numbness appears, movement is lost, or symptoms persist or worsen.",
                    ],
                    [
                        "Itigil muna ang pagbubuhat, pagtulak, mahigpit na paghawak, at paulit-ulit na galaw na nagpapalala ng sakit.",
                        "Gumamit ng nakabalot na cold pack nang hanggang 15 minuto kung bago ang sakit; maaaring makatulong ang banayad na init sa paninigas na walang pamamaga.",
                        "Suportahan nang komportable ang bahagi at gumamit lamang ng banayad na galaw hanggang kaya.",
                        "Magpasuri kung humihina ang hawak, may pamamanhid, nawawala ang galaw, o nagpapatuloy o lumalala ang sintomas.",
                    ],
                )
                return guidance[1] if language == "filipino" else guidance[0]

        pseudo_conditions = {
            "injury": "sprain injury",
            "nerve": "nerve",
            "spine": "back",
            "bone": "bone",
            "muscle": "muscle",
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
        translated, was_tagalog = self.translate_tagalog(affirmed_text(text))
        normalized = self.normalize_assessment(text)
        model_text = self._normalize_for_model(translated)

        if not self.has_orthopedic_signal(normalized):
            return None

        probabilities = self.classifier.predict_proba([model_text])[0]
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
        for body in self.extract_body_parts(normalized_text):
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
