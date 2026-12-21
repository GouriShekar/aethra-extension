"""
AETHRA - Smart Dynamic Quiz Generator
Cleans YouTube titles (e.g. '(17) L-1.5: Process States in OS' -> 'Process States in OS'),
rejects promo/headline junk, and uses all-MiniLM-L6-v2 to generate real exam questions.
"""

import re
import json
import random
import urllib.request
import urllib.parse
from topic_engine import nlp_model, cos_sim

STOPWORDS = {
    "about", "above", "after", "again", "against", "almost", "alone", "along",
    "already", "also", "although", "always", "among", "another", "around",
    "basic", "because", "become", "becomes", "before", "being", "below",
    "between", "both", "called", "cannot", "chapter", "click", "common",
    "commonly", "concept", "could", "course", "creating", "defined", "depends",
    "described", "different", "doing", "during", "each", "either", "enough",
    "every", "example", "examples", "explain", "explained", "explains", "first",
    "following", "found", "from", "further", "general", "given", "gives",
    "great", "having", "hence", "here", "however", "important", "include",
    "includes", "including", "into", "itself", "known", "large", "later",
    "learn", "learning", "least", "less", "like", "likely", "made", "make",
    "makes", "many", "method", "methods", "might", "more", "most", "much",
    "must", "neither", "never", "note", "notes", "number", "numbers", "often",
    "only", "order", "other", "others", "otherwise", "over", "overview", "page",
    "part", "particular", "perhaps", "point", "possible", "problem", "problems",
    "process", "provide", "provides", "rather", "really", "related", "result",
    "results", "same", "section", "several", "should", "shown", "shows",
    "simple", "simply", "since", "small", "some", "something", "sometimes",
    "specific", "started", "still", "studied", "study", "studying", "such",
    "subscribe", "system", "systems", "taken", "takes", "than", "that", "their",
    "them", "then", "there", "therefore", "these", "they", "thing", "things",
    "this", "those", "though", "three", "through", "thus", "today", "together",
    "topic", "tutorial", "types", "under", "understand", "until", "used", "uses",
    "using", "usually", "value", "values", "various", "very", "video", "videos",
    "watch", "watching", "well", "were", "what", "when", "where", "whether",
    "which", "while", "will", "with", "within", "without", "work", "works",
    "would", "your", "wikipedia", "youtube", "google", "article", "cookie"
}

JUNK_PHRASES = [
    "sign in", "privacy policy", "cookie", "copyright", "subscribe",
    "follow us", "follow me", "share this", "like and", "in this video",
    "welcome back", "watch till", "comment below", "click here", "read more",
    "all rights reserved", "terms of service", "channel", "download", "app ",
    "our app", "mobile app", "sponsor", "sponsored", "promo", "coupon",
    "use code", "discount", "referral", "link in", "description", "patreon",
    "merch", "instagram", "twitter", "discord", "telegram", "linkedin",
    "playlist", "check out", "free trial", "enroll", "bootcamp", "membership",
    "affiliate", "buy my", "get started", "powered by", "brought to you",
    "beginners", "interested in", "summary", "in 1 hour", "full course",
    "crash course", "guides beginners", "coding with"
]

FACT_MARKERS = [
    " is a ", " is an ", " is the ", " are ", " refers to ", " used to ",
    " used for ", " works by ", " means ", " consists of ", " allows ",
    " measures ", " calculates ", " predicts ", " classifies ", " represents ",
    " known as ", " defined as ", " helps ", " occurs ", " transitions ",
    " enters ", " moves ", " waits ", " executes ", " contains ", " stores ",
    " allocates ", " schedules ", " can be ", " may be ", " has ", " have "
]


def clean_youtube_title(title: str) -> str:
    """Turn '(17) L-1.5: Process States in Operating Systems - YouTube' into 'Process States in Operating Systems'."""
    t = re.sub(r"^\(\d+\)\s*", "", title)                 # Remove (17) notification count
    t = re.sub(r"\s*[-|â€¢]\s*YouTube.*$", "", t, flags=re.IGNORECASE)
    t = re.sub(r"^[A-Za-z]?\s*-?\s*\d+(\.\d+)?\s*[:\-â€“]\s*", "", t)  # Remove L-1.5: / Lecture 2:
    t = re.sub(r"\s*[|â€¢].*$", "", t)                       # Remove channel name after |
    return t.strip()


