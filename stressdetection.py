import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder, StandardScaler
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
import matplotlib.pyplot as plt
import seaborn as sns
df = pd.read_csv( "C:/Users/Jaswanth/Downloads/Sleep_health_and_lifestyle_dataset.csv")
print("Dataset Loaded ✅")
print(df.head())
df = df.drop("Person ID", axis=1)
df[["Systolic", "Diastolic"]] = df["Blood Pressure"].str.split( "/", expand=True)
df["Systolic"] = df["Systolic"].astype(int)
df["Diastolic"] = df["Diastolic"].astype(int)
df = df.drop("Blood Pressure", axis=1)
df = df.dropna()
le = LabelEncoder()
categorical_cols = ["Gender", "Occupation", "BMI Category", "Sleep Disorder"]
for col in categorical_cols:
    df[col] = le.fit_transform(df[col])
X = df.drop("Stress Level", axis=1)
y = df["Stress Level"]
def stress_category(x):
    if x <= 3:
        return 0   
    elif x <= 6:
        return 1   
    else:
        return 2   
y = y.apply(stress_category)
scaler = StandardScaler()
X = scaler.fit_transform(X)
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42
)
model = RandomForestClassifier(
    n_estimators=200,
    max_depth=10,
    random_state=42
)
model.fit(X_train, y_train)
y_pred = model.predict(X_test)
print("\n✅ Accuracy:", accuracy_score(y_test, y_pred))
print("\n📊 Classification Report:\n")
print(classification_report(y_test, y_pred))
cm = confusion_matrix(y_test, y_pred)
sns.heatmap(cm, annot=True, fmt='d')
plt.title("Confusion Matrix")
plt.xlabel("Predicted")
plt.ylabel("Actual")
plt.show()
features = df.drop("Stress Level", axis=1).columns
importances = model.feature_importances_
plt.figure(figsize=(8, 6))
plt.barh(features, importances)
plt.title("Feature Importance")
plt.show()
sample = X_test[0].reshape(1, -1)
prediction = model.predict(sample)
print("\n🎯 Sample Prediction (0=Low,1=Medium,2=High):", prediction)