// How a project looks in a list: the colored tile and icon beside its name, matching its badge.
// A completed project shows a check; otherwise it follows its health label (see health.js).
const BY_HEALTH = {
  Covered: { tone: 'covered', icon: 'clipboard' },
  Thin: { tone: 'thin', icon: 'layers' },
  'At risk': { tone: 'risk', icon: 'box' },
  Orphaned: { tone: 'orphan', icon: 'archive' },
};

export function projectLook(project, healthLabel) {
  if (project.status === 'completed') return { tone: 'covered', icon: 'check' };
  return BY_HEALTH[healthLabel] || BY_HEALTH.Orphaned;
}

export const projectCountLabel = (count) => `${count} ${count === 1 ? 'project' : 'projects'}`;
