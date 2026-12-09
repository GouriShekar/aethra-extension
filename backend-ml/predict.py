import joblib
import pandas as pd

# 1. Load the trained model from disk
model_path = "models/scroll_model.joblib"
model = joblib.load(model_path)
print("✅ Loaded trained model successfully!")

# 2. Define the exact feature names the model expects
feature_names = [
    "avg_speed",
    "pauses",
    "longest_pause",
    "direction_changes",
    "percent_scrolled",
    "time_on_page"
]

def classify_scroll(telemetry_data: dict) -> dict:
    """
    Takes a dictionary of telemetry from Chrome extension,
    predicts the user state, and recommends an action.
    """
    # Convert single dictionary into a DataFrame matching training columns
    sample_df = pd.DataFrame([telemetry_data])[feature_names]

    # Predict the class
    prediction = model.predict(sample_df)[0]

    # Predict probabilities (confidence)
    probabilities = model.predict_proba(sample_df)[0]
    confidence = float(max(probabilities))

    # Action to send back to Chrome extension
    action_map = {
        "Focused": "continue_session",
        "Skimming": "log_skimming",
        "Distracted": "trigger_gentle_nudge"
    }

    return {
        "state": prediction,
        "confidence": round(confidence * 100, 2),
        "recommended_action": action_map.get(prediction, "none")
    }


# 3. Test with 3 different user browsing scenarios:
if __name__ == "__main__":
    print("\n" + "=" * 50)
    print("🧪 Testing Real-Time Scenarios:")
    print("=" * 50)

    # Scenario A: Deep reading an article
    reading_sample = {
        "avg_speed": 180,
        "pauses": 3,
        "longest_pause": 8,
        "direction_changes": 2,
        "percent_scrolled": 65,
        "time_on_page": 210
    }

    # Scenario B: Fast skim
    skimming_sample = {
        "avg_speed": 950,
        "pauses": 1,
        "longest_pause": 2,
        "direction_changes": 2,
        "percent_scrolled": 85,
        "time_on_page": 25
    }

    # Scenario C: Doomscrolling Reddit / Twitter
    distracted_sample = {
        "avg_speed": 620,
        "pauses": 8,
        "longest_pause": 22,
        "direction_changes": 9,
        "percent_scrolled": 20,
        "time_on_page": 75
    }

    for name, sample in [("Deep Reading", reading_sample), 
                         ("Fast Skimming", skimming_sample), 
                         ("Doomscrolling", distracted_sample)]:
        result = classify_scroll(sample)
        print(f"\nScenario: {name}")
        print(f" -> Result: {result['state']} (Confidence: {result['confidence']}%)")
        print(f" -> Action: {result['recommended_action']}")