def clean_study_text(raw: str) -> str:
    text = re.sub(r"\[\d+\]", " ", raw)
    text = re.sub(r"https?://\S+", " ", text)
    text = re.sub(r"@\w+", " ", text)
    text = re.sub(r"\b\d{1,2}:\d{2}(?::\d{2})?\b", " ", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip()


def fetch_wikipedia_fallback(query: str) -> str:
    try:
        clean_q = clean_youtube_title(query)
        if not clean_q:
            return ""
        search_url = (
            "https://en.wikipedia.org/w/api.php?action=query&list=search"
            f"&srsearch={urllib.parse.quote(clean_q)}&format=json&srlimit=2"
        )
        req = urllib.request.Request(search_url, headers={"User-Agent": "AETHRA-StudyApp/1.0"})
        with urllib.request.urlopen(req, timeout=3) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        hits = data.get("query", {}).get("search", [])
        if not hits:
            return ""

        titles = [hits[0]["title"]]
        if len(hits) > 1:
            titles.append(hits[1]["title"])

        combined = []
        for title in titles:
            ext_url = (
                "https://en.wikipedia.org/w/api.php?action=query&prop=extracts"
                f"&explaintext=1&exsectionformat=plain&titles={urllib.parse.quote(title)}&format=json"
            )
            req2 = urllib.request.Request(ext_url, headers={"User-Agent": "AETHRA-StudyApp/1.0"})
            with urllib.request.urlopen(req2, timeout=3) as resp2:
                data2 = json.loads(resp2.read().decode("utf-8"))
            pages = data2.get("query", {}).get("pages", {})
            for p in pages.values():
                combined.append(p.get("extract", "")[:4500])
        return "\n".join(combined)
    except Exception:
        return ""


def extract_sentences(pages: list) -> list:
    candidates = []
    seen = set()
    for page in pages:
        url = page.get("url", "").lower()
        title = page.get("title", "Study Material")
        # Ignore YouTube search results pages or raw video titles if no transcript prose exists
        if "youtube.com/results" in url:
            continue
        text = clean_study_text(page.get("text", ""))
        for sent in re.split(r"(?<=[.!?])\s+", text):
            s = sent.strip()
            lower = s.lower()
            words = s.split()
            if len(s) < 55 or len(s) > 220 or len(words) < 9:
                continue
            if any(bad in lower for bad in JUNK_PHRASES):
                continue
            # Require a real factual verb structure (skips marketing/title lines!)
            if not any(marker in lower for marker in FACT_MARKERS):
                continue
            alpha_ratio = sum(ch.isalpha() or ch.isspace() for ch in s) / max(len(s), 1)
            if alpha_ratio < 0.78:
                continue
            if lower not in seen:
                seen.add(lower)
                candidates.append((s, clean_youtube_title(title) or title))
    return candidates


def filter_on_topic_sentences(sentences_with_src: list, focus_topic: str, min_sim: float = 0.25) -> list:
    if not sentences_with_src:
        return []
    topic_vec = nlp_model.encode(focus_topic, convert_to_tensor=True)
    sent_texts = [s for s, _ in sentences_with_src]
    sent_vecs = nlp_model.encode(sent_texts, convert_to_tensor=True)
    sims = cos_sim(topic_vec, sent_vecs)[0].tolist()

    scored = []
    for sim, item in zip(sims, sentences_with_src):
        if sim < min_sim:
            continue
        scored.append((sim, item))
    scored.sort(key=lambda x: x[0], reverse=True)
    return [item for _, item in scored]


def extract_keywords(sentence: str) -> list:
    tokens = re.findall(r"\b[A-Za-z][A-Za-z-]{3,20}\b", sentence)
    valid = []
    seen = set()
    for idx, tok in enumerate(tokens):
        low = tok.lower()
        if low in STOPWORDS or (low.endswith("ing") and len(low) < 7):
            continue
        if low not in seen:
            seen.add(low)
            valid.append((tok, idx > 0 and tok[0].isupper()))
    valid.sort(key=lambda item: (item[1], len(item[0])), reverse=True)
    return [tok for tok, _ in valid]


def pick_best_keyword(sentence: str, focus_topic: str, used_words: set):
    topic_words = set(focus_topic.lower().split())
    kws = [w for w in extract_keywords(sentence) if w.lower() not in used_words and w.lower() not in topic_words]
    if not kws:
        kws = [w for w in extract_keywords(sentence) if w.lower() not in used_words]
    if not kws:
        return None
    topic_vec = nlp_model.encode(focus_topic, convert_to_tensor=True)
    kw_vecs = nlp_model.encode(kws, convert_to_tensor=True)
    scores = cos_sim(topic_vec, kw_vecs)[0]
    return kws[int(scores.argmax())]


def blank_word(sentence: str, target: str) -> str:
    pattern = re.compile(rf"\b{re.escape(target)}\b", re.IGNORECASE)
    return pattern.sub("______", sentence)


def pick_smart_distractors(answer: str, vocab_pool: list, count: int = 3) -> list:
    candidates = [w for w in vocab_pool if w.lower() != answer.lower() and abs(len(w) - len(answer)) <= 10]
    if not candidates:
        candidates = [w for w in vocab_pool if w.lower() != answer.lower()]
    if len(candidates) <= count:
        return candidates
    ans_vec = nlp_model.encode(answer, convert_to_tensor=True)
    cand_vecs = nlp_model.encode(candidates, convert_to_tensor=True)
    sims = cos_sim(ans_vec, cand_vecs)[0].tolist()
    ranked = sorted(zip(sims, candidates), key=lambda x: x[0], reverse=True)
    top_pool = [w for _, w in ranked[:8]]
    random.shuffle(top_pool)
    return top_pool[:count]


def generate_quiz(focus_topic: str, pages: list, quiz_type: str = "all", count: int = 5) -> dict:
    # Only keep non-YouTube articles or YouTube watch pages with real transcripts
    article_pages = [p for p in pages if "youtube.com" not in p.get("url", "").lower()]
    yt_pages = [p for p in pages if "youtube.com/watch" in p.get("url", "").lower()]

    raw_sentences = extract_sentences(article_pages)
    on_topic_items = filter_on_topic_sentences(raw_sentences, focus_topic, min_sim=0.22)

    # For YouTube videos (or if < 6 article sentences), fetch real textbook facts for the exact video topic!
    if len(on_topic_items) < 6:
        queries = []
        for yp in yt_pages[:2]:
            cleaned_yt = clean_youtube_title(yp.get("title", ""))
            if cleaned_yt:
                queries.append((cleaned_yt, yp.get("title", cleaned_yt)))
        queries.append((focus_topic, focus_topic))

        for q_text, src_label in queries:
            wiki_text = fetch_wikipedia_fallback(q_text)
            if wiki_text:
                extra_raw = extract_sentences([{"title": f"Topic Notes: {clean_youtube_title(src_label)}", "text": wiki_text}])
                on_topic_items.extend(filter_on_topic_sentences(extra_raw, f"{focus_topic} {q_text}", min_sim=0.18))
            if len(on_topic_items) >= 12:
                break

    if not on_topic_items:
        return {
            "focus_topic": focus_topic,
            "quiz_type": quiz_type,
            "sources_count": len(pages),
            "error": f"No exam-relevant text was found for '{focus_topic}'. Open a study article or YouTube lecture on your topic first!",
            "mcq": [],
            "fill": [],
            "match": []
        }

    top_items = on_topic_items[:20]

    vocab_pool = []
    for sent, _ in top_items:
        for w in extract_keywords(sent):
            if w.lower() not in [v.lower() for v in vocab_pool]:
                vocab_pool.append(w)

    used_keywords = set()
    usable_items = []
    for sent, src in top_items:
        kw = pick_best_keyword(sent, focus_topic, used_keywords)
        if kw:
            used_keywords.add(kw.lower())
            usable_items.append((sent, src, kw))

    mcq_questions = []
    fill_questions = []
    match_pairs = []

    if quiz_type == "mcq":
        target_mcq, target_fill, target_match = count, 0, 0
    elif quiz_type == "fill":
        target_mcq, target_fill, target_match = 0, count, 0
    elif quiz_type == "match":
        target_mcq, target_fill, target_match = 0, 0, min(max(count, 4), 6)
    else:
        target_mcq, target_fill, target_match = 3, 3, 4

    for idx, (sent, src, kw) in enumerate(usable_items):
        prompt = blank_word(sent, kw)
        if len(mcq_questions) < target_mcq:
            distractors = pick_smart_distractors(kw, vocab_pool, 3)
            if len(distractors) < 2:
                continue
            options = [kw] + distractors
            random.shuffle(options)
            mcq_questions.append({
                "id": f"mcq_{idx}",
                "question": prompt,
                "options": options,
                "answer": kw,
                "source": src
            })
        elif len(fill_questions) < target_fill:
            fill_questions.append({
                "id": f"fill_{idx}",
                "question": prompt,
                "answer": kw,
                "hint": f"Starts with '{kw[0].upper()}', {len(kw)} letters",
                "source": src
            })
        elif len(match_pairs) < target_match:
            clue = prompt if len(prompt) <= 115 else prompt[:112].rsplit(" ", 1)[0] + "..."
            match_pairs.append({
                "id": f"pair_{idx}",
                "term": kw,
                "clue": clue
            })

    print(f"ðŸ“ [QUIZ] Type={quiz_type} | Topic='{focus_topic}' | MCQ={len(mcq_questions)} | Fill={len(fill_questions)} | Match={len(match_pairs)}")

    return {
        "focus_topic": focus_topic,
        "quiz_type": quiz_type,
        "sources_count": len(pages),
        "mcq": mcq_questions,
        "fill": fill_questions,
        "match": match_pairs
    }
