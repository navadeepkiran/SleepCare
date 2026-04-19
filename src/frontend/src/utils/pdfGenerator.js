// SleepAlfa — Sleep Assessment Report (STOP-Bang + ISI)
// Expected formData fields: see question list in README / webhook.js

// ─── STOP-Bang ────────────────────────────────────────────────────────────────

const SB_FIELDS = ['sb_snore','sb_tired','sb_observed','sb_pressure','sb_bmi','sb_age','sb_neck'];

const calcSB = (fd) => {
    let s = 0;
    SB_FIELDS.forEach(f => { if (fd[f] === 'Yes') s++; });
    if (fd.sb_gender === 'Male') s++;
    return s;
};

const sbRisk = (s) =>
    s <= 2 ? { level: 'Low Risk',          color: '#00e6ff' } :
    s <= 4 ? { level: 'Intermediate Risk', color: '#f59e0b' } :
             { level: 'High Risk',         color: '#ef4444' };

const evalSB = (fd, s) => {
    const r = [];

    if (fd.sb_observed === 'Yes')
        r.push({ sev:2, cat:'Breathing & Airway', title:'Witnessed Apnea',
            body:'Observed breathing pauses are the strongest predictor of OSA and carry significant cardiovascular and cognitive risk if untreated.',
            act:'Seek urgent referral for polysomnography (PSG) or home sleep apnea test. Avoid sleeping on your back and eliminate alcohol within 4 hours of bedtime.', when:'Within 2 weeks', pts:5 });

    if (s >= 5)
        r.push({ sev:2, cat:'Clinical Referral', title:'High STOP-Bang Score',
            body:'A score ≥5 has a ~50–60% positive predictive value for moderate-to-severe OSA. AASM guidelines recommend objective sleep testing at this threshold.',
            act:'Schedule a sleep evaluation with a certified specialist. In-lab PSG or a validated home sleep test are both appropriate next steps.', when:'Within 2 weeks', pts:5 });

    if (fd.sb_snore === 'Yes' && fd.sb_tired === 'Yes')
        r.push({ sev:2, cat:'OSA Screening', title:'Snoring + Daytime Fatigue',
            body:'This combination covers two of three criteria in the OSA clinical triad, indicating likely upper airway resistance during sleep.',
            act:'Sleep on your side, elevate the head of your bed 10–15 cm, and avoid alcohol or sedatives before sleep. Request an OSA screening.', when:'This week', pts:4 });
    else if (fd.sb_snore === 'Yes')
        r.push({ sev:1, cat:'Airway Health', title:'Habitual Snoring',
            body:'Regular snoring suggests partial airway collapse during sleep, causing brief arousals that reduce sleep quality even without full apneas.',
            act:'Side sleeping, nasal dilator strips, saline rinse before bed. Avoid alcohol ≥3 hours before sleep.', when:'Start tonight', pts:3 });

    if (fd.sb_tired === 'Yes' && fd.sb_observed !== 'Yes')
        r.push({ sev:1, cat:'Daytime Function', title:'Persistent Daytime Sleepiness',
            body:'Excessive daytime sleepiness impairs reaction time, memory, and mood, and raises accident risk by 2–3×.',
            act:'No naps after 3 PM. 15–30 min of outdoor morning light to set your circadian clock. Keep wake time consistent daily (±30 min).', when:'Start tomorrow', pts:3 });

    if (fd.sb_pressure === 'Yes')
        r.push({ sev:1, cat:'Cardiovascular Health', title:'Hypertension & OSA Link',
            body:'Up to 50% of resistant hypertension patients have undiagnosed OSA. CPAP therapy reduces mean arterial pressure by 2–4 mmHg.',
            act:'Tell your cardiologist or GP about your sleep concerns — treating OSA is an evidence-based add-on to blood pressure management.', when:'At next appointment', pts:3 });

    if (fd.sb_bmi === 'Yes')
        r.push({ sev:1, cat:'Weight Management', title:'BMI >35 — Key OSA Risk Factor',
            body:'A 10% weight reduction is linked to a 26% reduction in Apnea-Hypopnea Index (AHI).',
            act:'Discuss weight management with a dietitian or bariatric specialist. Even modest loss significantly reduces OSA severity.', when:'At next appointment', pts:2 });

    if (fd.sb_neck === 'Yes')
        r.push({ sev:1, cat:'Airway Anatomy', title:'Neck Circumference >40 cm',
            body:'Excess neck tissue narrows the airway lumen, increasing collapse risk during sleep.',
            act:'Myofunctional therapy (tongue exercises) has Level 1 evidence for ~50% AHI reduction in mild-to-moderate OSA. Side sleeping also helps.', when:'This week', pts:2 });

    if (s <= 2 && r.length === 0)
        r.push({ sev:0, cat:'OSA Prevention', title:'Low OSA Risk',
            body:'Your STOP-Bang profile indicates low OSA probability. Monitor for new symptoms, especially if weight or age changes.',
            act:'Maintain healthy weight, avoid pre-bed alcohol, and sleep on your side. Reassess if loud snoring, witnessed pauses, or morning headaches develop.', when:'Ongoing', pts:0 });

    return r;
};

