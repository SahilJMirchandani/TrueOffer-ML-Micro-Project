#!/usr/bin/env python3
"""
Command-line entry point: runs the whole TrueOffer pipeline end to end.

    python pipeline/run_pipeline.py

This is the same code the "Run pipeline" button on the web app uses.
"""
import runpy
from pathlib import Path

runpy.run_path(str(Path(__file__).resolve().parent / "runner.py"), run_name="__main__")
