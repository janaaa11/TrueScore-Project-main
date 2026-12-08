import re
import numpy as np
import pandas as pd

HYPE_WORDS = {
    "amazing", "awesome", "excellent", "perfect", "incredible", "fantastic",
    "love", "best", "wonderful", "terrible", "horrible", "worst", "awful", "disappointing"
}

def light_clean(text: str) -> str:
    s = str(text or "")
    s = re.sub(r"<[^>]+>", " ", s)
    s = re.sub(r"http\S+|www\.\S+", " ", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s

def tfidf_clean(text: str) -> str:
    s = light_clean(text).lower()
    s = re.sub(r"[^a-z0-9\s']", " ", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s

def prepare_single_review_features(
    text: str,
    rating: float = 3.0,
    number_of_photos: float = 0.0,
    title: str = ""
) -> pd.DataFrame:
    raw = light_clean(text)
    clean_tfidf = tfidf_clean(raw)
    words = re.findall(r"\b[\w']+\b", raw)
    lower_words = [w.lower() for w in words]

    word_count = len(words)
    char_count = len(raw)
    exclamation_count = raw.count("!")
    question_count = raw.count("?")
    caps_count = sum(1 for c in raw if c.isupper())
    caps_ratio = caps_count / max(char_count, 1)

    has_title = 1 if str(title or "").strip() else 0
    title_word_count = len(str(title or "").split())

    row = {
        "full_review_text": raw,
        "text_transformer": raw,
        "text_tfidf": clean_tfidf,
        "word_count": word_count,
        "char_count": char_count,
        "char_length": char_count,
        "exclamation_count": exclamation_count,
        "question_count": question_count,
        "caps_ratio": caps_ratio,
        "digit_count": len(re.findall(r"\d", raw)),
        "caps_word_count": sum(1 for w in re.findall(r"\b[A-Z]{2,}\b", raw)),
        "avg_word_len": float(np.mean([len(w) for w in words])) if words else 0.0,
        "unique_word_ratio": len(set(lower_words)) / max(word_count, 1),
        "hype_word_count": sum(w in HYPE_WORDS for w in lower_words),
        "exclam_per_word": exclamation_count / max(word_count, 1),
        "review_rating": float(rating),
        "number_of_photos": float(number_of_photos),
        "has_title": has_title,
        "title_word_count": title_word_count,
    }
    return pd.DataFrame([row])