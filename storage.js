/* ==========================================================================
   LOCALSTORAGE PERSISTENCE, JSON BACKUP/RESTORE & EXPORT ENGINE
   ========================================================================== */

const MODE_DEFAULT_FONTS = {
    Blank: "'Inter', sans-serif",
    Book: "'Inter', sans-serif",
    Screenplay: "'Courier Prime', monospace",
    Lyrics: "'Space Grotesk', sans-serif",
    'A/V': "'Inter', sans-serif",
    Code: "'JetBrains Mono', monospace"
};

function getDefaultFontForMode(mode) {
    const normalized = mode === 'Random' ? 'Blank' : mode;
    return MODE_DEFAULT_FONTS[normalized] || "'Inter', sans-serif";
}

function applyFontValue(fontVal) {
    if (!fontVal) return;
    document.documentElement.style.setProperty('--font-family', fontVal);
    const select = document.getElementById('fontFamilySelect');
    if (select) {
        const hasOption = Array.from(select.options).some(opt => opt.value === fontVal);
        if (hasOption) select.value = fontVal;
    }
}

function getActiveDraftFont() {
    if (activeDraftId) {
        const draft = getSavedDrafts().find(d => d.id === activeDraftId);
        if (draft && draft.fontFamily) return draft.fontFamily;
    }
    return getDefaultFontForMode(currentMode);
}

function updateFontFamily(fontVal) {
    applyFontValue(fontVal);
    localStorage.setItem('draftroom_font', fontVal);

    if (activeDraftId) {
        const drafts = getSavedDrafts();
        const idx = drafts.findIndex(d => d.id === activeDraftId);
        if (idx !== -1) {
            drafts[idx].fontFamily = fontVal;
            drafts[idx].customFont = true;
            localStorage.setItem('draftroom_saved_drafts', JSON.stringify(drafts));
        }
    }
}

function loadFontSetting(modeOverride) {
    const targetMode = modeOverride || currentMode || 'Blank';
    let fontToUse = getDefaultFontForMode(targetMode);

    if (activeDraftId) {
        const draft = getSavedDrafts().find(d => d.id === activeDraftId);
        if (draft && draft.fontFamily) {
            fontToUse = draft.fontFamily;
        }
    } else if (!modeOverride) {
        const savedFont = localStorage.getItem('draftroom_font');
        if (savedFont && targetMode === 'Blank') {
            fontToUse = savedFont;
        }
    }

    applyFontValue(fontToUse);
}

function getWorkspacePlainText() {
    let rawText = '';
    if (currentMode === 'Book') {
        syncCurrentChapterToState();
        rawText = (bookChapters || [])
            .map(c => `${c.title || ''} ${htmlToPlainText(c.content || '')}`)
            .join(' ');
    } else if (currentMode === 'A/V') {
        rawText = avRowsWrapper.innerText || '';
    } else {
        rawText = editor.innerText || '';
    }
    return rawText.replace(/\u200B/g, '').trim();
}

function deriveFirstSentenceTitle() {
    let rawText = '';
    if (currentMode === 'Book') {
        syncCurrentChapterToState();
        const activeChap = (bookChapters || []).find(c => c.id === activeChapterId) || (bookChapters || [])[0];
        rawText = activeChap ? htmlToPlainText(activeChap.content || '') : '';
    } else if (currentMode === 'A/V') {
        rawText = avRowsWrapper.innerText || '';
    } else {
        rawText = editor.innerText || '';
    }

    const cleaned = rawText.replace(/\u200B/g, ' ').replace(/\s+/g, ' ').trim();
    if (!cleaned) return '';

    const sentenceMatch = cleaned.match(/^.*?[.!?](?=\s|$)/);
    const candidate = (sentenceMatch ? sentenceMatch[0] : cleaned.split('\n')[0]).trim();
    return candidate.slice(0, 72);
}

