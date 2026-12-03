"""
Real pipeline runner for TrueOffer.

Runs the actual scripts in ml/ as subprocesses, follows their output to keep a live
status for each stage, and saves the result to reports/. The web app starts it with
POST /api/pipeline/run and reads the live state from GET /api/pipeline/status.

Stages (in order):
  data_check  -> inline check of data/fake_job_postings.csv
  features    -> ml/feature_engineering.py
  split       -> marker in ml/train_models.py output
  cv          -> marker in ml/train_models.py output
  threshold   -> marker in ml/train_models.py output
  calibrate   -> marker in ml/train_models.py output
  test        -> marker in ml/train_models.py output
  export      -> ml/export_metrics.py
"""
import json
import os
import subprocess
import sys
import threading
import time
from collections import deque
from datetime import datetime, timezone
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
ML_DIR = BASE_DIR / "ml"
REPORTS = BASE_DIR / "reports"
DATA_FILE = BASE_DIR / "data" / "fake_job_postings.csv"
STATUS_FILE = REPORTS / "pipeline_status.json"
RUNS_FILE = REPORTS / "pipeline_runs.json"

KAGGLE_URL = "https://www.kaggle.com/shivamb/real-or-fake-fake-jobposting-prediction"

STAGES = [
    ("data_check", "Data sourcing", "Check the Kaggle file and count rows and fraud cases."),
    ("features", "Cleaning and features", "Fill missing text, combine fields, lowercase, build 5 numeric features."),
    ("split", "Stratified split", "80/20 train and test split that keeps the fraud ratio."),
    ("cv", "5-fold cross-validation", "TF-IDF plus three models, scored on stratified folds."),
    ("threshold", "Threshold tuning", "Pick the decision threshold on a separate validation slice."),
    ("calibrate", "Final calibration", "Fit the best model with probability calibration."),
    ("test", "Held-out test", "Score the test split once and save the model."),
    ("export", "Export metrics", "Write metrics.json and the confusion matrix for the app."),
]

# Text printed by ml/train_models.py -> stage that has just started
TRAIN_MARKERS = [
    ("Training Records:", "split"),
    ("5-FOLD CROSS VALIDATION", "cv"),
    ("THRESHOLD TUNING", "threshold"),
    ("FINAL MODEL CALIBRATION", "calibrate"),
    ("FINAL TEST RESULTS", "test"),
]

_lock = threading.Lock()
_state = None
_thread = None


def _now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _blank_state():
    return {
        "state": "idle",
        "run_id": None,
        "started_at": None,
        "finished_at": None,
        "duration_sec": None,
        "current_stage": None,
        "error": None,
        "stages": [
            {"id": sid, "name": name, "description": desc, "status": "pending",
             "started_at": None, "duration_sec": None, "detail": None}
            for sid, name, desc in STAGES
        ],
        "log": [],
    }


def _load_saved():
    if STATUS_FILE.exists():
        try:
            return json.loads(STATUS_FILE.read_text())
        except Exception:  # noqa: BLE001
            pass
    return _blank_state()


def get_state():
    """Return a copy of the live state (or the last saved one)."""
    with _lock:
        if _state is not None:
            return json.loads(json.dumps(_state))
    return _load_saved()


def is_running():
    """True until the background thread has fully finished (including saving the final status)."""
    return _thread is not None and _thread.is_alive()


def _save():
    REPORTS.mkdir(exist_ok=True)
    slim = dict(_state)
    slim["log"] = _state["log"][-200:]
    tmp = STATUS_FILE.with_suffix(".tmp")
    tmp.write_text(json.dumps(slim, indent=2))
    tmp.replace(STATUS_FILE)


def _stage(sid):
    return next(s for s in _state["stages"] if s["id"] == sid)


def _log(line):
    _state["log"].append(line.rstrip())
    if len(_state["log"]) > 400:
        del _state["log"][:100]


def _start_stage(sid):
    s = _stage(sid)
    s["status"] = "running"
    s["started_at"] = time.time()
    _state["current_stage"] = sid


def _finish_stage(sid, detail=None, status="done"):
    s = _stage(sid)
    if s["status"] == "done":
        return
    s["status"] = status
    if s["started_at"]:
        s["duration_sec"] = round(time.time() - s["started_at"], 1)
    if detail:
        s["detail"] = detail


def _fail(message, sid=None):
    _state["state"] = "failed"
    _state["error"] = message
    if sid:
        _finish_stage(sid, detail=message, status="failed")
    _log(f"[FAILED] {message}")


def _run_data_check():
    _start_stage("data_check")
    _save()
    if not DATA_FILE.exists():
        _fail(f"data/fake_job_postings.csv was not found. Download it from Kaggle ({KAGGLE_URL}) and place it in the data folder.", "data_check")
        return False
    import pandas as pd

    df = pd.read_csv(DATA_FILE, usecols=["fraudulent"])
    rows, fraud = len(df), int(df["fraudulent"].sum())
    detail = f"{rows:,} rows, {fraud:,} fraudulent ({fraud / rows:.2%})"
    _log(f"[data_check] {detail}")
    _finish_stage("data_check", detail)
    return True


_facts = {}