// ─── ISI ──────────────────────────────────────────────────────────────────────

const ISI_MAP = {
    isi_falling:      { 'None':0, 'Mild':1, 'Moderate':2, 'Severe':3, 'Very Severe':4 },
    isi_staying:      { 'None':0, 'Mild':1, 'Moderate':2, 'Severe':3, 'Very Severe':4 },
    isi_early:        { 'None':0, 'Mild':1, 'Moderate':2, 'Severe':3, 'Very Severe':4 },
    isi_satisfaction: { 'Very Satisfied':0, 'Satisfied':1, 'Neutral':2, 'Dissatisfied':3, 'Very Dissatisfied':4 },
    isi_noticeable:   { 'Not at all':0, 'A little':1, 'Moderately':2, 'Much':3, 'Very much':4 },
    isi_worried:      { 'Not at all':0, 'A little':1, 'Moderately':2, 'Much':3, 'Very much':4 },
    isi_interfering:  { 'Not at all':0, 'A little':1, 'Somewhat':2, 'Much':3, 'Very much':4 },
};

const calcISI = (fd) => {
    let s = 0;
    Object.keys(ISI_MAP).forEach(f => { s += ISI_MAP[f][fd[f]] ?? 0; });
    return s;
};

const isiSev = (s) =>
    s <=  7 ? { level: 'No Insomnia',  color: '#00e6ff' } :
    s <= 14 ? { level: 'Subthreshold', color: '#f59e0b' } :
    s <= 21 ? { level: 'Moderate',     color: '#f97316' } :
              { level: 'Severe',       color: '#ef4444' };

const iv = (fd, f) => ISI_MAP[f]?.[fd[f]] ?? 0;

