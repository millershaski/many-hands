// Each member's own list of up to 20 projects in the side pane (Quick Access), saved in sidePanes/{uid}
// as { pinned, seen }. pinned is the list shown, in order. seen holds every project the list has
// already considered, so a project is only ever added automatically once: when it's new to you.
export const SIDE_PANE_MAX = 20;

const ids = (list) => (Array.isArray(list) ? list.filter((id) => typeof id === 'string') : []);
const sameList = (a, b) => a.length === b.length && a.every((value, i) => value === b[i]);

// Brings a saved list up to date with the projects that exist now (oldest first).
// New projects are added while there's room. Deleted ones are dropped, freeing their place.
// Only call this with the full, server-confirmed project list, or real pins could be dropped.
export function syncSidePane(saved, projects) {
  const existing = new Set(projects.map((p) => p.id));
  const savedPinned = ids(saved?.pinned);
  const savedSeen = ids(saved?.seen);
  const pinned = savedPinned.filter((id) => existing.has(id));
  const seen = new Set(savedSeen);
  for (const project of projects) {
    if (seen.has(project.id)) continue;
    seen.add(project.id);
    if (pinned.length < SIDE_PANE_MAX && !pinned.includes(project.id)) pinned.push(project.id);
  }
  const next = { pinned, seen: [...seen] };
  const changed = !saved || !sameList(next.pinned, savedPinned) || !sameList(next.seen, savedSeen);
  return { ...next, changed };
}

// The projects to show, in the saved order.
export function pinnedProjects(saved, projects) {
  const byId = new Map(projects.map((p) => [p.id, p]));
  return ids(saved?.pinned).map((id) => byId.get(id)).filter(Boolean).slice(0, SIDE_PANE_MAX);
}

export const isPinned = (saved, projectId) => ids(saved?.pinned).includes(projectId);

// Adds or removes one project. Returns { next } with the list to save, or { error } when it's full.
export function togglePin(saved, projectId) {
  const pinned = ids(saved?.pinned);
  const seen = ids(saved?.seen);
  const nextSeen = seen.includes(projectId) ? seen : [...seen, projectId];
  if (pinned.includes(projectId)) {
    return { next: { pinned: pinned.filter((id) => id !== projectId), seen: nextSeen } };
  }
  if (pinned.length >= SIDE_PANE_MAX) {
    return { error: `Quick Access already has ${SIDE_PANE_MAX} projects. Remove one first.` };
  }
  return { next: { pinned: [...pinned, projectId], seen: nextSeen } };
}
