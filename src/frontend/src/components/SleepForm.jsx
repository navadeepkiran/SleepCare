import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { printPDFReport, downloadPDFReport } from '../utils/pdfGenerator';
import './SleepForm.css';

// In deployed mode (Vercel), VITE_API_URL points to the Render backend.
// In local dev mode it is empty and the vite proxy handles /api/* routing.
const API_BASE = import.meta.env.VITE_API_URL || '';

const SleepForm = () => {
  const [searchParams] = useSearchParams();
  const doctorId = searchParams.get('docId');

  const [currentStep, setCurrentStep] = useState(0);
  const [formData, setFormData] = useState({
    // Section 1
    fallAsleepTime: '',
    sleepDuration: '',
    wakeUpRefreshed: '',
    // Section 2
    snore: '',
    stopBreathing: '',
    daytimeTiredness: '',
    sleepMeds: '',
    screenTime: '',
    physicalConditions: [],
    mentalConditions: [],
    // Section 3
    troubleFallingAsleep: '',
    racingThoughts: '',
    wakeUpEarly: '',
    nightAwakenings: '',

    // Contact Info
    name: '',
    phoneNumber: '',
    email: '',
  });

  const [loading, setLoading] = useState(false);
  const [verifyingDoctor, setVerifyingDoctor] = useState(true);
  const [doctorVerified, setDoctorVerified] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  // GDPR Art. 7 – explicit consent must be captured before processing health data
  const [consentGiven, setConsentGiven] = useState(false);

  const questions = [
    // Section 1: Baseline Sleep Metrics
    {
      id: 'fallAsleepTime',
      question: 'Q1/3. How long does it typically take you to fall asleep?',
      type: 'select',
      required: true,
      options: [
        { label: 'More than 60 minutes', points: 3 },
        { label: '31-60 minutes', points: 2 },
        { label: '15-30 minutes', points: 1 },
        { label: 'Less than 15 minutes', points: 0 }
      ]
    },
    {
      id: 'sleepDuration',
      question: 'Q2/3. What is your average sleep duration on a typical night?',
      type: 'select',
      required: true,
      options: [
        { label: 'Less than 5 hours', points: 4 },
        { label: '5-6 hours', points: 2 },
        { label: 'More than 8 hours', points: 1 },
        { label: '7-8 hours', points: 0 }
      ]
    },
    {
      id: 'wakeUpRefreshed',
      question: 'Q3/3. How often do you wake up feeling refreshed?',
      type: 'select',
      required: true,
      options: [
        { label: 'Never', points: 3 },
        { label: 'Occasionally (1-2 days a week)', points: 2 },
        { label: 'Often (3-5 days a week)', points: 1 },
        { label: 'Always', points: 0 }
      ]
    },

    // Section 2: Clinical Flags, Habits, & Health Conditions
    {
      id: 'snore',
      question: 'Q1/7. Do you snore?',
      type: 'select',
      required: true,
      options: [
        { label: 'Yes', points: 3 },
        { label: "Don't know", points: 1 },
        { label: 'No', points: 0 }
      ]
    },
    {
      id: 'stopBreathing',
      question: 'Q2/7. Has anyone observed you stop breathing during sleep?',
      type: 'select',
      required: true,
      options: [
        { label: 'Yes', points: 5 },
        { label: "Don't know", points: 1 },
        { label: 'No', points: 0 }
      ]
    },
    {
      id: 'daytimeTiredness',
      question: 'Q3/7. Do you feel tired or sleepy in daytime?',
      type: 'select',
      required: true,
      options: [
        { label: 'Yes', points: 3 },
        { label: 'No', points: 0 }
      ]
    },
    {
      id: 'sleepMeds',
      question: 'Q4/7. Do you take sleep meds?',
      type: 'select',
      required: true,
      options: [
        { label: 'Yes', points: 3 },
        { label: 'No', points: 0 }
      ]
    },
    {
      id: 'screenTime',
      question: 'Q5/7. How often do you use screens (phone, laptop, TV) within 30 mins of bedtime?',
      type: 'select',
      required: true,
      options: [
        { label: 'Every night', points: 3 },
        { label: '3-5 days/week', points: 2 },
        { label: '1-2 days/week', points: 1 },
        { label: 'Never', points: 0 }
      ]
    },
    {
      id: 'physicalConditions',
      question: 'Q6/7. Physical health conditions in the last 12 months (Select all that apply)',
      type: 'checkbox',
      required: false,
      options: [
        { label: 'Diabetes', points: 1 },
        { label: 'Heart Conditions', points: 1 },
        { label: 'Neurodegenerative', points: 1 },
        { label: 'Chronic Pain', points: 1 },
        { label: 'Respiratory/Digestive', points: 1 },
        { label: 'Cancer', points: 1 },
        { label: 'None of the above / Prefer not to say', points: 0 }
      ]
    },
    {
      id: 'mentalConditions',
      question: 'Q7/7. Mental health conditions in the last 12 months (Select all that apply)',
      type: 'checkbox',
      required: false,
      options: [
        { label: 'ADHD', points: 1 },
        { label: 'Autism', points: 1 },
        { label: 'Anxiety', points: 1 },
        { label: 'Depression', points: 1 },
        { label: 'Phobia', points: 1 },
        { label: 'PTSD', points: 1 },
        { label: 'None of the above / Prefer not to say', points: 0 }
      ]
    },

    // Section 3: Specific Sleep Disruptions
    {
      id: 'troubleFallingAsleep',
      question: 'Q1/4. Do you experience difficulty falling asleep? (Frequency: ≥ 3x a week)',
      type: 'select',
      required: true,
      options: [
        { label: 'Yes', points: 3 },
        { label: 'No', points: 0 }
      ]
    },
    {
      id: 'racingThoughts',
      question: 'Q2/4. Do you experience racing thoughts at night? (Frequency: ≥ 3x a week)',
      type: 'select',
      required: true,
      options: [
        { label: 'Yes', points: 3 },
        { label: 'No', points: 0 }
      ]
    },
    {
      id: 'wakeUpEarly',
      question: 'Q3/4. Do you experience waking up too early? (Frequency: ≥ 3x a week)',
      type: 'select',
      required: true,
      options: [
        { label: 'Yes', points: 3 },
        { label: 'No', points: 0 }
      ]
    },
    {
      id: 'nightAwakenings',
      question: 'Q4/4. Do you experience frequent awakenings at night? (Frequency: ≥ 3x a week)',
      type: 'select',
      required: true,
      options: [
        { label: 'Yes', points: 3 },
        { label: 'No', points: 0 }
      ]
    },

    // Contact Info
    {
      id: 'name',
      question: 'What is your full name?',
      type: 'text',
      required: true,
      placeholder: 'John Doe'
    },
    {
      id: 'phoneNumber',
      question: 'What is your phone number?',
      type: 'tel',
      required: true,
      placeholder: '9876543210',
      maxLength: 10,
      validation: (value) => {
        const phoneRegex = /^[0-9]{10}$/;
        if (!phoneRegex.test(value)) {
          return 'Please enter a valid 10-digit phone number';
        }
        return null;
      }
    },
    {
      id: 'email',
      question: 'What is your email address?',
      type: 'email',
      required: true,
      validation: (value) => {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(value)) {
          return 'Please enter a valid email address';
        }
        return null;
      }
    },
  ];

  useEffect(() => {
    const verifyDoctor = async () => {
      if (!doctorId) {
        setError('Invalid QR code. Doctor ID is missing.');
        setVerifyingDoctor(false);
        return;
      }

      try {
        const response = await fetch(`${API_BASE}/api/doctors/${doctorId}/verify`);
        const data = await response.json();

        if (!response.ok) {
          setError(data.error || 'Failed to verify doctor.');
          setVerifyingDoctor(false);
          return;
        }

        if (data.status !== 'approved') {
          setError('This doctor has not been approved yet. Please contact your healthcare provider.');
          setVerifyingDoctor(false);
          return;
        }

        setDoctorVerified(true);
        setVerifyingDoctor(false);
        setError('');
      } catch (err) {
        console.error('Doctor verification error:', err);
        setError('Failed to verify doctor. Please check your connection.');
        setVerifyingDoctor(false);
      }
    };

    verifyDoctor();
  }, [doctorId]);


  const currentQuestion = questions[currentStep];
  const progress = ((currentStep + 1) / questions.length) * 100;

  const handleInputChange = (value, isCheckbox = false) => {
    if (isCheckbox) {
      setFormData(prev => {
        const currentValues = prev[currentQuestion.id] || [];
        if (currentValues.includes(value)) {
          return { ...prev, [currentQuestion.id]: currentValues.filter(v => v !== value) };
        } else {
          return { ...prev, [currentQuestion.id]: [...currentValues, value] };
        }
      });
    } else {
      setFormData(prev => ({
        ...prev,
        [currentQuestion.id]: value
      }));
    }

    // Clear error when user starts typing/selecting
    if (error) {
      setError('');
    }
  };

  const handleNext = () => {
    const value = formData[currentQuestion.id];

    if (currentQuestion.required) {
      if (currentQuestion.type === 'checkbox') {
        if (!value || value.length === 0) {
          setError('Please select at least one option (or "None")');
          return;
        }
      } else if (!value) {
        setError('This question is required');
        return;
      }
    }

    // Run custom validation if exists
    if (currentQuestion.validation) {
      const validationError = currentQuestion.validation(value);
      if (validationError) {
        setError(validationError);
        return;
      }
    }

    setError('');

    if (currentStep < questions.length - 1) {
      setCurrentStep(prev => prev + 1);
    }
  };

  const handlePrevious = () => {
    if (currentStep > 0) {
      setError('');
      setCurrentStep(prev => prev - 1);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !loading && currentQuestion.type !== 'checkbox') {
      e.preventDefault();
      if (currentStep === questions.length - 1) {
        handleSubmit(e);
      } else {
        handleNext();
      }
    }
  };

  const calculateScore = () => {
    let totalPenalty = 0;

    questions.forEach(q => {
      if (q.options) {
        const answer = formData[q.id];
        if (Array.isArray(answer)) { // For checkboxes
          answer.forEach(ans => {
            const option = q.options.find(opt => opt.label === ans);
            if (option && ans !== 'None of the above / Prefer not to say') {
              totalPenalty += option.points;
            }
          });
        } else { // For single select
          const option = q.options.find(opt => opt.label === answer);
          if (option) {
            totalPenalty += option.points;
          }
        }
      }
    });

    // Ensure score doesn't go below 0
    return Math.max(0, 100 - (totalPenalty * 2));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const value = formData[currentQuestion.id];
    if (currentQuestion.required && !value) {
      setError('This question is required');
      return;
    }

    // Run custom validation if exists
    if (currentQuestion.validation) {
      const validationError = currentQuestion.validation(value);
      if (validationError) {
        setError(validationError);
        return;
      }
    }

    setLoading(true);
    setMessage('');
    setError('');

    // GDPR Art. 9 – explicit consent required for special-category health data
    if (!consentGiven) {
      setError('You must consent to data processing before submitting.');
      setLoading(false);
      return;
    }

    if (!doctorId) {
      setError('Invalid QR code. Doctor ID is missing.');
      setLoading(false);
      return;
    }

    const calculatedScore = calculateScore();

    try {
      const response = await fetch(`${API_BASE}/api/form-response`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...formData,
          sleepScore: calculatedScore,
          doctorId,
          consentGiven,
          consentTimestamp: new Date().toISOString(),
        }),
      });

      const data = await response.json();

      if (response.ok) {
        setMessage(`Thank you! Your assessment has been submitted successfully.`);
        setResponseId(data.responseId);
        setSubmittedFormData({ ...formData });
        // Reset form
        setFormData({
          fallAsleepTime: '',
          sleepDuration: '',
          wakeUpRefreshed: '',
          snore: '',
          stopBreathing: '',
          daytimeTiredness: '',
          sleepMeds: '',
          screenTime: '',
          physicalConditions: [],
          mentalConditions: [],
          troubleFallingAsleep: '',
          racingThoughts: '',
          wakeUpEarly: '',
          nightAwakenings: '',
          name: '',
          phoneNumber: '',
          email: '',
        });
        setCurrentStep(0);
      } else {
        setError(data.error || 'Failed to submit form. Please try again.');
      }
    } catch (err) {
      setError('Network error. Please check your connection and try again.');
      console.error('Form submission error:', err);
    } finally {
      setLoading(false);
    }
  };

  const renderInput = () => {
    const value = formData[currentQuestion.id] || (currentQuestion.type === 'checkbox' ? [] : '');

    if (currentQuestion.type === 'select') {
      return (
        <div className="answer-options">
          {currentQuestion.options.map((option, index) => (
            <button
              key={index}
              type="button"
              className={`option-btn ${value === option.label ? 'selected' : ''}`}
              onClick={() => {
                handleInputChange(option.label);
                setError(''); // Clear any existing error
                setTimeout(() => {
                  if (currentStep < questions.length - 1) {
                    setCurrentStep(prev => prev + 1);
                  }
                }, 300);
              }}
            >
              {option.label}
            </button>
          ))}
        </div>
      );
    }

    if (currentQuestion.type === 'checkbox') {
      return (
        <div className="answer-options">
          {currentQuestion.options.map((option, index) => (
            <button
              key={index}
              type="button"
              className={`option-btn ${value.includes(option.label) ? 'selected' : ''}`}
              onClick={() => handleInputChange(option.label, true)}
            >
              {option.label} {value.includes(option.label) ? '✓' : ''}
            </button>
          ))}
        </div>
      );
    }

    return (
      <input
        type={currentQuestion.type}
        value={value}
        onChange={(e) => handleInputChange(e.target.value)}
        onKeyPress={handleKeyPress}
        placeholder={currentQuestion.placeholder || ''}
        min={currentQuestion.min}
        max={currentQuestion.max}
        step={currentQuestion.step}
        maxLength={currentQuestion.maxLength}
        autoFocus
        className="question-input"
      />
    );
  };

  const [responseId, setResponseId] = useState(null);
  const [submittedFormData, setSubmittedFormData] = useState(null);

  if (message) {
    return (
      <div className="sleep-form-container">
        <div className="sleep-form-card success-card">
          <div className="success-icon">✓</div>
          <h2>Assessment Complete</h2>
          <p>{message}</p>

          {submittedFormData && (() => {
            const name = submittedFormData.name || 'Guest User';
            const date = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
            const btnBase = {
              display: 'inline-flex', alignItems: 'center', gap: '8px',
              padding: '12px 24px', borderRadius: '6px', border: 'none',
              fontWeight: 'bold', cursor: 'pointer', fontSize: '15px',
            };
            return (
              <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', marginTop: '15px', marginBottom: '15px', flexWrap: 'wrap' }}>
                <button
                  onClick={async (e) => {
                    const btn = e.currentTarget;
                    btn.disabled = true; btn.textContent = 'Loading…';
                    try { await printPDFReport(name, date, submittedFormData); }
                    catch { alert('Print failed. Please try again.'); }
                    finally { btn.disabled = false; btn.innerHTML = '🖨️ Print Report'; }
                  }}
                  style={{ ...btnBase, backgroundColor: '#1e293b', color: '#e2e8f0', border: '1px solid #334155' }}
                >
                  🖨️ Print Report
                </button>
                <button
                  onClick={async (e) => {
                    const btn = e.currentTarget;
                    btn.disabled = true;
                    btn.textContent = 'Generating…';
                    try { await downloadPDFReport(name, date, submittedFormData); }
                    catch { alert('PDF generation failed. Please try Print instead.'); }
                    finally { btn.disabled = false; btn.textContent = '⬇️ Download Report'; }
                  }}
                  style={{ ...btnBase, backgroundColor: '#00bfa5', color: 'white' }}
                >
                  ⬇️ Download Report
                </button>
              </div>
            );
          })()}

          <button
            className="restart-btn"
            onClick={() => {
              setMessage('');
              setResponseId(null);
              setCurrentStep(0);
            }}
          >
            Submit Another Response
          </button>
        </div>
      </div>
    );
  }

  if (verifyingDoctor) {
    return (
      <div className="sleep-form-container">
        <div className="sleep-form-card">
          <div style={{ textAlign: 'center', padding: '40px' }}>
            <div className="loading-spinner" style={{ margin: '0 auto 20px' }}>
              <div className="spinner"></div>
            </div>
            <h2>Verifying Doctor...</h2>
            <p style={{ color: '#666', marginTop: '10px' }}>Please wait while we verify the QR code</p>
          </div>
        </div>
      </div>
    );
  }

  if (!doctorVerified && !verifyingDoctor) {
    return (
      <div className="sleep-form-container">
        <div className="sleep-form-card" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '60px', color: '#ff6b6b', marginBottom: '20px' }}>⚠</div>
          <h2 style={{ color: '#ff6b6b', marginBottom: '15px' }}>Access Denied</h2>
          <p style={{ color: '#666', fontSize: '16px', marginBottom: '10px' }}>{error || 'Invalid or unapproved QR code'}</p>
          <p style={{ color: '#888', fontSize: '14px' }}>Please contact your healthcare provider for a valid QR code.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="sleep-form-container">
      <div className="sleep-form-card">
        <div className="progress-bar">
          <div className="progress-fill" style={{ width: `${progress}%` }}></div>
        </div>

        <div className="question-counter">
          Question {currentStep + 1} of {questions.length}
        </div>

        {error && <div className="error-message">{error}</div>}

        <div className="question-container">
          <h2 className="question-text">{currentQuestion.question}</h2>

          {renderInput()}

          <div className="navigation-buttons">
            {currentStep > 0 && (
              <button
                type="button"
                onClick={handlePrevious}
                className="nav-btn prev-btn"
                disabled={loading}
              >
                ← Previous
              </button>
            )}

            {currentStep < questions.length - 1 ? (
              <button
                type="button"
                onClick={handleNext}
                className="nav-btn next-btn"
                disabled={loading}
              >
                Next →
              </button>
            ) : (
              <>
                {/* GDPR Art. 13 – privacy notice + Art. 9 – explicit consent for health data */}
                <div style={{ marginBottom: '16px', padding: '14px', background: '#f0f9f6', borderRadius: '8px', fontSize: '13px', lineHeight: '1.6', color: '#333' }}>
                  <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={consentGiven}
                      onChange={(e) => setConsentGiven(e.target.checked)}
                      style={{ marginTop: '3px', flexShrink: 0 }}
                    />
                    <span>
                      I freely give my <strong>informed consent</strong> to the processing of my personal and health data (including special-category data on physical and mental conditions) for the purpose of this sleep assessment. I understand that my data will be stored securely, shared only with the doctor indicated by the QR code, and that I may request erasure or a copy of my data at any time. See our{' '}
                      <a href="/privacy-policy" target="_blank" rel="noopener noreferrer" style={{ color: '#00bfa5' }}>Privacy Policy</a>.
                    </span>
                  </label>
                </div>
                <button
                  type="button"
                  onClick={handleSubmit}
                  className="nav-btn submit-btn"
                  disabled={loading || !consentGiven}
                >
                  {loading ? 'Submitting...' : 'Submit ✓'}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SleepForm;
