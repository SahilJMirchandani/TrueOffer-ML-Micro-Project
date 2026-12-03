"""
Builds reports/metrics.json (everything the Model metrics page shows) and
reports/confusion_matrix.png from the trained model.

It recreates the exact test split used in train_models.py (same data, same
test_size, same random_state), so every number is measured on emails/postings
the model never trained on.
"""
import json
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.metrics import (
    accuracy_score, average_precision_score, confusion_matrix, f1_score,
    matthews_corrcoef, precision_recall_curve, precision_score, recall_score,
    roc_auc_score, roc_curve,
)
from sklearn.model_selection import train_test_split

from inference import TrueOfferModel
from rule_baseline import predict as rule_predict
from text_features import NUMERIC_FEATURES

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_PATH = BASE_DIR / "ml" / "processed_emscad.csv"
REPORTS = BASE_DIR / "reports"


def sample_curve(x, y, n=120):
    if len(x) <= n:
        idx = np.arange(len(x))
    else:
        idx = np.unique(np.linspace(0, len(x) - 1, n).astype(int))
    return [[round(float(x[i]), 4), round(float(y[i]), 4)] for i in idx]


def binary_metrics(y_true, y_pred, y_score=None):
    tn, fp, fn, tp = confusion_matrix(y_true, y_pred, labels=[0, 1]).ravel()
    out = {
        "precision": round(float(precision_score(y_true, y_pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y_true, y_pred, zero_division=0)), 4),
        "f1": round(float(f1_score(y_true, y_pred, zero_division=0)), 4),
        "accuracy": round(float(accuracy_score(y_true, y_pred)), 4),
        "mcc": round(float(matthews_corrcoef(y_true, y_pred)), 4),
        "confusion": {"tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)},
    }
    if y_score is not None:
        out["pr_auc"] = round(float(average_precision_score(y_true, y_score)), 4)
        out["roc_auc"] = round(float(roc_auc_score(y_true, y_score)), 4)
    return out


def cv_table():
    path = REPORTS / "combined_cv_results.csv"
    if not path.exists():
        return []
    df = pd.read_csv(path)
    rows = []
    for _, r in df.iterrows():
        rows.append({
            "model": r["Model"],
            **{m: {"mean": round(float(r[f"{m}_mean"]), 4), "std": round(float(r[f"{m}_std"]), 4)}
               for m in ["accuracy", "precision", "recall", "f1", "pr_auc"]},
        })
    return rows


def draw_confusion_png(cm, threshold, path):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    fig, ax = plt.subplots(figsize=(4.6, 4.0), dpi=200)
    ax.imshow(cm, cmap="Purples")
    labels = ["Genuine", "Fraud"]
    ax.set_xticks([0, 1], labels)
    ax.set_yticks([0, 1], labels)
    ax.set_xlabel("Predicted")
    ax.set_ylabel("Actual")
    for i in range(2):
        for j in range(2):
            ax.text(j, i, f"{cm[i][j]:,}", ha="center", va="center",
                    color="white" if cm[i][j] > cm.max() / 2 else "#1E2340", fontsize=13, fontweight="bold")
    ax.set_title(f"Linear SVM, threshold {threshold:.2f}", fontsize=10)
    fig.tight_layout()
    fig.savefig(path)
    plt.close(fig)


def main():
    if not DATA_PATH.exists():
        raise SystemExit(f"{DATA_PATH} not found. Run ml/feature_engineering.py first.")

    model = TrueOfferModel()
    if not model.available:
        raise SystemExit(model.load_error)

    df = pd.read_csv(DATA_PATH)
    df["combined_text"] = df["combined_text"].fillna("")
    df[NUMERIC_FEATURES] = df[NUMERIC_FEATURES].fillna(0)
    X = df[["combined_text"] + NUMERIC_FEATURES]
    y = df["fraudulent"].astype(int)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.20, random_state=42, stratify=y
    )

    threshold = model.threshold
    proba = model.predict_proba_frame(X_test)
    pred = (proba >= threshold).astype(int)

    final = binary_metrics(y_test, pred, proba)
    final["threshold"] = round(threshold, 4)

    # Default 0.5 cut-off for comparison with the tuned threshold
    default_cut = binary_metrics(y_test, (proba >= 0.5).astype(int), proba)

    p, r, _ = precision_recall_curve(y_test, proba)
    fpr, tpr, _ = roc_curve(y_test, proba)

    sweep = []
    for t in np.round(np.arange(0.05, 0.951, 0.025), 3):
        yp = (proba >= t).astype(int)
        sweep.append({
            "threshold": float(t),
            "precision": round(float(precision_score(y_test, yp, zero_division=0)), 4),
            "recall": round(float(recall_score(y_test, yp, zero_division=0)), 4),
            "f1": round(float(f1_score(y_test, yp, zero_division=0)), 4),
        })

    # Rule baseline on the same test rows (it never trains, so the whole test split is fair)
    rule_pred = np.array([rule_predict(t) for t in X_test["combined_text"]])
    baseline = binary_metrics(y_test, rule_pred)

    # Per-feature sanity: how many test rows are in each class
    test_pos = int(y_test.sum())

    metrics = {
        "schema": 2,
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "source": "Computed by ml/export_metrics.py from the trained model and the held-out 20% test split.",
        "dataset": {
            "name": "Kaggle Fake Job Postings (EMSCAD)",
            "rows": int(len(df)),
            "fraud_rows": int(y.sum()),
            "fraud_rate": round(float(y.mean()), 4),
            "train_rows": int(len(X_train)),
            "test_rows": int(len(X_test)),
            "test_fraud_rows": test_pos,
        },
        "model": {
            "name": model.name,
            "threshold": round(threshold, 4),
            "calibration": "Sigmoid (Platt) calibration, 5 folds",
        },
        "cross_validation": cv_table(),
        "final_test": final,
        "default_cutoff_test": default_cut,
        "rule_baseline": baseline,
        "pr_curve": sample_curve(r, p),
        "roc_curve": sample_curve(fpr, tpr),
        "threshold_sweep": sweep,
        "top_terms": model.global_terms(15),
        "limitations": [
            "Trained on job postings, not emails. Email wording can differ from the training text.",
            "Own-email collection and a held-out email set were not completed, so no email-level score exists.",
            "The sender-domain layer and rule layer are not part of the trained model; their effect is shown with worked examples, not a benchmark.",
        ],
    }

    REPORTS.mkdir(exist_ok=True)
    (REPORTS / "metrics.json").write_text(json.dumps(metrics, indent=2))
    cm = confusion_matrix(y_test, pred, labels=[0, 1])
    draw_confusion_png(cm, threshold, REPORTS / "confusion_matrix.png")

    print("Saved reports/metrics.json and reports/confusion_matrix.png")
    print("Final test @ threshold", round(threshold, 3), final)
    print("Rule baseline:", baseline)


if __name__ == "__main__":
    main()
