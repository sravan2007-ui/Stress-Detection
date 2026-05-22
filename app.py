import os
import io
import base64
import pandas as pd
import numpy as np
from flask import Flask, request, jsonify
from flask_cors import CORS
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder, StandardScaler
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import seaborn as sns

app = Flask(__name__)
CORS(app)

# Global variables to store the trained model and encoders
global_model = None
global_scaler = None
global_le_dict = None
global_features = None

def generate_synthetic_data(n=200):
    np.random.seed(42)
    genders = ['Male', 'Female']
    occupations = ['Software Engineer', 'Doctor', 'Teacher', 'Nurse', 'Engineer', 'Accountant', 'Lawyer']
    bmi_categories = ['Normal', 'Overweight', 'Obese']
    disorders = ['None', 'Insomnia', 'Sleep Apnea']
    
    data = []
    for _ in range(n):
        gender = np.random.choice(genders)
        age = np.random.randint(20, 65)
        occupation = np.random.choice(occupations)
        sleep_duration = round(np.random.uniform(5.0, 9.0), 1)
        quality = np.random.randint(3, 10)
        activity = np.random.randint(30, 90)
        bmi = np.random.choice(bmi_categories)
        sys = np.random.randint(110, 140)
        dia = np.random.randint(70, 90)
        bp = f"{sys}/{dia}"
        hr = np.random.randint(60, 90)
        steps = np.random.randint(3000, 10000)
        disorder = np.random.choice(disorders)
        
        # Simple heuristic for stress level (0-10 scale in some datasets, here 0, 1, 2 for low/med/high or 1-10 mapped to 0, 1, 2)
        # Let's generate a synthetic 1-10 score first
        base_stress = 10 - quality
        if sleep_duration < 6: base_stress += 2
        if hr > 80: base_stress += 1
        
        # Then map to 0, 1, 2 using the same logic as stressdetection.py
        stress_level = min(max(base_stress, 1), 10)
        
        data.append([
            gender, age, occupation, sleep_duration, quality, activity, bmi, bp, hr, steps, disorder, stress_level
        ])
    
    df = pd.DataFrame(data, columns=[
        "Gender", "Age", "Occupation", "Sleep Duration", "Quality of Sleep", 
        "Physical Activity Level", "BMI Category", "Blood Pressure", 
        "Heart Rate", "Daily Steps", "Sleep Disorder", "Stress Level"
    ])
    return df

