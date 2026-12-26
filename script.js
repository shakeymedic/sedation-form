// The record is kept in this browser tab only (sessionStorage), so it survives a refresh. Browsers
// can reopen a closed tab with its record, so Clear Form is what removes it from a shared computer.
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
    // "at" is the full date and time in ms behind "time"; "made" is when the row was added.
    let drugs = [];        // { time, at, made, name, dose, unit, by }
    let observations = []; // { label, zero, time, at, made, hr, bp, spo2, rr, etco2, score }
    const eventTimes = { 'procedure-start': null, 'procedure-end': null, 'patient-awake': null }; // ms
    let letterEnd = '';           // sedation end typed in the letter, used until Proc End is pressed again
    let recordStart = null;       // when the record was begun: its date must not move at midnight
    let timerFirstStarted = null; // T+0 for observations entered before the timer
    let obsMarkDone = 0;          // last 5 minute mark that was charted or dismissed
    let unsavedWork = false; // true when a record has changed since it was last copied or printed
    let saveFailed = false;  // true when the browser is not keeping the record

    // --- Dates and times ---
    const MINUTE = 60 * 1000;
    const thisMinute = () => Math.floor(Date.now() / MINUTE) * MINUTE;
    const clock = (at) => at ? new Date(at).toLocaleTimeString('en-GB', {hour:'2-digit', minute:'2-digit'}) : '';
    const longDate = (at) => new Date(at || Date.now()).toLocaleDateString('en-GB', {year:'numeric', month:'short', day:'2-digit'});
    // The date is shown beside a time only when it is not the date of the record.
    const otherDay = (at) => at && longDate(at) !== longDate(recordStart) ? new Date(at).toLocaleDateString('en-GB', {day:'numeric', month:'short'}) : '';
    const stamp = (at) => at ? clock(at) + (otherDay(at) ? ` (${otherDay(at)})` : '') : '--:--';
    // Full date and time for a typed HH:MM: the closest one to "near" that is not still to come.
    function fullTime(time, near) {
        const [h, m] = String(time).split(':').map(Number);
        if (!(h >= 0 && m >= 0)) return null;
        const from = Math.min(near, Date.now());
        return [-1, 0, 1].map(days => {
            const d = new Date(from);
            d.setDate(d.getDate() + days);
            return d.setHours(h, m, 0, 0);
        }).filter(at => at <= Date.now() + 60 * MINUTE)
            .reduce((best, at) => Math.abs(at - from) < Math.abs(best - from) ? at : best);
    }

    const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const NOT_RECORDED = 'Not recorded';
    const rec = (id) => esc(val(id).trim()) || NOT_RECORDED;
    // Line breaks are written as <br>, or notes pasted into the EPR would run together.
    const notes = (id) => esc(val(id).trim()).replace(/\n/g, '<br>');

    // --- Persistence (Auto-Save) Logic ---
    function showSaved(ok) {
        saveFailed = !ok;
        $('save-status').classList.toggle('text-green-600', ok);
        $('save-status').classList.toggle('text-red-700', !ok);
        $('save-status-dot').classList.toggle('hidden', !ok);
        $('save-status-text').textContent = ok ? 'Saved' : 'Not saved';
        $('save-warning').classList.toggle('hidden', ok);
    }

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
        if (!recordStart) { recordStart = Date.now(); showEventTimes(); }
        try {
            _storage.setItem(STORAGE_KEY, JSON.stringify({
                fields, drugs, observations, eventTimes, secondsElapsed, timerStartTime,
                recordStart, timerFirstStarted, obsMarkDone, letterEnd,
                timerRunning: !!sedationInterval,
                dosesShown: !$('dose-output').classList.contains('hidden')
            }));
            showSaved(storageWorks);
        } catch (e) { console.error('Save error', e); showSaved(false); }
        unsavedWork = true;
        generateEPRLog();
    }

    // Saved rows are checked before use. Records saved by the previous version have no "at" or "made".
    function restoreRow(row) {
        const made = Number.isFinite(row.made) ? row.made : Date.now();
        return { ...row, made, at: Number.isFinite(row.at) ? row.at : fullTime(row.time, made) };
    }
    function restoreObs(row) {
        const o = restoreRow(row);
        const minutes = /^T\+(\d+)m$/.exec(o.label)?.[1];
        if (!Number.isFinite(o.zero)) o.zero = minutes && o.at ? o.at - minutes * MINUTE : null;
        return o;
    }
    const rows = (list) => (Array.isArray(list) ? list : []).filter(row => row && typeof row === 'object');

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
                recordStart = Number(data.recordStart) || null;
                timerFirstStarted = Number(data.timerFirstStarted) || Number(data.timerStartTime) || null;
                drugs = rows(data.drugs).map(restoreRow).filter(d => Number.isFinite(d.dose) && d.dose > 0);
                observations = rows(data.observations).map(restoreObs);
                Object.keys(eventTimes).forEach(key => {
                    const saved = data.eventTimes?.[key];
                    eventTimes[key] = Number.isFinite(saved) ? saved : saved ? fullTime(saved, Date.now()) : null;
                });
                letterEnd = String(data.letterEnd || '');
                secondsElapsed = Number(data.secondsElapsed) || 0;
                obsMarkDone = Number.isFinite(data.obsMarkDone) ? data.obsMarkDone : fiveMinuteMark();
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
        
        // Consent answers given under the other answer would otherwise stay in the record, unseen.
        const hiddenSide = cap === 'No' ? yesDiv : cap === 'Yes' ? noDiv : null;
        if (hiddenSide) hiddenSide.querySelectorAll('input').forEach(r => { r.checked = false; });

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
            const date = longDate(recordStart);
            
            // --- 1. SHORT SUMMARY HEADER ---
            // Calculate totals
            const drugTotals = new Map();
            drugs.forEach(d => {
                const key = d.name + '|' + d.unit;
                const total = (drugTotals.get(key)?.total || 0) + d.dose;
                drugTotals.set(key, { name: d.name, unit: d.unit, total: Math.round(total * 1000) / 1000 });
            });
            const drugsSummary = [...drugTotals.values()].map(d => `${esc(d.name)} ${d.total} ${esc(d.unit)}`).join(', ') || "None Recorded";

            log += `<span style="font-weight:bold; font-size:1.1em; color:#1e293b;">SUMMARY:</span> `;
            log += `${esc(val('procedure').trim()) || 'Procedure not recorded'} for ${esc(val('indication').trim()) || 'indication not recorded'}. `;
            log += `<span style="font-weight:bold">${findCheckedRadio('outcome-proc') || 'Outcome Pending'}</span>. `;
            log += `Total Drugs: <span style="font-weight:bold">${drugsSummary}</span><br><br>`;
            
            log += `<span style="font-weight:bold">PROCEDURAL SEDATION RECORD (${date})</span><br>`;
            log += `----------------------------------------------------------<br>`;
            
            log += `<span style="font-weight:bold">1. Staff & Patient</span><br>`;
            if(val('patient-name').trim()) log += `Patient: <span style="font-weight:bold">${esc(val('patient-name'))}</span>${val('patient-dob').trim() ? ` (DOB: ${esc(val('patient-dob'))})` : ''}<br>`;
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
            log += `Fasting: Food (${esc(val('last-food')) || '--:--'}) | Fluid (${esc(val('last-fluid')) || '--:--'})<br><br>`;

            log += `<span style="font-weight:bold">2. Assessment & Consent</span><br>`;
            
            const mallampati = findCheckedRadio('airway-mallampati');
            const ulbt = findCheckedRadio('airway-ulbt');
            let airwayFlags = [];
            if(isChecked('airway-mouth')) airwayFlags.push('Mouth Opening <3cm');
            if(isChecked('airway-tmd')) airwayFlags.push('TMD <6cm');
            if(isChecked('airway-neck')) airwayFlags.push('Neck Mobility Reduced');
            if(isChecked('airway-bmi')) airwayFlags.push('High BMI');

            if(mallampati || ulbt || airwayFlags.length > 0) {
                log += `Airway: Mallampati ${mallampati || '-'} | ULBT ${ulbt || '-'} | Flags: ${airwayFlags.length ? airwayFlags.join(', ') : NOT_RECORDED}<br>`;
            }

            // -- ASA Grade with Emergency Modifier --
            let asa = findCheckedRadio('asa-grade') || '-';
            if (isChecked('asa-emergency') && asa !== '-') {
                asa += 'E'; // Append E
            }
            log += `ASA Grade: <span style="font-weight:bold">${asa}</span><br>`;
            
            let ci = [];
            if(isChecked('ci-allergy')) ci.push('Allergy to planned agent');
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
            log += `Proc Start: ${stamp(eventTimes['procedure-start'])} | End: ${stamp(eventTimes['procedure-end'])} | Awake: ${stamp(eventTimes['patient-awake'])}<br>`;
            
            if (drugs.length > 0) {
                log += `<span style="text-decoration:underline">Drugs Given:</span><br>`;
                drugs.forEach(d => {
                    log += `- ${stamp(d.at)}: ${esc(d.name)} ${d.dose} ${esc(d.unit)} (${esc(String(d.by ?? '').trim()) || 'given by: ' + NOT_RECORDED})<br>`;
                });
            } else {
                log += `<span style="font-style:italic">No drugs recorded yet.</span><br>`;
            }

            const recordedObs = observations.filter(o => o.hr || o.bp || o.spo2 || o.rr || o.etco2 || o.score);
            if (recordedObs.length > 0) {
                log += `<span style="text-decoration:underline">Observations:</span><br>`;
                recordedObs.forEach(o => {
                    const score = [...$('obs-score-template').content.querySelectorAll('option')].find(opt => opt.value === String(o.score || ''))?.textContent || '-';
                    log += `- ${stamp(o.at)} (${esc(o.label)}): HR ${esc(o.hr) || '-'}, BP ${esc(o.bp) || '-'}, SpO2 ${o.spo2 ? esc(o.spo2) + '%' : '-'}, RR ${esc(o.rr) || '-'}, EtCO2 ${esc(o.etco2) || '-'}, Score ${score}<br>`;
                });
            }
            
            // Complications Section
            if(notes('complications-notes')) {
                log += `<br><span style="font-weight:bold; color:#b91c1c;">COMPLICATIONS & INTERVENTION:</span><br>${notes('complications-notes')}<br>`;
            }

            if(notes('general-notes')) log += `<br><span style="font-weight:bold">Notes:</span> ${notes('general-notes')}<br>`;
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
    const DISCHARGE_CHECKS = { 'dc-vitals': 'vital signs', 'dc-aao': 'alert and orientated', 'dc-oral': 'oral fluids', 'dc-pain': 'analgesia and nausea', 'dc-home': 'care at home' };
    const letterVisible = () => !$('discharge-letter-view').classList.contains('hidden');

    // Fills in the 24 and 48 hour limits. They are left blank, and the letter is marked as a draft,
    // unless the time sedation ended is known and the discharge criteria are ticked.
    function fillLetterTimes() {
        const end = new Date($('letter-sedation-end').value).getTime() || null;
        const later = drugs.find(d => !REVERSAL.test(d.name) && end && d.at > end);
        const missing = [];
        if (!drugs.length) missing.push('No medication is recorded.');
        if (!end) missing.push('Enter the date and time sedation ended.');
        else if (end > Date.now()) missing.push('The time sedation ended is still to come. Correct it.');
        else if (later) missing.push(`${later.name} is recorded at ${stamp(later.at)}, after the time sedation ended. Correct whichever is wrong.`);
        const timeKnown = end && end <= Date.now() && !later;
        const unticked = Object.keys(DISCHARGE_CHECKS).filter(id => !isChecked(id)).map(id => DISCHARGE_CHECKS[id]);
        if (unticked.length) missing.push(`Discharge criteria not ticked: ${unticked.join(', ')}.`);
        if (drugs.some(d => REVERSAL.test(d.name)) && !isChecked('dc-reversal-time')) missing.push('A reversal agent was given and the 2 hour wait is not ticked.');

        $('letter-draft').classList.toggle('hidden', !missing.length);
        $('letter-draft-reasons').replaceChildren(...missing.map(reason => {
            const li = document.createElement('li');
            li.textContent = reason;
            return li;
        }));

        const limit = (hours, timeId, dateId) => {
            const at = new Date(end + hours * 60 * MINUTE);
            $(timeId).textContent = timeKnown ? clock(at) : '________';
            $(dateId).textContent = timeKnown ? at.toLocaleDateString('en-GB', {day:'numeric', month:'short'}) : '________';
        };
        limit(0, 'letter-time-start', 'letter-date-start');
        limit(24, 'letter-time-end', 'letter-date-end');
        limit(48, 'letter-drive-time-end', 'letter-drive-date-end');
    }
    $('letter-sedation-end').addEventListener('input', (e) => { letterEnd = e.target.value; fillLetterTimes(); saveState(); });

    const showDischargeLetter = () => {
        const now = new Date();
        const nowStr = now.toLocaleDateString('en-GB', {day:'numeric', month:'long', year:'numeric'});
        $('letter-date').textContent = nowStr;
        $('letter-patient-name').textContent = val('patient-name').trim() || '______________________';
        if ($('letter-dob')) $('letter-dob').textContent = val('patient-dob').trim() || '______________________';
        $('letter-procedure').textContent = val('procedure').trim() || '[Procedure not recorded]';

        const drugsArray = [...new Set(drugs.map(d => d.name))];
        const drugsString = drugsArray.length > 0 ? drugsArray.join(' & ') : '[Medication not recorded]';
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

        const end = eventTimes['procedure-end'];
        $('letter-sedation-end').value = letterEnd || (end ? new Date(end - new Date(end).getTimezoneOffset() * MINUTE).toISOString().slice(0, 16) : '');
        fillLetterTimes();

        // The letter has its own place in the browser history, so that Back closes it. The place is
        // used again if the letter was closed another way.
        if (history.state && 'letter' in history.state) history.replaceState({ letter: true }, '');
        else history.pushState({ letter: true }, '');

        // Whatever is on screen is what prints, whichever print button or menu is used.
        document.body.classList.add('printing-letter');
        $('main-app-container').classList.add('hidden');
        $('discharge-letter-view').classList.remove('hidden');
        window.scrollTo(0, 0);
    };

    $('create-discharge-letter-btn').onclick = showDischargeLetter;
    $('header-print-letter-btn').onclick = showDischargeLetter;

    const closeLetter = () => {
        document.body.classList.remove('printing-letter');
        $('discharge-letter-view').classList.add('hidden');
        $('main-app-container').classList.remove('hidden');
        window.scrollTo(0, 0);
    };
    window.addEventListener('popstate', () => { if (letterVisible()) closeLetter(); });
    // The sections are hidden behind the letter, so it closes before the page jumps to one.
    document.querySelectorAll('.nav-pill').forEach(link => link.addEventListener('click', () => { if (letterVisible()) closeLetter(); }));
    const printLetter = () => window.print();

    $('close-letter-btn').onclick = closeLetter;
    $('close-letter-btn-bottom').onclick = closeLetter;
    $('print-letter-btn').onclick = printLetter;
    $('print-letter-btn-bottom').onclick = printLetter;

    const printRecord = () => { closeLetter(); window.print(); unsavedWork = false; };
    $('print-button').onclick = printRecord;
    $('header-print-btn').onclick = () => letterVisible() ? printLetter() : printRecord();

    // A text box prints only what fits its width, so each one prints as a plain copy that wraps.
    document.querySelectorAll('#sedation-form input[type="text"]').forEach(input => {
        const copy = document.createElement('p');
        copy.className = 'print-only print-note';
        copy.dataset.for = input.id;
        input.classList.add('no-print');
        input.after(copy);
    });

    // Long notes must not be cut off on screen, or on paper, where a plain copy of the text is printed.
    function fitTextareas() {
        document.querySelectorAll('#sedation-form textarea').forEach(t => {
            t.style.height = 'auto';
            if (t.scrollHeight) t.style.height = (t.scrollHeight + 4) + 'px';
        });
        document.querySelectorAll('.print-note').forEach(copy => { copy.textContent = val(copy.dataset.for).trim() || NOT_RECORDED; });
    }

    window.addEventListener('beforeunload', (e) => {
        if (unsavedWork && (drugs.length || observations.length || saveFailed)) e.preventDefault();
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

        if (!(age > 0)) {
            out.innerHTML = '<strong>No doses shown.</strong> Enter the age first: doses depend on it (under 16, 16 to 18, 60 and over, over 65).';
            return;
        }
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
        // UK fentanyl SmPC 4.2: obese patients are dosed on estimated lean body mass.
        // Lean body weight: Janmahasatian formula, as given in AAGBI/SOBA 2015 (Anaesthesia 70:859).
        let fentanyl = `up to ${mg(0.5)} mcg IV (0.5 mcg/kg) with other sedatives`;
        let obese = '. If BMI is over 35, tick BMI &gt;35 under Airway and enter height and sex to dose on lean weight';
        if (isChecked('airway-bmi')) {
            const h = parseFloat(val('dose-height')), sex = val('dose-sex');
            if (h >= 120 && h <= 230 && (sex === 'M' || sex === 'F')) {
                const bmi = w / ((h / 100) ** 2);
                const lbw = sex === 'M' ? 9270 * w / (6680 + 216 * bmi) : 9270 * w / (8780 + 244 * bmi);
                fentanyl = `up to ${(0.5 * lbw).toFixed(0)} mcg IV (0.5 mcg/kg of estimated lean body weight, ${lbw.toFixed(0)} kg; BMI ${bmi.toFixed(0)}) with other sedatives`;
                obese = '';
            } else {
                fentanyl = 'BMI &gt;35 ticked: enter height (120 to 230 cm) and sex in the dose guide to work out lean body weight. Do not dose on total body weight';
                obese = '';
            }
        }
        // UK midazolam 1 mg/mL SmPC 4.2: lower doses from age 60, or if debilitated or chronically ill.
        const midazolamReduced = '0.5-1 mg IV over 1-2 min; repeat 0.5-1 mg very slowly, as the peak may be delayed (usual total up to 3.5 mg)';

        const lines = elderly ? [
            line('Propofol', '10-20 mg IV, given slowly; repeat 10-20 mg'),
            line('Ketamine (dissociative)', '10-30 mg IV over 30-60 s'),
            line('Midazolam', '0.5 mg IV over 1-2 min; repeat 0.5 mg'),
            line('Ketamine (analgesia, sub-dissociative)', `${mg(0.3)} mg IV (0.3 mg/kg). RCEM gives no separate elderly dose: consider less`),
            line('Fentanyl', `${fentanyl}. RCEM gives no separate elderly dose and warns of a deeper or longer effect: consider less${obese}`)
        ] : [
            line('Propofol', `${mg(0.5)}-${mg(1)} mg IV (0.5-1 mg/kg); repeat ${mg(0.5)} mg (0.5 mg/kg) every 3-5 min`),
            line('Ketamine (dissociative)', `${mg(1)} mg IV over 30-60 s (1 mg/kg); repeat ${mg(0.25)}-${mg(0.5)} mg (0.25-0.5 mg/kg) every 5-10 min`),
            line('Midazolam', age >= 60 ? `${midazolamReduced}. Reduced from age 60` : `1-2 mg IV over 1-2 min (max single dose 2.5 mg); repeat after 2-5 min. If 60 or over, debilitated or chronically ill: ${midazolamReduced}`),
            line('Ketamine (analgesia, sub-dissociative)', `${mg(0.3)} mg IV (0.3 mg/kg)`),
            line('Fentanyl', `${fentanyl}; may repeat every 2 min${obese}`)
        ];

        const who = elderly
            ? `Elderly / frail starting doses${isChecked('frail-elderly') ? '' : ' (age over 65)'}`
            : `Adult starting doses, ${w} kg`;
        const under19 = age < 19
            ? '<p class="mb-2"><strong>Age 16 to 18:</strong> NICE CG112 (sedation in under 19s) applies; follow your local pathway. Get specialist advice first if ASA III or above, or any airway or breathing concern. Propofol, or an opioid with ketamine, needs someone trained in delivering anaesthetic agents.</p>'
            : '';
        out.innerHTML = `<p class="mb-2"><strong>${who}</strong></p>${under19}${lines.join('')}
            <hr class="my-2 border-blue-200">
            <ul class="list-disc ml-4 space-y-1 text-xs text-slate-700">
                <li>Titrate to effect and wait for the peak before repeating. Give less if opioids have been given or drugs are combined.</li>
                <li>Midazolam: use the 1 mg/mL strength only. Picking a high strength by mistake is a Never Event. Contraindicated in severe respiratory failure or acute respiratory depression.</li>
                <li>Ketamine: contraindicated in known or suspected schizophrenia. UK licence also contraindicates it in severe coronary or myocardial disease, stroke, cerebral trauma, eclampsia or pre-eclampsia, or if a rise in blood pressure would be a serious hazard. Caution in other cardiovascular disease, active lung disease, raised intracranial pressure risk, globe injury and glaucoma.</li>
                <li>Propofol: contains soya and egg lecithin. UK licence: do not use if hypersensitive to peanut or soya. Can cause hypotension and apnoea.</li>
            </ul>`;
    }

    $('calculate-doses-button').onclick = () => {
        if (!parseFloat(val('weight'))) return alert("Enter weight first");
        showDoses();
        saveState();
    };
    // Doses on screen always match the weight, age and frailty entered.
    ['weight', 'age', 'frail-elderly', 'airway-bmi', 'dose-height', 'dose-sex'].forEach(id => $(id).addEventListener('input', () => {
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
        timerFirstStarted ??= timerStartTime;
        runTimer();
        saveState();
    }

    // The reminder stays until the 5 minute mark is charted or dismissed, also after a refresh.
    const fiveMinuteMark = () => Math.floor(secondsElapsed / 300);
    const showObsDue = () => $('obs-toast').classList.toggle('hidden', !(sedationInterval && fiveMinuteMark() > obsMarkDone));
    const obsDone = () => { obsMarkDone = fiveMinuteMark(); showObsDue(); };

    function runTimer() {
        sedationInterval = setInterval(() => {
            const newSecondsElapsed = Math.floor((Date.now() - timerStartTime) / 1000);
            if (newSecondsElapsed > secondsElapsed) {
                secondsElapsed = newSecondsElapsed;
                showTimer();
                showObsDue();
            }
        }, 500);
        showTimer();
        showObsDue();
    }

    function stopTimer() {
        clearInterval(sedationInterval);
        sedationInterval = null;
        showTimer();
        showObsDue();
        saveState();
    }
    
    $('dismiss-toast-button').onclick = () => { obsDone(); saveState(); };

    function showEventTimes() {
        Object.entries(eventTimes).forEach(([key, at]) => { $(`${key}-output`).textContent = at ? stamp(at) : ''; });
        $('print-times').textContent = `Record date: ${longDate(recordStart)}   |   Procedure start: ${stamp(eventTimes['procedure-start'])}   |   Procedure end: ${stamp(eventTimes['procedure-end'])}   |   Awake: ${stamp(eventTimes['patient-awake'])}`;
    }

    Object.keys(eventTimes).forEach(key => {
        $(`${key}-button`).onclick = () => {
            const at = thisMinute();
            if (eventTimes[key] && !confirm(`${stamp(eventTimes[key])} is already recorded. Change it to ${stamp(at)}?`)) return;
            eventTimes[key] = at;
            if (key === 'procedure-end') letterEnd = '';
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

    function field(row, key, label, className, type = 'text', changed = () => {}) {
        const input = document.createElement('input');
        input.type = type;
        input.value = row[key] || '';
        input.className = className;
        input.setAttribute('aria-label', label);
        if (type === 'text' && key !== 'bp' && key !== 'by') input.inputMode = 'decimal';
        input.addEventListener('input', () => { row[key] = input.value; changed(); saveState(); });
        return input;
    }

    // Time box with its date underneath when that is not the date of the record.
    function timeField(row, label, changed = () => {}) {
        const box = document.createElement('div');
        const day = document.createElement('span');
        day.className = 'block text-xs';
        day.textContent = otherDay(row.at);
        box.append(field(row, 'time', label, 'time-input', 'time', () => {
            row.at = fullTime(row.time, row.made);
            day.textContent = otherDay(row.at);
            changed();
        }), day);
        return box;
    }

    // Who gave the dose: starts as the sedationist and can be corrected. Prints as text that wraps.
    function givenByField(d) {
        const box = document.createElement('div');
        const copy = document.createElement('span');
        copy.className = 'print-only';
        const show = () => { copy.textContent = String(d.by ?? '').trim() || NOT_RECORDED; };
        show();
        box.append(field(d, 'by', `${d.name} given by`, 'by-input no-print', 'text', show), copy);
        return box;
    }

    // The 2 hour wait was judged against the reversal doses recorded then, so any change unticks it.
    const REVERSAL = /naloxone|flumazenil/i;
    function reversalChanged(d) {
        if (!REVERSAL.test(d.name) || !isChecked('dc-reversal-time')) return;
        $('dc-reversal-time').checked = false;
        $('reversal-note').classList.remove('hidden');
    }
    $('dc-reversal-time').addEventListener('change', () => $('reversal-note').classList.add('hidden'));

    // T+ minutes for an observation. "zero" is T+0; rows added before the timer use its first start.
    function obsLabel(o) {
        const zero = o.zero ?? (timerFirstStarted && Math.floor(timerFirstStarted / MINUTE) * MINUTE);
        if (!o.at) return o.label;
        const minutes = zero ? Math.round((o.at - zero) / MINUTE) : -1;
        return minutes < 0 || (minutes === 0 && !o.zero) ? 'Pre' : `T+${minutes}m`;
    }

    function removeButton(list, row, what, redraw) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'row-remove no-print text-red-700 font-bold hover:bg-red-50 rounded px-2';
        btn.textContent = 'x';
        const text = () => `Remove ${typeof what === 'function' ? what() : what}`;
        btn.setAttribute('aria-label', text());
        btn.onclick = () => {
            if (!confirm(`${text()}?`)) return;
            list.splice(list.indexOf(row), 1);
            redraw();
            saveState();
        };
        return btn;
    }

    function renderDrugs() {
        $('drug-table-body').replaceChildren(...drugs.map(d => {
            const tr = document.createElement('tr');
            cell(tr, timeField(d, `Time ${d.name} given`, () => reversalChanged(d)), 'p-2');
            cell(tr, d.name, 'p-2 font-bold text-slate-700');
            cell(tr, `${d.dose} ${d.unit}`, 'p-2 font-bold whitespace-nowrap');
            cell(tr, givenByField(d), 'p-2 text-xs');
            cell(tr, removeButton(drugs, d, `${d.name} ${d.dose} ${d.unit}`, () => { reversalChanged(d); renderDrugs(); }), 'p-2 text-center');
            return tr;
        }));
    }

    function renderObservations() {
        $('monitoring-log-body').replaceChildren(...observations.map(o => {
            const tr = document.createElement('tr');
            const label = document.createElement('span');
            label.className = 'block text-xs font-bold text-slate-600';
            label.textContent = o.label;
            cell(tr, label, 'p-1').append(timeField(o, `Time of ${o.label} observations`, () => {
                const old = o.label;
                o.label = label.textContent = obsLabel(o);
                tr.querySelectorAll('[aria-label]').forEach(el => el.setAttribute('aria-label', el.getAttribute('aria-label').replace(old, o.label)));
            }));
            [['hr', 'Heart rate'], ['bp', 'Blood pressure'], ['spo2', 'Oxygen saturation'], ['rr', 'Respiratory rate'], ['etco2', 'End-tidal carbon dioxide']]
                .forEach(([key, name]) => cell(tr, field(o, key, `${name}, ${o.label}`, 'obs-input text-center font-bold border-slate-300 rounded'), 'p-1'));
            const score = $('obs-score-template').content.querySelector('select').cloneNode(true);
            score.value = o.score || '';
            score.setAttribute('aria-label', `Sedation score, ${o.label}`);
            score.addEventListener('change', () => { o.score = score.value; saveState(); });
            cell(tr, score, 'p-1 border border-slate-300 rounded');
            cell(tr, removeButton(observations, o, () => `${o.label} observations`, renderObservations), 'p-1 text-center');
            return tr;
        }));
    }

    $('add-obs-button').onclick = addObsRow;

    // T+ counts real minutes since the timer was FIRST started, so it stays right after the timer is stopped or restarted.
    function addObsRow() {
        const minutes = timerFirstStarted ? Math.max(0, Math.floor((Date.now() - timerFirstStarted) / MINUTE)) : null;
        const at = thisMinute();
        observations.push({ label: minutes === null ? 'Pre' : `T+${minutes}m`, zero: minutes === null ? null : at - minutes * MINUTE, time: clock(at), at, made: at, hr: '', bp: '', spo2: '', rr: '', etco2: '', score: '' });
        obsDone();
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
        const at = thisMinute();
        const drug = { time: clock(at), at, made: at, name, dose: given.dose, unit: given.unit, by: val('sedationist') };
        drugs.push(drug);
        reversalChanged(drug);
        renderDrugs();
        saveState();
    };

    // --- Modal Logic ---
    const modal = $('custom-modal-backdrop');
    const modalContent = $('custom-modal');
    let modalResolve = null;
    let modalNumeric = false;
    let modalOpener = null;

    // While the box is open nothing behind it can be reached, by pointer or by keyboard.
    const setBackgroundInert = (inert) => [...document.body.children].forEach(el => { if (el !== modal && el.tagName !== 'SCRIPT') el.inert = inert; });

    function openModal(label, { numeric = false, unit = null } = {}) {
        return new Promise(resolve => {
            const input = $('custom-modal-input');
            modalOpener = document.activeElement;
            setBackgroundInert(true);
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
        const fixed = Object.hasOwn(FIXED_UNITS, name) ? FIXED_UNITS[name] : null;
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
            setBackgroundInert(false);
            modalOpener?.focus();
            resolve(answer);
        }, 200);
    };

    $('custom-modal-ok').onclick = () => {
        const answer = $('custom-modal-input').value.trim();
        // Totals are kept to 3 decimal places, so a dose finer than that cannot be recorded.
        const validDose = /^(\d+\.?\d{0,3}|\.\d{1,3})$/.test(answer) && Number(answer) > 0 && Number.isFinite(Number(answer));
        if (modalNumeric && !validDose) {
            $('custom-modal-error').classList.remove('hidden');
            $('custom-modal-input').focus();
            return;
        }
        closeModal(answer);
    };
    $('custom-modal-cancel').onclick = () => closeModal(null);
    modal.addEventListener('keydown', (e) => {
        if(e.key === 'Tab') {
            const stops = [...modal.querySelectorAll('input, select, button')].filter(el => el.offsetParent);
            const edge = e.shiftKey ? stops[0] : stops[stops.length - 1];
            if (document.activeElement === edge) { e.preventDefault(); (e.shiftKey ? stops[stops.length - 1] : stops[0]).focus(); }
        }
        if(e.key === 'Escape') closeModal(null);
        if(e.key === 'Enter' && e.target.tagName !== 'BUTTON') { e.preventDefault(); $('custom-modal-ok').click(); }
    });

    const form = $('sedation-form');
    form.addEventListener('submit', (e) => e.preventDefault());
    form.addEventListener('input', () => { fitTextareas(); saveState(); });
    form.addEventListener('change', saveState);
    
    // Scrolling the page must not change a number: browsers step a number box that has the focus.
    form.addEventListener('wheel', (e) => { if (e.target.type === 'number') e.target.blur(); }, { passive: true });

    // Enter in a text box must never press a button elsewhere in the form.
    form.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.preventDefault();
    });

    // Tap the airway pictures to enlarge them.
    document.querySelectorAll('.zoom-button').forEach(btn => {
        btn.onclick = () => btn.setAttribute('aria-expanded', String(btn.classList.toggle('zoomed')));
    });

    // The log panel sits just below the header, whose height changes with the "not saved" warning.
    const header = document.querySelector('header');
    new ResizeObserver(() => document.documentElement.style.setProperty('--header-height', header.offsetHeight + 'px')).observe(header);

    showSaved(storageWorks);
    if (!storageWorks) $('storage-note').textContent = 'This page cannot save here: do not refresh or close it until you have copied or printed the record.';

    if ($('epr-log-output')) {
        loadState();
        // Paste as plain text, so that nothing hidden in copied text reaches the record or the EPR.
        $('epr-log-output').addEventListener('paste', (e) => {
            e.preventDefault();
            document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
        });
        const copyLabel = $('copy-log-button').innerText;
        let copyTimer;
        $('copy-log-button').onclick = async () => {
            try {
                const el = $('epr-log-output');
                const htmlBlob = new Blob([el.innerHTML], { type: 'text/html' });
                const textBlob = new Blob([el.innerText], { type: 'text/plain' });
                await navigator.clipboard.write([new ClipboardItem({ 'text/html': htmlBlob, 'text/plain': textBlob })]);
                unsavedWork = false;
                const btn = $('copy-log-button');
                btn.innerText = '✅ Copied!';
                btn.classList.add('bg-green-600', 'hover:bg-green-700');
                btn.classList.remove('bg-blue-600', 'hover:bg-blue-700');
                clearTimeout(copyTimer);
                copyTimer = setTimeout(() => {
                    btn.innerText = copyLabel;
                    btn.classList.add('bg-blue-600', 'hover:bg-blue-700');
                    btn.classList.remove('bg-green-600', 'hover:bg-green-700');
                }, 2000);
            } catch (err) { alert("Copy failed. Please manually select and copy."); }
        };
    }
});
