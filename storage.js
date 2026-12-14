/* ============================================================================
   DRAFT ROOM — LOCALSTORAGE PERSISTENCE, SAVED DRAFTS & EXPORT ENGINE
   ============================================================================ */

const STORAGE_KEYS = {
    Lyrics: 'draftroom_lyrics_content',
    'A/V': 'draftroom_av_content',
    Screenplay: 'draftroom_screenplay_content',
    Random: 'draftroom_random_content',
    Code: 'draftroom_code_content',
    Theme: 'draftroom_theme_config',
    Font: 'draftroom_font_config',
    DraftsIndex: 'draftroom_internal_manifest'
};

function triggerAutosave() {
    clearTimeout(autosaveTimeout);
    autosaveTimeout = setTimeout(() => {
        saveContent(currentMode);
        if (activeDraftId) {
            saveActiveDraftSilently();
        }
    }, 300); 
}

function saveContent(mode) {
    if (mode === 'A/V') {
        const rowsData = [];
        document.querySelectorAll('#avRowsWrapper .av-row').forEach(row => {
            const cells = row.querySelectorAll('.av-cell');
            rowsData.push({
                visual: stripSpellcheckMarkup(cells[0].innerHTML),
                audio: stripSpellcheckMarkup(cells[1].innerHTML)
            });
        });
        localStorage.setItem(STORAGE_KEYS['A/V'], JSON.stringify(rowsData));
    } else {
        localStorage.setItem(STORAGE_KEYS[mode], stripSpellcheckMarkup(editor.innerHTML));
    }
}

function loadContent(mode) {
    const storedData = localStorage.getItem(STORAGE_KEYS[mode]);
    
    if (mode === 'A/V') {
        avRowsWrapper.innerHTML = '';
        if (storedData) {
            const parsedRows = JSON.parse(storedData);
            if (parsedRows.length > 0) {
                parsedRows.forEach(rowData => {
                    const row = document.createElement('div');
                    row.className = 'av-row';
                    row.innerHTML = `
                        <div class="av-cell" contenteditable="true" spellcheck="false">${rowData.visual}</div>
                        <div class="av-cell" contenteditable="true" spellcheck="false">${rowData.audio}</div>
                    `;
                    avRowsWrapper.appendChild(row);
                    const cells = row.querySelectorAll('.av-cell');
                    runNativeSpellcheck(cells[0]);
                    runNativeSpellcheck(cells[1]);
                });
                return;
            }
        }
        addAVRow();
    } else {
        editor.innerHTML = storedData || (mode === 'Screenplay' ? '<div>INT. SCENE HEADLINE - DAY</div><div></div>' : '<div></div>');
        if (mode === 'Lyrics') updateLyricsTelemetry();
        runNativeSpellcheck(editor);
    }
    syncPaginationMetrics();
}

function promptSaveDraft() {
    let manifest = JSON.parse(localStorage.getItem(STORAGE_KEYS.DraftsIndex) || '[]');
    let existingName = "";
    
    if (activeDraftId) {
        const activeRecord = manifest.find(d => d.id === activeDraftId);
        if (activeRecord) existingName = activeRecord.title;
    }

    const titleInput = prompt("Enter a title for this file layout script:", existingName || "Untitled Composition");
    if (titleInput === null || titleInput.trim() === "") return;

    let currentPayload = "";
    if (currentMode === 'A/V') {
        const rowsData = [];
        document.querySelectorAll('#avRowsWrapper .av-row').forEach(row => {
            const cells = row.querySelectorAll('.av-cell');
            rowsData.push({
                visual: stripSpellcheckMarkup(cells[0].innerHTML),
                audio: stripSpellcheckMarkup(cells[1].innerHTML)
            });
        });
        currentPayload = JSON.stringify(rowsData);
    } else {
        currentPayload = stripSpellcheckMarkup(editor.innerHTML);
    }

    if (activeDraftId) {
        manifest = manifest.map(d => {
            if (d.id === activeDraftId) {
                d.title = titleInput.trim();
                d.timestamp = new Date().toLocaleString();
                d.payload = currentPayload;
                d.intentionalWords = { ...draftIntentionalWords };
            }
            return d;
        });
    } else {
        const uniqueId = 'draft_' + Date.now();
        manifest.push({
            id: uniqueId,
            title: titleInput.trim(),
            mode: currentMode,
            timestamp: new Date().toLocaleString(),
            payload: currentPayload,
            intentionalWords: { ...draftIntentionalWords }
        });
        activeDraftId = uniqueId;
    }

    localStorage.setItem(STORAGE_KEYS.DraftsIndex, JSON.stringify(manifest));
    renderDraftsList();
}

