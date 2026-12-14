/* ==========================================================================
   LOCALSTORAGE PERSISTENCE & EXPORT ENGINE (SUPPORTS MULTI-CHAPTER BOOKS)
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

    if (activeDraftId) {
        const idx = drafts.findIndex(d => d.id === activeDraftId);
        if (idx !== -1) {
            drafts[idx].title = title;
            drafts[idx].mode = currentMode;
            drafts[idx].content = contentPayload;
            drafts[idx].updatedAt = timestamp;
            drafts[idx].intentionalWords = draftIntentionalWords;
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
        if (currentMode === 'Book') {
            syncCurrentChapterToState();
            drafts[idx].content = JSON.stringify({
                chapters: bookChapters,
                activeChapterId: activeChapterId
            });
        } else {
            const rawHtml = currentMode === 'A/V' ? avRowsWrapper.innerHTML : editor.innerHTML;
            drafts[idx].content = stripSpellcheckMarkup(rawHtml);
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
