import os
from pathlib import Path


model_path = Path(
    os.getenv(
        "ORTHO_MODEL_PATH",
        Path(__file__).resolve().parent / "data" / "orthopedic_nlp.joblib",
    )
)
model_path.unlink(missing_ok=True)

from nlp_engine import mediguide_nlp  # noqa: E402


if __name__ == "__main__":
    model_path = mediguide_nlp.save_model()
    print(f"Saved trained orthopedic NLP model to {model_path}")
