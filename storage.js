/* ==========================================================================
   LOCALSTORAGE PERSISTENCE, JSON BACKUP/RESTORE & EXPORT ENGINE
   ========================================================================== */

function updateFontFamily(fontVal) {
    document.documentElement.style.setProperty('--font-family', fontVal);
    localStorage.setItem('draftroom_font', fontVal);
}

function loadFontSetting() {
    const savedFont = localStorage.getItem('draftroom_font');
    if (savedFont) {
        document.documentElement.style.setProperty('--font-family', savedFont);
        const select = document.getElementById('fontFamilySelect');
        if (select) select.value = savedFont;
    }
}

function serializeLyricsExtras() {
    return JSON.stringify({
        bpm: lyricsBpmValue,
        scratchpad: lyricsScratchpadText
    });
}

function applyLyricsExtras(rawJson) {
    if (!rawJson) {
        lyricsBpmValue = 106;
        lyricsScratchpadText = '';
        syncLyricsScratchpadUI();
        return;
    }
    try {
        const parsed = JSON.parse(rawJson);
        lyricsBpmValue = Math.min(300, Math.max(30, parseInt(parsed.bpm, 10) || 106));
        lyricsScratchpadText = typeof parsed.scratchpad === 'string' ? parsed.scratchpad : '';
    } catch (_) {
        lyricsBpmValue = 106;
        lyricsScratchpadText = '';
    }
    syncLyricsScratchpadUI();
}

function triggerAutosave() {
    clearTimeout(autosaveTimeout);
    autosaveTimeout = setTimeout(() => {
        if (currentMode === 'Book') {
            syncCurrentChapterToState();
            const payload = JSON.stringify({
                chapters: bookChapters,
                activeChapterId: activeChapterId
            });
            localStorage.setItem('draftroom_autosave_Book', payload);
        } else {
            const rawHtml = currentMode === 'A/V' ? avRowsWrapper.innerHTML : editor.innerHTML;
            const cleanHtml = stripSpellcheckMarkup(rawHtml);
            localStorage.setItem('draftroom_autosave_' + currentMode, cleanHtml);
            if (currentMode === 'Lyrics') {
                localStorage.setItem('draftroom_lyrics_meta', serializeLyricsExtras());
            }
        }
        if (activeDraftId) updateExistingDraft(activeDraftId);
    }, 800);
}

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

    if (mode === 'Lyrics') {
        applyLyricsExtras(localStorage.getItem('draftroom_lyrics_meta'));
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

function getSavedDrafts() {
    try { return JSON.parse(localStorage.getItem('draftroom_saved_drafts') || '[]'); }
    catch (e) { return []; }
}

function promptSaveDraft() {
    let defaultTitle = "";
    if (activeDraftId) {
        const existing = getSavedDrafts().find(d => d.id === activeDraftId);
        if (existing) defaultTitle = existing.title;
    }
    if (!defaultTitle) {
        let rawText = currentMode === 'A/V' ? avRowsWrapper.innerText.trim() : editor.innerText.trim();
        defaultTitle = rawText.split('\n')[0].substring(0, 30) || `${currentMode} Draft`;
    }
    const title = prompt("Save Draft Title:", defaultTitle);
    if (!title) return;

    const drafts = getSavedDrafts();
    let contentPayload = "";

    if (currentMode === 'Book') {
        syncCurrentChapterToState();
        contentPayload = JSON.stringify({
            chapters: bookChapters,
            activeChapterId: activeChapterId
        });
    } else {
        const rawHtml = currentMode === 'A/V' ? avRowsWrapper.innerHTML : editor.innerHTML;
        contentPayload = stripSpellcheckMarkup(rawHtml);
    }

    const timestamp = new Date().toLocaleDateString() + ' ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const lyricsMetaSnapshot = currentMode === 'Lyrics'
        ? { bpm: lyricsBpmValue, scratchpad: lyricsScratchpadText }
        : null;

    if (activeDraftId) {
        const idx = drafts.findIndex(d => d.id === activeDraftId);
        if (idx !== -1) {
            drafts[idx].title = title;
            drafts[idx].mode = currentMode;
            drafts[idx].content = contentPayload;
            drafts[idx].updatedAt = timestamp;
            drafts[idx].intentionalWords = draftIntentionalWords;
            if (lyricsMetaSnapshot) drafts[idx].lyricsMeta = lyricsMetaSnapshot;
            localStorage.setItem('draftroom_saved_drafts', JSON.stringify(drafts));
            renderDraftsList();
            return;
        }
    }

    const newDraft = {
        id: 'draft_' + Date.now(),
        title: title,
        mode: currentMode,
        content: contentPayload,
        updatedAt: timestamp,
        intentionalWords: draftIntentionalWords,
        lyricsMeta: lyricsMetaSnapshot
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
        if (currentMode === 'Book') {
            syncCurrentChapterToState();
            drafts[idx].content = JSON.stringify({
                chapters: bookChapters,
                activeChapterId: activeChapterId
            });
        } else {
            const rawHtml = currentMode === 'A/V' ? avRowsWrapper.innerHTML : editor.innerHTML;
            drafts[idx].content = stripSpellcheckMarkup(rawHtml);
            if (currentMode === 'Lyrics') {
                drafts[idx].lyricsMeta = { bpm: lyricsBpmValue, scratchpad: lyricsScratchpadText };
            }
        }
        drafts[idx].mode = currentMode;
        drafts[idx].updatedAt = new Date().toLocaleDateString() + ' ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        drafts[idx].intentionalWords = draftIntentionalWords;
        localStorage.setItem('draftroom_saved_drafts', JSON.stringify(drafts));
    }
}

function loadSavedDraft(id) {
    const draft = getSavedDrafts().find(d => d.id === id);
    if (!draft) return;

    stopMetronome();
    activeDraftId = draft.id;
    draftIntentionalWords = draft.intentionalWords || {};

    const normalizedMode = draft.mode === 'Random' ? 'Blank' : draft.mode;
    switchMode(normalizedMode, true);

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
        if (normalizedMode === 'Lyrics') {
            if (draft.lyricsMeta) {
                applyLyricsExtras(JSON.stringify(draft.lyricsMeta));
            } else {
                applyLyricsExtras(localStorage.getItem('draftroom_lyrics_meta'));
            }
            renumberVerseHeaders();
            updateLyricsTelemetry();
            if (typeof renderLyricsSongMap === 'function') renderLyricsSongMap();
        }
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
        if (currentMode === 'Lyrics') {
            localStorage.setItem('draftroom_lyrics_meta', serializeLyricsExtras());
        }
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
                    renumberVerseHeaders();
                    updateLyricsTelemetry();
                    if (typeof renderLyricsSongMap === 'function') renderLyricsSongMap();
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
