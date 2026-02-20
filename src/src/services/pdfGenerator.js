
import puppeteer from 'puppeteer';

const calculateScore = (formData) => {
    // Replicating scoring logic from frontend
    let totalPenalty = 0;

    // Helper to get points for an answer
    const getPoints = (questionId, answer) => {
        const pointsMap = {
            fallAsleepTime: {
                'More than 60 minutes': 3,
                '31-60 minutes': 2,
                '15-30 minutes': 1,
                'Less than 15 minutes': 0
            },
            sleepDuration: {
                'Less than 5 hours': 4,
                '5-6 hours': 2,
                'More than 8 hours': 1,
                '7-8 hours': 0
            },
            wakeUpRefreshed: {
                'Never': 3,
                'Occasionally (1-2 days a week)': 2,
                'Often (3-5 days a week)': 1,
                'Always': 0
            },
            snore: {
                'Yes': 3,
                "Don't know": 1,
                'No': 0
            },
            stopBreathing: {
                'Yes': 5,
                "Don't know": 1,
                'No': 0
            },
            daytimeTiredness: {
                'Yes': 3,
                'No': 0
            },
            sleepMeds: {
                'Yes': 3,
                'No': 0
            },
            screenTime: {
                'Every night': 3,
                '3-5 days/week': 2,
                '1-2 days/week': 1,
                'Never': 0
            },
            troubleFallingAsleep: {
                'Yes': 3,
                'No': 0
            },
            racingThoughts: {
                'Yes': 3,
                'No': 0
            },
            wakeUpEarly: {
                'Yes': 3,
                'No': 0
            },
            nightAwakenings: {
                'Yes': 3,
                'No': 0
            }
        };

        if (Array.isArray(answer)) {
            // For checkboxes (Physical/Mental conditions), 1 point each
            // 'None' gives 0 points
            if (answer.includes('None of the above / Prefer not to say')) return 0;
            return answer.length;
        }

        return pointsMap[questionId]?.[answer] || 0;
    };

    // Iterate through all fields that contribute to score
    const scoreFields = [
        'fallAsleepTime', 'sleepDuration', 'wakeUpRefreshed',
        'snore', 'stopBreathing', 'daytimeTiredness',
        'sleepMeds', 'screenTime', 'screenUsage',
        'physicalConditions', 'mentalConditions',
        'troubleFallingAsleep', 'racingThoughts', 'wakeUpEarly', 'nightAwakenings'
    ];

    scoreFields.forEach(field => {
        if (formData[field]) {
            // Map screenUsage to screenTime scoring
            const scoreField = field === 'screenUsage' ? 'screenTime' : field;
            totalPenalty += getPoints(scoreField, formData[field]);
        }
    });

    return Math.max(0, 100 - (totalPenalty * 2));
};

