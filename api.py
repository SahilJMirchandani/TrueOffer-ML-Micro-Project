#!/usr/bin/env python3
"""
TrueOffer API.

  GET  /api/health            live health checks (model, data, reports, last run)
  POST /api/analyze           run the trained model on pasted text (probability + explaining words)
  GET  /api/metrics           reports/metrics.json (written by ml/export_metrics.py)
  GET  /api/pipeline/status   live pipeline state, per-stage status and log tail
  POST /api/pipeline/run      start the real pipeline in the background
  GET  /api/pipeline/history  the last 10 runs

If the frontend has been built (npm run build), the same server also serves it,
so one command runs the whole app:

    python server/api.py
"""
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR / "ml"))
sys.path.insert(0, str(BASE_DIR / "pipeline"))

from fastapi import FastAPI, HTTPException  # noqa: E402
from fastapi.middleware.cors import CORSMiddleware  # noqa: E402
from fastapi.responses import FileResponse, JSONResponse  # noqa: E402
from fastapi.staticfiles import StaticFiles  # noqa: E402
from pydantic import BaseModel, Field  # noqa: E402

import runner  # noqa: E402
from inference import get_model  # noqa: E402

REPORTS = BASE_DIR / "reports"
DIST = BASE_DIR / "dist"
DATA_FILE = BASE_DIR / "data" / "fake_job_postings.csv"
PROCESSED = BASE_DIR / "ml" / "processed_emscad.csv"

app = FastAPI(title="TrueOffer API", version="2.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


def _iso(ts):
    return datetime.fromtimestamp(ts, tz=timezone.utc).isoformat(timespec="seconds") if ts else None


# ---------------------------------------------------------------- health
@app.get("/api/health")
def health():
    model = get_model()
    checks = []

    def add(cid, label, status, detail):
        checks.append({"id": cid, "label": label, "status": status, "detail": detail})

    add("api", "API server", "ok", "Responding")

    if model.available:
        add("model", "Trained model", "ok", f"{model.name}, decision threshold {model.threshold:.2f}")
    else:
        add("model", "Trained model", "fail", model.load_error or "Not available")

    # "info" means optional: only needed to retrain, so it never makes the system look unhealthy
    if DATA_FILE.exists():
        add("dataset", "Kaggle dataset file", "ok", f"data/fake_job_postings.csv ({DATA_FILE.stat().st_size / 1e6:.1f} MB)")
    else:
        add("dataset", "Kaggle dataset file", "info", "Not downloaded. Only needed to retrain (see data/README.md).")

    if PROCESSED.exists():
        add("features", "Processed features", "ok", f"ml/processed_emscad.csv ({PROCESSED.stat().st_size / 1e6:.1f} MB)")
    else:
        add("features", "Processed features", "info", "Built when the pipeline runs.")

    metrics_file = REPORTS / "metrics.json"
    if metrics_file.exists():
        try:
            m = json.loads(metrics_file.read_text())
            res_file = REPORTS / "final_model_results.json"
            res = json.loads(res_file.read_text()) if res_file.exists() else None
            disagree = res is not None and abs(float(m["model"]["threshold"]) - float(res["threshold"])) > 1e-3
            if disagree:
                add("metrics", "Metrics report", "warn", "metrics.json does not match the saved model results. Re-run the pipeline.")
            else:
                add("metrics", "Metrics report", "ok", f"Generated {m.get('generated_at', 'unknown')} and consistent with the saved model")
        except Exception:  # noqa: BLE001
            add("metrics", "Metrics report", "fail", "reports/metrics.json could not be read. Re-run the pipeline.")
    else:
        add("metrics", "Metrics report", "fail", "reports/metrics.json missing. Run the pipeline.")

    state = runner.get_state()
    if state["state"] == "running":
        add("last_run", "Pipeline run", "ok", f"Running: {state['current_stage']}")
    elif state["state"] == "succeeded":
        add("last_run", "Pipeline run", "ok", f"Last run succeeded in {state['duration_sec']} s")
    elif state["state"] == "failed":
        add("last_run", "Pipeline run", "fail", state.get("error") or "Last run failed")
    else:
        add("last_run", "Pipeline run", "ok", "Idle. Run it to retrain the model")

    order = {"info": 0, "ok": 0, "warn": 1, "fail": 2}
    worst = max(checks, key=lambda c: order[c["status"]])["status"]
    worst = "ok" if worst == "info" else worst
    return {
        "status": {"ok": "healthy", "warn": "attention", "fail": "degraded"}[worst],
        "checked_at": _iso(datetime.now().timestamp()),
        "model_ready": model.available,
        "checks": checks,
    }


# ---------------------------------------------------------------- analyze
class AnalyzeRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=20000)
    sender: str | None = Field(default="", max_length=320)


@app.post("/api/analyze")
def analyze(req: AnalyzeRequest):
    model = get_model()
    if not model.available:
        return JSONResponse(status_code=503, content={"ml_available": False, "error": model.load_error})
    try:
        result = model.predict(req.text)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=500, detail=f"Model error: {exc}") from exc
    result["ml_available"] = True
    return result


# ---------------------------------------------------------------- metrics
@app.get("/api/metrics")
def metrics():
    path = REPORTS / "metrics.json"
    if not path.exists():
        raise HTTPException(status_code=404, detail="reports/metrics.json not found. Run the pipeline to create it.")
    return json.loads(path.read_text())


# ---------------------------------------------------------------- pipeline
@app.get("/api/pipeline/status")
def pipeline_status():
    state = runner.get_state()
    state.pop("_t0", None)
    state["log"] = state["log"][-120:]
    for s in state["stages"]:
        if s["status"] == "running" and s.get("started_at"):
            s["elapsed_sec"] = round(datetime.now().timestamp() - s["started_at"], 1)
        s.pop("started_at", None)
    return state


@app.post("/api/pipeline/run")
def pipeline_run():
    started, message = runner.start()
    if not started:
        raise HTTPException(status_code=409, detail=message)
    return {"started": True, "message": message}


@app.get("/api/pipeline/history")
def pipeline_history():
    return runner.history()


# ---------------------------------------------------------------- static frontend
if DIST.exists():
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")

    @app.get("/{full_path:path}")
    def spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Not found")
        candidate = DIST / full_path
        if full_path and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(DIST / "index.html")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=8000)