function buildCurrentContentPayload() {
    if (currentMode === 'Book') {
        syncCurrentChapterToState();
        return JSON.stringify({
            chapters: bookChapters,
            activeChapterId: activeChapterId
        });
    }
    const rawHtml = currentMode === 'A/V' ? avRowsWrapper.innerHTML : editor.innerHTML;
    return stripSpellcheckMarkup(rawHtml);
}

function flushAutosaveNow() {
    clearTimeout(autosaveTimeout);
    const plainText = getWorkspacePlainText();
    if (!plainText) return;

    const payload = buildCurrentContentPayload();
    const timestamp = new Date().toLocaleDateString() + ' ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    if (currentMode === 'Book') {
        localStorage.setItem('draftroom_autosave_Book', payload);
    } else {
        localStorage.setItem('draftroom_autosave_' + currentMode, payload);
    }

    const drafts = getSavedDrafts();
    const autoTitle = deriveFirstSentenceTitle() || `${currentMode} Draft`;
    const currentFont = document.documentElement.style.getPropertyValue('--font-family') || getDefaultFontForMode(currentMode);

    if (activeDraftId) {
        const idx = drafts.findIndex(d => d.id === activeDraftId);
        if (idx !== -1) {
            const existing = drafts.splice(idx, 1)[0];
            existing.mode = currentMode;
            existing.content = payload;
            existing.updatedAt = timestamp;
            existing.intentionalWords = draftIntentionalWords;
            existing.fontFamily = existing.fontFamily || currentFont;
            if (!existing.customTitle) {
                existing.title = autoTitle;
            }
            drafts.unshift(existing);
            localStorage.setItem('draftroom_saved_drafts', JSON.stringify(drafts));
            if (draftsPanel && draftsPanel.classList.contains('open')) renderDraftsList();
            return;
        }
    }

    const newDraft = {
        id: 'draft_' + Date.now(),
        title: autoTitle,
        customTitle: false,
        mode: currentMode,
        fontFamily: currentFont,
        customFont: false,
        content: payload,
        updatedAt: timestamp,
        intentionalWords: draftIntentionalWords
    };
    drafts.unshift(newDraft);
    activeDraftId = newDraft.id;
    localStorage.setItem('draftroom_saved_drafts', JSON.stringify(drafts));
    if (draftsPanel && draftsPanel.classList.contains('open')) renderDraftsList();
}

const SAVED_DRAFTS_KEY = 'draftroom_saved_drafts';
const DRAFT_FOLDERS_KEY = 'draftroom_folders_v1';

function getSavedDrafts() {
    try { return JSON.parse(localStorage.getItem(SAVED_DRAFTS_KEY) || '[]'); } catch (_) { return []; }
}

function saveDraftsArray(drafts) {
    localStorage.setItem(SAVED_DRAFTS_KEY, JSON.stringify(Array.isArray(drafts) ? drafts : []));
}

function createDraftFolder(name) {
    const clean = (name || '').trim();
    if (!clean) return null;
    const folders = getDraftFolders();
    const folder = { id: 'fld_' + Date.now().toString(36), name: clean, createdAt: Date.now() };
    folders.push(folder);
    saveDraftFolders(folders);
    return folder;
}

function renameDraftFolder(folderId, name) {
    const clean = (name || '').trim();
    if (!clean) return;
    saveDraftFolders(getDraftFolders().map(f => f.id === folderId ? { ...f, name: clean } : f));
}

function deleteDraftFolder(folderId) {
    saveDraftFolders(getDraftFolders().filter(f => f.id !== folderId));
    const drafts = typeof getSavedDrafts === 'function' ? getSavedDrafts() : [];
    drafts.forEach(d => { if (d.folderId === folderId) d.folderId = null; });
    if (typeof saveDraftsArray === 'function') saveDraftsArray(drafts);
}

