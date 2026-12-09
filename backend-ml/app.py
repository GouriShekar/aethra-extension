"""
AETHRA (Synora) - Backend API Gateway
Author: Team Leader
Description: Connects the Chrome Extension to our ML Scroll Classifier
             and Semantic Topic Relevance Engine via REST API endpoints.
"""

from flask import Flask, request, jsonify
from flask_cors import CORS

from predict import classify_scroll
from topic_engine import check_page_relevance

app = Flask(__name__)
CORS(app)


@app.route("/", methods=["GET"])
def health_check():
    return jsonify({
        "status": "online",
        "service": "AETHRA / Synora Backend Engine",
        "version": "1.0.0"
    })


@app.route("/api/telemetry/scroll", methods=["POST"])
def analyze_scroll():
    try:
        data = request.get_json()
        if not data:
            return jsonify({"error": "No JSON payload provided"}), 400

        result = classify_scroll(data)
        print(f"📊 [SCROLL ML] State={result.get('state')} | Action={result.get('recommended_action')}")

        return jsonify({
            "success": True,
            "data": result
        }), 200

    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/relevance/check", methods=["POST"])
def analyze_relevance():
    try:
        data = request.get_json()
        if not data:
            return jsonify({"error": "No JSON payload provided"}), 400

        focus_topic = data.get("focus_topic", "")
        page_title = data.get("page_title", "")
        page_url = data.get("page_url", "")
        page_snippet = data.get("page_snippet", "")

        if not focus_topic or not page_title:
            return jsonify({"error": "focus_topic and page_title are required"}), 400

        relevance_result = check_page_relevance(
            focus_topic=focus_topic,
            page_title=page_title,
            page_url=page_url,
            page_snippet=page_snippet
        )

        return jsonify({
            "success": True,
            "data": relevance_result
        }), 200

    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


if __name__ == "__main__":
    print("\n" + "=" * 50)
    print("🚀 Starting AETHRA Backend Service on http://127.0.0.1:5000")
    print("=" * 50)
    app.run(host="127.0.0.1", port=5000, debug=True)