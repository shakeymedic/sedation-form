// The record is kept in this browser tab only (sessionStorage): it survives a refresh and is
// cleared when the tab is closed, so the next person at a shared computer does not see it.
// Sandboxed frames such as SharePoint block storage; there it is held in memory instead.
const STORAGE_KEY = 'sedation_record_v2';
let storageWorks = true;
const _storage = (() => {
    const mem = {};
    try {
        sessionStorage.setItem('__test__', '1');
        sessionStorage.removeItem('__test__');
        return sessionStorage;
    } catch(e) {
        storageWorks = false;
        return {
            getItem: k => mem[k] !== undefined ? mem[k] : null,
            setItem: (k, v) => { mem[k] = String(v); },
            removeItem: k => { delete mem[k]; }
        };
    }
})();
// Earlier versions left the patient's name and date of birth in localStorage. Remove them.
try { localStorage.removeItem('sedation_record_data'); } catch(e) { /* storage blocked */ }

document.addEventListener('DOMContentLoaded', () => {
    const $ = (id) => document.getElementById(id);
    const val = (id) => $(id)?.value || '';
    const isChecked = (id) => $(id)?.checked;
    
    // --- State ---
    let sedationInterval = null;
    let secondsElapsed = 0;
    let timerStartTime = 0;
    
    // Drugs and observations are held as data and drawn from it, so nothing typed is lost on a refresh.
    let drugs = [];        // { time, name, dose, unit, by }
    let observations = []; // { label, time, hr, bp, spo2, rr, etco2, score }
    const eventTimes = { 'procedure-start': '', 'procedure-end': '', 'patient-awake': '' };
    let unsavedWork = false; // true when a record has changed since it was last copied or printed

    const nowTime = () => new Date().toLocaleTimeString('en-GB', {hour:'2-digit', minute:'2-digit'});
    const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const NOT_RECORDED = 'Not recorded';
    const rec = (id) => esc(val(id).trim()) || NOT_RECORDED;

    // --- Persistence (Auto-Save) Logic ---
    function saveState() {
        const fields = {};
        document.querySelectorAll('#sedation-form input, #sedation-form textarea, #sedation-form select').forEach(el => {
            if (el.closest('#drug-table-body, #monitoring-log-body')) return;
            if (el.type === 'radio') {
                if (el.checked) fields[el.name + ':' + el.value] = true;
            } else if (el.type === 'checkbox') {
                if (el.checked) fields[el.id] = true;
            } else if (el.id) {
                fields[el.id] = el.value;
            }
        });
        try {
            _storage.setItem(STORAGE_KEY, JSON.stringify({
                fields, drugs, observations, eventTimes, secondsElapsed, timerStartTime,
                timerRunning: !!sedationInterval,
                dosesShown: !$('dose-output').classList.contains('hidden')
            }));
        } catch (e) { console.error('Save error', e); }
        unsavedWork = true;
        generateEPRLog();
    }

    function loadState() {
        const saved = _storage.getItem(STORAGE_KEY);
        if (saved) {
            try {
                const data = JSON.parse(saved);
                document.querySelectorAll('#sedation-form input, #sedation-form textarea, #sedation-form select').forEach(el => {
                    if (el.type === 'radio') el.checked = !!data.fields[el.name + ':' + el.value];
                    else if (el.type === 'checkbox') el.checked = !!data.fields[el.id];
                    else if (el.id && data.fields[el.id] !== undefined) el.value = data.fields[el.id];
                });
                drugs = data.drugs || [];
                observations = data.observations || [];
                Object.assign(eventTimes, data.eventTimes);
                secondsElapsed = data.secondsElapsed || 0;
                if (data.dosesShown) showDoses();
                if (data.timerRunning) {
                    timerStartTime = data.timerStartTime;
                    secondsElapsed = Math.floor((Date.now() - timerStartTime) / 1000);
                    runTimer();
                }
                unsavedWork = drugs.length > 0 || observations.length > 0;
            } catch (e) { console.error("Load Error", e); }
        }
        showTimer();
        showEventTimes();
        renderDrugs();
        renderObservations();
        toggleCapacity();
        checkAsaAlert();
        fitTextareas();
        generateEPRLog();
    }

    // --- Utility Functions ---
    function findCheckedRadio(name) {
        const radios = document.getElementsByName(name);
        for (let i = 0; i < radios.length; i++) {
            if (radios[i].checked) return radios[i].value;
        }
        return '';
    }

    const toggleCapacity = () => {
        const cap = findCheckedRadio('capacity');
        const yesDiv = $('capacity-yes-options');
        const noDiv = $('capacity-no-options');
        
        // A consent type chosen under the other answer would otherwise stay in the record, unseen.
        const hiddenSide = cap === 'No' ? yesDiv : cap === 'Yes' ? noDiv : null;
        if (hiddenSide) hiddenSide.querySelectorAll('input[type="radio"]').forEach(r => { r.checked = false; });

        if(cap === 'No') {
            yesDiv.classList.add('hidden');
            noDiv.classList.remove('hidden');
        } else {
            yesDiv.classList.remove('hidden');
            noDiv.classList.add('hidden');
        }
        generateEPRLog();
    };
    document.getElementsByName('capacity').forEach(r => r.addEventListener('change', () => { toggleCapacity(); saveState(); }));

    // --- ASA Alert Logic ---
    function checkAsaAlert() {
        const grade = findCheckedRadio('asa-grade');
        const alertBox = $('asa-high-alert');
        
        if(grade === 'III' || grade === 'IV' || grade === 'V') {
            alertBox.classList.remove('hidden');
        } else {
            alertBox.classList.add('hidden');
        }
        generateEPRLog();
    }
    document.getElementsByName('asa-grade').forEach(r => r.addEventListener('change', () => { checkAsaAlert(); saveState(); }));
    $('asa-emergency').addEventListener('change', () => { generateEPRLog(); saveState(); });


    // --- EPR LOG GENERATOR (UPDATED FOR RICH TEXT & SUMMARY) ---
    function generateEPRLog() {
        if (!$('epr-log-output')) return; 

        try {
            let log = '';
            const date = new Date().toLocaleDateString('en-GB', {year:'numeric', month:'short', day:'2-digit'});
            
            // --- 1. SHORT SUMMARY HEADER ---
            // Calculate totals
            const drugTotals = new Map();
            drugs.forEach(d => {
                const key = d.name + '|' + d.unit;
                const total = (drugTotals.get(key)?.total || 0) + d.dose;
                drugTotals.set(key, { name: d.name, unit: d.unit, total: Math.round(total * 1000) / 1000 });
            });
            const drugsSummary = [...drugTotals.values()].map(d => `${esc(d.name)} ${d.total} ${d.unit}`).join(', ') || "None Recorded";

            log += `<span style="font-weight:bold; font-size:1.1em; color:#1e293b;">SUMMARY:</span> `;
            log += `${esc(val('procedure')) || 'Procedure not recorded'} for ${esc(val('indication')) || 'indication not recorded'}. `;
            log += `<span style="font-weight:bold">${findCheckedRadio('outcome-proc') || 'Outcome Pending'}</span>. `;
            log += `Total Drugs: <span style="font-weight:bold">${drugsSummary}</span><br><br>`;
            
            log += `<span style="font-weight:bold">PROCEDURAL SEDATION RECORD (${date})</span><br>`;
            log += `----------------------------------------------------------<br>`;
            
            log += `<span style="font-weight:bold">1. Staff & Patient</span><br>`;
            if(val('patient-name')) log += `Patient: <span style="font-weight:bold">${esc(val('patient-name'))}</span>${val('patient-dob') ? ` (DOB: ${esc(val('patient-dob'))})` : ''}<br>`;
            log += `Procedure: <span style="font-weight:bold">${rec('procedure')}</span><br>`;
            log += `Indication: ${rec('indication')}<br>`;
            
            if(isChecked('senior-aware')) log += `<span style="font-weight:bold; color:#166534;">✓ Senior in Department Aware</span><br>`;
            
            log += `Sedationist: ${rec('sedationist')} (grade: ${rec('sedationist-grade')})<br>`;
            log += `Proc. Dr: ${rec('procedure-doctor')} | Nurse: ${rec('nurse')}<br>`;
            
            const weightEst = isChecked('weight-estimated') ? '(Est)' : '';
            log += `Weight: ${esc(val('weight')) || '--'} kg ${weightEst} | Age: ${esc(val('age')) || '--'} yrs<br>`;
            
            if(isChecked('frail-elderly')) log += `<span style="font-style:italic">Patient flagged as Frail / >65</span><br>`;

            log += `Allergies: <span style="font-weight:bold; color:#b91c1c;">${rec('allergies')}</span><br>`;
            log += `Pre-Analgesia: ${rec('pre-analgesia')}<br>`;
            log += `Fasting: Food (${val('last-food') || '--:--'}) | Fluid (${val('last-fluid') || '--:--'})<br><br>`;

            log += `<span style="font-weight:bold">2. Assessment & Consent</span><br>`;
            
            const mallampati = findCheckedRadio('airway-mallampati');
            const ulbt = findCheckedRadio('airway-ulbt');
            let airwayFlags = [];
            if(isChecked('airway-mouth')) airwayFlags.push('Mouth Opening <3cm');
            if(isChecked('airway-tmd')) airwayFlags.push('TMD <6cm');
            if(isChecked('airway-neck')) airwayFlags.push('Neck Mobility Reduced');
            if(isChecked('airway-bmi')) airwayFlags.push('High BMI');

            if(mallampati || ulbt || airwayFlags.length > 0) {
                log += `Airway: Mallampati ${mallampati || '-'} | ULBT ${ulbt || '-'} | Flags: ${airwayFlags.length ? airwayFlags.join(', ') : 'None'}<br>`;
            }

            // -- ASA Grade with Emergency Modifier --
            let asa = findCheckedRadio('asa-grade') || '-';
            if (isChecked('asa-emergency') && asa !== '-') {
                asa += 'E'; // Append E
            }
            log += `ASA Grade: <span style="font-weight:bold">${asa}</span><br>`;
            
            let ci = [];
            if(isChecked('ci-allergy')) ci.push('Allergy');
            if(isChecked('ci-hemo')) ci.push('Haemodynamic Instability');
            if(isChecked('ci-gcs')) ci.push('Compromised Airway/GCS');
            if(ci.length > 0) log += `<span style="font-weight:bold; color:#b91c1c;">CONTRAINDICATIONS NOTED: ${ci.join(', ')}</span><br>`;

            log += `Capacity: ${findCheckedRadio('capacity') || NOT_RECORDED}<br>`;
            
            let risks = [];
            if(isChecked('risk-nausea')) risks.push('Nausea');
            if(isChecked('risk-drowsy')) risks.push('Drowsiness');
            if(isChecked('risk-hypotension')) risks.push('Hypotension');
            if(isChecked('risk-resp-depress')) risks.push('Hypoxia');
            if(isChecked('risk-laryngospasm')) risks.push('Laryngospasm');
            if(isChecked('risk-aspiration')) risks.push('Aspiration');
            if(isChecked('risk-allergy')) risks.push('Anaphylaxis');
            if(isChecked('risk-failure')) risks.push('Proc Failure');
            if(isChecked('risk-treatment')) risks.push('Further Tx/Admission');
            if(isChecked('risk-emergence')) risks.push('Emergence Reaction');

            if(risks.length === 0) risks.push('None documented');
            log += `Risks Discussed: ${risks.join(', ')}<br>`;
            log += `Consent: ${findCheckedRadio('consent-type') || NOT_RECORDED}<br>`;
            
            let consentExtras = [];
            if(isChecked('consent-leaflet')) consentExtras.push('Leaflet Given');
            if(isChecked('consent-questions')) consentExtras.push('Questions Answered');
            if(consentExtras.length > 0) log += `Consent Notes: ${consentExtras.join(', ')}<br>`;

            log += `<br><span style="font-weight:bold">3. Plan & Safety</span><br>`;
            log += `Target: ${rec('plan-target')} | Agent: ${rec('plan-agent')}<br>`;
            
            log += `Pre-Vitals: HR ${esc(val('pre-vital-hr')) || '-'} | BP ${esc(val('pre-vital-bp')) || '-'} | SpO2 ${esc(val('pre-vital-spo2')) || '-'}% | RR ${esc(val('pre-vital-rr')) || '-'} <br>`;
            
            let soap = [];
            if(isChecked('soap-s')) soap.push('Suction');
            if(isChecked('soap-o')) soap.push('Oxygen/BVM');
            if(isChecked('soap-a')) soap.push('Airway Equipment');
            if(isChecked('soap-m')) soap.push('Monitoring');
            if(isChecked('soap-e')) soap.push('Environment/IV');
            if(soap.length > 0) log += `Checklist (SOAP-ME): ${soap.join(', ')}<br>`;

            log += `Monitoring (ECG, NIBP, SpO2, continuous waveform capnography): ${isChecked('plan-aagbi') ? 'Confirmed' : NOT_RECORDED}<br>`;

            let timeOut = [];
            if(isChecked('to-identity')) timeOut.push('Patient ID');
            if(isChecked('to-role')) timeOut.push('Roles Assigned');
            if(isChecked('to-site')) timeOut.push('Site/Side');
            if(isChecked('to-monitoring')) timeOut.push('Monitoring Active');
            log += `Safety Time Out: ${timeOut.length ? timeOut.join(', ') : 'None Recorded'}<br>`;
            
            log += `<br><span style="font-weight:bold">4. Intra-Procedure Log</span><br>`;
            log += `Proc Start: ${eventTimes['procedure-start'] || '--:--'} | End: ${eventTimes['procedure-end'] || '--:--'} | Awake: ${eventTimes['patient-awake'] || '--:--'}<br>`;
            
            if (drugs.length > 0) {
                log += `<span style="text-decoration:underline">Drugs Given:</span><br>`;
                drugs.forEach(d => {
                    log += `- ${esc(d.time)}: ${esc(d.name)} ${d.dose} ${d.unit}${d.by ? ` (${esc(d.by)})` : ''}<br>`;
                });
            } else {
                log += `<span style="font-style:italic">No drugs recorded yet.</span><br>`;
            }

            const recordedObs = observations.filter(o => o.hr || o.bp || o.spo2 || o.rr || o.etco2 || o.score);
            if (recordedObs.length > 0) {
                log += `<span style="text-decoration:underline">Observations:</span><br>`;
                recordedObs.forEach(o => {
                    const score = o.score ? $('obs-score-template').content.querySelector(`option[value="${o.score}"]`)?.textContent : '-';
                    log += `- ${esc(o.time)} (${esc(o.label)}): HR ${esc(o.hr) || '-'}, BP ${esc(o.bp) || '-'}, SpO2 ${o.spo2 ? esc(o.spo2) + '%' : '-'}, RR ${esc(o.rr) || '-'}, EtCO2 ${esc(o.etco2) || '-'}, Score ${score}<br>`;
                });
            }
            
            // Complications Section
            if(val('complications-notes')) {
                log += `<br><span style="font-weight:bold; color:#b91c1c;">COMPLICATIONS & INTERVENTION:</span><br>${esc(val('complications-notes'))}<br>`;
            }

            if(val('general-notes')) log += `<br><span style="font-weight:bold">Notes:</span> ${esc(val('general-notes'))}<br>`;
            log += `<br>`;

            log += `<span style="font-weight:bold">5. Outcome & Discharge</span><br>`;
            log += `Outcome: ${findCheckedRadio('outcome-proc') || NOT_RECORDED}<br>`;
            log += `Disposal: ${findCheckedRadio('disposal') || NOT_RECORDED}<br>`;
            
            let dc = [];
            if(isChecked('dc-vitals')) dc.push('Vitals Baseline');
            if(isChecked('dc-aao')) dc.push('Alert/Orientated');
            if(isChecked('dc-oral')) dc.push('Tol. Fluids');
            if(isChecked('dc-pain')) dc.push('Pain Managed');
            if(isChecked('dc-home')) dc.push('Home Care');
            if(isChecked('dc-reversal-time')) dc.push('Reversal Wait OK');
            log += `Discharge Checks: ${dc.length ? dc.join(', ') : 'None Checked'}<br>`;

            let di = [];
            if(isChecked('di-drive')) di.push('No Driving or Machinery 48h');
            if(isChecked('di-adult')) di.push('Accompanied, Responsible Adult 24h');
            if(isChecked('di-alcohol')) di.push('No Alcohol 24h');
            if(isChecked('di-decisions')) di.push('No Legal Decisions 24h');
            if(di.length > 0) log += `Instructions Given: ${di.join(', ')}<br>`;
            
            if(val('signoff-name') || val('signoff-gmc')) {
                log += `<br><span style="font-weight:bold">Signed Off By:</span> ${rec('signoff-name')} (GMC: ${rec('signoff-gmc')}) @ ${esc(val('signoff-time')) || '--:--'}`;
            }
            
            $('epr-log-output').innerHTML = log;
        } catch (e) {
            console.error("Log generation error:", e);
        }
    }

    // --- DISCHARGE LETTER LOGIC ---
    const showDischargeLetter = () => {
        const now = new Date();
        const nowStr = now.toLocaleDateString('en-GB', {day:'numeric', month:'long', year:'numeric'});
        $('letter-date').textContent = nowStr;
        $('letter-patient-name').textContent = val('patient-name') || '______________________';
        if ($('letter-dob')) $('letter-dob').textContent = val('patient-dob') || '______________________';
        $('letter-procedure').textContent = val('procedure') || '[Procedure not recorded]';

        const drugsArray = [...new Set(drugs.map(d => d.name))];
        const drugsString = drugsArray.length > 0 ? drugsArray.join(' & ') : "Sedation";
        $('letter-drugs-given').textContent = drugsString;

        const sideEffectsList = $('letter-side-effects-list');
        sideEffectsList.innerHTML = ''; 

        const addEffect = (text) => {
            const li = document.createElement('li');
            li.textContent = text;
            sideEffectsList.appendChild(li);
        };

        addEffect("You may feel tired, dizzy, or unsteady on your feet. Take it easy and rest.");
        addEffect("You may not remember much about the procedure (Amnesia). This is normal.");

        const hasKetamine = drugsArray.some(d => d.toLowerCase().includes('ketamine'));
        const hasOpioid = drugsArray.some(d => d.toLowerCase().includes('fentanyl') || d.toLowerCase().includes('morphine'));
        
        if (hasKetamine) {
            addEffect("Ketamine can cause vivid dreams or 'daydreams' as it wears off. A quiet, calm environment helps this pass naturally.");
        }
        if (hasOpioid) {
            addEffect("You may feel a little nauseous or itchy. This usually settles quickly.");
        } else {
            addEffect("You may feel a little nauseous. Eat light meals and drink plenty of water.");
        }
        
        addEffect("If your cannula site (where the needle was) becomes red, hot, or swollen, please seek medical advice.");

        let sedTimeStr = eventTimes['procedure-end'];
        if (!sedTimeStr || sedTimeStr.trim() === '') sedTimeStr = val('signoff-time');
        if (!sedTimeStr || sedTimeStr.trim() === '') sedTimeStr = now.toLocaleTimeString('en-GB', {hour:'2-digit', minute:'2-digit'});

        let baseDate = new Date();
        const parts = sedTimeStr.split(':');
        if (parts.length === 2) {
            baseDate.setHours(parseInt(parts[0]), parseInt(parts[1]), 0, 0);
            // A time still to come today means sedation ended before midnight, yesterday.
            if (baseDate - now > 60 * 60 * 1000) baseDate.setDate(baseDate.getDate() - 1);
        }

        const expiryDate = new Date(baseDate.getTime() + (24 * 60 * 60 * 1000));
        const drivingDate = new Date(baseDate.getTime() + (48 * 60 * 60 * 1000));
        const timeOpts = {hour:'2-digit', minute:'2-digit'};
        const dateOpts = {day:'numeric', month:'short'};
        
        $('letter-time-start').textContent = baseDate.toLocaleTimeString('en-GB', timeOpts);
        $('letter-date-start').textContent = baseDate.toLocaleDateString('en-GB', dateOpts);
        $('letter-time-end').textContent = expiryDate.toLocaleTimeString('en-GB', timeOpts);
        $('letter-date-end').textContent = expiryDate.toLocaleDateString('en-GB', dateOpts);
        
        $('letter-drive-time-end').textContent = drivingDate.toLocaleTimeString('en-GB', timeOpts);
        $('letter-drive-date-end').textContent = drivingDate.toLocaleDateString('en-GB', dateOpts);

        $('main-app-container').classList.add('hidden');
        $('discharge-letter-view').classList.remove('hidden');
        window.scrollTo(0, 0);
    };

    $('create-discharge-letter-btn').onclick = showDischargeLetter;
    $('header-print-letter-btn').onclick = showDischargeLetter;

    const closeLetter = () => {
        $('discharge-letter-view').classList.add('hidden');
        $('main-app-container').classList.remove('hidden');
        window.scrollTo(0, 0);
    };
    const printLetter = () => {
        document.body.classList.add('printing-letter');
        window.print();
        document.body.classList.remove('printing-letter');
    };

    $('close-letter-btn').onclick = closeLetter;
    $('close-letter-btn-bottom').onclick = closeLetter;
    $('print-letter-btn').onclick = printLetter;
    $('print-letter-btn-bottom').onclick = printLetter;

    const printRecord = () => { closeLetter(); window.print(); unsavedWork = false; };
    $('print-button').onclick = printRecord;
    $('header-print-btn').onclick = printRecord;

    // Long notes must not be cut off on screen, or on paper, where a plain copy of the text is printed.
    function fitTextareas() {
        document.querySelectorAll('#sedation-form textarea').forEach(t => {
            t.style.height = 'auto';
            if (t.scrollHeight) t.style.height = (t.scrollHeight + 4) + 'px';
            document.querySelector(`.print-note[data-for="${t.id}"]`).textContent = t.value || NOT_RECORDED;
        });
    }

    window.addEventListener('beforeunload', (e) => {
        if (unsavedWork && (drugs.length || observations.length)) e.preventDefault();
    });
    
    // Updated CLEAR FORM Button Logic
    $('clear-form-button').onclick = () => {
        if(confirm("⚠️ ARE YOU SURE?\n\nThis will permanently delete all entered data and reset the form.")) {
            stopTimer();
            _storage.removeItem(STORAGE_KEY);
            unsavedWork = false;
            $('sedation-form').reset(); // some browsers refill fields after a reload
            location.reload();
        }
    };
    
    // --- Dose guide: starting doses from RCEM Procedural Sedation in the ED (Aug 2022), Appendix 10 ---
    function showDoses() {
        const w = parseFloat(val('weight'));
        const age = parseFloat(val('age'));
        const out = $('dose-output');
        out.classList.remove('hidden');

        if (age < 16) {
            out.innerHTML = '<strong>No doses shown.</strong> This guide is for adults. For under 16s use your paediatric sedation guideline (RCEM 2022, Appendix 11).';
            return;
        }
        if (!(w >= 30 && w <= 300)) {
            out.innerHTML = '<strong>No doses shown.</strong> Check the weight: this guide covers 30 to 300 kg.';
            return;
        }

        const elderly = isChecked('frail-elderly') || age > 65;
        const mg = (perKg, dp = 0) => (perKg * w).toFixed(dp);
        const line = (name, text) => `<p class="mb-1"><strong>${name}:</strong> ${text}</p>`;
        const fentanyl = `up to ${mg(0.5)} mcg IV (0.5 mcg/kg) with other sedatives`;

        const lines = elderly ? [
            line('Propofol', '10-20 mg IV, given slowly; repeat 10-20 mg'),
            line('Ketamine (dissociative)', '10-30 mg IV over 30-60 s'),
            line('Midazolam', '0.5 mg IV over 1-2 min; repeat 0.5 mg'),
            line('Ketamine (analgesia, sub-dissociative)', `${mg(0.3)} mg IV (0.3 mg/kg). RCEM gives no separate elderly dose: consider less`),
            line('Fentanyl', `${fentanyl}. RCEM gives no separate elderly dose and warns of a deeper or longer effect: consider less`)
        ] : [
            line('Propofol', `${mg(0.5)}-${mg(1)} mg IV (0.5-1 mg/kg); repeat ${mg(0.5)} mg (0.5 mg/kg) every 3-5 min`),
            line('Ketamine (dissociative)', `${mg(1)} mg IV over 30-60 s (1 mg/kg); repeat ${mg(0.25)}-${mg(0.5)} mg (0.25-0.5 mg/kg) every 5-10 min`),
            line('Midazolam', '1-2 mg IV over 1-2 min (max single dose 2.5 mg); repeat after 2-5 min'),
            line('Ketamine (analgesia, sub-dissociative)', `${mg(0.3)} mg IV (0.3 mg/kg)`),
            line('Fentanyl', `${fentanyl}; may repeat every 2 min`)
        ];

        const who = elderly
            ? `Elderly / frail starting doses${isChecked('frail-elderly') ? '' : ' (age over 65)'}`
            : `Adult starting doses, ${w} kg${val('age') ? '' : '. Age not entered: check they are 16 or over and not elderly or frail'}`;
        out.innerHTML = `<p class="mb-2"><strong>${who}</strong></p>${lines.join('')}
            <hr class="my-2 border-blue-200">
            <ul class="list-disc ml-4 space-y-1 text-xs text-slate-700">
                <li>Titrate to effect and wait for the peak before repeating. Give less if opioids have been given or drugs are combined.</li>
                <li>Midazolam: use the 1 mg/mL strength only. Picking a high strength by mistake is a Never Event.</li>
                <li>Ketamine: contraindicated in known or suspected schizophrenia. Caution in cardiovascular disease, active lung disease, raised intracranial pressure risk, globe injury and glaucoma.</li>
                <li>Propofol: contains soya and egg lecithin. Can cause hypotension and apnoea.</li>
            </ul>`;
    }

    $('calculate-doses-button').onclick = () => {
        if (!parseFloat(val('weight'))) return alert("Enter weight first");
        showDoses();
        saveState();
    };
    // Doses on screen always match the weight, age and frailty entered.
    ['weight', 'age', 'frail-elderly'].forEach(id => $(id).addEventListener('input', () => {
        if (!$('dose-output').classList.contains('hidden')) showDoses();
    }));

    const toggle = (btnId, contentId) => {
        const btn = $(btnId);
        if(btn) btn.onclick = () => $(contentId).classList.toggle('hidden');
    };
    toggle('asa-guide-button', 'asa-guide-content');
    toggle('complications-guide-button', 'complications-guide-content');

    // --- Timer Logic ---
    const timerBtn = $('sedation-timer-button');
    timerBtn.onclick = () => {
        if(sedationInterval) stopTimer();
        else {
            const safetyChecks = isChecked('to-identity') && isChecked('to-role') && isChecked('to-site') && isChecked('to-monitoring');
            if(!safetyChecks) {
                if(!confirm("⚠️ SAFETY WARNING: 'Time Out' checks are not fully completed.\n\nAre you sure you want to start sedation?")) return;
            }
            startTimer();
        }
    };

    function showTimer() {
        $('timer-display').textContent = new Date(secondsElapsed * 1000).toISOString().slice(11, 19);
        const running = !!sedationInterval;
        timerBtn.textContent = running ? "STOP TIMER" : "START TIMER";
        ['bg-green-600', 'hover:bg-green-700', 'border-green-700'].forEach(c => timerBtn.classList.toggle(c, !running));
        ['bg-red-600', 'hover:bg-red-700', 'border-red-700'].forEach(c => timerBtn.classList.toggle(c, running));
    }

    function startTimer() {
        if(secondsElapsed === 0 && observations.length === 0) addObsRow();
        timerStartTime = Date.now() - (secondsElapsed * 1000);
        runTimer();
        saveState();
    }

    function runTimer() {
        sedationInterval = setInterval(() => {
            const newSecondsElapsed = Math.floor((Date.now() - timerStartTime) / 1000);
            if (newSecondsElapsed > secondsElapsed) {
                // Phones pause timers in the background, so look for any 5 minute mark passed since last time.
                if (Math.floor(newSecondsElapsed / 300) > Math.floor(secondsElapsed / 300)) $('obs-toast').classList.remove('hidden');
                secondsElapsed = newSecondsElapsed;
                showTimer();
            }
        }, 500);
        showTimer();
    }

    function stopTimer() {
        clearInterval(sedationInterval);
        sedationInterval = null;
        showTimer();
        $('obs-toast').classList.add('hidden');
        saveState();
    }
    
    $('dismiss-toast-button').onclick = () => $('obs-toast').classList.add('hidden');

    function showEventTimes() {
        Object.entries(eventTimes).forEach(([key, time]) => { $(`${key}-output`).textContent = time; });
        $('print-times').textContent = `Procedure start: ${eventTimes['procedure-start'] || '--:--'}   |   Procedure end: ${eventTimes['procedure-end'] || '--:--'}   |   Awake: ${eventTimes['patient-awake'] || '--:--'}`;
    }

    Object.keys(eventTimes).forEach(key => {
        $(`${key}-button`).onclick = () => {
            const time = nowTime();
            if (eventTimes[key] && !confirm(`${eventTimes[key]} is already recorded. Change it to ${time}?`)) return;
            eventTimes[key] = time;
            showEventTimes();
            saveState();
        };
    });

    // --- Drug and observation tables ---
    function cell(tr, content, className) {
        const td = document.createElement('td');
        td.className = className;
        td.append(content);
        tr.appendChild(td);
        return td;
    }

    function field(row, key, label, className, type = 'text') {
        const input = document.createElement('input');
        input.type = type;
        input.value = row[key] || '';
        input.className = className;
        input.setAttribute('aria-label', label);
        if (type === 'text' && key !== 'bp') input.inputMode = 'decimal';
        input.addEventListener('input', () => { row[key] = input.value; saveState(); });
        return input;
    }

    function removeButton(list, row, what, redraw) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'row-remove no-print text-red-700 font-bold hover:bg-red-50 rounded px-2';
        btn.textContent = 'x';
        btn.setAttribute('aria-label', `Remove ${what}`);
        btn.onclick = () => {
            if (!confirm(`Remove ${what}?`)) return;
            list.splice(list.indexOf(row), 1);
            redraw();
            saveState();
        };
        return btn;
    }

    function renderDrugs() {
        $('drug-table-body').replaceChildren(...drugs.map(d => {
            const tr = document.createElement('tr');
            cell(tr, field(d, 'time', `Time ${d.name} given`, 'time-input', 'time'), 'p-2');
            cell(tr, d.name, 'p-2 font-bold text-slate-700');
            cell(tr, `${d.dose} ${d.unit}`, 'p-2 font-bold whitespace-nowrap');
            cell(tr, d.by, 'p-2 text-xs');
            cell(tr, removeButton(drugs, d, `${d.name} ${d.dose} ${d.unit}`, renderDrugs), 'p-2 text-center');
            return tr;
        }));
    }

    function renderObservations() {
        $('monitoring-log-body').replaceChildren(...observations.map(o => {
            const tr = document.createElement('tr');
            const label = document.createElement('span');
            label.className = 'block text-xs font-bold text-slate-600';
            label.textContent = o.label;
            cell(tr, label, 'p-1').append(field(o, 'time', `Time of ${o.label} observations`, 'time-input', 'time'));
            [['hr', 'Heart rate'], ['bp', 'Blood pressure'], ['spo2', 'Oxygen saturation'], ['rr', 'Respiratory rate'], ['etco2', 'End-tidal carbon dioxide']]
                .forEach(([key, name]) => cell(tr, field(o, key, `${name}, ${o.label}`, 'obs-input text-center font-bold border-slate-300 rounded'), 'p-1'));
            const score = $('obs-score-template').content.querySelector('select').cloneNode(true);
            score.value = o.score || '';
            score.setAttribute('aria-label', `Sedation score, ${o.label}`);
            score.addEventListener('change', () => { o.score = score.value; saveState(); });
            cell(tr, score, 'p-1 border border-slate-300 rounded');
            cell(tr, removeButton(observations, o, `${o.label} observations`, renderObservations), 'p-1 text-center');
            return tr;
        }));
    }

    $('add-obs-button').onclick = addObsRow;

    function addObsRow() {
        const label = secondsElapsed > 0 || sedationInterval ? `T+${Math.floor(secondsElapsed / 60)}m` : 'Pre';
        observations.push({ label, time: nowTime(), hr: '', bp: '', spo2: '', rr: '', etco2: '', score: '' });
        $('obs-toast').classList.add('hidden');
        renderObservations();
        saveState();
    }

    // The unit is fixed for the listed drugs. For "Other" it is chosen, starting from the usual one.
    const FIXED_UNITS = { Propofol: 'mg', Ketamine: 'mg', Midazolam: 'mg', Fentanyl: 'mcg', Naloxone: 'mcg', Flumazenil: 'mcg' };
    const USUALLY_MCG = /fentanyl|fentanil|naloxone|flumazenil|glycopyrron|adrenaline|phenylephrine/i;

    $('drug-admin-container').onclick = async (e) => {
        if(e.target.tagName !== 'BUTTON') return;
        let name = e.target.dataset.drug;
        if(name === 'Other') name = ((await promptModal("Drug name:")) || '').trim();
        if(!name) return;
        const given = await promptDose(name);
        if(!given) return;
        drugs.push({ time: nowTime(), name, dose: given.dose, unit: given.unit, by: val('sedationist') });
        renderDrugs();
        saveState();
    };

    // --- Modal Logic ---
    const modal = $('custom-modal-backdrop');
    const modalContent = $('custom-modal');
    let modalResolve = null;
    let modalNumeric = false;

    function openModal(label, { numeric = false, unit = null } = {}) {
        return new Promise(resolve => {
            const input = $('custom-modal-input');
            $('custom-modal-label').textContent = label;
            $('custom-modal-error').classList.add('hidden');
            $('custom-modal-unit-row').classList.toggle('hidden', !unit);
            if (unit) $('custom-modal-unit').value = unit;
            input.value = '';
            input.inputMode = numeric ? 'decimal' : 'text';
            modal.classList.remove('hidden');
            modal.classList.add('flex');
            setTimeout(() => {
                modalContent.classList.remove('scale-95', 'opacity-0');
                modalContent.classList.add('scale-100', 'opacity-100');
                input.focus();
            }, 10);
            modalNumeric = numeric;
            modalResolve = resolve;
        });
    }
    const promptModal = (label) => openModal(label);
    const promptDose = async (name) => {
        const fixed = FIXED_UNITS[name];
        const usual = USUALLY_MCG.test(name) ? 'mcg' : 'mg';
        const answer = await openModal(fixed ? `Dose of ${name} (${fixed}):` : `Dose of ${name}:`, { numeric: true, unit: fixed ? null : usual });
        return answer === null ? null : { dose: Number(answer), unit: fixed || $('custom-modal-unit').value };
    };

    const closeModal = (answer) => {
        if (!modalResolve) return;
        const resolve = modalResolve;
        modalResolve = null;
        modalContent.classList.remove('scale-100', 'opacity-100');
        modalContent.classList.add('scale-95', 'opacity-0');
        setTimeout(() => {
            modal.classList.add('hidden');
            modal.classList.remove('flex');
            resolve(answer);
        }, 200);
    };

    $('custom-modal-ok').onclick = () => {
        const answer = $('custom-modal-input').value.trim();
        if (modalNumeric && !(Number(answer) > 0)) {
            $('custom-modal-error').classList.remove('hidden');
            $('custom-modal-input').focus();
            return;
        }
        closeModal(answer);
    };
    $('custom-modal-cancel').onclick = () => closeModal(null);
    modal.addEventListener('keydown', (e) => {
        if(e.key === 'Escape') closeModal(null);
        if(e.key === 'Enter' && e.target.tagName !== 'BUTTON') { e.preventDefault(); $('custom-modal-ok').click(); }
    });

    const form = $('sedation-form');
    form.addEventListener('input', () => { fitTextareas(); saveState(); });
    form.addEventListener('change', saveState);
    
    // Enter in a text box must never press a button elsewhere in the form.
    form.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.preventDefault();
    });

    // Tap the airway pictures to enlarge them.
    document.querySelectorAll('.zoom-button').forEach(btn => {
        btn.onclick = () => btn.setAttribute('aria-expanded', String(btn.classList.toggle('zoomed')));
    });

    if (!storageWorks) $('storage-note').textContent = 'This page cannot save here: do not refresh or close it until you have copied or printed the record.';

    if ($('epr-log-output')) {
        loadState();
        $('copy-log-button').onclick = async () => {
            try {
                const el = $('epr-log-output');
                const htmlBlob = new Blob([el.innerHTML], { type: 'text/html' });
                const textBlob = new Blob([el.innerText], { type: 'text/plain' });
                await navigator.clipboard.write([new ClipboardItem({ 'text/html': htmlBlob, 'text/plain': textBlob })]);
                unsavedWork = false;
                const btn = $('copy-log-button');
                const orig = btn.innerText;
                btn.innerText = '✅ Copied!';
                btn.classList.add('bg-green-600', 'hover:bg-green-700');
                btn.classList.remove('bg-blue-600', 'hover:bg-blue-700');
                setTimeout(() => {
                    btn.innerText = orig;
                    btn.classList.add('bg-blue-600', 'hover:bg-blue-700');
                    btn.classList.remove('bg-green-600', 'hover:bg-green-700');
                }, 2000);
            } catch (err) { alert("Copy failed. Please manually select and copy."); }
        };
    }
});
