document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements - Setup
    const dropZone = document.getElementById('drop-zone');
    const audioInput = document.getElementById('audio-input');
    const fileDisplay = document.getElementById('file-display');
    const fileNameSpan = document.getElementById('file-name');
    const removeFileBtn = document.getElementById('remove-file');
    const audioPlayer = document.getElementById('audio-player');
    const analyzeBtn = document.getElementById('analyze-btn');
    const symptomCheckboxes = document.querySelectorAll('.symptom-checkbox');
    const bodyAreaRadios = document.querySelectorAll('input[name="body_area"]');
    const loadingIndicator = document.getElementById('loading-indicator');
    const errorMessage = document.getElementById('error-message');
    
    // Result Dashboard Elements
    const resultDashboard = document.getElementById('result-dashboard');
    const resFilename = document.getElementById('res-filename');
    const resBodyArea = document.getElementById('res-body-area');
    const resAudioQuality = document.getElementById('res-audio-quality');
    const resRiskBadge = document.getElementById('res-risk-badge');
    const resPrediction = document.getElementById('res-prediction');
    const resRiskScore = document.getElementById('res-risk-score');
    const riskProgressFill = document.getElementById('risk-progress-fill');
    const resConfidence = document.getElementById('res-confidence');
    const resGuidance = document.getElementById('res-guidance');
    const resTips = document.getElementById('res-tips');
    const resGuidanceBox = document.getElementById('res-guidance-box');
    const resSymptomsContainer = document.getElementById('res-symptoms-container');
    const resSymptomsElement = document.getElementById('res-symptoms');
    
    // Explainable sections
    const expAudio = document.getElementById('explain-audio');
    const expSymptoms = document.getElementById('explain-symptoms');
    const expQuality = document.getElementById('explain-quality');

    // Printing elements
    const downloadReportBtn = document.getElementById('download-report-btn');
    
    // History
    const historyContainer = document.getElementById('history-container');
    const filterBtns = document.querySelectorAll('.filter-btn');
    let masterHistoryData = [];
    let currentFilter = 'All';

    let selectedFile = null;

    // init procedures
    loadHistory();
    initChatBot();

    // -- File Drag & Drop Logic --
    dropZone.addEventListener('click', () => audioInput.click());
    
    ['dragenter', 'dragover'].forEach(eventName => {
        dropZone.addEventListener(eventName, e => { e.preventDefault(); dropZone.classList.add('dragover'); }, false);
    });
    ['dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, e => { e.preventDefault(); dropZone.classList.remove('dragover'); }, false);
    });
    
    dropZone.addEventListener('drop', (e) => {
        if (e.dataTransfer.files.length > 0) handleFile(e.dataTransfer.files[0]);
    });
    audioInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) handleFile(e.target.files[0]);
    });

    removeFileBtn.addEventListener('click', () => {
        selectedFile = null; audioInput.value = ''; fileDisplay.style.display = 'none';
        dropZone.style.display = 'block'; analyzeBtn.disabled = true;
        audioPlayer.pause(); audioPlayer.src = '';
    });

    function handleFile(file) {
        selectedFile = file; fileNameSpan.textContent = file.name;
        audioPlayer.src = URL.createObjectURL(file);
        dropZone.style.display = 'none'; fileDisplay.style.display = 'block';
        analyzeBtn.disabled = false;
        resultDashboard.classList.add('hidden'); errorMessage.classList.add('hidden');
    }

    function showError(msg) {
        errorMessage.querySelector('span').textContent = msg;
        errorMessage.classList.remove('hidden');
        setTimeout(() => errorMessage.classList.add('hidden'), 5000);
    }

    // -- Analyze Trigger --
    analyzeBtn.addEventListener('click', async () => {
        if (!selectedFile) return;

        // Gather checked symptoms & body area
        const selectedSymptoms = Array.from(symptomCheckboxes).filter(cb => cb.checked).map(cb => cb.value);
        let selectedArea = "Unknown";
        bodyAreaRadios.forEach(rb => { if (rb.checked) selectedArea = rb.value; });

        const formData = new FormData();
        formData.append('audio', selectedFile);
        formData.append('symptoms', selectedSymptoms.join(','));
        formData.append('body_area', selectedArea);

        // UI State
        analyzeBtn.classList.add('hidden'); loadingIndicator.classList.remove('hidden');
        errorMessage.classList.add('hidden'); resultDashboard.classList.remove('hidden');
        resultDashboard.classList.add('hidden'); // Reset animation

        try {
            const response = await fetch('/analyze', { method: 'POST', body: formData });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Failed to process audio.');

            window.latestResult = data;
            window.latestResult.symptoms = selectedSymptoms;

            displayResult(data, selectedFile.name, selectedArea, selectedSymptoms);
            loadHistory(); // refresh data

            setTimeout(() => {
                const y = resultDashboard.getBoundingClientRect().top + window.scrollY - 100;
                window.scrollTo({ top: y, behavior: 'smooth' });
            }, 100);

        } catch (error) {
            showError(error.message);
        } finally {
            analyzeBtn.classList.remove('hidden'); loadingIndicator.classList.add('hidden');
        }
    });

    // Populate Report and trigger print
    downloadReportBtn.addEventListener('click', () => {
        window.print();
    });

    function updatePrintData(data, filename, body_area, symptoms) {
        document.getElementById('print-date').textContent = new Date().toLocaleString();
        document.getElementById('print-filename').textContent = filename;
        document.getElementById('print-area').textContent = body_area;
        document.getElementById('print-symptoms').textContent = symptoms.length > 0 ? symptoms.join(', ') : 'None Reported';
        document.getElementById('print-prediction').textContent = data.prediction;
        document.getElementById('print-confidence').textContent = data.confidence;
        document.getElementById('print-risk').textContent = data.risk_score;
        document.getElementById('print-priority').textContent = data.priority_level;
        document.getElementById('print-guidance').textContent = data.guidance;
        document.getElementById('print-tips').textContent = data.preventive_tips;
    }

    function displayResult(data, filename, body_area, symptoms) {
        // Prepare hidden print data first
        updatePrintData(data, filename, body_area, symptoms);

        resFilename.textContent = filename;
        resBodyArea.textContent = body_area;
        
        // Audio Quality rendering
        resAudioQuality.textContent = data.audio_quality;
        resAudioQuality.className = 'meta-value';
        if(data.audio_quality === 'Good') resAudioQuality.classList.add('status-good');
        else if(data.audio_quality === 'Moderate') resAudioQuality.classList.add('status-moderate');
        else resAudioQuality.classList.add('status-poor');

        resPrediction.textContent = data.prediction;
        resGuidance.textContent = data.guidance;
        resTips.textContent = data.preventive_tips;
        resConfidence.textContent = data.confidence;
        resRiskScore.textContent = data.risk_score;
        
        // Progress bar logic 
        let riskPercent = Math.min((data.risk_score / 95) * 100, 100);
        riskProgressFill.style.width = `0%`;
        setTimeout(() => {
            riskProgressFill.style.width = `${riskPercent}%`;
        }, 100);

        // Explanation AI mapping
        expAudio.textContent = data.understanding.audio;
        expSymptoms.textContent = data.understanding.symptoms;
        expQuality.textContent = data.understanding.quality;

        // Colors mapping based on Priority
        let colorTheme = 'var(--text-main)';
        let badgeClass = 'risk-badge';
        let bgStyle = 'rgba(37,99,235,0.05)';
        let borderStyle = 'rgba(37,99,235,0.1)';

        if (data.priority_level === 'Low') {
            colorTheme = 'var(--success)'; badgeClass += ' risk-Low';
            bgStyle = 'var(--success-bg)'; borderStyle = 'var(--success)';
            riskProgressFill.style.background = '#10b981';
        } else if (data.priority_level === 'Moderate') {
            colorTheme = 'var(--warning)'; badgeClass += ' risk-Moderate';
            bgStyle = 'var(--warning-bg)'; borderStyle = 'var(--warning)';
            riskProgressFill.style.background = '#f59e0b';
        } else if (data.priority_level === 'High') {
            colorTheme = 'var(--orange)'; badgeClass += ' risk-High';
            bgStyle = 'var(--orange-bg)'; borderStyle = 'var(--orange)';
            riskProgressFill.style.background = '#f97316';
        } else if (data.priority_level === 'Critical') {
            colorTheme = 'var(--danger)'; badgeClass += ' risk-Critical';
            bgStyle = 'var(--danger-bg)'; borderStyle = 'var(--danger)';
            riskProgressFill.style.background = '#ef4444';
        }

        resPrediction.style.color = colorTheme;
        resRiskScore.style.color = colorTheme;
        resRiskBadge.className = badgeClass;
        resRiskBadge.innerHTML = data.priority_level + ' Priority';

        resGuidanceBox.style.background = bgStyle;
        resGuidanceBox.style.borderColor = borderStyle;
        resGuidanceBox.querySelector('.guidance-icon').style.color = colorTheme;

        if (symptoms.length > 0) {
            resSymptomsElement.textContent = symptoms.join(', ');
            resSymptomsContainer.classList.remove('hidden');
        } else {
            resSymptomsContainer.classList.add('hidden');
        }

        resultDashboard.classList.remove('hidden');
    }

    // -- Mini Chat Assistant --
    function initChatBot() {
        const chatInput = document.getElementById('chat-input');
        const chatSendBtn = document.getElementById('chat-send-btn');
        const chatMessages = document.getElementById('chat-messages');

        if (!chatInput || !chatSendBtn || !chatMessages) return;

        function getBotReply(userInput) {
            const input = userInput.toLowerCase();
            const data = window.latestResult;

            if (!data) {
                return "Please analyze an audio file first so I can assist you.";
            }

            if (input.includes("why")) {
                let sympText = data.symptoms && data.symptoms.length > 0 ? data.symptoms.join(", ") : "no reported symptoms";
                return `This result is based on ${data.prediction}, symptoms (${sympText}), and audio quality (${data.audio_quality}).`;
            }

            if (input.includes("risk")) {
                return `Your risk level is ${data.priority_level} with a score of ${data.risk_score}%.`;
            }

            if (input.includes("what should i do") || input.includes("next")) {
                return data.guidance;
            }

            if (input.includes("doctor")) {
                if (data.priority_level === "Critical") {
                    return "⚠️ This is a critical case. Seek immediate medical attention.";
                }
                return "Consult a doctor if symptoms persist.";
            }

            if (input.includes("symptoms")) {
                if (data.symptoms && data.symptoms.length > 0) {
                    return `You selected: ${data.symptoms.join(", ")}.`;
                }
                return "You didn't select any symptoms.";
            }

            return "Ask me about your result, risk level, or what to do next.";
        }

        function handleSend() {
            const text = chatInput.value.trim();
            if (!text) return;
            
            const userMsg = document.createElement('div');
            userMsg.className = 'chat-message user-message';
            userMsg.textContent = text;
            chatMessages.appendChild(userMsg);
            
            chatInput.value = '';
            chatMessages.scrollTop = chatMessages.scrollHeight;

            setTimeout(() => {
                const reply = getBotReply(text);
                const botMsg = document.createElement('div');
                botMsg.className = 'chat-message bot-message';
                botMsg.textContent = reply;
                chatMessages.appendChild(botMsg);
                chatMessages.scrollTop = chatMessages.scrollHeight;
            }, 400);
        }

        chatSendBtn.addEventListener('click', handleSend);
        chatInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') handleSend();
        });
    }

    // -- History Loading & Filtering --
    async function loadHistory() {
        try {
            const response = await fetch('/history');
            if(!response.ok) return;

            const data = await response.json();
            masterHistoryData = data.history || [];
            renderHistoryRows();
        } catch (err) {
            console.error("Failed to load history", err);
        }
    }

    filterBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            filterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentFilter = btn.getAttribute('data-filter');
            renderHistoryRows();
        });
    });

    function renderHistoryRows() {
        historyContainer.innerHTML = '';
        const filteredData = currentFilter === 'All' 
            ? masterHistoryData 
            : masterHistoryData.filter(d => d.priority_level === currentFilter);

        if (filteredData.length === 0) {
            historyContainer.innerHTML = `
                <div class="empty-state">
                    <i class="fa-solid fa-inbox"></i>
                    <p>No screening records present for this filter.</p>
                </div>`;
            return;
        }

        filteredData.forEach(record => {
            let pClass = ''; let pIcon = ''; let sympText = '';
            
            if (record.priority_level === 'Low') { pClass = 'risk-Low'; pIcon = '<i class="fa-solid fa-circle-check"></i>'; }
            else if (record.priority_level === 'Moderate') { pClass = 'risk-Moderate'; pIcon = '<i class="fa-solid fa-circle-minus"></i>'; }
            else if (record.priority_level === 'High') { pClass = 'risk-High'; pIcon = '<i class="fa-solid fa-circle-exclamation"></i>'; }
            else { pClass = 'risk-Critical'; pIcon = '<i class="fa-solid fa-triangle-exclamation"></i>'; }

            if(record.symptoms && record.symptoms.length > 0) {
                sympText = `<span style="font-size: 0.8rem; color: var(--text-muted); display:block; margin-top:3px;"><i class="fa-solid fa-notes-medical" style="color:var(--text-muted); margin-top:0;"></i> ${record.symptoms.join(', ')}</span>`;
            }

            const card = document.createElement('div');
            card.className = 'history-row-card';
            card.dataset.id = record.id;
            card.innerHTML = `
                <div class="hist-meta">
                    <span class="hist-filename"><i class="fa-solid fa-file-waveform text-primary"></i> ${record.filename} <span style="font-weight:400; font-size:0.9rem; color:var(--text-muted);">(${record.body_area})</span></span>
                    <span class="hist-date"><i class="fa-regular fa-clock"></i> ${record.timestamp} | Risk Score: ${record.risk_score}</span>
                    ${sympText}
                </div>
                <div class="hist-results">
                    <span class="hist-prediction">${record.prediction}</span>
                    <span class="risk-badge ${pClass}">${pIcon} ${record.priority_level}</span>
                    <button class="delete-record-btn" title="Delete this record" data-id="${record.id}">
                        <i class="fa-solid fa-trash-can"></i>
                    </button>
                </div>
            `;

            // Delete button handler — removes only this record
            card.querySelector('.delete-record-btn').addEventListener('click', async (e) => {
                e.stopPropagation();
                const id = e.currentTarget.dataset.id;
                try {
                    const res = await fetch(`/history/${id}`, { method: 'DELETE' });
                    if (res.ok) {
                        // Animate out then remove from master data + re-render
                        card.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
                        card.style.opacity = '0';
                        card.style.transform = 'translateX(20px)';
                        setTimeout(() => {
                            masterHistoryData = masterHistoryData.filter(r => String(r.id) !== String(id));
                            renderHistoryRows();
                        }, 320);
                    } else {
                        console.error('Failed to delete record:', id);
                    }
                } catch (err) {
                    console.error('Delete request failed:', err);
                }
            });

            historyContainer.appendChild(card);
        });
    }
});
