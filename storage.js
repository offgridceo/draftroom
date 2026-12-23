/* ==========================================================================
   LOCALSTORAGE PERSISTENCE, JSON BACKUP/RESTORE & EXPORT ENGINE
   ========================================================================== */

const SAVED_DRAFTS_KEY = 'draftroom_saved_drafts';
const DRAFT_FOLDERS_KEY = 'draftroom_folders_v1';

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

function getSavedDrafts() {
    try {
        const parsed = JSON.parse(localStorage.getItem(SAVED_DRAFTS_KEY) || '[]');
        return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
        return [];
    }
}

function saveDraftsArray(drafts) {
    localStorage.setItem(SAVED_DRAFTS_KEY, JSON.stringify(Array.isArray(drafts) ? drafts : []));
}

function getDraftFolders() {
    try {
        const parsed = JSON.parse(localStorage.getItem(DRAFT_FOLDERS_KEY) || '[]');
        return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
        return [];
    }
}

function saveDraftFolders(folders) {
    localStorage.setItem(DRAFT_FOLDERS_KEY, JSON.stringify(Array.isArray(folders) ? folders : []));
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
    const drafts = getSavedDrafts();
    drafts.forEach(d => {
        if (d.folderId === folderId) d.folderId = null;
    });
    saveDraftsArray(drafts);
}

function renameSavedDraft(draftId, newTitle) {
    const clean = (newTitle || '').trim();
    if (!clean) return;
    const drafts = getSavedDrafts();
    const idx = drafts.findIndex(d => d.id === draftId);
    if (idx === -1) return;
    drafts[idx].title = clean;
    drafts[idx].customTitle = true;
    drafts[idx].updatedAt = new Date().toLocaleDateString() + ' ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    saveDraftsArray(drafts);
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
            saveDraftsArray(drafts);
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

function htmlToPlainText(htmlStr) {
    const temp = document.createElement('div');
    temp.innerHTML = stripSpellcheckMarkup(htmlStr || '');
    return (temp.innerText || '').replace(/\u200B/g, '').trim();
}

function getDraftSearchableText(draft) {
    if (!draft) return '';
    const raw = draft.content || draft.html || '';
    if (draft.mode === 'Book') {
        try {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed.chapters)) {
                return parsed.chapters
                    .map(c => `${c.title || ''} ${htmlToPlainText(c.content || '')} ${c.notes || ''}`)
                    .join(' ')
                    .toLowerCase();
            }
        } catch (_) {}
    }
    return htmlToPlainText(raw).toLowerCase();
}

function matchesDraftSearch(draft, query) {
    const q = (query || '').trim().toLowerCase();
    if (!q) return true;
    const title = (draft.title || '').toLowerCase();
    const mode = (draft.mode || '').toLowerCase();
    return title.includes(q) || mode.includes(q) || getDraftSearchableText(draft).includes(q);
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
            saveDraftsArray(drafts);
            if (draftsPanel && draftsPanel.classList.contains('open')) renderDraftsList();
            return;
        }
    }

    const newDraft = {
        id: 'draft_' + Date.now(),
        title: autoTitle,
        customTitle: false,
        folderId: null,
        mode: currentMode,
        fontFamily: currentFont,
        customFont: false,
        content: payload,
        updatedAt: timestamp,
        intentionalWords: draftIntentionalWords
    };
    drafts.unshift(newDraft);
    activeDraftId = newDraft.id;
    saveDraftsArray(drafts);
    if (draftsPanel && draftsPanel.classList.contains('open')) renderDraftsList();
}

function triggerAutosave() {
    clearTimeout(autosaveTimeout);
    autosaveTimeout = setTimeout(() => {
        flushAutosaveNow();
    }, 500);
}