const evaluateRules = (formData) => {
    const rules = [];

    // Helper to check array includes
    const hasCondition = (field, condition) => {
        return Array.isArray(formData[field]) && formData[field].includes(condition);
    };

    // Helper to check if any condition exists (not 'None')
    const hasAnyCondition = (field) => {
        return Array.isArray(formData[field]) &&
            formData[field].length > 0 &&
            !formData[field].includes('None of the above / Prefer not to say');
    };

    // --- LEVEL 1: High-Priority Clinical & Complex Intersections ---

    // Rule 1.1: Severe Apnea Risk
    if (formData.stopBreathing === 'Yes' ||
        (formData.snore === 'Yes' && formData.daytimeTiredness === 'Yes' && hasAnyCondition('physicalConditions'))) {
        rules.push({
            id: '1.1',
            category: 'Medical Priority',
            problem: 'High risk of Sleep Apnea',
            sleepAlfaWay: 'Clinical Screening',
            fix: 'Consult a sleep physician for a formal sleep study (Polysomnography). Avoid sleeping on your back in the interim.',
            points: 5
        });
    }

    // Rule 1.2: Overstimulated Onset Insomnia
    const screenVal = formData.screenTime || formData.screenUsage;
    if (formData.racingThoughts === 'Yes' &&
        (screenVal === 'Every night' || screenVal === '3-5 days/week') &&
        (formData.fallAsleepTime === '31-60 minutes' || formData.fallAsleepTime === 'More than 60 minutes' || formData.troubleFallingAsleep === 'Yes')) {
        rules.push({
            id: '1.2',
            category: 'Mindset & Habits',
            problem: 'Digital and mental overstimulation delaying sleep onset',
            sleepAlfaWay: 'Screen-free mental wind-down',
            fix: "Implement a 60-minute digital curfew. Replace phone time with a 'mental download' journal to empty racing thoughts.",
            points: 3
        });
    }

    // Rule 1.3: Chronic Condition Maintenance Insomnia
    if (formData.nightAwakenings === 'Yes' &&
        (hasCondition('physicalConditions', 'Chronic Pain') || hasCondition('physicalConditions', 'Respiratory/Digestive'))) {
        rules.push({
            id: '1.3',
            category: 'Physical Comfort',
            problem: 'Physical discomfort causing fragmented sleep',
            sleepAlfaWay: 'Optimized sleep environment & symptom management',
            fix: 'Consult your doctor regarding nighttime symptom management. Use supportive positioning (e.g., knee pillows for back pain, elevated head for GERD) to reduce physical stress.',
            points: 4
        });
    }

    // Rule 1.4: Anxiety-Driven Early Waking
    if (formData.wakeUpEarly === 'Yes' &&
        (hasCondition('mentalConditions', 'Anxiety') || hasCondition('mentalConditions', 'Depression') || hasCondition('mentalConditions', 'PTSD') || formData.racingThoughts === 'Yes')) {
        rules.push({
            id: '1.4',
            category: 'Mindset',
            problem: 'Cortisol spikes causing premature waking',
            sleepAlfaWay: 'Morning relaxation protocol',
            fix: 'When waking early, do not look at the clock. If awake for 20 minutes, leave the bed and do a low-light, relaxing activity until sleepy again.',
            points: 3
        });
    }

    // Rule 1.5: Severe Sleep Deprivation / Low Efficiency
    if ((formData.sleepDuration === 'Less than 5 hours' || formData.sleepDuration === '5-6 hours') &&
        (formData.fallAsleepTime === 'More than 60 minutes' || formData.nightAwakenings === 'Yes')) {
        rules.push({
            id: '1.5',
            category: 'Sleep Schedule',
            problem: 'Low sleep efficiency and duration',
            sleepAlfaWay: 'Sleep Restriction Therapy (SRT) basics',
            fix: "Delay your bedtime by 30-60 minutes to build 'sleep pressure', ensuring that when you get into bed, your body is exhausted enough to consolidate your sleep.",
            points: 4
        });
    }

    // Rule 1.6: Medication-Resistant Insomnia
    if (formData.sleepMeds === 'Yes' &&
        (formData.troubleFallingAsleep === 'Yes' || formData.nightAwakenings === 'Yes')) {
        rules.push({
            id: '1.6',
            category: 'Sleep Aids',
            problem: 'Medication not resolving symptoms',
            sleepAlfaWay: 'Medical review & Behavioral Therapy',
            fix: 'Your current sleep aids may be losing efficacy. Discuss a medication review with your doctor and consider adding Cognitive Behavioral Therapy for Insomnia (CBT-I).',
            points: 3
        });
    }

    // --- LEVEL 2: Moderate Isolated Issues ---

    // Rule 2.1: Isolated High Screen Time
    const screenVal2 = formData.screenTime || formData.screenUsage;
    if (screenVal2 === 'Every night' || screenVal2 === '3-5 days/week') {
        rules.push({
            id: '2.1',
            category: 'Digital Habits',
            problem: 'Blue light suppressing melatonin',
            sleepAlfaWay: 'Never/1-2 days per week',
            fix: 'Unplug 1 hour before bedtime. Use blue-light blocking glasses if evening screens are absolutely unavoidable.',
            points: 3
        });
    }

    // Rule 2.2: Isolated Racing Thoughts
    if (formData.racingThoughts === 'Yes') {
        rules.push({
            id: '2.2',
            category: 'Mindset',
            problem: 'Hyperarousal at night',
            sleepAlfaWay: 'Calm mental state',
            fix: 'Try a 10-minute guided Yoga Nidra or progressive muscle relaxation audio track once in bed to shift focus away from your thoughts.',
            points: 3
        });
    }

    // Rule 2.3: Unrefreshed Mornings / Daytime Fatigue
    if ((formData.wakeUpRefreshed === 'Never' || formData.wakeUpRefreshed === 'Occasionally (1-2 days a week)') ||
        formData.daytimeTiredness === 'Yes') {
        rules.push({
            id: '2.3',
            category: 'Morning Energy',
            problem: 'Sleep inertia or lack of restorative sleep',
            sleepAlfaWay: 'Consistent circadian cues',
            fix: 'Get 15-30 minutes of natural sunlight outside within 30 minutes of waking up to halt melatonin production and reset your daily rhythm.',
            points: 3
        });
    }

    // Rule 2.4: Isolated Medication Dependency Warning
    if (formData.sleepMeds === 'Yes' && !rules.find(r => r.id === '1.6')) {
        rules.push({
            id: '2.4',
            category: 'Sleep Aids',
            problem: 'Reliance on sleep medication',
            sleepAlfaWay: 'Natural sleep drive',
            fix: 'Discuss a tapering plan with your prescribing doctor, aiming to replace medication gradually with natural sleep hygiene techniques.',
            points: 3
        });
    }

    // Rule 2.5: Mild Snoring
    if (formData.snore === 'Yes' && !rules.find(r => r.id === '1.1')) {
        rules.push({
            id: '2.5',
            category: 'Airway Health',
            problem: 'Mild airway resistance',
            sleepAlfaWay: 'Quiet nasal breathing',
            fix: 'Try sleeping on your side instead of your back, and consider nasal strips or saline rinses before bed to open the airway.',
            points: 3
        });
    }

    // Rule 2.6: Oversleeping / Lethargy
    if (formData.sleepDuration === 'More than 8 hours' &&
        (formData.wakeUpRefreshed === 'Never' || formData.wakeUpRefreshed === 'Occasionally (1-2 days a week)')) {
        rules.push({
            id: '2.6',
            category: 'Sleep Schedule',
            problem: 'Oversleeping causing sleep inertia',
            sleepAlfaWay: 'Structured wake times',
            fix: 'Spending too much time in bed can actually increase fatigue. Try capping your sleep at 8 hours and getting out of bed immediately upon waking.',
            points: 4
        });
    }

    // Rule 2.7: Health Condition Interference (Generic Fallback)
    if ((hasAnyCondition('physicalConditions') || hasAnyCondition('mentalConditions')) &&
        !rules.find(r => r.id === '1.3') && !rules.find(r => r.id === '1.4')) {
        rules.push({
            id: '2.7',
            category: 'General Health',
            problem: 'Underlying conditions affecting sleep',
            sleepAlfaWay: 'Holistic Management',
            fix: 'Ensure the management of your reported health conditions is optimized with your healthcare provider, as they play a foundational role in sleep quality.',
            points: 1
        });
    }

    // --- LEVEL 3: Good Sleep Maintenance ---
    if (rules.length === 0) {
        rules.push({
            id: '3.1',
            category: 'Sleep Maintenance',
            problem: 'None',
            sleepAlfaWay: 'Consistency',
            fix: 'Your sleep metrics are excellent. Keep your wake times consistent even on weekends to protect this healthy circadian rhythm.',
            points: 0
        });
    }

    return rules;
};

