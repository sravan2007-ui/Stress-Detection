# Stress Detection

A machine-learning web application that predicts user stress levels from simple health and lifestyle inputs. The project includes a Flask backend that trains and serves a Random Forest model and a Vite + React frontend for interacting with the model and visualizing results.

## Table of contents
- [Overview](#overview)
- [Features](#features)
- [Tech stack](#tech-stack)
- [Quick start](#quick-start)
	- [Backend (Python)](#backend-python)
	- [Frontend (React / Vite)](#frontend-react--vite)
- [API endpoints](#api-endpoints)
- [How it works](#how-it-works)
- [Dataset](#dataset)
- [Contributing](#contributing)
- [License](#license)

## Overview

This repository demonstrates a simple end-to-end stress prediction system. The backend can load a CSV dataset (if provided), generate synthetic data when none is available, train a Random Forest classifier, and expose prediction and upload endpoints. The frontend consumes these endpoints to display model accuracy, feature importance, and per-input predictions.

## Features

- Train a Random Forest model on user-provided or synthetic data
- Upload CSV dataset via API and retrain the model
- Single-point prediction endpoint for live inputs
- Confusion matrix and feature-importance visualizations returned as images

## Tech stack

- Backend: Python, Flask, scikit-learn, pandas, numpy, matplotlib, seaborn
- Frontend: React, Vite, Bootstrap, Chart.js, Axios

## Quick start

Prerequisites:

- Python 3.8+ and Node.js (16+ recommended)
- `npm` or `yarn`

### Backend (Python)

1. Create and activate a virtual environment:

```bash
python3 -m venv venv
source venv/bin/activate
```

2. Install required Python packages (example list):

```bash
pip install flask flask-cors pandas numpy scikit-learn matplotlib seaborn
```

3. Start the backend server (default port 5050):

```bash
python app.py
```

The backend exposes endpoints under `/api` (see below).

### Frontend (React / Vite)

1. Install frontend dependencies:

```bash
npm install
```

2. Start the dev server:

```bash
npm run dev
```

The frontend will open in the browser (usually at `http://localhost:5173`) and communicates with the backend at `http://localhost:5050` by default.

## API endpoints

- `GET /api/load-default` — Loads `Sleep_health_and_lifestyle_dataset.csv` if present, otherwise generates synthetic data; trains the model and returns accuracy, images (base64), and a preview of the dataset.
- `POST /api/upload` — Upload a CSV file (multipart form `file`) to retrain the model on your data. Returns training results similar to `/api/load-default`.
- `POST /api/predict` — Send a single JSON object containing the model input fields. Returns a prediction label (`Low`, `Medium`, `High`). Example request body:

```json
{
	"Gender": "Male",
	"Age": 29,
	"Occupation": "Software Engineer",
	"Sleep Duration": 7.5,
	"Quality of Sleep": 7,
	"Physical Activity Level": 45,
	"BMI Category": "Normal",
	"Blood Pressure": "120/80",
	"Heart Rate": 72,
	"Daily Steps": 6000,
	"Sleep Disorder": "None"
}
```

## How it works

- The backend script (`app.py`) either reads a dataset (CSV) or generates synthetic data, pre-processes features (label encoding, scaling), maps continuous stress scores into categories (`Low`, `Medium`, `High`), then trains a Random Forest classifier.
- After training the model is stored in memory along with encoders and a scaler so subsequent `/api/predict` calls apply the same transformations.

## Dataset

- If a file named `Sleep_health_and_lifestyle_dataset.csv` exists in the project root, the backend will use it for training when calling `/api/load-default`.
- Otherwise, the app generates a synthetic dataset for demo and development purposes. For best results, provide a clean CSV with the same column names used in the example request above.

## Images

The backend returns visualization images (base64) for quick inspection. Example images are included here to show the expected output format:

Confusion matrix (example):

![Confusion Matrix](assets/images/confusion_matrix.svg)

Feature importance (example):

![Feature Importance](assets/images/feature_importance.svg)


## Contributing

- Pull requests are welcome — open an issue first if you plan significant changes.
- If you add a `requirements.txt` or `pyproject.toml`, please update the README accordingly.

## License

This project includes a `LICENSE` file; see that file for license details.

---

If you'd like, I can also:

- Add a `requirements.txt` with the Python dependencies
- Add a short `start` script that runs backend + frontend concurrently
- Improve the frontend README / usage examples

Edit location: [README.md](README.md)
