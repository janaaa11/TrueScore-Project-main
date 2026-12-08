import json
from pathlib import Path
from typing import Optional
import joblib
import numpy as np
import pandas as pd
from scipy.sparse import hstack, csr_matrix
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from preprocessing import prepare_single_review_features

app = FastAPI(title="TrueScore API")

# السماح للـ Frontend بالاتصال بالسيرفر (محلياً وأونلاين)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
MODELS_DIR = BASE_DIR / "models"

# تحميل البيانات المحسوبة مرة واحدة عند تشغيل السيرفر
products_df = pd.read_parquet(DATA_DIR / "products.parquet")
reviews_df = pd.read_parquet(DATA_DIR / "reviews.parquet")
if "sentiment" in reviews_df.columns:
    reviews_df["sentiment"] = reviews_df["sentiment"].astype(str).str.strip().str.lower()

with open(DATA_DIR / "model_results.json", "r", encoding="utf-8") as f:
    model_results_data = json.load(f)

# تحميل موديلات التنبؤ الحية لـ /analyse
with open(MODELS_DIR / "fake_risk_final_config.json", "r", encoding="utf-8") as f:
    fake_cfg = json.load(f)
with open(MODELS_DIR / "sentiment_final_config.json", "r", encoding="utf-8") as f:
    sent_cfg = json.load(f)

fake_lr = joblib.load(MODELS_DIR / "fake_risk_final_lr.joblib")
fake_lgbm = joblib.load(MODELS_DIR / "fake_risk_final_lgbm.joblib")
fake_tfidf = joblib.load(MODELS_DIR / "fake_risk_final_tfidf.joblib")
fake_scaler = joblib.load(MODELS_DIR / "fake_risk_final_scaler.joblib")

sent_model = joblib.load(MODELS_DIR / "best_sentiment_model.joblib")
sent_tfidf = joblib.load(MODELS_DIR / "sentiment_tfidf.joblib")
sent_scaler = joblib.load(MODELS_DIR / "sentiment_scaler.joblib")


class AnalyseRequest(BaseModel):
    text: str
    rating: Optional[float] = 3.0
    number_of_photos: Optional[float] = 0.0
    title: Optional[str] = ""


@app.get("/products")
def get_products():
    return products_df.fillna("").to_dict(orient="records")


@app.get("/reviews")
def get_reviews():
    return reviews_df.fillna("").to_dict(orient="records")


@app.get("/model-results")
def get_model_results():
    return model_results_data


@app.post("/analyse")
def analyse_review(req: AnalyseRequest):
    feat_df = prepare_single_review_features(
        text=req.text,
        rating=req.rating or 3.0,
        number_of_photos=req.number_of_photos or 0.0,
        title=req.title or "",
    )

    # 1. حساب Sentiment و Positivity (0 - 100)
    X_s = hstack([
        sent_tfidf.transform(feat_df["text_tfidf"]),
        csr_matrix(np.clip(sent_scaler.transform(feat_df[sent_cfg["selected_numeric_features"]].astype(float)), 0, 1)),
    ]).tocsr()
    s_probs = sent_model.predict_proba(X_s)[0]
    s_idx = int(s_probs.argmax())
    sentiment_label = str(sent_cfg["class_names"][s_idx]).strip().lower()
    positivity = round(float(100.0 * (s_probs[2] + 0.5 * s_probs[1])), 2)

    # 2. حساب Fake Probability بالهجين
    X_f = hstack([
        fake_tfidf.transform(feat_df["text_tfidf"]),
        csr_matrix(fake_scaler.transform(feat_df[fake_cfg["selected_numeric_features"]].astype(float))),
    ]).tocsr()
    w_lr = float(fake_cfg["weights"]["lr"])
    w_tree = float(fake_cfg["weights"]["tree"])
    fake_prob = round(float(w_lr * fake_lr.predict_proba(X_f)[0, 1] + w_tree * fake_lgbm.predict_proba(X_f)[0, 1]), 4)

    return {
        "sentiment": sentiment_label,
        "positivity": positivity,
        "fakeProbability": fake_prob,
        "isFake": fake_prob >= float(fake_cfg["optimal_threshold"]),
        "trueScoreContribution": round(positivity * (1.0 - fake_prob), 2),
    }