const evalISI = (fd, s) => {
    const r = [];
    const falling = iv(fd,'isi_falling'), staying = iv(fd,'isi_staying'),
          early   = iv(fd,'isi_early'),   worried  = iv(fd,'isi_worried'),
          intfr   = iv(fd,'isi_interfering');

    if (s >= 22)
        r.push({ sev:2, cat:'Severe Insomnia', title:'Severe Insomnia — Urgent Care Needed',
            body:'ISI ≥22 indicates severe insomnia disorder with major functional impact, raising depression risk 3–4× and causing immune and cardiovascular strain.',
            act:'Consult a sleep specialist or CBT-I psychologist immediately. A medication review with your GP is also warranted.', when:'This week', pts:5 });
    else if (s >= 15)
        r.push({ sev:2, cat:'Clinical Insomnia', title:'Moderate Insomnia — Treatment Required',
            body:'ISI 15–21 is clinically significant insomnia. CBT-I achieves ~80% remission at 12 months vs ~30% for medication alone (AASM & NICE guidelines).',
            act:'Find a CBT-I certified therapist (findacbttherapist.com or GP referral). Key techniques: stimulus control, sleep restriction, cognitive restructuring.', when:'Within 2 weeks', pts:4 });

    if (falling >= 2)
        r.push({ sev: falling >= 3 ? 2 : 1, cat:'Sleep Onset', title:`Difficulty Falling Asleep — ${fd.isi_falling}`,
            body:'Conditioned hyperarousal turns the bed into a wakefulness cue. This prolongs sleep onset past the 30-minute clinical threshold.',
            act:'Stimulus control: bed for sleep only. If not asleep in 20 min, get up. Practice 4-7-8 breathing (inhale 4s, hold 7s, exhale 8s).', when:'Start tonight', pts: falling });

    if (staying >= 2)
        r.push({ sev: staying >= 3 ? 2 : 1, cat:'Sleep Maintenance', title:`Difficulty Staying Asleep — ${fd.isi_staying}`,
            body:'Fragmented sleep reduces slow-wave and REM stages, impairing memory consolidation and emotional regulation.',
            act:'Sleep Restriction Therapy: limit time in bed to your actual sleep time, extend by 15 min weekly when efficiency exceeds 85%. Fixed wake time every day.', when:'This week', pts: staying });

    if (early >= 2)
        r.push({ sev: early >= 3 ? 2 : 1, cat:'Early Waking', title:`Early Morning Awakening — ${fd.isi_early}`,
            body:'Terminal insomnia is linked to advanced circadian phase and HPA-axis dysregulation, and is the hardest insomnia subtype to treat.',
            act:'Morning bright light therapy (10,000 lux, 20–30 min post-wake) shifts circadian phase later. Avoid bright light before target wake time.', when:'Start tomorrow', pts: early });

    if (worried >= 2)
        r.push({ sev: worried >= 3 ? 2 : 1, cat:'Sleep Anxiety', title:`Worry About Sleep — ${fd.isi_worried}`,
            body:'Sleep-related catastrophic thinking ("I must sleep 8 hours or I\'ll fail") activates the threat system at bedtime, perpetuating insomnia.',
            act:'Cognitive restructuring via CBT-I challenges dysfunctional sleep beliefs. Paradoxical intention therapy also reduces sleep effort and anxiety.', when:'With a CBT-I therapist', pts: worried });

    if (intfr >= 2)
        r.push({ sev: intfr >= 3 ? 2 : 1, cat:'Daily Functioning', title:`Daytime Impairment — ${fd.isi_interfering}`,
            body:'This level of functional impairment meets the DSM-5 clinical significance criterion for insomnia disorder.',
            act:'Avoid compensatory behaviours (long naps, sleeping in, excess caffeine) — they reduce sleep drive and worsen insomnia. Seek formal treatment.', when:'This week', pts: intfr });

    if (s <= 7 && r.length === 0)
        r.push({ sev:0, cat:'Sleep Health', title:'No Significant Insomnia',
            body:'Your ISI is in the normal range. Maintain good habits to protect this, especially during stressful periods.',
            act:'Consistent schedule (±30 min), cool dark bedroom (16–19 °C), screen-free 30–60 min before bed, caffeine cut-off at 2 PM.', when:'Ongoing', pts:0 });

    return r;
};

// ─── Shared helpers ───────────────────────────────────────────────────────────

const topActions = (sbR, isiR) =>
    [...sbR, ...isiR].filter(x => x.pts > 0).sort((a,b) => b.pts - a.pts).slice(0, 3);

const sevLabel = (sev) =>
    sev === 2 ? ['Critical', 'f-sev-c'] :
    sev === 1 ? ['Moderate', 'f-sev-m'] :
                ['Advisory', 'f-sev-a'];

const findingClass = (sev) =>
    sev === 2 ? 'finding-crit' : sev === 1 ? 'finding-mod' : 'finding-ok';