def process_and_train(df):
    global global_model, global_scaler, global_le_dict, global_features
    
    if "Person ID" in df.columns:
        df = df.drop("Person ID", axis=1)
        
    df[["Systolic", "Diastolic"]] = df["Blood Pressure"].str.split("/", expand=True)
    df["Systolic"] = df["Systolic"].astype(int)
    df["Diastolic"] = df["Diastolic"].astype(int)
    df = df.drop("Blood Pressure", axis=1)
    df = df.dropna()

    le_dict = {}
    categorical_cols = ["Gender", "Occupation", "BMI Category", "Sleep Disorder"]
    
    # Identify non-numeric columns
    actual_cat_cols = [col for col in categorical_cols if col in df.columns]
    
    for col in actual_cat_cols:
        le = LabelEncoder()
        df[col] = le.fit_transform(df[col].astype(str))
        le_dict[col] = le
        
    X = df.drop("Stress Level", axis=1)
    y = df["Stress Level"]

    # Stress mapping definition as per provided script
    def stress_category(x):
        try:
            x = float(x)
        except:
            return 1
        if x <= 3: return 0   
        elif x <= 6: return 1   
        else: return 2   
        
    y = y.apply(stress_category)
    
    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X)
    features_list = list(X.columns)
    
    X_train, X_test, y_train, y_test = train_test_split(
        X_scaled, y, test_size=0.2, random_state=42
    )

    model = RandomForestClassifier(n_estimators=200, max_depth=10, random_state=42)
    model.fit(X_train, y_train)
    
    y_pred = model.predict(X_test)
    accuracy = accuracy_score(y_test, y_pred)
    
    # Save to globals
    global_model = model
    global_scaler = scaler
    global_le_dict = le_dict
    global_features = features_list

    # Reports and Visualizations
    clf_report = classification_report(y_test, y_pred, output_dict=True)
    
    # Confusion Matrix Image
    cm = confusion_matrix(y_test, y_pred)
    plt.figure(figsize=(6, 4))
    sns.heatmap(cm, annot=True, fmt='d', cmap='Blues')
    plt.title("Confusion Matrix")
    plt.xlabel("Predicted")
    plt.ylabel("Actual")
    buf1 = io.BytesIO()
    plt.savefig(buf1, format='png', bbox_inches='tight')
    plt.close()
    buf1.seek(0)
    cm_base64 = base64.b64encode(buf1.read()).decode('utf-8')

    # Feature Importance Image
    importances = model.feature_importances_
    plt.figure(figsize=(8, 6))
    plt.barh(features_list, importances, color='skyblue')
    plt.title("Feature Importance")
    buf2 = io.BytesIO()
    plt.savefig(buf2, format='png', bbox_inches='tight')
    plt.close()
    buf2.seek(0)
    feat_base64 = base64.b64encode(buf2.read()).decode('utf-8')
    
    # Prediction Distribution for Chart
    unique, counts = np.unique(y_pred, return_counts=True)
    labels = ["Low", "Medium", "High"]
    dist_values = [int(counts[list(unique).index(i)]) if i in unique else 0 for i in [0, 1, 2]]

    # Formatted output
    return {
        "accuracy": float(accuracy),
        "feature_names": features_list,
        "classification_report": clf_report,
        "prediction_distribution": {
            "labels": labels,
            "values": dist_values
        },
        "confusion_matrix_image": cm_base64,
        "feature_importance_image": feat_base64,
        "preview": df.head(5).to_dict(orient='records')
    }


@app.route('/api/load-default', methods=['GET'])
def load_default():
    try:
        csv_path = 'Sleep_health_and_lifestyle_dataset.csv'
        if os.path.exists(csv_path):
            df = pd.read_csv(csv_path)
        else:
            print("Dataset not found. Generating synthetic data...")
            df = generate_synthetic_data()
            
        result = process_and_train(df)
        return jsonify(result)
    except Exception as e:
        print("Error:", e)
        return jsonify({"error": str(e)}), 500


@app.route('/api/upload', methods=['POST'])
def upload_file():
    if 'file' not in request.files:
        return jsonify({"error": "No file part"}), 400
    file = request.files['file']
    if file.filename == '':
        return jsonify({"error": "No selected file"}), 400
        
    try:
        df = pd.read_csv(file)
        result = process_and_train(df)
        return jsonify(result)
    except Exception as e:
        print("Error Upload:", e)
        return jsonify({"error": str(e)}), 500


@app.route('/api/predict', methods=['POST'])
def predict():
    if global_model is None:
        return jsonify({"error": "Model not trained yet."}), 400
    
    try:
        data = request.json
        if not data:
            return jsonify({"error": "No input provided"}), 400
        
        # Build one row DF directly matching original names
        df = pd.DataFrame([data])
        
        # Process transformations matching training phase
        if "Blood Pressure" in df.columns:
            df[["Systolic", "Diastolic"]] = df["Blood Pressure"].str.split("/", expand=True)
            df["Systolic"] = df["Systolic"].astype(int)
            df["Diastolic"] = df["Diastolic"].astype(int)
            df = df.drop("Blood Pressure", axis=1)
            
        for col, le in global_le_dict.items():
            if col in df.columns:
                # Handle unknown labels if user inputs something unexpected
                val = str(df[col].iloc[0])
                if val not in le.classes_:
                    val = le.classes_[0]  # default to first class
                df[col] = le.transform([val])
                
        # Reorder to match features_list
        df = df[global_features]
        
        df_scaled = global_scaler.transform(df)
        
        # Predict
        pred = global_model.predict(df_scaled)[0]
        
        label_map = {0: "Low", 1: "Medium", 2: "High"}
        return jsonify({"prediction": label_map.get(pred, "Unknown")})
        
    except Exception as e:
        print("Error predict:", e)
        return jsonify({"error": str(e)}), 500


if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5050, debug=True)
