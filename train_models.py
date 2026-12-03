
import pandas as pd
import numpy as np
import joblib
import json

from pathlib import Path

from sklearn.model_selection import (
    train_test_split,
    StratifiedKFold,
    cross_validate
)

from sklearn.pipeline import Pipeline
from sklearn.compose import ColumnTransformer
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.preprocessing import MinMaxScaler

from sklearn.linear_model import LogisticRegression
from sklearn.naive_bayes import MultinomialNB
from sklearn.svm import LinearSVC

from sklearn.calibration import CalibratedClassifierCV

from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    average_precision_score,
    precision_recall_curve,
    confusion_matrix,
    classification_report
)


# ==========================================
# 1. PROJECT PATHS
# ==========================================

BASE_DIR = Path(__file__).resolve().parent.parent

DATA_PATH = BASE_DIR / "ml" / "processed_emscad.csv"
MODEL_DIR = BASE_DIR / "ml" / "trained_model"
RESULT_DIR = BASE_DIR / "reports"

MODEL_DIR.mkdir(exist_ok=True)
RESULT_DIR.mkdir(exist_ok=True)


# ==========================================
# 2. LOAD DATASET
# ==========================================

df = pd.read_csv(DATA_PATH)

df["combined_text"] = df["combined_text"].fillna("")

numeric_features = [
    "word_count",
    "link_count",
    "email_count",
    "scam_keyword_count",
    "urgency_keyword_count"
]

df[numeric_features] = (
    df[numeric_features].fillna(0)
)

X = df[["combined_text"] + numeric_features]
y = df["fraudulent"].astype(int)

print("\n========== DATASET INFORMATION ==========")
print("Total Records:", len(df))
print("Total Features:", len(numeric_features) + 1)
print("Genuine:", (y == 0).sum())
print("Fraud:", (y == 1).sum())


# ==========================================
# 3. TRAIN TEST SPLIT
# ==========================================

X_train, X_test, y_train, y_test = train_test_split(
    X,
    y,
    test_size=0.20,
    random_state=42,
    stratify=y
)

print("\nTraining Records:", len(X_train))
print("Testing Records:", len(X_test))


# ==========================================
# 4. FEATURE PROCESSING
# ==========================================

def create_preprocessor():

    return ColumnTransformer(
        transformers=[
            (
                "text",
                TfidfVectorizer(
                    ngram_range=(1, 2),
                    max_features=30000,
                    sublinear_tf=True
                ),
                "combined_text"
            ),
            (
                "numeric",
               MinMaxScaler(),
                numeric_features
            )
        ]
    )


# ==========================================
# 5. DEFINE MODELS
# ==========================================

models = {

    "Logistic Regression": LogisticRegression(
        class_weight="balanced",
        max_iter=1000,
        random_state=42
    ),

    "Naive Bayes": MultinomialNB(),

    "Linear SVM": LinearSVC(
        class_weight="balanced",
        random_state=42
    )
}


# ==========================================
# 6. STRATIFIED 5-FOLD CROSS VALIDATION
# ==========================================

print("\n========== 5-FOLD CROSS VALIDATION ==========")

cv = StratifiedKFold(
    n_splits=5,
    shuffle=True,
    random_state=42
)

scoring = {
    "accuracy": "accuracy",
    "precision": "precision",
    "recall": "recall",
    "f1": "f1",
    "pr_auc": "average_precision"
}

cv_results = []

for name, classifier in models.items():

    print("\nCross-validating:", name)

    pipeline = Pipeline([
        ("features", create_preprocessor()),
        ("classifier", classifier)
    ])

    scores = cross_validate(
        pipeline,
        X_train,
        y_train,
        cv=cv,
        scoring=scoring,
        n_jobs=-1
    )

    row = {"Model": name}

    for metric in scoring:

        values = scores["test_" + metric]

        row[metric + "_mean"] = values.mean()
        row[metric + "_std"] = values.std()

        print(
            metric,
            "Mean:", round(values.mean(), 4),
            "Std:", round(values.std(), 4)
        )

    cv_results.append(row)


cv_df = pd.DataFrame(cv_results)

cv_df.to_csv(
    RESULT_DIR / "combined_cv_results.csv",
    index=False
)


