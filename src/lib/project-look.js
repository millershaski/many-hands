// The icons a project can use, in the order the picker shows them. The keys are what's saved,
// and firestore.rules accepts exactly these.
export const PROJECT_ICONS = [
  { key: 'clipboard', label: 'Clipboard' },
  { key: 'box', label: 'Box' },
  { key: 'layers', label: 'Layers' },
  { key: 'archive', label: 'Archive' },
  { key: 'heart', label: 'Heart' },
  { key: 'leaf', label: 'Leaf' },
  { key: 'home', label: 'House' },
  { key: 'book', label: 'Book' },
  { key: 'star', label: 'Star' },
  { key: 'flag', label: 'Flag' },
  { key: 'wrench', label: 'Tools' },
  { key: 'gift', label: 'Gift' },
  { key: 'people', label: 'People' },
  { key: 'food', label: 'Food' },
  { key: 'megaphone', label: 'Megaphone' },
  { key: 'calendar', label: 'Calendar' },
];
const ICON_KEYS = new Set(PROJECT_ICONS.map((i) => i.key));
export const isProjectIcon = (key) => ICON_KEYS.has(key);

// How a project looks in a list: the colored tile and icon beside its name.
// Green while active; a green check once completed. A picked icon (Change project icon) replaces
// the automatic one, but the color still shows whether it's completed. With check off (where a
// ticked checkbox already shows it's completed), a completed project keeps the clipboard.
export function projectLook(project, { check = true } = {}) {
  const completed = project.status === 'completed';
  const auto = { tone: completed ? 'covered' : 'project', icon: completed && check ? 'check' : 'clipboard' };
  return isProjectIcon(project.icon) ? { ...auto, icon: project.icon } : auto;
}
