"""
Step 1 of the pipeline: clean the Kaggle Fake Job Postings file and build the features.

Reads  data/fake_job_postings.csv
Writes ml/processed_emscad.csv

The feature definitions live in text_features.py so the web app computes exactly the
same numbers for a pasted email.
"""
from pathlib import Path

import pandas as pd

from text_features import NUMERIC_FEATURES, combine_text, compute_features

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_PATH = BASE_DIR / "data" / "fake_job_postings.csv"
OUTPUT_PATH = BASE_DIR / "ml" / "processed_emscad.csv"

TEXT_COLUMNS = ["title", "company_profile", "description", "requirements", "benefits"]


def main():
    df = pd.read_csv(DATA_PATH)
    print("Original dataset shape:", df.shape)

    # Handle missing text
    for col in TEXT_COLUMNS:
        df[col] = df[col].fillna("").astype(str)

    # Combine the text fields into one lowercase string
    df["combined_text"] = [combine_text(*row) for row in df[TEXT_COLUMNS].itertuples(index=False, name=None)]

    # Five numeric features
    features = pd.DataFrame([compute_features(t) for t in df["combined_text"]], index=df.index)
    for col in NUMERIC_FEATURES:
        df[col] = features[col]

    # Remove duplicate records
    df = df.drop_duplicates()

    df.to_csv(OUTPUT_PATH, index=False)

    print("\n===== EMSCAD FEATURE ENGINEERING COMPLETED =====")
    print("Processed shape:", df.shape)
    print("\nFraud distribution:")
    print(df["fraudulent"].value_counts())
    print("\nNew features:")
    print(["combined_text"] + NUMERIC_FEATURES)
    print("\nSaved at:", OUTPUT_PATH)


if __name__ == "__main__":
    main()