function saveActiveDraftSilently() {
    let manifest = JSON.parse(localStorage.getItem(STORAGE_KEYS.DraftsIndex) || '[]');
    let currentPayload = "";
    
    if (currentMode === 'A/V') {
        const rowsData = [];
        document.querySelectorAll('#avRowsWrapper .av-row').forEach(row => {
            const cells = row.querySelectorAll('.av-cell');
            rowsData.push({
                visual: stripSpellcheckMarkup(cells[0].innerHTML),
                audio: stripSpellcheckMarkup(cells[1].innerHTML)
            });
        });
        currentPayload = JSON.stringify(rowsData);
    } else {
        currentPayload = stripSpellcheckMarkup(editor.innerHTML);
    }

    manifest = manifest.map(d => {
        if (d.id === activeDraftId) {
            d.payload = currentPayload;
            d.timestamp = new Date().toLocaleString();
            d.intentionalWords = { ...draftIntentionalWords };
        }
        return d;
    });
    localStorage.setItem(STORAGE_KEYS.DraftsIndex, JSON.stringify(manifest));
}

function renderDraftsList() {
    const manifest = JSON.parse(localStorage.getItem(STORAGE_KEYS.DraftsIndex) || '[]');
    draftsListContainer.innerHTML = "";

    if (manifest.length === 0) {
        draftsListContainer.innerHTML = `<div style="text-align:center; color:#71717a; margin-top:20px; font-size:0.85rem;">No internal files saved yet.</div>`;
        return;
    }

    manifest.reverse().forEach(draft => {
        const draftItem = document.createElement('div');
        draftItem.className = 'draft-item';
        if (activeDraftId === draft.id) draftItem.style.borderColor = 'var(--accent-color)';
        
        draftItem.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center;">
                <span class="draft-item-title">${draft.title}</span>
                <button class="draft-delete-btn" onclick="deleteDraft(event, '${draft.id}')">✕</button>
            </div>
            <div class="draft-item-meta">
                <span style="color: var(--accent-color); font-weight:500;">${draft.mode}</span>
                <span>${draft.timestamp.split(',')[0]}</span>
            </div>
        `;
        draftItem.addEventListener('click', () => loadDraftWorkspace(draft.id));
        draftsListContainer.appendChild(draftItem);
    });
}

function loadDraftWorkspace(id) {
    const manifest = JSON.parse(localStorage.getItem(STORAGE_KEYS.DraftsIndex) || '[]');
    const targetedRecord = manifest.find(d => d.id === id);
    if (!targetedRecord) return;

    activeDraftId = targetedRecord.id;
    currentMode = targetedRecord.mode;
    draftIntentionalWords = targetedRecord.intentionalWords ? { ...targetedRecord.intentionalWords } : {};

    editor.className = 'editor-paper';
    editor.style.display = 'block';
    editor.style.minHeight = '1056px';
    avContainer.style.display = 'none';

    const storedTheme = JSON.parse(localStorage.getItem(STORAGE_KEYS.Theme) || '{}');
    document.documentElement.style.setProperty('--bg-color', storedTheme.bg || '#121214');
    document.documentElement.style.setProperty('--text-color', storedTheme.text || '#e2e8f0');

    if (currentMode === 'Lyrics') {
        editor.classList.add('mode-lyrics');
        editor.innerHTML = targetedRecord.payload;
        updateLyricsTelemetry();
        runNativeSpellcheck(editor);
    } else if (currentMode === 'A/V') {
        editor.style.display = 'none';
        avContainer.style.display = 'flex';
        avRowsWrapper.innerHTML = '';
        const parsedRows = JSON.parse(targetedRecord.payload);
        parsedRows.forEach(rowData => {
            const row = document.createElement('div');
            row.className = 'av-row';
            row.innerHTML = `
                <div class="av-cell" contenteditable="true" spellcheck="false">${rowData.visual}</div>
                <div class="av-cell" contenteditable="true" spellcheck="false">${rowData.audio}</div>
            `;
            avRowsWrapper.appendChild(row);
            const cells = row.querySelectorAll('.av-cell');
            runNativeSpellcheck(cells[0]);
            runNativeSpellcheck(cells[1]);
        });
    } else if (currentMode === 'Screenplay') {
        editor.classList.add('mode-screenplay');
        editor.innerHTML = targetedRecord.payload;
        runNativeSpellcheck(editor);
    } else if (currentMode === 'Random') {
        editor.classList.add('mode-random');
        editor.innerHTML = targetedRecord.payload;
        runNativeSpellcheck(editor);
    } else if (currentMode === 'Code') {
        editor.classList.add('mode-code');
        editor.innerHTML = targetedRecord.payload;
        processSyntaxHighlighting();
    }
    
    toggleDraftsPanel();
    updateHeaderModeIndicator();
    syncPaginationMetrics();
    saveContent(currentMode);
}

function deleteDraft(event, id) {
    event.stopPropagation();
    if (!confirm("Confirm complete deletion of this saved script?")) return;
    
    let manifest = JSON.parse(localStorage.getItem(STORAGE_KEYS.DraftsIndex) || '[]');
    manifest = manifest.filter(d => d.id !== id);
    localStorage.setItem(STORAGE_KEYS.DraftsIndex, JSON.stringify(manifest));
    
    if (activeDraftId === id) activeDraftId = null;
    renderDraftsList();
}

function updateFontFamily(fontValue) {
    document.documentElement.style.setProperty('--font-family', fontValue);
    localStorage.setItem(STORAGE_KEYS.Font, fontValue);
    syncPaginationMetrics();
}

function loadFontSetting() {
    const storedFont = localStorage.getItem(STORAGE_KEYS.Font);
    if (storedFont) {
        document.documentElement.style.setProperty('--font-family', storedFont);
        document.getElementById('fontFamilySelect').value = storedFont;
    }
}

function applyColorChange(target, value) {
    const storedTheme = JSON.parse(localStorage.getItem(STORAGE_KEYS.Theme) || '{}');
    
    if (target === 'bg') {
        document.documentElement.style.setProperty('--bg-color', value);
        storedTheme.bg = value;
    } else if (target === 'text') {
        document.documentElement.style.setProperty('--text-color', value);
        storedTheme.text = value;
    } else if (target === 'panel') {
        document.documentElement.style.setProperty('--panel-bg', value);
        storedTheme.panel = value;
    }
    localStorage.setItem(STORAGE_KEYS.Theme, JSON.stringify(storedTheme));
}

function loadThemeSettings() {
    const storedTheme = JSON.parse(localStorage.getItem(STORAGE_KEYS.Theme) || '{}');
    if (storedTheme.bg) {
        document.documentElement.style.setProperty('--bg-color', storedTheme.bg);
        document.getElementById('bgColorPicker').value = storedTheme.bg;
    }
    if (storedTheme.text) {
        document.documentElement.style.setProperty('--text-color', storedTheme.text);
        document.getElementById('textColorPicker').value = storedTheme.text;
    }
    if (storedTheme.panel) {
        document.documentElement.style.setProperty('--panel-bg', storedTheme.panel);
        document.getElementById('panelColorPicker').value = storedTheme.panel;
    }
}

function exportTXT() {
    let outputText = "";
    const timestamp = new Date().toISOString().slice(0,10);
    
    if (currentMode === 'A/V') {
        document.querySelectorAll('#avRowsWrapper .av-row').forEach((row, idx) => {
            const cells = row.querySelectorAll('.av-cell');
            outputText += `[SCENE SEQUENCE ${idx + 1}]\n`;
            outputText += `VISUAL:\n${cells[0].innerText}\n\n`;
            outputText += `AUDIO:\n${cells[1].innerText}\n`;
            outputText += `==================================================\n\n`;
        });
    } else {
        outputText = editor.innerText;
    }

    const textBlob = new Blob([outputText], { type: 'text/plain;charset=utf-8' });
    const downloaderElement = document.createElement('a');
    downloaderElement.href = URL.createObjectURL(textBlob);
    downloaderElement.download = `DRAFT_ROOM_${currentMode.toUpperCase()}_${timestamp}.txt`;
    downloaderElement.click();
    URL.revokeObjectURL(downloaderElement.href);
}

function exportPDF() {
    window.print();
}
