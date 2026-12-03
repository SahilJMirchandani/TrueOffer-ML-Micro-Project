"""
Score a piece of text with the trained model from the command line.

    python ml/predict_text.py "Pay a registration fee of Rs 2000 to confirm your seat"
"""
import sys

from inference import get_model

text = " ".join(sys.argv[1:]) or "We are hiring freshers. Pay a registration fee to confirm your position. Contact us on WhatsApp."
model = get_model()
if not model.available:
    raise SystemExit(model.load_error)
r = model.predict(text)
print(f"Fraud probability : {r['probability']:.1%}")
print(f"Decision threshold: {r['threshold']:.1%}")
print(f"Model verdict     : {'FRAUD' if r['flagged'] else 'not flagged'}")
print("Words pushing toward fraud:", ", ".join(t["term"] for t in r["top_terms"][:6]) or "-")