function matchesDraftSearch(draft, query) {
    if (!query) return true;
    const q = query.toLowerCase();
    const plain = (draft.html || draft.content || '').replace(/<[^>]+>/g, ' ').toLowerCase();
    return (draft.title || '').toLowerCase().includes(q) || (draft.mode || '').toLowerCase().includes(q) || plain.includes(q);
}

function triggerAutosave() {

function loadContent(mode) {
    if (mode === 'Random') mode = 'Blank';
    const saved = localStorage.getItem('draftroom_autosave_' + mode);

    if (mode === 'Book') {
        if (saved) {
            try {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed.chapters) && parsed.chapters.length > 0) {
                    bookChapters = parsed.chapters;
                    activeChapterId = parsed.activeChapterId || bookChapters[0].id;
                    const activeChap = bookChapters.find(c => c.id === activeChapterId) || bookChapters[0];
                    editor.innerHTML = activeChap.content || '';
                    return;
                }
            } catch (_) {}
        }
        bookChapters = [];
        activeChapterId = null;
        ensureBookChaptersInitialized();
        editor.innerHTML = '';
        return;
    }

    if (saved !== null) {
        if (mode === 'A/V') avRowsWrapper.innerHTML = saved;
        else editor.innerHTML = saved;
    } else {
        if (mode === 'A/V') {
            avRowsWrapper.innerHTML = `<div class="av-row"><div class="av-cell" contenteditable="true" spellcheck="false"></div><div class="av-cell" contenteditable="true" spellcheck="false"></div></div>`;
        } else {
            editor.innerHTML = '';
        }
    }
}

function createNewDraftWithMode(mode) {
    const normalizedMode = mode === 'Random' ? 'Blank' : mode;
    if (!['Lyrics', 'Book', 'Blank', 'A/V', 'Screenplay', 'Code'].includes(normalizedMode)) return;

    clearTimeout(autosaveTimeout);
    closeSpellcheckPopup();
    if (typeof closeRichContextUI === 'function') closeRichContextUI();
    if (typeof closeNewDraftPopover === 'function') closeNewDraftPopover();

    activeDraftId = null;
    draftIntentionalWords = {};

    localStorage.removeItem('draftroom_autosave_' + normalizedMode);

    switchMode(normalizedMode, true);
    applyFontValue(getDefaultFontForMode(normalizedMode));

    if (normalizedMode === 'Book') {
        const firstId = 'chap_' + Date.now();
        bookChapters = [{
            id: firstId,
            title: 'Chapter 1',
            content: '',
            notes: ''
        }];
        activeChapterId = firstId;
        editor.innerHTML = '';
        renderBookChaptersList();
        loadActiveChapterNotes();
    } else if (normalizedMode === 'A/V') {
        avRowsWrapper.innerHTML = `<div class="av-row"><div class="av-cell" contenteditable="true" spellcheck="false"></div><div class="av-cell" contenteditable="true" spellcheck="false"></div></div>`;
    } else {
        editor.innerHTML = '';
        if (normalizedMode === 'Lyrics') updateLyricsTelemetry();
    }

    undoStack = [];
    redoStack = [];
    pushHistorySnapshot(true);
    runNativeSpellcheck(editor);
    syncPaginationMetrics();

    if (draftsPanel && draftsPanel.classList.contains('open')) {
        toggleDraftsPanel();
    }

    if (normalizedMode === 'A/V') {
        const firstCell = avRowsWrapper.querySelector('.av-cell');
        if (firstCell) firstCell.focus();
    } else {
        editor.focus();
    }
}

function triggerNewDraftFlow() {
    if (typeof toggleNewDraftPopover === 'function') {
        toggleNewDraftPopover();
    } else {
        createNewDraftWithMode('Lyrics');
    }
}

function getSavedDrafts() {
    try { return JSON.parse(localStorage.getItem('draftroom_saved_drafts') || '[]'); } catch (_) { return []; }
}

function saveDraftsArray(drafts) {
    localStorage.setItem('draftroom_saved_drafts', JSON.stringify(drafts || []));
}