const renderFindings = (rules) => rules.map(x => {
    const [label, cls] = sevLabel(x.sev);
    return `
<div class="finding ${findingClass(x.sev)}">
  <span class="f-sev ${cls}">${label}</span><span class="f-cat">${x.cat}</span>
  <div class="f-title">${x.title}</div>
  <div class="f-body">${x.body}</div>
  <div class="f-act">
    <div class="f-act-head">Recommended Action</div>
    <div class="f-act-text">${x.act}</div>
    <div class="f-when">Timeline: <b>${x.when}</b></div>
  </div>
</div>`;
}).join('');

const makeGauge = (val, max, color, sublabel, sz = 150) => {
    const sw = 10, rad = (sz-sw)/2;
    const circ = 2*Math.PI*rad;
    const off  = circ - (Math.min(val/max,1)) * circ;
    const cx   = sz/2;
    return `
<div style="text-align:center">
  <div style="position:relative;width:${sz}px;height:${sz}px;margin:0 auto 8px;display:flex;align-items:center;justify-content:center;">
    <svg style="transform:rotate(-90deg)" width="${sz}" height="${sz}">
      <circle fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="${sw}" cx="${cx}" cy="${cx}" r="${rad}"/>
      <circle fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round"
        stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="${off.toFixed(2)}"
        cx="${cx}" cy="${cx}" r="${rad}" style="filter:drop-shadow(0 0 8px ${color}88)"/>
    </svg>
    <div style="position:absolute;text-align:center;">
      <div style="font-size:34px;font-weight:800;color:#f0f0f4;line-height:1">${val}<span style="font-size:15px;color:#4a4e56;font-weight:600">/${max}</span></div>
      <div style="font-size:12px;font-weight:700;color:${color};text-transform:uppercase;letter-spacing:1px;margin-top:3px">${sublabel}</div>
    </div>
  </div>
</div>`;
};

// ─── HTML builder ─────────────────────────────────────────────────────────────

