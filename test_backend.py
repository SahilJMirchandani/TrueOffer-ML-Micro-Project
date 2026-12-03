"""
Backend tests. Run from the project root:   python -m pytest tests -q
They use the saved model in ml/trained_model/ and never start a real training run.
"""
import json
import subprocess
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "ml"))
sys.path.insert(0, str(ROOT / "pipeline"))
sys.path.insert(0, str(ROOT / "server"))

import api  # noqa: E402
import runner  # noqa: E402
from rule_baseline import rule_score  # noqa: E402
from text_features import compute_features  # noqa: E402

client = TestClient(api.app)


def test_features_are_deterministic_and_correct():
    f = compute_features("pay the registration fee urgent, mail hr@x.com or visit www.x.com")
    assert f["scam_keyword_count"] == 1
    assert f["urgency_keyword_count"] == 1
    assert f["email_count"] == 1
    assert f["link_count"] == 1
    assert f["word_count"] == 10


def test_health_reports_checks():
    r = client.get("/api/health").json()
    ids = {c["id"] for c in r["checks"]}
    assert {"api", "model", "dataset", "features", "metrics", "last_run"} <= ids
    assert r["model_ready"] is True


def test_analyze_returns_probability_and_terms():
    r = client.post("/api/analyze", json={"text": "Pay a registration fee within 24 hours to confirm your seat."})
    assert r.status_code == 200
    body = r.json()
    assert 0.0 <= body["probability"] <= 1.0
    assert body["ml_available"] is True
    assert isinstance(body["top_terms"], list)
    assert set(body["features"]) == {"word_count", "link_count", "email_count", "scam_keyword_count", "urgency_keyword_count"}


def test_analyze_rejects_empty_text():
    assert client.post("/api/analyze", json={"text": ""}).status_code == 422


def test_metrics_file_is_complete_and_consistent():
    m = client.get("/api/metrics").json()
    for key in ("final_test", "cross_validation", "rule_baseline", "pr_curve", "roc_curve", "threshold_sweep", "top_terms", "dataset"):
        assert key in m
    c = m["final_test"]["confusion"]
    assert c["tp"] + c["fn"] == m["dataset"]["test_fraud_rows"]
    assert sum(c.values()) == m["dataset"]["test_rows"]
    # recall and precision must agree with the confusion matrix
    assert m["final_test"]["recall"] == pytest.approx(c["tp"] / (c["tp"] + c["fn"]), abs=1e-3)
    assert m["final_test"]["precision"] == pytest.approx(c["tp"] / (c["tp"] + c["fp"]), abs=1e-3)


def test_metrics_match_the_saved_training_results():
    res = json.loads((ROOT / "reports" / "final_model_results.json").read_text())
    m = client.get("/api/metrics").json()
    assert m["final_test"]["f1"] == pytest.approx(res["test_f1"], abs=1e-3)
    assert m["final_test"]["recall"] == pytest.approx(res["test_recall"], abs=1e-3)
    assert m["model"]["threshold"] == pytest.approx(res["threshold"], abs=1e-3)


def test_pipeline_status_lists_all_stages():
    s = client.get("/api/pipeline/status").json()
    assert [x["id"] for x in s["stages"]] == [sid for sid, _, _ in runner.STAGES]


def test_second_pipeline_run_is_refused(monkeypatch):
    monkeypatch.setattr(runner, "is_running", lambda: True)
    assert client.post("/api/pipeline/run").status_code == 409


def test_rule_baseline_python_matches_javascript():
    """The Python port used for benchmarking must fire the same rules as the app's JS engine."""
    node = subprocess.run(["node", "--version"], capture_output=True)
    if node.returncode != 0:
        pytest.skip("node is not installed")
    script = (
        "const r=await import('./src/engine/ruleDetector.js');"
        "const s=(await import('./src/data/sampleEmails.js')).SAMPLE_EMAILS;"
        "console.log(JSON.stringify(s.map(e=>({text:e.text,ids:r.runRuleDetector(e.text).flags.map(f=>f.id).sort()}))));"
    )
    out = subprocess.run(["node", "--input-type=module", "-e", script], cwd=ROOT, capture_output=True, text=True, check=True)
    for item in json.loads(out.stdout):
        assert sorted(rule_score(item["text"])["fired"]) == item["ids"]
