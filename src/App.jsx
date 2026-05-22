import React, { useState, useEffect } from 'react';
import 'bootstrap/dist/css/bootstrap.min.css';
import './index.css';
import { Layout, Home, BarChart2, Activity, Upload, Info } from 'lucide-react';
import axios from 'axios';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, ArcElement, Title, Tooltip, Legend } from 'chart.js';
import { Pie } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Title, Tooltip, Legend);

const API_BASE = `http://${window.location.hostname}:5050/api`;

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary caught an error", error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="p-5 text-center">
          <Activity size={48} className="text-danger mb-3" />
          <h2 className="text-danger">Something went wrong</h2>
          <p className="text-muted">{this.state.error?.message || "An unexpected error occurred."}</p>
          <button className="btn btn-primary" onClick={() => window.location.reload()}>Refresh Page</button>
        </div>
      );
    }
    return this.props.children;
  }
}

function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}

function MainApp() {
  const [view, setView] = useState('home');
  const [data, setData] = useState(null);
  const [prediction, setPrediction] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  
  // Track what dataset action caused the form to open
  const [pendingAction, setPendingAction] = useState({ type: null, file: null });

  const initialFormData = {
    "Gender": "Male",
    "Age": 27,
    "Occupation": "Software Engineer",
    "Sleep Duration": 6.1,
    "Quality of Sleep": 6,
    "Physical Activity Level": 42,
    "BMI Category": "Normal",
    "Blood Pressure": "126/83",
    "Heart Rate": 77,
    "Daily Steps": 4200,
    "Sleep Disorder": "None"
  };
  const [formData, setFormData] = useState(initialFormData);

  // Triggered when user picks dataset on Home
  const initiateDefaultTrain = () => {
    setPendingAction({ type: 'default', file: null });
    setView('inputform'); // Ask for info first
  };

  const initiateUploadTrain = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setPendingAction({ type: 'upload', file: file });
    setView('inputform'); // Ask for info first
  };
  
  const processTrainingAndPrediction = async () => {
    setLoading(true);
    setError(null);
    let trainingRes;
    
    try {
      // 1. Train Model
      if (pendingAction.type === 'default') {
        trainingRes = await axios.get(`${API_BASE}/load-default`);
      } else if (pendingAction.type === 'upload' && pendingAction.file) {
        const fd = new FormData();
        fd.append('file', pendingAction.file);
        trainingRes = await axios.post(`${API_BASE}/upload`, fd);
      } else {
        // Fallback if accessed via direct prediction form in results view
        trainingRes = { data: data }; 
      }
      
      let parsedData = trainingRes?.data;
      if (typeof parsedData === 'string') {
          try { 
              // Some network proxies wrap intercept values or escape blindly
              let unescaped = parsedData.replace(/^[^{[]*/, '').replace(/[^}\]]*$/, '');
              parsedData = JSON.parse(unescaped); 
          } catch(e) {
              alert("CRITICAL ERROR: The data your browser received could not be parsed into JSON! Try closing adblockers. Received: " + parsedData.substring(0, 100));
          }
      }

      if (parsedData?.accuracy) {
         setData(parsedData);
      } else {
         alert("Backend API returned success, but parsed object lacks valid data. Object: " + Object.keys(parsedData || {}).join(","));
      }

      // 2. Predict using the form data
      const predRes = await axios.post(`${API_BASE}/predict`, formData);
      let parsedPred = predRes.data;
      if (typeof parsedPred === 'string') {
        try { parsedPred = JSON.parse(parsedPred); } catch(e) {}
      }
      setPrediction(parsedPred?.prediction || 'Unknown');
      
      setView('results');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to process dataset. Please check if backend is running on port 5050.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="dashboard-container">
      {/* Sidebar */}
      <div className="sidebar">
        <div className="d-flex align-items-center mb-5 px-3">
          <Activity size={32} color="#4361ee" />
          <h5 className="ms-2 mb-0 fw-bold">🧠 StressDetection</h5>
        </div>
        <nav>
          <a href="#" className={`nav-link ${view === 'home' || view === 'inputform' ? 'active' : ''}`} onClick={() => setView('home')}>
            <Home size={20} /> Dashboard Home
          </a>
          <a href="#" className={`nav-link ${view === 'results' ? 'active' : ''}`} onClick={() => data ? setView('results') : null}>
            <BarChart2 size={20} /> Analysis & Prediction
          </a>
        </nav>
      </div>

      {/* Main Content */}
      <div className="main-content">
        {loading && (
          <div className="d-flex justify-content-center align-items-center h-100 flex-column">
            <div className="spinner-border text-primary mb-3" style={{ width: '3rem', height: '3rem' }} role="status">
              <span className="visually-hidden">Loading...</span>
            </div>
            <h4>Processing...</h4>
            <p className="text-muted">Training model and calculating your stress prediction...</p>
          </div>
        )}

        {error && <div className="alert alert-danger">{error}</div>}

        {!loading && view === 'home' && (
          <HomeView onDefault={initiateDefaultTrain} onUpload={initiateUploadTrain} />
        )}

        {!loading && view === 'inputform' && (
          <div className="max-width-800 mx-auto animate__animated animate__fadeIn">
             <div className="glass-card">
               <h2 className="mb-3">Enter Your Details First</h2>
               <p className="text-muted mb-4">Please provide your health and lifestyle details below. Once submitted, we will train the model on the requested dataset and predict your stress levels simultaneously.</p>
               <PredictionFormInputs 
                  formData={formData} 
                  setFormData={setFormData} 
               />
               <button className="btn btn-primary w-100 py-3 mt-4" onClick={processTrainingAndPrediction}>
                 Train Model & Predict Stress Level
               </button>
               <button className="btn btn-outline-secondary w-100 py-2 mt-2" onClick={() => setView('home')}>
                 Cancel
               </button>
             </div>
          </div>
        )}

        {!loading && view === 'results' && (
          <ResultsView 
            data={data} 
            totalFeatures={data?.feature_names?.length || 0} 
            onTrain={initiateDefaultTrain}
            prediction={prediction}
            formData={formData}
            setFormData={setFormData}
            setPrediction={setPrediction}
          />
        )}
      </div>
    </div>
  );
}