# ==========================================
# 7. SELECT MODEL USING CV F1
# ==========================================

best_name = cv_df.sort_values(
    "f1_mean",
    ascending=False
).iloc[0]["Model"]

print("\nBest model according to CV F1:", best_name)


# ==========================================
# 8. THRESHOLD TUNING
# ==========================================

print("\n========== THRESHOLD TUNING ==========")

# Keep a validation portion separate
# from the final training and test sets.

X_fit, X_val, y_fit, y_val = train_test_split(
    X_train,
    y_train,
    test_size=0.20,
    random_state=42,
    stratify=y_train
)

base_pipeline = Pipeline([
    ("features", create_preprocessor()),
    ("classifier", models[best_name])
])

# Calibrate using training data only
calibration_cv = StratifiedKFold(
    n_splits=5,
    shuffle=True,
    random_state=42
)

calibrated_temp = CalibratedClassifierCV(
    estimator=base_pipeline,
    method="sigmoid",
    cv=calibration_cv
)

calibrated_temp.fit(X_fit, y_fit)

val_probabilities = calibrated_temp.predict_proba(X_val)[:, 1]

precision, recall, thresholds = precision_recall_curve(
    y_val,
    val_probabilities
)

# Select threshold with maximum validation F1
f1_values = (
    2 * precision[:-1] * recall[:-1]
    / (precision[:-1] + recall[:-1] + 1e-10)
)

best_index = np.argmax(f1_values)

best_threshold = float(thresholds[best_index])

print("Selected threshold:", round(best_threshold, 4))
print("Validation F1:", round(f1_values[best_index], 4))


# ==========================================
# 9. FINAL CALIBRATED MODEL
# ==========================================

print("\n========== FINAL MODEL CALIBRATION ==========")

final_model = CalibratedClassifierCV(
    estimator=base_pipeline,
    method="sigmoid",
    cv=calibration_cv
)

final_model.fit(X_train, y_train)

print("Probability calibration completed!")


# ==========================================
# 10. FINAL TEST EVALUATION
# ==========================================

test_probabilities = final_model.predict_proba(X_test)[:, 1]

predictions = (
    test_probabilities >= best_threshold
).astype(int)

print("\n========== FINAL TEST RESULTS ==========")

print("Accuracy:",
      round(accuracy_score(y_test, predictions), 4))

print("Precision:",
      round(precision_score(y_test, predictions), 4))

print("Recall:",
      round(recall_score(y_test, predictions), 4))

print("F1 Score:",
      round(f1_score(y_test, predictions), 4))

print("PR-AUC:",
      round(average_precision_score(
          y_test, test_probabilities
      ), 4))

print("\nClassification Report:")

print(classification_report(
    y_test,
    predictions,
    target_names=["Genuine", "Fraud"],
    zero_division=0
))

print("\nConfusion Matrix:")
print(confusion_matrix(y_test, predictions))


# ==========================================
# 11. SAVE RESULTS AND MODEL
# ==========================================

joblib.dump(
    final_model,
    MODEL_DIR / "best_model.joblib"
)

results = {
    "model": best_name,
    "threshold": best_threshold,
    "cv_f1_mean": float(
        cv_df.loc[
            cv_df["Model"] == best_name,
            "f1_mean"
        ].iloc[0]
    ),
    "test_accuracy": float(
        accuracy_score(y_test, predictions)
    ),
    "test_precision": float(
        precision_score(y_test, predictions)
    ),
    "test_recall": float(
        recall_score(y_test, predictions)
    ),
    "test_f1": float(
        f1_score(y_test, predictions)
    ),
    "test_pr_auc": float(
        average_precision_score(
            y_test, test_probabilities
        )
    )
}

with open(
    RESULT_DIR / "final_model_results.json",
    "w"
) as file:
    json.dump(results, file, indent=4)

print("\n========== PIPELINE COMPLETED ==========")
print("Selected Model:", best_name)
print("Threshold:", round(best_threshold, 4))
print("Saved Model: ml/trained_model/best_model.joblib")
print("Saved CV Results: reports/combined_cv_results.csv")
print("Saved Final Results: reports/final_model_results.json")