function promptSaveDraft() {
    const plainText = getWorkspacePlainText();
    if (!plainText) return;

    const drafts = getSavedDrafts();
    let defaultTitle = deriveFirstSentenceTitle() || `${currentMode} Draft`;
    let existingFont = document.documentElement.style.getPropertyValue('--font-family') || getDefaultFontForMode(currentMode);

    if (activeDraftId) {
        const existing = drafts.find(d => d.id === activeDraftId);
        if (existing) {
            if (existing.title) defaultTitle = existing.title;
            if (existing.fontFamily) existingFont = existing.fontFamily;
        }
    }

    const title = prompt("Save Draft Title:", defaultTitle);
    if (!title || !title.trim()) return;
    const cleanTitle = title.trim();

    const payload = buildCurrentContentPayload();
    const timestamp = new Date().toLocaleDateString() + ' ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    if (activeDraftId) {
        const idx = drafts.findIndex(d => d.id === activeDraftId);
        if (idx !== -1) {
            const existing = drafts.splice(idx, 1)[0];
            existing.title = cleanTitle;
            existing.customTitle = true;
            existing.mode = currentMode;
            existing.fontFamily = existingFont;
            existing.content = payload;
            existing.updatedAt = timestamp;
            existing.intentionalWords = draftIntentionalWords;
            drafts.unshift(existing);
            localStorage.setItem('draftroom_saved_drafts', JSON.stringify(drafts));
            renderDraftsList();
            return;
        }
    }

    const newDraft = {
        id: 'draft_' + Date.now(),
        title: cleanTitle,
        customTitle: true,
        mode: currentMode,
        fontFamily: existingFont,
        customFont: existingFont !== getDefaultFontForMode(currentMode),
        content: payload,
        updatedAt: timestamp,
        intentionalWords: draftIntentionalWords
    };
    drafts.unshift(newDraft);
    activeDraftId = newDraft.id;
    localStorage.setItem('draftroom_saved_drafts', JSON.stringify(drafts));
    renderDraftsList();
}

function updateExistingDraft(id) {
    const drafts = getSavedDrafts();
    const idx = drafts.findIndex(d => d.id === id);
    if (idx !== -1) {
        drafts[idx].content = buildCurrentContentPayload();
        drafts[idx].mode = currentMode;
        drafts[idx].fontFamily = drafts[idx].fontFamily || document.documentElement.style.getPropertyValue('--font-family') || getDefaultFontForMode(currentMode);
        drafts[idx].updatedAt = new Date().toLocaleDateString() + ' ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        drafts[idx].intentionalWords = draftIntentionalWords;
        localStorage.setItem('draftroom_saved_drafts', JSON.stringify(drafts));
    }
}

function loadSavedDraft(id) {
    const draft = getSavedDrafts().find(d => d.id === id);
    if (!draft) return;

    activeDraftId = draft.id;
    draftIntentionalWords = draft.intentionalWords || {};
    if (typeof draft.customTitle !== 'boolean') {
        draft.customTitle = false;
    }

    const normalizedMode = draft.mode === 'Random' ? 'Blank' : draft.mode;
    switchMode(normalizedMode, true);
    applyFontValue(draft.fontFamily || getDefaultFontForMode(normalizedMode));

    if (normalizedMode === 'Book') {
        try {
            const parsed = JSON.parse(draft.content);
            if (Array.isArray(parsed.chapters) && parsed.chapters.length > 0) {
                bookChapters = parsed.chapters;
                activeChapterId = parsed.activeChapterId || bookChapters[0].id;
            } else {
                bookChapters = [];
                activeChapterId = null;
                ensureBookChaptersInitialized();
            }
        } catch (_) {
            bookChapters = [{
                id: 'chap_' + Date.now(),
                title: 'Chapter 1',
                content: draft.content || '',
                notes: ''
            }];
            activeChapterId = bookChapters[0].id;
        }
        const activeChap = bookChapters.find(c => c.id === activeChapterId) || bookChapters[0];
        editor.innerHTML = activeChap.content || '';
        renderBookChaptersList();
        loadActiveChapterNotes();
        runNativeSpellcheck(editor);
    } else if (normalizedMode === 'A/V') {
        avRowsWrapper.innerHTML = draft.content;
        avRowsWrapper.querySelectorAll('.av-cell').forEach(c => runNativeSpellcheck(c));
    } else {
        editor.innerHTML = draft.content;
        if (normalizedMode === 'Lyrics') updateLyricsTelemetry();
        runNativeSpellcheck(editor);
    }

    undoStack = [];
    redoStack = [];
    pushHistorySnapshot(true);
    syncPaginationMetrics();
    toggleDraftsPanel();
}

