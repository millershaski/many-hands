// Project list filtering: a text search over name and description. Every project shows, active
// and completed. Takes rows from tree() in hierarchy.js ({ item, depth }), so subprojects stay
// under their parents.
export function filterProjects(rows, search = '') {
  const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return rows.filter(({ item }) => {
    const text = `${item.name || ''} ${item.description || ''}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

// Subprojects are indented under their parents, except while searching, when a match's parent
// may not be in the results.
export const indentsSubprojects = (search = '') => !search.trim();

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
