/* Exact DOM Caret Bookmark (Locks cursor onto empty <div><br></div> lines in Chrome) */
function insertCaretBookmark(targetRoot) {
    const sel = window.getSelection();
    if (!sel.rangeCount) return null;
    const range = sel.getRangeAt(0);
    if (!targetRoot.contains(range.startContainer)) return null;

    const marker = document.createElement('span');
    marker.setAttribute('data-caret-bookmark', 'true');
    marker.textContent = '\u200B';

    const collapsed = range.cloneRange();
    collapsed.collapse(true);
    collapsed.insertNode(marker);
    return marker;
}

function restoreCaretBookmark(targetRoot) {
    const marker = targetRoot.querySelector('span[data-caret-bookmark="true"]');
    if (!marker) return;

    const parent = marker.parentNode;
    const nextSib = marker.nextSibling;
    const prevSib = marker.previousSibling;
    marker.remove();

    const sel = window.getSelection();
    const range = document.createRange();

    if (prevSib && prevSib.nodeType === Node.TEXT_NODE) {
        range.setStart(prevSib, prevSib.length);
    } else if (nextSib && nextSib.nodeType === Node.TEXT_NODE) {
        range.setStart(nextSib, 0);
    } else if (parent) {
        const index = nextSib ? Array.prototype.indexOf.call(parent.childNodes, nextSib) : parent.childNodes.length;
        range.setStart(parent, index);
    }

    range.collapse(true);
    sel.removeAllRanges();
    sel.addRange(range);
}