// Restores blackout/autosave buffer into the editor only when explicitly requested
function loadContent(mode, options = {}) {
    const restoreToEditor = options.restoreToEditor !== false;
    const normalized = mode === 'Random' ? 'Blank' : mode;
    const saved = localStorage.getItem('draftroom_autosave_' + normalized);

    if (normalized === 'Book') {
        if (restoreToEditor && saved) {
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
        if (restoreToEditor) editor.innerHTML = '';
        return;
    }

    if (!restoreToEditor) return;

    if (saved !== null) {
        if (normalized === 'A/V') avRowsWrapper.innerHTML = saved;
        else editor.innerHTML = saved;
    } else {
        if (normalized === 'A/V') {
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
        createNewDraftWithMode('Blank');
    }
}

function promptSaveDraft() {
    if (typeof openSaveDraftModal === 'function') {
        openSaveDraftModal();
    }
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
        saveDraftsArray(drafts);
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
    const payload = draft.content || draft.html || '';
    switchMode(normalizedMode, true);
    applyFontValue(draft.fontFamily || getDefaultFontForMode(normalizedMode));

    if (normalizedMode === 'Book') {
        try {
            const parsed = JSON.parse(payload);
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
                content: payload,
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
        avRowsWrapper.innerHTML = payload;
        avRowsWrapper.querySelectorAll('.av-cell').forEach(c => runNativeSpellcheck(c));
    } else {
        editor.innerHTML = payload;
        if (normalizedMode === 'Lyrics') updateLyricsTelemetry();
        runNativeSpellcheck(editor);
    }

    undoStack = [];
    redoStack = [];
    pushHistorySnapshot(true);
    syncPaginationMetrics();

    if (typeof draftSearchQuery === 'string' && draftSearchQuery && typeof toggleDraftSearch === 'function') {
        toggleDraftSearch();
    }
    toggleDraftsPanel();
}

function deleteSavedDraft(id, event) {
    if (event) event.stopPropagation();
    const updated = getSavedDrafts().filter(d => d.id !== id);
    saveDraftsArray(updated);
    if (activeDraftId === id) activeDraftId = null;
    if (typeof pendingDeleteDraftId !== 'undefined') pendingDeleteDraftId = null;
    renderDraftsList();
    if (typeof activeDraftsTab !== 'undefined' && activeDraftsTab === 'folders' && typeof renderFoldersGrid === 'function') {
        renderFoldersGrid();
    }
}

function renderDraftsList() {
    if (!draftsListContainer) return;
    const query = typeof draftSearchQuery === 'string' ? draftSearchQuery : '';
    const drafts = getSavedDrafts().filter(d => matchesDraftSearch(d, query));
    draftsListContainer.innerHTML = '';

    if (drafts.length === 0) {
        const msg = query
            ? 'No drafts match that search.'
            : 'No saved drafts yet. Press Ctrl+S to save.';
        draftsListContainer.innerHTML = `<div style="color:#71717a; font-size:0.85rem; text-align:center; margin-top:20px;">${msg}</div>`;
        return;
    }

    drafts.forEach(d => {
        if (typeof buildDraftCardElement === 'function') {
            draftsListContainer.appendChild(buildDraftCardElement(d));
            return;
        }
        const displayMode = d.mode === 'Random' ? 'Blank' : d.mode;
        const item = document.createElement('div');
        item.className = 'draft-item';
        item.onclick = () => loadSavedDraft(d.id);
        item.innerHTML = `
            <div class="draft-item-title">${d.title || 'Untitled Draft'}</div>
            <div class="draft-item-meta">
                <span>[${displayMode || 'Blank'}] • ${d.updatedAt || ''}</span>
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
            if (incomingData[SAVED_DRAFTS_KEY]) {
                try {
                    incomingDrafts = JSON.parse(incomingData[SAVED_DRAFTS_KEY]);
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
            saveDraftsArray(mergedDrafts);

            Object.keys(incomingData).forEach(key => {
                if (key === SAVED_DRAFTS_KEY || !key.startsWith('draftroom_')) return;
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
            if (typeof renderFoldersGrid === 'function') renderFoldersGrid();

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

function htmlToMarkdown(htmlStr) {
    const temp = document.createElement('div');
    temp.innerHTML = stripSpellcheckMarkup(htmlStr || '');

    function walk(node) {
        if (node.nodeType === Node.TEXT_NODE) {
            return node.nodeValue.replace(/\u200B/g, '');
        }
        if (node.nodeType !== Node.ELEMENT_NODE) return '';

        const tag = node.tagName.toLowerCase();
        const inner = Array.from(node.childNodes).map(walk).join('');

        if (tag === 'br') return '\n';
        if (tag === 'h1') return `# ${inner.trim()}\n\n`;
        if (tag === 'h2') return `## ${inner.trim()}\n\n`;
        if (tag === 'h3') return `### ${inner.trim()}\n\n`;
        if (tag === 'strong' || tag === 'b') return `**${inner}**`;
        if (tag === 'em' || tag === 'i') return `*${inner}*`;
        if (tag === 'code') return `\`${inner}\``;
        if (tag === 'a') return `[${inner}](${node.getAttribute('href') || ''})`;
        if (tag === 'li') return `- ${inner.trim()}\n`;
        if (tag === 'div' || tag === 'p') return `${inner}\n`;
        return inner;
    }

    return walk(temp).replace(/\n{3,}/g, '\n\n').trim();
}

function exportMarkdown() {
    let mdContent = '';
    if (currentMode === 'Book') {
        syncCurrentChapterToState();
        mdContent = bookChapters.map(chap => `# ${chap.title}\n\n${htmlToMarkdown(chap.content || '')}`).join('\n\n---\n\n');
    } else if (currentMode === 'A/V') {
        const rows = avRowsWrapper.querySelectorAll('.av-row');
        mdContent = Array.from(rows).map((row, idx) => {
            const cells = row.querySelectorAll('.av-cell');
            return `## Scene ${idx + 1}\n- **Visual:** ${cells[0].innerText.trim()}\n- **Audio:** ${cells[1].innerText.trim()}`;
        }).join('\n\n');
    } else {
        mdContent = htmlToMarkdown(editor.innerHTML);
    }

    const blob = new Blob([mdContent], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DraftRoom_${currentMode}_${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
}

function exportHTML() {
    let bodyHtml = '';
    if (currentMode === 'Book') {
        syncCurrentChapterToState();
        bodyHtml = bookChapters.map(chap => `<section><h2>${chap.title}</h2>${stripSpellcheckMarkup(chap.content || '')}</section>`).join('<hr>');
    } else if (currentMode === 'A/V') {
        bodyHtml = avRowsWrapper.innerHTML;
    } else {
        bodyHtml = stripSpellcheckMarkup(editor.innerHTML);
    }

    const docHtml = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><title>Draft Room Export</title><style>body{background:#121214;color:#e2e8f0;font-family:${document.documentElement.style.getPropertyValue('--font-family') || "'Inter', sans-serif"};max-width:850px;margin:40px auto;padding:24px;line-height:1.6;}section{margin-bottom:36px;}</style></head><body>${bodyHtml}</body></html>`;
    const blob = new Blob([docHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DraftRoom_${currentMode}_${Date.now()}.html`;
    a.click();
    URL.revokeObjectURL(url);
}

function exportDraftJSON() {
    const drafts = getSavedDrafts();
    const activeDraft = activeDraftId ? drafts.find(d => d.id === activeDraftId) : null;
    const payload = {
        app: 'DRAFT ROOM',
        exportedAt: new Date().toISOString(),
        id: activeDraftId,
        title: activeDraft ? activeDraft.title : (deriveFirstSentenceTitle() || `${currentMode} Draft`),
        folderId: activeDraft ? (activeDraft.folderId || null) : null,
        mode: currentMode,
        content: buildCurrentContentPayload()
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DraftRoom_Draft_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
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
