// Whether each part of the project page that can be collapsed is open: the dashboard, the
// Subprojects section and the Tasks section. One choice per part for every project, saved per
// device, so each stays the way the user left it. Open unless the user collapsed it.
export const PROJECT_SECTIONS = ['dashboard', 'subprojects', 'tasks'];
export const sectionKey = (section) => `action-${section}`;

export const sectionOpenFromSaved = (value) => value !== 'collapsed';

// getStorage is called inside the try, because just touching localStorage throws when it's blocked.
const browserStorage = () => globalThis.localStorage;

export function readSectionOpen(section, getStorage = browserStorage) {
  try {
    return sectionOpenFromSaved(getStorage().getItem(sectionKey(section)));
  } catch {
    // Storage blocked (some private modes): open.
    return true;
  }
}

export function saveSectionOpen(section, open, getStorage = browserStorage) {
  try {
    getStorage().setItem(sectionKey(section), open ? 'open' : 'collapsed');
  } catch {
    // Private mode: the choice just won't be remembered.
  }
}
