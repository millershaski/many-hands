// Unsaved-changes detection for the project and task forms.
// Values are compared the way the forms save them: text is trimmed, and
// empty, null and undefined all mean "nothing", so a field that was only
// touched (typed into and erased, or given trailing spaces) doesn't count.
const normalize = (value) => (value == null ? '' : String(value).trim());

export function hasUnsavedChanges(initial = {}, current = {}) {
  const keys = new Set([...Object.keys(initial), ...Object.keys(current)]);
  return [...keys].some((key) => normalize(initial[key]) !== normalize(current[key]));
}

// What an edit-in-place field saves when you leave it: the trimmed text, or nothing (null)
// when it didn't change. A required field left empty saves nothing and goes back to its value.
export function inlineSaveValue(draft = '', value = '', required = false) {
  const next = draft.trim();
  if (required && !next) return null;
  return next === (value || '') ? null : next;
}
