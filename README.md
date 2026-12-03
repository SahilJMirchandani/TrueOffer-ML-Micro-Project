# TrueOffer-ML-Micro-Project

# TrueOffer

A machine learning based fake internship and job offer detector with sender-domain verification.
Paste an offer email. TrueOffer marks the warning signs, rates how risky it looks, and tells you what to do next.

**Three layers, one decision**

| Layer | What it is | Where it runs |
|---|---|---|
| Trained model | Calibrated Linear SVM trained on the Kaggle Fake Job Postings (EMSCAD) data | Python API |
| Rules | 7 families of scam-phrase patterns (fees, WhatsApp-only, bank details, urgency, ...) | Browser |
| Sender domain | Compares the sender with 20 official company domains (look-alikes, typos, free mail) | Browser |

The loudest layer sets the risk level. A strong rule hit or a spoofed sender always gives **High**, and the model cannot lower it.

## Pages

1. **Dashboard** (`/`): paste the email and the sender, press *Analyse offer*. Evidence is highlighted in the text.
2. **Model metrics** (`/metrics`): every number is read from `reports/metrics.json`, computed from the saved model. Includes model comparison, confusion matrix, curves, threshold, what the model learned, and why this model was chosen.
3. **ML pipeline** (`/pipeline`): the eight stages, live health checks and log, and a **Run pipeline** button that retrains the model by running the real scripts.

All pages refresh themselves (health every 8 s, pipeline every 2 s while running, metrics every 15 s). Use the three-bar button at the top left to move between pages.

## Quick start

You need **Python 3.11+** and **Node.js 18+**.

```bat
:: Windows (Command Prompt)
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
npm install
npm run build
python server/api.py
```

```bash
# macOS / Linux
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
npm install && npm run build
python server/api.py
```

Open **http://127.0.0.1:8000**. The saved model is included, so the app works straight away.

For development with live reload, run `python server/api.py` in one terminal and `npm run dev` in another, then open http://localhost:5173.

> **Important:** `requirements.txt` pins `scikit-learn==1.9.1`. The saved model was trained with that exact version and will not load with another one.

## Retraining

1. Download the Kaggle file to `data/fake_job_postings.csv` (see `data/README.md`).
2. Press **Run pipeline** on the pipeline page, or run `python pipeline/run_pipeline.py`.

It runs: data check, cleaning and features, stratified split, 5-fold cross-validation of three models, threshold tuning, calibration, held-out test, export of `reports/metrics.json`. It takes a few minutes. The tuned threshold can move a little between runs (0.46 and 0.34 in our two runs), so test numbers can change slightly after retraining; this is explained in the report (section 8.6).

## Tests

```bash
python -m pytest tests -q      # 9 backend tests (model, API, metrics consistency, runner, rule parity)
npm run test:engine            # 7 checks for rules, sender check and combined decision
python ml/predict_text.py "Pay a registration fee of Rs 2000 to confirm your seat"
```

## Project structure

```
ml/         text_features.py (shared features) · feature_engineering.py · train_models.py
            export_metrics.py · inference.py · rule_baseline.py · predict_text.py · trained_model/
pipeline/   runner.py (live runner used by the button) · run_pipeline.py (command line)
server/     api.py (FastAPI: health, analyze, metrics, pipeline)
src/        React app: pages/ components/ engine/ (rules, sender check, decision) lib/
reports/    metrics.json · final_model_results.json · combined_cv_results.csv · confusion_matrix.png
tests/      test_backend.py · engine.test.mjs
data/       fake_job_postings.csv (download it, not committed) · trusted_domains.json
docs/       TrueOffer_Project_Report.docx
```

## What is measured and what is not

- **Measured:** the model on 3,576 held-out job postings (recall 84.4%, precision 97.3%, F1 0.904, PR-AUC 0.955), cross-validation of three models, and the rule baseline on the same postings.
- **Not measured:** accuracy on real emails. The model learned from job postings, and no labelled email set was collected. The combined system is shown with worked examples, not a benchmark.
- A low score means no major warning signs were found. It never means an offer is genuine.

## Working in the team repository

- Do not commit `data/fake_job_postings.csv`, `ml/processed_emscad.csv` or any real emails (they are in `.gitignore`).
- Work on your own branch and merge with pull requests.
- If you retrain, commit the new `ml/trained_model/best_model.joblib` and `reports/` files together so they stay consistent.
