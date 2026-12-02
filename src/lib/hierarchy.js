// Projects and tasks both form trees through parentId: a subproject sits under a project, and a
// subtask sits under a task (a subtask is just a task with a parentId). Every task belongs to a project.
// These helpers keep every screen agreeing on what's visible, what sits under what, and who may
// change what. firestore.rules checks the same permissions on the server.

export const PROJECT_STATUS = { active: 'Active', completed: 'Completed' };

// Keeps the items whose chain of parents all still exist, so anything under a deleted project or
// task disappears with it (deleting never has to touch the documents below). Loops count as broken.
function keepReachable(items, isRoot, fitsParent) {
  const byId = new Map(items.map((item) => [item.id, item]));
  const memo = new Map();
  const reachable = (item, path) => {
    if (memo.has(item.id)) return memo.get(item.id);
    if (path.has(item.id)) return false;
    path.add(item.id);
    let ok;
    if (!item.parentId) ok = isRoot(item);
    else {
      const parent = byId.get(item.parentId);
      ok = Boolean(parent) && fitsParent(item, parent) && reachable(parent, path);
    }
    memo.set(item.id, ok);
    return ok;
  };
  return items.filter((item) => reachable(item, new Set()));
}

export function visibleProjects(projects) {
  return keepReachable(projects, () => true, () => true);
}

// Tasks of visible projects only. A subtask has to be in the same project as the task above it.
export function visibleTasks(tasks, projects) {
  const projectIds = new Set(projects.map((p) => p.id));
  return keepReachable(
    tasks.filter((t) => projectIds.has(t.projectId)),
    () => true,
    (task, parent) => task.projectId === parent.projectId,
  );
}

export const childrenOf = (items, parentId) => items.filter((item) => (item.parentId || null) === (parentId || null));

export function descendantIds(items, id) {
  const found = new Set();
  const queue = [id];
  while (queue.length) {
    const current = queue.shift();
    for (const child of childrenOf(items, current)) {
      if (!found.has(child.id) && child.id !== id) {
        found.add(child.id);
        queue.push(child.id);
      }
    }
  }
  return found;
}

// The items above this one, top first. Used for "Part of …" links.
export function ancestorsOf(items, id) {
  const byId = new Map(items.map((item) => [item.id, item]));
  const chain = [];
  const seen = new Set([id]);
  let parentId = byId.get(id)?.parentId;
  while (parentId && byId.has(parentId) && !seen.has(parentId)) {
    seen.add(parentId);
    chain.unshift(byId.get(parentId));
    parentId = byId.get(parentId).parentId;
  }
  return chain;
}

// Depth-first, each level in the order given: [{ item, depth }].
export function tree(items) {
  const rows = [];
  const visit = (parentId, depth) => {
    for (const item of childrenOf(items, parentId)) {
      rows.push({ item, depth });
      visit(item.id, depth + 1);
    }
  };
  visit(null, 0);
  return rows;
}

// Every task in a project, in a list with subtasks indented under the task they belong to.
export const projectTaskRows = (tasks, projectId) => tree(tasks.filter((t) => t.projectId === projectId));

// Where a task can be moved: any task in the same project except itself and the tasks under it.
export function moveTargets(tasks, task) {
  const below = task.id ? descendantIds(tasks, task.id) : new Set();
  return tree(tasks.filter((t) => t.projectId === task.projectId))
    .filter(({ item }) => item.id !== task.id && !below.has(item.id));
}

// ---- project status ----

// A project can only be completed once all of its subprojects are.
export function completeBlocker(project, projects) {
  const open = childrenOf(projects, project.id).filter((p) => p.status !== 'completed');
  if (!open.length) return '';
  const names = open.map((p) => `“${p.name}”`).join(', ');
  return `Complete ${open.length === 1 ? 'its subproject' : `its ${open.length} open subprojects`} first: ${names}.`;
}

// So a completed project never has open work under it, a subproject can't be reopened inside it.
export function reopenBlocker(project, projects) {
  const parent = project.parentId && projects.find((p) => p.id === project.parentId);
  return parent && parent.status === 'completed'
    ? `Reopen “${parent.name}” first. A completed project can't have open subprojects.`
    : '';
}

export const canAddSubproject = (project) => project.status !== 'completed';

// The checkbox on a subproject's card: ticking it completes the project, unticking reopens it.
// Says why it can't be ticked or unticked right now, or '' when it can.
export function projectCheckBlocker(project, projects, ctx) {
  const completed = project.status === 'completed';
  if (!canManageProject(project, ctx)) {
    return `Only whoever started this project can ${completed ? 'reopen it' : 'mark it complete'}.`;
  }
  return completed ? reopenBlocker(project, projects) : completeBlocker(project, projects);
}
export const projectStatusWhenChecked = (checked) => (checked ? 'completed' : 'active');

// The button beside a project's due date on its page: Mark Complete, which turns into Completed.
// Pressing Completed reopens the project.
export const projectStatusButton = (project) => (project.status === 'completed'
  ? { label: 'Completed', status: 'active' }
  : { label: 'Mark Complete', status: 'completed' });

// ---- permissions (the same as firestore.rules) ----

// The project's creator or an admin can rename, complete, reopen or delete it.
export const canManageProject = (project, { uid, isAdmin }) => Boolean(isAdmin) || project.createdBy === uid;

// Whoever created the task, the task above it, or its project.
function isTaskOverseer(task, { uid, taskById, projectById }) {
  if (task.createdBy === uid) return true;
  if (task.parentId && taskById.get(task.parentId)?.createdBy === uid) return true;
  return projectById.get(task.projectId)?.createdBy === uid;
}

// Editing (title, description, due date), reassigning and moving: the task's owners only, meaning
// whoever created it, the task above it, or its project. Not whoever holds it.
export function canEditTask(task, ctx) {
  return isTaskOverseer(task, ctx);
}

// Changing status (To do, In Progress, Done): whoever holds it, and its owners.
export function canChangeStatus(task, ctx) {
  return task.assigneeId === ctx.uid || isTaskOverseer(task, ctx);
}

// Deleting hides everything under the task too, so the holder alone can't; admins always can.
export function canDeleteTask(task, ctx) {
  return Boolean(ctx.isAdmin) || isTaskOverseer(task, ctx);
}

// Collapsible tree rows: takes rows from tree() and the ids of the items that are open, and returns
// the rows to show, each marked with whether it has children and whether it's open. Everything
// starts collapsed: an item's children show only while it and every item above it are open.
export function collapsibleRows(rows, openIds = new Set()) {
  const shown = [];
  let hideBelow = Infinity; // rows deeper than this sit inside a closed item
  rows.forEach((row, i) => {
    if (row.depth > hideBelow) return;
    hideBelow = Infinity;
    const hasChildren = (rows[i + 1]?.depth ?? -1) > row.depth;
    const open = hasChildren && openIds.has(row.item.id);
    shown.push({ ...row, hasChildren, open });
    if (hasChildren && !open) hideBelow = row.depth;
  });
  return shown;
}

// Everything under one item, depth-first like tree(): its children at depth 0, theirs at 1, and so on.
// A task panel uses this to list all of a task's subtasks.
export function subtreeRows(items, rootId) {
  const rows = [];
  const seen = new Set([rootId]);
  const visit = (parentId, depth) => {
    for (const item of childrenOf(items, parentId)) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      rows.push({ item, depth });
      visit(item.id, depth + 1);
    }
  };
  visit(rootId, 0);
  return rows;
}
