
import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import './SleepForm.css';

const SleepForm = () => {
  const [searchParams] = useSearchParams();
  const doctorId = searchParams.get('docId');
  
  const [currentStep, setCurrentStep] = useState(0);
  const [formData, setFormData] = useState({
    // Sleep Assessment
    sleepQuality: '',
    hoursOfSleep: '',
    snoring: '',
    nightmareFrequency: '',
    difficultyFallingAsleep: '',
    wakeUpAtNight: '',
    morningTiredness: '',
    napsDuringDay: '',
    
    // Contact Info (at the end)
    phoneNumber: '',
    email: '',
  });

  const [loading, setLoading] = useState(false);
  const [verifyingDoctor, setVerifyingDoctor] = useState(true);
  const [doctorVerified, setDoctorVerified] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const questions = [
    { 
      id: 'sleepQuality', 
      question: 'How would you rate your sleep quality?', 
      type: 'select', 
      required: true,
      options: ['Excellent', 'Good', 'Fair', 'Poor', 'Very Poor']
    },
    { 
      id: 'hoursOfSleep', 
      question: 'How many hours do you sleep per night on average?', 
      type: 'number', 
      required: true, 
      min: 1, 
      max: 24, 
      step: 1,
      validation: (value) => {
        const num = parseInt(value);
        if (isNaN(num) || num < 1 || num > 24) {
          return 'Please enter a number between 1 and 24';
        }
        return null;
      }
    },
    { 
      id: 'difficultyFallingAsleep', 
      question: 'Do you have difficulty falling asleep?', 
      type: 'select', 
      required: true,
      options: ['Never', 'Rarely', 'Sometimes', 'Often', 'Always']
    },
    { 
      id: 'wakeUpAtNight', 
      question: 'How often do you wake up during the night?', 
      type: 'select', 
      required: true,
      options: ['Never', 'Rarely (1-2 times per week)', 'Sometimes (3-4 times per week)', 'Often (5-6 times per week)', 'Always (Every night)']
    },
    { 
      id: 'snoring', 
      question: 'Do you snore?', 
      type: 'select', 
      required: true,
      options: ['No', 'Yes - Mild', 'Yes - Moderate', 'Yes - Severe', "Don't Know"]
    },
    { 
      id: 'nightmareFrequency', 
      question: 'How often do you have nightmares?', 
      type: 'select', 
      required: true,
      options: ['Never', 'Rarely', 'Sometimes', 'Often', 'Always']
    },
    { 
      id: 'morningTiredness', 
      question: 'How tired do you feel in the morning?', 
      type: 'select', 
      required: true,
      options: ['Not Tired - Feel refreshed', 'Slightly Tired', 'Moderately Tired', 'Very Tired', 'Exhausted']
    },
    { 
      id: 'napsDuringDay', 
      question: 'Do you take naps during the day?', 
      type: 'select', 
      required: true,
      options: ['Never', 'Rarely', 'Sometimes (1-2 times per week)', 'Often (3-5 times per week)', 'Daily']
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
        const response = await fetch(`/api/doctors/${doctorId}/verify`);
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

  const handleInputChange = (value) => {
    setFormData(prev => ({
      ...prev,
      [currentQuestion.id]: value
    }));
    // Clear error when user starts typing/selecting
    if (error) {
      setError('');
    }
  };

  const handleNext = () => {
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
    if (e.key === 'Enter' && !loading) {
      e.preventDefault();
      if (currentStep === questions.length - 1) {
        handleSubmit(e);
      } else {
        handleNext();
      }
    }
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

    if (!doctorId) {
      setError('Invalid QR code. Doctor ID is missing.');
      setLoading(false);
      return;
    }    try {
      const response = await fetch('http://localhost:3001/api/form-response', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...formData,
          doctorId,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        setMessage('Thank you! Your assessment has been submitted successfully.');
        // Reset form
        setFormData({
          sleepQuality: '',
          hoursOfSleep: '',
          snoring: '',
          nightmareFrequency: '',
          difficultyFallingAsleep: '',
          wakeUpAtNight: '',
          morningTiredness: '',
          napsDuringDay: '',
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
    const value = formData[currentQuestion.id] || '';

    if (currentQuestion.type === 'select') {
      return (
        <div className="answer-options">
          {currentQuestion.options.map((option, index) => (
            <button
              key={index}
              type="button"
              className={`option-btn ${value === option ? 'selected' : ''}`}
              onClick={() => {
                handleInputChange(option);
                setError(''); // Clear any existing error
                setTimeout(() => {
                  if (currentStep < questions.length - 1) {
                    setCurrentStep(prev => prev + 1);
                  }
                }, 300);
              }}
            >
              {option}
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

  if (message) {
    return (
      <div className="sleep-form-container">
        <div className="sleep-form-card success-card">
          <div className="success-icon">✓</div>
          <h2>{message}</h2>
          <button 
            className="restart-btn"
            onClick={() => {
              setMessage('');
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
              <button
                type="button"
                onClick={handleSubmit}
                className="nav-btn submit-btn"
                disabled={loading}
              >
                {loading ? 'Submitting...' : 'Submit ✓'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SleepForm;