const buildHTML = (name, date, sbScore, isiScore, sbRules, isiRules) => {
    const sbR  = sbRisk(sbScore);
    const isiS = isiSev(isiScore);
    const top  = topActions(sbRules, isiRules);
    const id   = `SA-${Date.now().toString(36).toUpperCase().slice(-6)}`;
    const secN = (n) => `<div class="sec-num">0${n}</div>`;

    const sbFindings  = sbRules.filter(x => x.sev === 2);
    const sbMods      = sbRules.filter(x => x.sev === 1);
    const sbAdvisory  = sbRules.filter(x => x.sev === 0);
    const isiFindings = isiRules.filter(x => x.sev === 2);
    const isiMods     = isiRules.filter(x => x.sev === 1);
    const isiAdvisory = isiRules.filter(x => x.sev === 0);
    const findCount   = [...sbRules, ...isiRules].filter(x => x.pts > 0).length;

    return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap" rel="stylesheet">
<style>
/* @page sets zero margins so Chrome/Edge print-to-PDF is borderless */
@page { margin: 0; size: A4 portrait; }
@media print { html,body,* { -webkit-print-color-adjust:exact!important; print-color-adjust:exact!important; } }
*{margin:0;padding:0;box-sizing:border-box}
html,body{background:#060608!important;color:#e8e8ec;font-family:'Inter',sans-serif;font-size:15px;line-height:1.65}
body{max-width:820px;margin:0 auto;position:relative;overflow-x:hidden}

.bg-orb{position:fixed;border-radius:50%;pointer-events:none;z-index:0}
.bg-orb-1{width:500px;height:500px;top:-150px;right:-150px;background:radial-gradient(circle,rgba(0,230,255,0.07) 0%,transparent 65%)}
.bg-orb-2{width:400px;height:400px;bottom:200px;left:-180px;background:radial-gradient(circle,rgba(0,230,255,0.05) 0%,transparent 65%)}
.bg-orb-3{width:350px;height:350px;top:50%;right:-100px;background:radial-gradient(circle,rgba(0,200,255,0.04) 0%,transparent 65%)}
.bg-grid{position:fixed;top:0;left:0;right:0;bottom:0;z-index:0;pointer-events:none;
  background-image:linear-gradient(rgba(0,230,255,0.02) 1px,transparent 1px),linear-gradient(90deg,rgba(0,230,255,0.02) 1px,transparent 1px);
  background-size:60px 60px}
.bg-wave{position:absolute;top:0;left:0;right:0;height:300px;z-index:0;pointer-events:none;overflow:hidden}
.bg-wave svg{position:absolute;top:0;left:0;width:100%;opacity:0.04}
.content{position:relative;z-index:1}

.page{position:relative;padding:0 40px 0 48px}
.page::before{content:'';position:absolute;left:22px;top:0;bottom:0;width:1px;
  background:linear-gradient(180deg,rgba(0,230,255,0) 0%,rgba(0,230,255,0.18) 4%,rgba(0,230,255,0.18) 96%,rgba(0,230,255,0) 100%)}

.hdr{padding:36px 40px 28px 48px;position:relative;border-bottom:1px solid rgba(255,255,255,0.06)}
.hdr-row{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:22px}
.logo{font-size:24px;font-weight:800;color:#e8e8ec;letter-spacing:-0.3px}
.rid{font-size:10px;color:#4a4e56;text-align:right;letter-spacing:0.5px}
.rid b{display:block;font-family:'Courier New',monospace;font-size:11px;color:#6b7080;font-weight:500;margin-top:1px}
.rid-label{font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:1.2px;color:#4a4e56;margin-bottom:2px}
.hdr h1{font-size:22px;font-weight:300;letter-spacing:-0.3px;margin-bottom:10px;color:#e8e8ec}
.hdr h1 strong{font-weight:700}
.hdr-meta{display:flex;gap:24px;font-size:13px;color:#6b7080}
.hdr-meta strong{color:#e8e8ec;font-weight:600}

.sec{padding:26px 0;position:relative}
.sec+.sec{border-top:1px solid rgba(255,255,255,0.06)}
.sec-num{position:absolute;left:-34px;top:26px;font-size:10px;font-weight:700;color:rgba(0,230,255,0.4);font-family:'Courier New',monospace;letter-spacing:1px}
.sec-head{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:2.5px;color:#4a4e56;margin-bottom:18px}

.scores-row{display:flex;gap:0;margin-bottom:20px}
.score-half{flex:1;text-align:center;padding:0 16px}
.score-half+.score-half{border-left:1px solid rgba(255,255,255,0.06)}
.score-half-title{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:1.8px;color:#4a4e56;margin-bottom:14px}

.km{display:flex;border-top:1px solid rgba(255,255,255,0.06);border-bottom:1px solid rgba(255,255,255,0.06)}
.km-item{flex:1;padding:14px 0;text-align:center}
.km-item+.km-item{border-left:1px solid rgba(255,255,255,0.06)}
.km-v{font-size:16px;font-weight:700;margin-bottom:2px}
.km-l{font-size:10px;font-weight:600;text-transform:uppercase;letter-spacing:1.2px;color:#4a4e56}

.finding{margin-bottom:22px;padding-left:14px;border-left:2px solid rgba(0,230,255,0.15);page-break-inside:avoid;break-inside:avoid}
.finding-crit{border-left-color:#ef4444}
.finding-mod{border-left-color:#f59e0b}
.finding-ok{border-left-color:#22d3a0}
.f-sev{display:inline-block;font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:1.2px;padding:2px 8px;border-radius:3px;margin-bottom:7px}
.f-sev-c{background:rgba(239,68,68,0.15);color:#f87171}
.f-sev-m{background:rgba(245,158,11,0.15);color:#fbbf24}
.f-sev-a{background:rgba(34,211,160,0.15);color:#34d399}
.f-cat{font-size:11px;color:#4a4e56;text-transform:uppercase;letter-spacing:1px;margin-left:8px}
.f-title{font-size:16px;font-weight:700;color:#e8e8ec;margin-bottom:5px}
.f-body{font-size:13px;color:#7a7f8a;line-height:1.75;margin-bottom:10px}
.f-act{padding:12px 14px;background:rgba(0,230,255,0.04);border:1px solid rgba(0,230,255,0.08);border-radius:8px}
.f-act-head{font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:1.5px;color:rgba(0,230,255,0.5);margin-bottom:4px}
.f-act-text{font-size:13px;color:#d0d0d8;line-height:1.7;font-weight:500}
.f-when{font-size:11px;color:#4a4e56;margin-top:5px}
.f-when b{color:#00e6ff}

.pw{padding-left:14px;border-left:2px solid rgba(0,230,255,0.15)}
.pw-step{display:flex;gap:14px;margin-bottom:18px;align-items:flex-start}
.pw-step:last-child{margin-bottom:0}
.pw-n{width:26px;height:26px;border-radius:50%;flex-shrink:0;border:1px solid rgba(0,230,255,0.4);display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;color:#00e6ff}
.pw-c{flex:1;padding-top:2px}
.pw-cat{font-size:10px;color:#4a4e56;text-transform:uppercase;letter-spacing:1px}
.pw-txt{font-size:13px;font-weight:500;color:#d0d0d8;line-height:1.6;margin-top:2px}
.pw-w{font-size:11px;color:#00e6ff;font-weight:600;margin-top:3px}

.ftr{padding:24px 40px 32px 48px;text-align:center;border-top:1px solid rgba(255,255,255,0.06)}
.ftr-btn{display:inline-block;background:linear-gradient(135deg,#00e6ff,#00b8d4);color:#060608;padding:12px 28px;border-radius:24px;text-decoration:none;font-weight:700;font-size:13px;box-shadow:0 0 20px rgba(0,230,255,0.2),0 2px 8px rgba(0,230,255,0.3);margin-bottom:14px}
.ftr-info{font-size:11px;color:#4a4e56;line-height:1.8}
.ftr-info strong{color:#6b7080}
.ftr-disc{font-size:10px;color:#3a3e46;margin-top:12px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.04);line-height:1.65;max-width:520px;margin-left:auto;margin-right:auto}

</style></head><body>

<div class="bg-orb bg-orb-1"></div>
<div class="bg-orb bg-orb-2"></div>
<div class="bg-orb bg-orb-3"></div>
<div class="bg-grid"></div>
<div class="bg-wave">
  <svg viewBox="0 0 820 300" xmlns="http://www.w3.org/2000/svg">
    <path d="M0,120 C200,180 400,60 600,120 C700,150 780,100 820,130 L820,0 L0,0 Z" fill="#00e6ff"/>
    <path d="M0,180 C150,140 350,220 550,160 C680,120 760,180 820,150 L820,0 L0,0 Z" fill="#00e6ff" opacity="0.5"/>
  </svg>
</div>

<div class="content">
<div class="hdr">
  <div class="hdr-row">
    <div class="logo">SleepAlfa</div>
    <div class="rid"><div class="rid-label">Patient ID</div><b>${id}</b></div>
  </div>
  <h1><strong>Sleep Health Assessment</strong></h1>
  <div class="hdr-meta">
    <div>Patient: <strong>${name}</strong></div>
    <div>Date: <strong>${date}</strong></div>
  </div>
</div>

<div class="page">

<div class="sec">
  ${secN(1)}
  <div class="sec-head">Assessment Scores</div>
  <div class="scores-row">
    <div class="score-half">
      <div class="score-half-title">STOP-Bang · OSA Risk</div>
      ${makeGauge(sbScore, 8, sbR.color, sbR.level)}
    </div>
    <div class="score-half">
      <div class="score-half-title">ISI · Insomnia Severity</div>
      ${makeGauge(isiScore, 28, isiSev(isiScore).color, isiSev(isiScore).level)}
    </div>
  </div>
  <div class="km">
    <div class="km-item"><div class="km-v" style="color:${sbR.color}">${sbR.level}</div><div class="km-l">OSA Risk</div></div>
    <div class="km-item"><div class="km-v" style="color:${isiS.color}">${isiS.level}</div><div class="km-l">Insomnia Severity</div></div>
    <div class="km-item"><div class="km-v" style="color:${findCount > 0 ? '#f59e0b' : '#00e6ff'}">${findCount}</div><div class="km-l">Findings</div></div>
  </div>
</div>

<div class="sec">
  ${secN(2)}
  <div class="sec-head">STOP-Bang — OSA Risk Findings</div>
  ${renderFindings([...sbFindings, ...sbMods])}
  ${sbAdvisory.length > 0 && sbFindings.length === 0 && sbMods.length === 0 ? renderFindings(sbAdvisory) : ''}
</div>

<div class="sec">
  ${secN(3)}
  <div class="sec-head">ISI — Insomnia Severity Findings</div>
  ${renderFindings([...isiFindings, ...isiMods])}
  ${isiAdvisory.length > 0 && isiFindings.length === 0 && isiMods.length === 0 ? renderFindings(isiAdvisory) : ''}
</div>

${top.length > 0 ? `
<div class="sec">
  ${secN(4)}
  <div class="sec-head">Where to Start</div>
  <div class="pw">
    ${top.map((x,i) => `
    <div class="pw-step">
      <div class="pw-n">${i+1}</div>
      <div class="pw-c">
        <div class="pw-cat">${x.cat}</div>
        <div class="pw-txt">${x.act}</div>
        <div class="pw-w">${x.when}</div>
      </div>
    </div>`).join('')}
  </div>
</div>` : ''}

</div>
</div>

<div class="content">
<div class="ftr">
  <div class="ftr-info">
    <strong>SleepAlfa</strong> — Sleep. Heal. Thrive.<br>
    sleepalfa.com · jishnu@sleepalfa.com
  </div>
  <div class="ftr-disc">This report is generated from self-reported data for informational purposes only and does not constitute a medical diagnosis. STOP-Bang and ISI are validated clinical screening tools — scores indicate probability and severity, not definitive diagnoses. Consult a qualified healthcare professional for clinical evaluation.</div>
</div>
</div>

</body></html>`;
};

// ─── Public API ───────────────────────────────────────────────────────────────

import { authFetch } from './auth';

/**
 * Calls the backend Puppeteer endpoint and triggers a browser file download.
 */
export async function downloadPDFReport(patientName, date, formData) {
    const reportDate = date || new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    const res = await authFetch('/api/pdf/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patientName, date: reportDate, formData }),
    });
    if (!res.ok) throw new Error(`PDF generation failed: ${res.status}`);
    const blob = await res.blob();
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    const safe = (patientName || 'patient').replace(/[^a-z0-9]/gi, '_').toLowerCase();
    a.href     = url;
    a.download = `sleepalfa_report_${safe}.pdf`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(url); document.body.removeChild(a); }, 1000);
}

/**
 * Fetches the report HTML from the backend (same source as Download) and
 * opens the browser print dialog — guaranteeing identical output to the PDF.
 */
export async function printPDFReport(patientName, date, formData) {
    const reportDate = date || new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    const res = await authFetch('/api/pdf/html', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patientName, date: reportDate, formData }),
    });
    if (!res.ok) throw new Error(`HTML fetch failed: ${res.status}`);
    const html = await res.text();

    const iframe = document.createElement('iframe');
    iframe.style.cssText = 'position:fixed;width:0;height:0;border:0;opacity:0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow.document;
    doc.open(); doc.write(html); doc.close();

    let printed = false;
    const doPrint = () => {
        if (printed) return;
        printed = true;
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
        setTimeout(() => { if (document.body.contains(iframe)) document.body.removeChild(iframe); }, 1500);
    };

    iframe.contentWindow.onload = doPrint;
    // Fallback in case onload already fired before handler was set
    setTimeout(doPrint, 800);
}