function deleteSavedDraft(id, event) {
    event.stopPropagation();
    const updated = getSavedDrafts().filter(d => d.id !== id);
    localStorage.setItem('draftroom_saved_drafts', JSON.stringify(updated));
    if (activeDraftId === id) activeDraftId = null;
    renderDraftsList();
}

function renderDraftsList() {
    const drafts = getSavedDrafts();
    draftsListContainer.innerHTML = '';
    if (drafts.length === 0) {
        draftsListContainer.innerHTML = '<div style="color:#71717a; font-size:0.85rem; text-align:center; margin-top:20px;">No saved drafts yet. Press Ctrl+S to save.</div>';
        return;
    }
    drafts.forEach(d => {
        const displayMode = d.mode === 'Random' ? 'Blank' : d.mode;
        const item = document.createElement('div');
        item.className = 'draft-item';
        item.onclick = () => loadSavedDraft(d.id);
        item.innerHTML = `
            <div class="draft-item-title">${d.title}</div>
            <div class="draft-item-meta">
                <span>[${displayMode}] • ${d.updatedAt}</span>
                <button class="draft-delete-btn" onclick="deleteSavedDraft('${d.id}', event)">Delete</button>
            </div>
        `;
        draftsListContainer.appendChild(item);
    });
}

/* ==========================================================================
   ONE-CLICK FULL WORKSPACE JSON BACKUP & RESTORE
   ========================================================================== */
