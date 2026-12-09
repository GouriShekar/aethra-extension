import os
import joblib
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report

data_path = "data/scrolling_behavior_dataset.csv"
df = pd.read_csv(data_path)

# 1. Separate Features (X) and Target (y)
X = df.drop(columns=["label"])
y = df["label"]

# 2. Split into Train (80%) and Test (20%)
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.20, random_state=42, stratify=y
)

# 3. Train the Model
print("=" * 40)
print("🌲 Training Random Forest Classifier...")
print("=" * 40)

model = RandomForestClassifier(n_estimators=100, random_state=42)
model.fit(X_train, y_train)
print("Training finished!")

# 4. Evaluate
y_pred = model.predict(X_test)
accuracy = accuracy_score(y_test, y_pred)
print(f"\nOverall Accuracy: {accuracy * 100:.2f}%\n")
print(classification_report(y_test, y_pred))

# 5. Check Feature Importance (What mattered most?)
print("=" * 40)
print("🔍 Feature Importance:")
print("=" * 40)
for feature_name, importance in sorted(zip(X.columns, model.feature_importances_), key=lambda x: x[1], reverse=True):
    print(f" - {feature_name:20s}: {importance * 100:.2f}%")

# 6. Save the trained model to disk
os.makedirs("models", exist_ok=True)  # Creates a 'models' folder if it doesn't exist
model_file = "models/scroll_model.joblib"
joblib.dump(model, model_file)
print(f"\n💾 Model saved successfully to: {model_file}")