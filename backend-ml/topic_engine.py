"""
AETHRA (Synora) - Dynamic Semantic Relevance Engine
Author: Team Leader
Description: Uses all-MiniLM-L6-v2 to dynamically score semantic similarity
             between the user's focus topic and the webpage's title, URL, and snippet.
"""

import re
from sentence_transformers import SentenceTransformer, util

print("⏳ Loading NLP Semantic Model (all-MiniLM-L6-v2)...")
nlp_model = SentenceTransformer("all-MiniLM-L6-v2")
print("✅ Semantic Model loaded and ready!")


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

    scores = util.cos_sim(topic_vector, cand_vectors)[0]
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