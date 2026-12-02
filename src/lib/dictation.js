// Speech-to-text for text fields (see components/Dictation.jsx), using the browser's own speech
// recognition. Pure helpers, so the rules can be tested without a browser.

// Text boxes (type text or search, or no type) and text areas take dictation. Email, password,
// phone, date and other special fields don't, nor do fields that are read-only, disabled, or
// marked data-no-dictation.
const DICTATION_TYPES = new Set(['text', 'search', '']);
export function canDictate(el) {
  if (!el || el.disabled || el.readOnly) return false;
  if (el.dataset && 'noDictation' in el.dataset) return false;
  const tag = String(el.tagName || '').toUpperCase();
  if (tag === 'TEXTAREA') return true;
  if (tag !== 'INPUT') return false;
  return DICTATION_TYPES.has(String(el.getAttribute?.('type') ?? el.type ?? '').toLowerCase());
}

// The field's text after dictating, with the words put where the cursor is (replacing any
// selected text). A space separates them from the text before, unless there's already one, or
// the words start the field. Cut off at maxLength (if the field has one, so -1 or 0 means none).
// Returns the new text and where the cursor goes: just after the words.
export function insertTranscript({ value = '', selectionStart, selectionEnd, maxLength }, transcript) {
  const words = String(transcript || '').trim();
  const start = selectionStart ?? value.length;
  const end = selectionEnd ?? start;
  if (!words) return { value, caret: end };
  const before = value.slice(0, start);
  const after = value.slice(end);
  const lead = before && !/\s$/.test(before) ? ' ' : '';
  let added = lead + words;
  if (maxLength > 0) added = added.slice(0, Math.max(0, maxLength - before.length - after.length));
  return { value: before + added + after, caret: before.length + added.length };
}

// Where the microphone button goes: inside the field's right edge, centered on a one-line box,
// near the top of a text area. rect is the field's box on screen; size is the button's.
export function micPosition(rect, multiline, size = 32, inset = 6) {
  const top = multiline ? rect.top + inset : rect.top + (rect.height - size) / 2;
  return { left: rect.right - size - inset, top };
}
