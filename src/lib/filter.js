// Project list filtering: a status view plus a text search over name and description.
// Takes rows from tree() in hierarchy.js ({ item, depth }), so subprojects stay under their parents.
export const PROJECT_VIEWS = { active: 'Active', completed: 'Completed', all: 'All' };

export function filterProjects(rows, { view = 'active', search = '' } = {}) {
  const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return rows.filter(({ item }) => {
    if (view === 'active' && item.status === 'completed') return false;
    if (view === 'completed' && item.status !== 'completed') return false;
    const text = `${item.name || ''} ${item.description || ''}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

// Subprojects are indented under their parents, unless a parent may be filtered out: while
// searching, or among completed ones (an active project can have completed subprojects, but a
// completed project never has active ones, so the active view always keeps the parents).
export const indentsSubprojects = ({ view = 'active', search = '' } = {}) => !search.trim() && view !== 'completed';

// Member search over name, email and phone. Case-insensitive, and every word must match.
// A word made only of digits and phone punctuation also matches by digits, so
// "5551234", "555-1234" and "(555) 123" all find (555) 123-4567.
const PHONE_WORD = /^[\d()+\-.]+$/;
const digitsOf = (value = '') => String(value).replace(/\D/g, '');

export function filterMembers(members, search = '') {
  const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return members;
  return members.filter((member) => {
    const text = `${member.name || ''} ${member.email || ''} ${member.phone || ''}`.toLowerCase();
    const phoneDigits = digitsOf(member.phone);
    return words.every((word) => {
      if (text.includes(word)) return true;
      const wordDigits = PHONE_WORD.test(word) ? digitsOf(word) : '';
      return wordDigits !== '' && phoneDigits.includes(wordDigits);
    });
  });
}