const determinePriorityFix = (rules) => {
    if (!rules || rules.length === 0) return null;

    // Use specific ordering/ranking provided:
    // 1st: Breathing/Medical (Section 2: Q1, Q2, Q6, Q7) -> 1.1, 1.3, 2.5, 2.7
    // 2nd: Duration/Efficiency (Section 1: Q1, Q2 & Section 3: Q1, Q4) -> 1.5, 2.6
    // 3rd: Mindset/Mental (Section 3: Q2, Q3 & Section 2: Q10) -> 1.2, 1.4, 2.2
    // 4th: Lifestyle/Habits (Section 2: Q5) -> 2.1, 2.3

    const hierarchy = {
        'Medical Priority': 1,
        'Physical Comfort': 1,
        'Airway Health': 1,
        'General Health': 1,
        'Sleep Schedule': 2,
        'Mindset': 3,
        'Mindset & Habits': 3,
        'Digital Habits': 4,
        'Morning Energy': 4,
        'Sleep Aids': 4,
        'Sleep Maintenance': 5
    };

    const sortedRules = [...rules].sort((a, b) => {
        if (b.points !== a.points) {
            return b.points - a.points; // Higher points first
        }
        // Tie-breaker
        const rankA = hierarchy[a.category] || 99;
        const rankB = hierarchy[b.category] || 99;
        return rankA - rankB; // Lower rank number (higher priority) first
    });

    return sortedRules[0];
};

