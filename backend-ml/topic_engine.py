"""
AETHRA (Synora) - Dynamic Semantic Relevance Engine
Uses all-MiniLM-L6-v2 (SentenceTransformers locally, lightweight FastEmbed ONNX on Render)
to score semantic similarity between the focus topic and the webpage.
"""

import os
import re
import numpy as np

print("⏳ Loading NLP Semantic Model (all-MiniLM-L6-v2)...")

try:
    from sentence_transformers import SentenceTransformer, util as st_util

    try:
        nlp_model = SentenceTransformer("all-MiniLM-L6-v2", local_files_only=True)
    except Exception:
        nlp_model = SentenceTransformer("all-MiniLM-L6-v2")

    def cos_sim(a, b):
        return st_util.cos_sim(a, b)

    print("✅ Semantic Model (SentenceTransformers) loaded and ready!")
except ImportError:
    from fastembed import TextEmbedding

    _fe_model = TextEmbedding(
        model_name="sentence-transformers/all-MiniLM-L6-v2",
        cache_dir=os.environ.get("FASTEMBED_CACHE_PATH", "/tmp/fastembed_cache")
    )

    class _FastEmbedWrapper:
        def encode(self, texts, convert_to_tensor=False):
            single = isinstance(texts, str)
            items = [texts] if single else list(texts)
            if not items:
                return np.zeros((0, 384), dtype=np.float32)
            vecs = np.array(list(_fe_model.embed(items)), dtype=np.float32)
            return vecs[0] if single else vecs

    nlp_model = _FastEmbedWrapper()

    def cos_sim(a, b):
        a_arr = np.asarray(a, dtype=np.float32)
        b_arr = np.asarray(b, dtype=np.float32)
        if a_arr.ndim == 1:
            a_arr = a_arr.reshape(1, -1)
        if b_arr.ndim == 1:
            b_arr = b_arr.reshape(1, -1)
        a_norm = a_arr / np.clip(np.linalg.norm(a_arr, axis=1, keepdims=True), 1e-9, None)
        b_norm = b_arr / np.clip(np.linalg.norm(b_arr, axis=1, keepdims=True), 1e-9, None)
        return np.matmul(a_norm, b_norm.T)

    print("✅ Semantic Model (FastEmbed ONNX) loaded and ready!")


def clean_text(text: str) -> str:
    text = re.sub(r"https?://(www\.)?", "", text)
    text = re.sub(r"[-_/?.=&]+", " ", text)
    return " ".join(text.split())


def check_page_relevance(focus_topic: str, page_title: str, page_url: str = "", page_snippet: str = "") -> dict:
    title_context = clean_text(page_title)
    url_context = clean_text(page_url.split("?")[0])
    candidates = [f"{title_context} {url_context}".strip()]

    if page_snippet and page_snippet.strip():
        candidates.append(page_snippet.strip()[:500])

    topic_vector = nlp_model.encode(focus_topic, convert_to_tensor=True)
    cand_vectors = nlp_model.encode(candidates, convert_to_tensor=True)

    scores = cos_sim(topic_vector, cand_vectors)[0]
    similarity = float(scores.max())

    # 0.25 captures subtopics (e.g., KNN under Machine Learning) while rejecting distractions
    is_relevant = similarity >= 0.25
    confidence_pct = round(similarity * 100, 1)

    print(f"🔍 [NLP] Topic='{focus_topic}' | Title='{page_title[:45]}' | Score={similarity:.3f} | Relevant={is_relevant}")

    return {
        "focus_topic": focus_topic,
        "page_title": page_title,
        "similarity_score": round(similarity, 3),
        "confidence": f"{confidence_pct}%",
        "is_relevant": is_relevant,
        "verdict": "RELEVANT" if is_relevant else "DISTRACTION"
    }