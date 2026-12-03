"""
Loads the trained TrueOffer model and explains single predictions.

The saved model is a CalibratedClassifierCV (5 calibrated folds). Each fold holds
its own TF-IDF + MinMaxScaler + LinearSVC pipeline, so the explanation averages
the per-fold word contributions.
"""
import json
import threading
import warnings
from pathlib import Path

import numpy as np
import pandas as pd

from text_features import NUMERIC_FEATURES, build_row

BASE_DIR = Path(__file__).resolve().parent.parent
MODEL_PATH = BASE_DIR / "ml" / "trained_model" / "best_model.joblib"
RESULTS_PATH = BASE_DIR / "reports" / "final_model_results.json"


def _fold_pipelines(model):
    return [cc.estimator for cc in model.calibrated_classifiers_]


def _text_parts(pipeline):
    features = pipeline.named_steps["features"]
    vectorizer = features.named_transformers_["text"]
    classifier = pipeline.named_steps["classifier"]
    n_text = len(vectorizer.vocabulary_)
    return vectorizer, classifier, n_text


class TrueOfferModel:
    """Thread-safe lazy loader that reloads when the model file changes."""

    def __init__(self, model_path=MODEL_PATH, results_path=RESULTS_PATH):
        self.model_path = Path(model_path)
        self.results_path = Path(results_path)
        self._lock = threading.Lock()
        self._model = None
        self._mtime = None
        self._threshold = 0.5
        self._name = "Unknown"
        self.load_error = None

    # ---------- loading ----------
    def _refresh(self):
        with self._lock:
            if not self.model_path.exists():
                self._model = None
                self.load_error = "Model file not found. Run the pipeline to train it."
                return
            mtime = self.model_path.stat().st_mtime
            if self._model is not None and mtime == self._mtime:
                return
            try:
                import joblib

                with warnings.catch_warnings():
                    warnings.simplefilter("error", category=UserWarning)
                    try:
                        model = joblib.load(self.model_path)
                    except UserWarning as w:  # version mismatch warning
                        raise RuntimeError(str(w)) from w
                self._model = model
                self._mtime = mtime
                self.load_error = None
            except Exception as exc:  # noqa: BLE001
                self._model = None
                self.load_error = (
                    f"Could not load the model: {exc}. "
                    "Install the pinned versions from requirements.txt "
                    "(scikit-learn must match the version that trained the model)."
                )
            if self.results_path.exists():
                try:
                    res = json.loads(self.results_path.read_text())
                    self._threshold = float(res.get("threshold", 0.5))
                    self._name = res.get("model", "Unknown")
                except Exception:  # noqa: BLE001
                    pass

    @property
    def available(self):
        self._refresh()
        return self._model is not None

    @property
    def threshold(self):
        self._refresh()
        return self._threshold

    @property
    def name(self):
        self._refresh()
        return self._name

    @property
    def trained_at(self):
        return self._mtime

    @property
    def raw_model(self):
        self._refresh()
        return self._model

    # ---------- predicting ----------
    def predict_proba_frame(self, frame: pd.DataFrame):
        self._refresh()
        return self._model.predict_proba(frame[["combined_text"] + NUMERIC_FEATURES])[:, 1]

    def predict(self, raw_text: str, top_k: int = 10) -> dict:
        self._refresh()
        if self._model is None:
            raise RuntimeError(self.load_error or "Model unavailable")
        row = build_row(raw_text)
        frame = pd.DataFrame([row])
        probability = float(self.predict_proba_frame(frame)[0])
        pos, neg = self._explain(row["combined_text"], top_k)
        return {
            "probability": round(probability, 4),
            "threshold": round(self._threshold, 4),
            "flagged": probability >= self._threshold,
            "model": self._name,
            "features": {k: row[k] for k in NUMERIC_FEATURES},
            "top_terms": pos,
            "safe_terms": neg,
        }

    def _explain(self, combined_text: str, top_k: int):
        """Average, over the 5 folds, of tfidf_value * svm_coefficient per term."""
        folds = _fold_pipelines(self._model)
        totals = {}
        for pipe in folds:
            vectorizer, classifier, n_text = _text_parts(pipe)
            x = vectorizer.transform([combined_text])
            coef = classifier.coef_[0][:n_text]
            names = vectorizer.get_feature_names_out()
            cx = x.tocoo()
            for col, val in zip(cx.col, cx.data):
                totals[names[col]] = totals.get(names[col], 0.0) + float(val * coef[col])
        n = len(folds)
        items = [(t, v / n) for t, v in totals.items()]
        pos = sorted([i for i in items if i[1] > 0], key=lambda i: -i[1])[:top_k]
        neg = sorted([i for i in items if i[1] < 0], key=lambda i: i[1])[:top_k]
        fmt = lambda lst: [{"term": t, "contribution": round(v, 4)} for t, v in lst]  # noqa: E731
        return fmt(pos), fmt(neg)

    # ---------- global explanation ----------
    def global_terms(self, top_k: int = 15):
        """Average SVM coefficient per term across the 5 folds."""
        self._refresh()
        if self._model is None:
            return {"fraud": [], "genuine": []}
        folds = _fold_pipelines(self._model)
        totals = {}
        for pipe in folds:
            vectorizer, classifier, n_text = _text_parts(pipe)
            coef = classifier.coef_[0][:n_text]
            names = vectorizer.get_feature_names_out()
            for name, c in zip(names, coef):
                totals[name] = totals.get(name, 0.0) + float(c)
        n = len(folds)
        items = [(t, v / n) for t, v in totals.items()]
        fraud = sorted(items, key=lambda i: -i[1])[:top_k]
        genuine = sorted(items, key=lambda i: i[1])[:top_k]
        fmt = lambda lst: [{"term": t, "weight": round(v, 4)} for t, v in lst]  # noqa: E731
        return {"fraud": fmt(fraud), "genuine": fmt(genuine)}


_default = None


def get_model() -> TrueOfferModel:
    global _default
    if _default is None:
        _default = TrueOfferModel()
    return _default