function HomeView({ onDefault, onUpload }) {
  return (
    <div className="animate__animated animate__fadeIn">
      <div className="hero-section">
        <h1>Stress Detection ML</h1>
        <p className="lead">Predict stress levels based on lifestyle and health factors using Random Forest Classifier.</p>
      </div>

      <div className="row">
        <div className="col-md-6">
          <div className="glass-card h-100">
            <Info className="mb-3 text-primary" size={40} />
            <h3>Default Dataset</h3>
            <p className="text-muted">Use the pre-loaded Sleep Health and Lifestyle dataset to train the model instantly.</p>
            <button className="btn btn-primary mt-3" onClick={onDefault}>Run with Default Data</button>
          </div>
        </div>
        <div className="col-md-6">
          <div className="glass-card h-100">
            <Upload className="mb-3 text-success" size={40} />
            <h3>Custom Upload</h3>
            <p className="text-muted">Upload your own CSV dataset to train and evaluate the model customized to your data.</p>
            <div className="mt-3">
               <input type="file" className="form-control" onChange={onUpload} accept=".csv" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ResultsView({ data, totalFeatures, onTrain, prediction, formData, setFormData, setPrediction }) {
  const [localLoading, setLocalLoading] = useState(false);

  useEffect(() => {
    // Auto-scroll to top gracefully so they see the prediction
    if (data && data.preview && data.preview.length > 0) {
      setTimeout(() => {
        const mainContent = document.querySelector('.main-content');
        if (mainContent) {
          mainContent.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }, 100);
    }
  }, [data]);

  const handleManualPredict = async (e) => {
    e.preventDefault();
    setLocalLoading(true);
    try {
      const res = await axios.post(`${API_BASE}/predict`, formData);
      setPrediction(res.data.prediction);
    } catch (err) {
      alert('Prediction failed. Ensure model is trained.');
    } finally {
      setLocalLoading(false);
    }
  };

  if (!data || !data.preview || data.preview.length === 0) {
    return (
      <div className="text-center py-5 glass-card animate__animated animate__fadeIn">
        <BarChart2 size={64} className="text-muted mb-3 opacity-50" />
        <h3 className="text-muted">No Model Data Available</h3>
        <p className="text-muted mb-4">You need to select a dataset first.</p>
        <button className="btn btn-primary btn-lg" onClick={onTrain}>
          Run with Default Data
        </button>
      </div>
    );
  }

  return (
    <div className="animate__animated animate__fadeIn">
      {prediction && (
        <div className="mb-5">
          <div className="d-flex align-items-center mb-3">
            <Layout className="text-primary me-2" size={28} />
            <h2 className="mb-0">Your Individual Prediction Result</h2>
          </div>
          <div className={`p-5 rounded-4 text-center shadow animate__animated animate__fadeInDown ${
            prediction === 'High' ? 'bg-danger text-white' : 
            prediction === 'Medium' ? 'bg-warning text-dark' : 
            'bg-success text-white'
          }`}>
            <p className="mb-2 text-uppercase fw-bold opacity-75 letter-spacing-1">Estimated Stress Level</p>
            <h1 className="display-3 fw-bolder mb-0">{prediction}</h1>
          </div>
        </div>
      )}

      <div className="d-flex justify-content-between align-items-center mb-4 mt-5">
        <h2 className="mb-0">General Model Analysis</h2>
      </div>
      
      <div className="row mb-4">
        <div className="col-md-4">
          <div className="glass-card text-center py-4 h-100">
            <h1 className="display-4 fw-bold text-primary">{((data.accuracy || 0) * 100).toFixed(1)}%</h1>
            <p className="text-muted mb-0">Model Accuracy</p>
          </div>
        </div>
        <div className="col-md-4">
          <div className="glass-card text-center py-4 h-100">
            <h1 className="display-4 fw-bold text-success">{totalFeatures || 0}</h1>
            <p className="text-muted mb-0">Features Analyzed</p>
          </div>
        </div>
        <div className="col-md-4">
          <div className="glass-card text-center py-4 h-100">
            <h1 className="display-4 fw-bold text-info">{data.preview?.length || 0}</h1>
            <p className="text-muted mb-0">Dataset Sample Rows</p>
          </div>
        </div>
      </div>

      <div className="glass-card mb-5">
        <h3 className="h5 mb-4">Classification Report</h3>
        {data.classification_report ? (
          <div className="table-responsive">
            <table className="table table-hover mt-3 text-center align-middle">
               <thead className="table-light">
                 <tr>
                   <th className="text-start">Stress Level</th>
                   <th>Precision</th>
                   <th>Recall</th>
                   <th>F1-Score</th>
                   <th>Support (Test Instances)</th>
                 </tr>
               </thead>
               <tbody>
                  {["0", "1", "2"].map(key => {
                     const row = data.classification_report[key];
                     if (!row) return null;
                     const labelMap = {"0": "Low", "1": "Medium", "2": "High"};
                     const colorMap = {"0": "text-success", "1": "text-warning", "2": "text-danger"};
                     return (
                        <tr key={key}>
                           <td className={`text-start fw-bold ${colorMap[key]}`}>{labelMap[key]}</td>
                           <td>{row.precision.toFixed(2)}</td>
                           <td>{row.recall.toFixed(2)}</td>
                           <td>{row['f1-score'].toFixed(2)}</td>
                           <td>{row.support}</td>
                        </tr>
                     );
                  })}
               </tbody>
            </table>
          </div>
        ) : <p className="text-muted">No classification report available</p>}
      </div>

      <div className="row mb-5">
        <div className="col-lg-4 col-md-6 mb-4">
          <div className="glass-card h-100">
            <h3 className="h5 mb-4">Predicted Stress Levels</h3>
            {data.prediction_distribution ? (
              <div style={{ maxHeight: '300px' }}>
                <Pie 
                  data={{
                    labels: data.prediction_distribution.labels,
                    datasets: [{
                      data: data.prediction_distribution.values,
                      backgroundColor: ["#2ecc71", "#f1c40f", "#e74c3c"],
                      borderWidth: 1
                    }]
                  }}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                      legend: { position: 'bottom' }
                    }
                  }}
                />
              </div>
            ) : <p className="text-muted">No distribution data</p>}
          </div>
        </div>
        <div className="col-lg-4 col-md-6 mb-4">
          <div className="glass-card h-100">
            <h3 className="h5 mb-4">Confusion Matrix</h3>
            {data.confusion_matrix_image ? (
              <img src={`data:image/png;base64,${data.confusion_matrix_image}`} alt="Confusion Matrix" className="img-fluid rounded" />
            ) : <p className="text-muted">No visualization available</p>}
          </div>
        </div>
        <div className="col-lg-4 col-md-12 mb-4">
          <div className="glass-card h-100">
            <h3 className="h5 mb-4">Feature Importance</h3>
            {data.feature_importance_image ? (
               <img src={`data:image/png;base64,${data.feature_importance_image}`} alt="Feature Importance" className="img-fluid rounded" />
            ) : <p className="text-muted">No visualization available</p>}
          </div>
        </div>
      </div>

      <div className="glass-card mb-5">
        <h3 className="h5 mb-4">Dataset Preview (Top 5)</h3>
        <div className="table-responsive">
          <table className="table table-hover mt-3">
            <thead className="table-light">
              <tr>
                {Object.keys(data.preview[0] || {}).map(k => <th key={k}>{k}</th>)}
              </tr>
            </thead>
            <tbody>
              {data.preview.map((row, i) => (
                <tr key={i}>
                  {Object.values(row || {}).map((v, j) => <td key={j}>{v}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div id="prediction-result-section" className="prediction-section-bg p-4 rounded-4 shadow-sm mb-5">
        <div className="max-width-800 mx-auto">
          <div className="glass-card mt-2">
            <h3 className="h5 mb-4">Test Other Inputs</h3>
            <p className="text-muted mb-4">Modify the details below to see how different lifestyle factors impact stress levels.</p>
            <form onSubmit={handleManualPredict}>
              <PredictionFormInputs formData={formData} setFormData={setFormData} />
              <button type="submit" className="btn btn-primary w-100 py-3 mt-4" disabled={localLoading}>
                {localLoading ? (
                  <><span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span> Processing...</>
                ) : 'Recalculate Stress Level'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

// Reusable component for form fields
function PredictionFormInputs({ formData, setFormData }) {
  return (
    <div className="row">
      <div className="col-md-6 mb-3">
        <label className="form-label fw-semibold">Gender</label>
        <select className="form-select" value={formData.Gender} onChange={e => setFormData({...formData, Gender: e.target.value})}>
          <option>Male</option>
          <option>Female</option>
        </select>
      </div>
      <div className="col-md-6 mb-3">
        <label className="form-label fw-semibold">Age</label>
        <input type="number" className="form-control" value={formData.Age || ''} onChange={e => setFormData({...formData, Age: e.target.value === '' ? '' : parseInt(e.target.value)})} />
      </div>
      <div className="col-md-6 mb-3">
         <label className="form-label fw-semibold">Occupation</label>
         <input type="text" className="form-control" value={formData.Occupation} onChange={e => setFormData({...formData, Occupation: e.target.value})} />
      </div>
      <div className="col-md-6 mb-3">
         <label className="form-label fw-semibold">Sleep Duration (hrs)</label>
         <input type="number" step="0.1" className="form-control" value={formData["Sleep Duration"] || ''} onChange={e => setFormData({...formData, "Sleep Duration": e.target.value === '' ? '' : parseFloat(e.target.value)})} />
      </div>
      <div className="col-md-6 mb-3">
         <label className="form-label fw-semibold">Quality of Sleep (1-10)</label>
         <input type="number" className="form-control" value={formData["Quality of Sleep"] || ''} onChange={e => setFormData({...formData, "Quality of Sleep": e.target.value === '' ? '' : parseInt(e.target.value)})} />
      </div>
      <div className="col-md-6 mb-3">
         <label className="form-label fw-semibold">Physical Activity Level</label>
         <input type="number" className="form-control" value={formData["Physical Activity Level"] || ''} onChange={e => setFormData({...formData, "Physical Activity Level": e.target.value === '' ? '' : parseInt(e.target.value)})} />
      </div>
       <div className="col-md-6 mb-3">
        <label className="form-label fw-semibold">BMI Category</label>
        <select className="form-select" value={formData["BMI Category"]} onChange={e => setFormData({...formData, "BMI Category": e.target.value})}>
          <option>Normal</option>
          <option>Overweight</option>
          <option>Obese</option>
        </select>
      </div>
      <div className="col-md-6 mb-3">
         <label className="form-label fw-semibold">Blood Pressure (Systolic/Diastolic)</label>
         <input type="text" className="form-control" placeholder="120/80" value={formData["Blood Pressure"]} onChange={e => setFormData({...formData, "Blood Pressure": e.target.value})} />
      </div>
      <div className="col-md-6 mb-3">
         <label className="form-label fw-semibold">Heart Rate</label>
         <input type="number" className="form-control" value={formData["Heart Rate"] || ''} onChange={e => setFormData({...formData, "Heart Rate": e.target.value === '' ? '' : parseInt(e.target.value)})} />
      </div>
      <div className="col-md-6 mb-3">
         <label className="form-label fw-semibold">Daily Steps</label>
         <input type="number" className="form-control" value={formData["Daily Steps"] || ''} onChange={e => setFormData({...formData, "Daily Steps": e.target.value === '' ? '' : parseInt(e.target.value)})} />
      </div>
      <div className="col-md-12 mb-3">
        <label className="form-label fw-semibold">Sleep Disorder</label>
        <select className="form-select" value={formData["Sleep Disorder"]} onChange={e => setFormData({...formData, "Sleep Disorder": e.target.value})}>
          <option>None</option>
          <option>Insomnia</option>
          <option>Sleep Apnea</option>
        </select>
      </div>
    </div>
  );
}

export default App;