const getAssessmentColor = (score) => {
    if (score >= 80) return '#00bfa5'; // Green
    if (score >= 60) return '#ffa726'; // Orange
    return '#ef5350'; // Red
};

const getStatusText = (score) => {
    if (score >= 80) return 'GOOD';
    if (score >= 60) return 'FAIR';
    return 'POOR';
};

const generateHTML = (patientName, date, sleepScore, rules, priorityFix) => {
    const primaryColor = getAssessmentColor(sleepScore);
    const statusText = getStatusText(sleepScore);
    const risks = rules.filter(r => r.points > 0);

    // Summary Text Logic
    const riskCategories = [...new Set(risks.map(r => r.category))].slice(0, 3);
    const improvementsText = riskCategories.length > 0
        ? `You can improve your <strong>${riskCategories.join(', ')}</strong> to fix your sleep health.`
        : 'Keep maintaining your healthy habits to ensure great sleep quality.';

    // SVG Chart Logic
    const size = 140;
    const strokeWidth = 15;
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference - ((sleepScore / 100) * circumference);
    const safeScore = isNaN(sleepScore) ? 0 : sleepScore;

    return `
<!DOCTYPE html>
<html>
<head>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
    <style>
        body { 
            font-family: 'Inter', sans-serif; 
            padding: 40px; 
            color: #333; 
            max-width: 800px; 
            margin: 0 auto; 
            -webkit-print-color-adjust: exact;
        }
        .header { text-align: center; margin-bottom: 30px; }
        .logo { color: #00bfa5; font-size: 24px; font-weight: bold; margin-bottom: 15px; display: flex; align-items: center; justify-content: center; gap: 8px;}
        .title { font-size: 28px; font-weight: 700; margin: 0; color: #1a1a1a; }
        
        .meta { 
            display: flex; 
            justify-content: space-between; 
            margin-bottom: 40px; 
            color: #666; 
            font-size: 14px; 
            border-bottom: 1px solid #eee;
            padding-bottom: 15px;
        }
        
        .score-section { 
            display: flex; 
            align-items: center; 
            justify-content: space-between; 
            margin-bottom: 50px; 
        }
        
        /* SVG Chart Styles */
        .score-chart-wrapper {
            position: relative;
            width: ${size}px;
            height: ${size}px;
            display: flex;
            align-items: center;
            justify-content: center;
        }
        .score-text {
            position: absolute;
            text-align: center;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
        }
        .score-value { font-size: 38px; font-weight: 800; color: #333; line-height: 1; }
        .score-label { font-size: 10px; color: ${primaryColor}; margin-top: 4px; font-weight: 700; letter-spacing: 0.5px; }
        .score-status { font-size: 12px; color: ${primaryColor}; margin-top: 0px; font-weight: 600; text-transform: uppercase; }

        .chart-svg { transform: rotate(-90deg); }
        .chart-bg { fill: none; stroke: #f0f0f0; stroke-width: ${strokeWidth}; }
        .chart-progress { 
            fill: none; 
            stroke: ${primaryColor}; 
            stroke-width: ${strokeWidth}; 
            stroke-dasharray: ${circumference}; 
            stroke-dashoffset: ${offset}; 
            stroke-linecap: round;
        }

        .risks-section { 
            flex: 1; 
            margin-left: 60px; 
        }
        .risks-title { 
            font-size: 12px; 
            font-weight: 600; 
            color: #888; 
            text-transform: uppercase; 
            letter-spacing: 1px;
            margin-bottom: 15px;
        }
        .risks-list { 
            display: grid; 
            grid-template-columns: 1fr 1fr; 
            gap: 12px; 
        }
        .risk-item { 
            background: #fff; 
            border: 1px solid #eee; 
            padding: 10px 14px; 
            border-radius: 8px; 
            font-size: 13px; 
            color: #555; 
            display: flex; 
            align-items: center;
            gap: 8px;
        }
        .risk-dot {
            width: 8px; height: 8px; border-radius: 50%; background: ${primaryColor};
        }

        h3 { 
            font-size: 15px; 
            color: #111; 
            text-transform: uppercase; 
            letter-spacing: 1.2px; 
            margin-bottom: 20px; 
            font-weight: 700;
        }
        
        .summary-box {
            background: #f9fafb;
            border-radius: 12px;
            padding: 24px;
            margin-bottom: 40px;
            border-left: 4px solid #00bfa5;
        }
        .summary p { 
            margin: 8px 0; 
            font-size: 15px; 
            line-height: 1.6; 
            color: #444; 
        }

        /* Modern Cards for Action Items */
        .action-cards {
            display: flex;
            flex-direction: column;
            gap: 15px;
            margin-bottom: 50px;
        }
        .action-card {
            background: white;
            border: 1px solid #e0e0e0;
            border-radius: 10px;
            padding: 20px;
            display: flex;
            align-items: flex-start;
            gap: 20px;
            box-shadow: 0 2px 4px rgba(0,0,0,0.02);
            page-break-inside: avoid;
            break-inside: avoid;
        }
        .action-card-cat {
            width: 120px;
            flex-shrink: 0;
        }
        .cat-badge {
            display: inline-block;
            background: #e0f2f1;
            color: #00796b;
            padding: 4px 10px;
            border-radius: 12px;
            font-size: 11px;
            font-weight: 600;
            text-transform: uppercase;
        }
        .action-details { flex: 1; }
        .action-problem { font-size: 14px; font-weight: 600; color: #333; margin-bottom: 4px; }
        .action-way { font-size: 13px; color: #666; margin-bottom: 8px; font-style: italic; }
        .action-fix { 
            font-size: 14px; 
            color: #00bfa5; 
            font-weight: 500; 
            display: flex; 
            align-items: flex-start;
            gap: 8px;
        }

        .priority-box { 
            background: linear-gradient(135deg, #e3f2fd 0%, #bbdefb 100%); 
            border-radius: 12px; 
            padding: 30px; 
            display: flex; 
            gap: 25px; 
            align-items: flex-start; 
            margin-bottom: 40px;
            border: 1px solid #90caf9;
            page-break-inside: avoid;
            break-inside: avoid;
        }
        .priority-icon-box {
            background: white;
            width: 50px;
            height: 50px;
            border-radius: 12px;
            display: flex;
            align-items: center;
            justify-content: center;
            color: #1976d2;
            font-size: 24px;
            box-shadow: 0 4px 12px rgba(25, 118, 210, 0.1);
        }
        .priority-content h4 { 
            margin: 0 0 10px; 
            color: #0d47a1; 
            font-size: 15px; 
            text-transform: uppercase; 
            letter-spacing: 0.5px; 
            font-weight: 700;
        }
        .priority-content p { 
            margin: 0; 
            font-size: 15px; 
            line-height: 1.6; 
            color: #1565c0; 
        }

        .footer { 
            text-align: center;
            border-top: 1px solid #eee; 
            padding-top: 40px; 
            font-size: 13px; 
            color: #666; 
        }
        .cta-button { 
            display: inline-block;
            background: #00bfa5; 
            color: white; 
            padding: 14px 30px; 
            border-radius: 30px; 
            text-decoration: none; 
            font-weight: 600;
            margin-bottom: 20px;
            box-shadow: 0 4px 12px rgba(0, 191, 165, 0.3);
        }
        
    </style>
</head>
<body>

    <div class="header">
        <div class="logo">
             <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M12,4A8,8 0 0,1 20,12A8,8 0 0,1 12,20A8,8 0 0,1 4,12A8,8 0 0,1 12,4M12,6A6,6 0 0,0 6,12A6,6 0 0,0 12,18A6,6 0 0,0 18,12A6,6 0 0,0 12,6M12,8A4,4 0 0,1 16,12A4,4 0 0,1 12,16A4,4 0 0,1 8,12A4,4 0 0,1 12,8Z" />
             </svg>
             SleepAlfa
        </div>
        <h1 class="title">Personalized Sleep Assessment</h1>
    </div>

    <div class="meta">
        <div><strong>${patientName}</strong></div>
        <div>${date}</div>
    </div>

    <div class="score-section">
        <div class="score-chart-wrapper">
             <svg class="chart-svg" width="${size}" height="${size}">
                <circle class="chart-bg" cx="${size / 2}" cy="${size / 2}" r="${radius}" />
                <circle class="chart-progress" cx="${size / 2}" cy="${size / 2}" r="${radius}" />
             </svg>
             <div class="score-text">
                <div class="score-value">${safeScore}</div>
                <div class="score-status">${statusText}</div>
             </div>
        </div>
        
        <div class="risks-section">
            <div class="risks-title">Risks Found</div>
            ${risks.length > 0 ? `
                <div class="risks-list">
                    ${risks.map(r => `
                        <div class="risk-item">
                            <div class="risk-dot"></div>
                            ${r.problem}
                        </div>
                    `).join('')}
                </div>
            ` : `
                <div class="risk-item">
                     <span style="color: #00bfa5;">✓ No major risks identified. Keeps up the good work!</span>
                </div>
            `}
        </div>
    </div>

    <h3>Summary</h3>
    <div class="summary-box summary">
        <p>Overall your sleep health is <strong>${statusText}</strong>.</p>
        <p>${improvementsText}</p>
        <p>Review the action items below to optimize your sleep quality.</p>
    </div>

    <h3>Action Items</h3>
    <div class="action-cards">
        ${rules.map(rule => `
        <div class="action-card">
            <div class="action-card-cat">
                <span class="cat-badge">${rule.category}</span>
            </div>
            <div class="action-details">
                <div class="action-problem">${rule.problem}</div>
                <div class="action-way">Focus: ${rule.sleepAlfaWay}</div>
                <div class="action-fix">
                    <span>→</span> ${rule.fix}
                </div>
            </div>
        </div>
        `).join('')}
    </div>

    ${priorityFix ? `
    <div class="priority-box">
        <div class="priority-icon-box">⚡</div>
        <div class="priority-content">
            <h4>PRIORITY FIX</h4>
            <p>${priorityFix.fix}</p>
        </div>
    </div>
    ` : ''}

    <div class="footer">
        <a href="https://sleepalfa.com/contact-us" class="cta-button">Book your 15-minute consultation with a sleep coach</a>
        <div>
            <strong>CONTACT & NEXT STEPS</strong><br>
            Website: sleepalfa.com<br>
            Email: jishnu@sleepalfa.com
        </div>
    </div>

</body>
</html>
    `;
};

export const generatePDFResponse = async (patientName, date, formData) => {
    // 1. Calculate Score 
    const sleepScore = calculateScore(formData);

    // 2. Evaluate Rules
    const triggeredRules = evaluateRules(formData);

    // 3. Determine Priority Fix
    const priorityFix = determinePriorityFix(triggeredRules);

    // 4. Generate Content
    const htmlContent = generateHTML(patientName, date, sleepScore, triggeredRules, priorityFix);

    // 5. Create PDF
    const browser = await puppeteer.launch({
        headless: 'new',
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    const page = await browser.newPage();
    await page.setContent(htmlContent, { waitUntil: 'networkidle0' });
    const pdfBuffer = await page.pdf({
        format: 'A4',
        printBackground: true,
        margin: { top: '30px', bottom: '30px', left: '30px', right: '30px' }
    });
    await browser.close();

    return pdfBuffer;
};