function exportJSONBackup() {
    if (currentMode === 'Book') {
        syncCurrentChapterToState();
        localStorage.setItem('draftroom_autosave_Book', JSON.stringify({
            chapters: bookChapters,
            activeChapterId: activeChapterId
        }));
    } else {
        const rawHtml = currentMode === 'A/V' ? avRowsWrapper.innerHTML : editor.innerHTML;
        localStorage.setItem('draftroom_autosave_' + currentMode, stripSpellcheckMarkup(rawHtml));
    }
    if (activeDraftId) updateExistingDraft(activeDraftId);

    const storageDump = {};
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('draftroom_')) {
            storageDump[key] = localStorage.getItem(key);
        }
    }

    const backupBundle = {
        app: 'DRAFT ROOM',
        version: 1,
        exportedAt: new Date().toISOString(),
        draftCount: getSavedDrafts().length,
        data: storageDump
    };

    const dateStamp = new Date().toISOString().slice(0, 10);
    const blob = new Blob([JSON.stringify(backupBundle, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DraftRoom_Backup_${dateStamp}.json`;
    a.click();
    URL.revokeObjectURL(url);
}

function triggerImportJSONBackup() {
    const input = document.getElementById('jsonBackupFileInput');
    if (input) {
        input.value = '';
        input.click();
    }
}

function handleJSONBackupImport(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const parsed = JSON.parse(e.target.result);
            const incomingData = (parsed && parsed.data && typeof parsed.data === 'object') ? parsed.data : parsed;

            if (!incomingData || typeof incomingData !== 'object') {
                alert('Invalid Draft Room backup file.');
                return;
            }

            const existingDrafts = getSavedDrafts();
            let incomingDrafts = [];
            if (incomingData['draftroom_saved_drafts']) {
                try {
                    incomingDrafts = JSON.parse(incomingData['draftroom_saved_drafts']);
                } catch (_) {
                    incomingDrafts = [];
                }
            }

            const mergedMap = new Map();
            existingDrafts.forEach(d => { if (d && d.id) mergedMap.set(d.id, d); });
            if (Array.isArray(incomingDrafts)) {
                incomingDrafts.forEach(d => { if (d && d.id) mergedMap.set(d.id, d); });
            }
            const mergedDrafts = Array.from(mergedMap.values());
            localStorage.setItem('draftroom_saved_drafts', JSON.stringify(mergedDrafts));

            Object.keys(incomingData).forEach(key => {
                if (key === 'draftroom_saved_drafts' || !key.startsWith('draftroom_')) return;
                if (key.startsWith('draftroom_autosave_')) {
                    const currentVal = localStorage.getItem(key);
                    if (!currentVal || currentVal.trim() === '') {
                        localStorage.setItem(key, incomingData[key]);
                    }
                } else {
                    localStorage.setItem(key, incomingData[key]);
                }
            });

            loadFontSetting();
            renderDraftsList();

            const activeText = currentMode === 'A/V' ? avRowsWrapper.innerText.trim() : editor.innerText.trim();
            if (!activeText) {
                loadContent(currentMode);
                if (currentMode === 'Book') {
                    syncBookModeUI();
                } else if (currentMode === 'Lyrics') {
                    updateLyricsTelemetry();
                }
                runNativeSpellcheck(editor);
                syncPaginationMetrics();
            }

            alert(`Backup restored (${mergedDrafts.length} saved draft${mergedDrafts.length === 1 ? '' : 's'} available).`);
        } catch (err) {
            alert('Could not read backup file. Make sure it is a valid Draft Room .json backup.');
        }
    };
    reader.readAsText(file);
}

function htmlToPlainText(htmlStr) {
    const temp = document.createElement('div');
    temp.innerHTML = stripSpellcheckMarkup(htmlStr || '');
    return temp.innerText.replace(/\u200B/g, '').trim();
}

function exportTXT() {
    let textContent = "";

    if (currentMode === 'Book') {
        syncCurrentChapterToState();
        textContent = bookChapters.map(chap => {
            const body = htmlToPlainText(chap.content);
            return `${chap.title.toUpperCase()}\n${'='.repeat(chap.title.length)}\n\n${body}`;
        }).join('\n\n\n----------------------------------------\n\n\n');
    } else if (currentMode === 'A/V') {
        const rows = avRowsWrapper.querySelectorAll('.av-row');
        rows.forEach((row, index) => {
            const cells = row.querySelectorAll('.av-cell');
            textContent += `[SCENE ${index + 1}]\nVISUAL: ${cells[0].innerText.trim()}\nAUDIO:  ${cells[1].innerText.trim()}\n----------------------------------------\n`;
        });
    } else {
        textContent = editor.innerText.replace(/\u200B/g, '');
    }

    const blob = new Blob([textContent], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `DraftRoom_${currentMode}_${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
}

function exportPDF() {
    closeSpellcheckPopup();
    closeRichContextUI();

    if (currentMode === 'Book') {
        syncCurrentChapterToState();
        const originalHtml = editor.innerHTML;
        const stitchedHtml = bookChapters.map((chap, idx) => {
            const pageBreakStyle = idx > 0 ? 'page-break-before: always; margin-top: 32px;' : '';
            return `<div style="${pageBreakStyle}"><h2 style="margin-bottom: 16px; font-weight: 700;">${chap.title}</h2>${stripSpellcheckMarkup(chap.content || '')}</div>`;
        }).join('');

        editor.innerHTML = stitchedHtml;
        window.print();
        editor.innerHTML = originalHtml;
        runNativeSpellcheck(editor);
        syncPaginationMetrics();
        return;
    }

    window.print();
}