def _note_from_line(line):
    """Pick the facts worth showing out of the training script's output."""
    text = line.strip()
    if text.startswith("Training Records:"):
        _facts["train"] = text.split(":")[1].strip()
    elif text.startswith("Testing Records:"):
        _facts["test_n"] = text.split(":")[1].strip()
        _stage("split")["detail"] = f"{int(_facts['train']):,} train / {int(_facts['test_n']):,} test, fraud ratio kept"
    elif text.startswith("Cross-validating:"):
        _stage("cv")["detail"] = text.replace("Cross-validating:", "Scoring").strip() + "..."
    elif text.startswith("Best model according to CV F1:"):
        _stage("cv")["detail"] = "Best by cross-validated F1: " + text.split(":")[1].strip()
    elif text.startswith("Selected threshold:"):
        _facts["thr"] = text.split(":")[1].strip()
    elif text.startswith("Validation F1:"):
        _stage("threshold")["detail"] = f"Threshold {_facts.get('thr', '?')}, validation F1 {text.split(':')[1].strip()}"
    elif text.startswith("Probability calibration completed"):
        _stage("calibrate")["detail"] = "Sigmoid calibration done"
    elif text.startswith("F1 Score:"):
        _facts["f1"] = text.split(":")[1].strip()
    elif text.startswith("Recall:"):
        _facts["recall"] = text.split(":")[1].strip()
    elif text.startswith("PR-AUC:"):
        _stage("test")["detail"] = f"Test F1 {_facts.get('f1', '?')}, recall {_facts.get('recall', '?')}, PR-AUC {text.split(':')[1].strip()}"


def _run_script(script, own_stage=None, follow_markers=False):
    """Run a script in ml/, streaming its output into the live state."""
    if own_stage:
        _start_stage(own_stage)
    _save()
    env = dict(os.environ, PYTHONUNBUFFERED="1", PYTHONIOENCODING="utf-8")
    proc = subprocess.Popen(
        [sys.executable, "-u", str(ML_DIR / script)],
        cwd=str(BASE_DIR), env=env, text=True, encoding="utf-8", errors="replace",
        stdout=subprocess.PIPE, stderr=subprocess.STDOUT, bufsize=1,
    )
    for line in proc.stdout:
        with _lock:
            _log(line)
            if follow_markers:
                _note_from_line(line)
                for marker, sid in TRAIN_MARKERS:
                    if marker in line:
                        previous = _state["current_stage"]
                        if previous and previous != sid:
                            _finish_stage(previous)
                        if _stage(sid)["status"] == "pending":
                            _start_stage(sid)
                        _save()
    proc.wait()
    return proc.returncode


def _pipeline_thread():
    global _state
    try:
        with _lock:
            ok = _run_data_check()
        if not ok:
            return

        rc = _run_script("feature_engineering.py", own_stage="features")
        with _lock:
            if rc != 0:
                _fail("feature_engineering.py failed. See the log.", "features")
                return
            _finish_stage("features", "Features written to ml/processed_emscad.csv")

        rc = _run_script("train_models.py", follow_markers=True)
        with _lock:
            if rc != 0:
                _fail("train_models.py failed. See the log.", _state["current_stage"])
                return
            for sid in ("split", "cv", "threshold", "calibrate", "test"):
                if _stage(sid)["status"] == "pending":
                    _start_stage(sid)
                _finish_stage(sid)
            _stage("test")["detail"] = (_stage("test")["detail"] or "") + " | model saved"

        rc = _run_script("export_metrics.py", own_stage="export")
        with _lock:
            if rc != 0:
                _fail("export_metrics.py failed. See the log.", "export")
                return
            _finish_stage("export", "reports/metrics.json written")
            _state["state"] = "succeeded"
            _state["current_stage"] = None
    except Exception as exc:  # noqa: BLE001
        with _lock:
            _fail(f"Unexpected error: {exc}", _state["current_stage"])
    finally:
        with _lock:
            if _state["state"] == "running":
                _state["state"] = "failed"
            _state["finished_at"] = _now()
            _state["duration_sec"] = round(time.time() - _state["_t0"], 1)
            _state["current_stage"] = None
            _save()
            _append_history()


def _append_history():
    try:
        runs = json.loads(RUNS_FILE.read_text()) if RUNS_FILE.exists() else []
    except Exception:  # noqa: BLE001
        runs = []
    runs.append({
        "run_id": _state["run_id"],
        "state": _state["state"],
        "started_at": _state["started_at"],
        "finished_at": _state["finished_at"],
        "duration_sec": _state["duration_sec"],
        "error": _state["error"],
        "stages": [{"id": s["id"], "status": s["status"], "duration_sec": s["duration_sec"], "detail": s["detail"]}
                   for s in _state["stages"]],
    })
    RUNS_FILE.write_text(json.dumps(runs[-10:], indent=2))


def start():
    """Start a run in a background thread. Returns (started, message)."""
    global _state, _thread
    with _lock:
        if is_running():
            return False, "A run is already in progress."
        _facts.clear()
        _state = _blank_state()
        _state["state"] = "running"
        _state["run_id"] = datetime.now().strftime("run-%Y%m%d-%H%M%S")
        _state["started_at"] = _now()
        _state["_t0"] = time.time()
        _log(f"[{_state['run_id']}] pipeline started")
        _save()
    _thread = threading.Thread(target=_pipeline_thread, daemon=True)
    _thread.start()
    return True, "Pipeline started."


def history():
    if RUNS_FILE.exists():
        try:
            return json.loads(RUNS_FILE.read_text())
        except Exception:  # noqa: BLE001
            pass
    return []


if __name__ == "__main__":
    ok, msg = start()
    print(msg)
    while is_running():
        time.sleep(2)
        st = get_state()
        done = sum(1 for s in st["stages"] if s["status"] == "done")
        print(f"... {st['current_stage']} ({done}/{len(st['stages'])} stages done)")
    final = get_state()
    print("Result:", final["state"], final.get("error") or "")
    sys.exit(0 if final["state"] == "succeeded" else 1)
