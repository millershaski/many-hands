import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PROJECT_STATUS,
  ancestorsOf,
  canAddSubproject,
  canChangeStatus,
  canDeleteTask,
  canEditTask,
  canManageProject,
  childrenOf,
  collapsibleRows,
  completeBlocker,
  descendantIds,
  moveTargets,
  projectCheckBlocker,
  projectStatusButton,
  projectStatusWhenChecked,
  projectTaskRows,
  reopenBlocker,
  subtreeRows,
  tree,
  visibleProjects,
  visibleTasks,
} from '../src/lib/hierarchy.js';
import { pageOf, projectFormReturnPath, projectPath, taskFormReturnPath, taskPath } from '../src/lib/paths.js';

const project = (id, extra = {}) => ({ id, name: id, parentId: null, status: 'active', createdBy: 'owner', ...extra });
const task = (id, extra = {}) => ({ id, projectId: 'p1', parentId: null, title: id, status: 'todo', assigneeId: null, createdBy: 'maker', ...extra });
const ids = (list) => list.map((item) => item.id);
const rows = (list) => list.map(({ item, depth }) => [item.id, depth]);

// ---- what's visible ----
test('projects and subprojects at any depth are visible', () => {
  const projects = [project('p1'), project('sub', { parentId: 'p1' }), project('subsub', { parentId: 'sub' })];
  assert.deepEqual(ids(visibleProjects(projects)), ['p1', 'sub', 'subsub']);
});
test('subprojects of a deleted project disappear, at every depth', () => {
  const projects = [project('p1'), project('sub', { parentId: 'gone' }), project('subsub', { parentId: 'sub' })];
  assert.deepEqual(ids(visibleProjects(projects)), ['p1']);
});
test('projects caught in a loop are hidden instead of hanging', () => {
  const projects = [project('a', { parentId: 'b' }), project('b', { parentId: 'a' }), project('ok')];
  assert.deepEqual(ids(visibleProjects(projects)), ['ok']);
});
test('tasks and subtasks at any depth are visible', () => {
  const tasks = [task('t'), task('sub', { parentId: 't' }), task('subsub', { parentId: 'sub' })];
  assert.deepEqual(ids(visibleTasks(tasks, [project('p1')])), ['t', 'sub', 'subsub']);
});
test('tasks of a deleted project disappear', () => {
  const tasks = [task('t'), task('other', { projectId: 'gone' })];
  assert.deepEqual(ids(visibleTasks(tasks, [project('p1')])), ['t']);
});
test('subtasks of a deleted task disappear, at every depth', () => {
  const tasks = [task('t'), task('sub', { parentId: 'gone' }), task('subsub', { parentId: 'sub' })];
  assert.deepEqual(ids(visibleTasks(tasks, [project('p1')])), ['t']);
});
test('a subtask must be in the same project as the task above it', () => {
  const tasks = [task('t'), task('stray', { parentId: 't', projectId: 'p2' })];
  assert.deepEqual(ids(visibleTasks(tasks, [project('p1'), project('p2')])), ['t']);
});
test('tasks caught in a loop are hidden', () => {
  const tasks = [task('a', { parentId: 'b' }), task('b', { parentId: 'a' }), task('ok')];
  assert.deepEqual(ids(visibleTasks(tasks, [project('p1')])), ['ok']);
});

// ---- structure ----
test('childrenOf finds the items directly under a parent, or the top level for null', () => {
  const tasks = [task('t'), task('sub', { parentId: 't' }), task('subsub', { parentId: 'sub' }), task('u')];
  assert.deepEqual(ids(childrenOf(tasks, 't')), ['sub']);
  assert.deepEqual(ids(childrenOf(tasks, null)), ['t', 'u']);
});
test('descendantIds finds everything below, at any depth', () => {
  const tasks = [task('t'), task('sub', { parentId: 't' }), task('subsub', { parentId: 'sub' }), task('u')];
  assert.deepEqual([...descendantIds(tasks, 't')].sort(), ['sub', 'subsub']);
  assert.deepEqual([...descendantIds(tasks, 'u')], []);
});
test('ancestorsOf lists the chain above, top first', () => {
  const projects = [project('p1'), project('sub', { parentId: 'p1' }), project('subsub', { parentId: 'sub' })];
  assert.deepEqual(ids(ancestorsOf(projects, 'subsub')), ['p1', 'sub']);
  assert.deepEqual(ancestorsOf(projects, 'p1'), []);
});
test('ancestorsOf stops at a loop', () => {
  const projects = [project('a', { parentId: 'b' }), project('b', { parentId: 'a' })];
  assert.deepEqual(ids(ancestorsOf(projects, 'a')), ['b']);
});
test('tree lists items depth-first with their depth', () => {
  const projects = [project('a'), project('b'), project('a1', { parentId: 'a' }), project('a1x', { parentId: 'a1' })];
  assert.deepEqual(rows(tree(projects)), [['a', 0], ['a1', 1], ['a1x', 2], ['b', 0]]);
});

// ---- a project's task list ----
test('a project lists all its tasks, with subtasks at any depth indented under their task', () => {
  const tasks = [
    task('a'),
    task('b'),
    task('a1', { parentId: 'a' }),
    task('a1x', { parentId: 'a1' }),
    task('other', { projectId: 'p2' }),
    task('b1', { parentId: 'b' }),
  ];
  assert.deepEqual(rows(projectTaskRows(tasks, 'p1')), [['a', 0], ['a1', 1], ['a1x', 2], ['b', 0], ['b1', 1]]);
});
test('a project with no tasks lists nothing', () => {
  assert.deepEqual(projectTaskRows([task('x', { projectId: 'p2' })], 'p1'), []);
});

// ---- collapsible project list ----
const nested = [project('a'), project('b'), project('a1', { parentId: 'a' }), project('a1x', { parentId: 'a1' }), project('a2', { parentId: 'a' })];
const visible = (open) => collapsibleRows(tree(nested), new Set(open)).map(({ item, depth, hasChildren, open: isOpen }) => [item.id, depth, hasChildren, isOpen]);
test('everything starts collapsed: only top-level projects show', () => {
  assert.deepEqual(visible([]), [['a', 0, true, false], ['b', 0, false, false]]);
});
test('opening a project shows its subprojects, still collapsed themselves', () => {
  assert.deepEqual(visible(['a']), [['a', 0, true, true], ['a1', 1, true, false], ['a2', 1, false, false], ['b', 0, false, false]]);
});
test('opening a subproject too shows the next level', () => {
  assert.deepEqual(visible(['a', 'a1']), [['a', 0, true, true], ['a1', 1, true, true], ['a1x', 2, false, false], ['a2', 1, false, false], ['b', 0, false, false]]);
});
test('closing a project hides everything below it, even subprojects left open', () => {
  assert.deepEqual(visible(['a1']), [['a', 0, true, false], ['b', 0, false, false]]);
});
test('a project without subprojects is never marked open', () => {
  assert.deepEqual(visible(['b']), [['a', 0, true, false], ['b', 0, false, false]]);
});
test('an empty list stays empty', () => {
  assert.deepEqual(collapsibleRows([], new Set(['a'])), []);
});

// ---- a task's subtasks ----
test('subtreeRows lists everything under a task, depth-first, its own subtasks at depth 0', () => {
  const tasks = [task('t'), task('a', { parentId: 't' }), task('b', { parentId: 't' }), task('a1', { parentId: 'a' }), task('other')];
  assert.deepEqual(rows(subtreeRows(tasks, 't')), [['a', 0], ['a1', 1], ['b', 0]]);
});
test('subtreeRows of a task with no subtasks is empty', () => {
  assert.deepEqual(subtreeRows([task('t')], 't'), []);
});
test('subtreeRows stops at a loop', () => {
  const tasks = [task('t', { parentId: 'b' }), task('b', { parentId: 't' })];
  assert.deepEqual(rows(subtreeRows(tasks, 't')), [['b', 0]]);
});

// ---- moving a task ----
test('a task can move under any other task in its project', () => {
  const tasks = [task('a'), task('b'), task('b1', { parentId: 'b' }), task('x', { projectId: 'p2' })];
  assert.deepEqual(rows(moveTargets(tasks, tasks[0])), [['b', 0], ['b1', 1]]);
});
test('a task cannot move under itself or anything below it', () => {
  const tasks = [task('a'), task('a1', { parentId: 'a' }), task('a1x', { parentId: 'a1' }), task('b')];
  assert.deepEqual(rows(moveTargets(tasks, tasks[0])), [['b', 0]]);
});
test('a new task (no id yet) can go under any task in the project', () => {
  const tasks = [task('a'), task('a1', { parentId: 'a' })];
  assert.deepEqual(rows(moveTargets(tasks, { projectId: 'p1' })), [['a', 0], ['a1', 1]]);
});

// ---- project status ----
test('projects are Active or Completed', () => {
  assert.deepEqual(PROJECT_STATUS, { active: 'Active', completed: 'Completed' });
});
test('a project with no subprojects can be completed', () => {
  assert.equal(completeBlocker(project('p1'), [project('p1')]), '');
});
test('a project can be completed once all its subprojects are', () => {
  const projects = [project('p1'), project('s1', { parentId: 'p1', status: 'completed' }), project('s2', { parentId: 'p1', status: 'completed' })];
  assert.equal(completeBlocker(projects[0], projects), '');
});
test('a project cannot be completed while a subproject is open, and says which', () => {
  const projects = [project('p1'), project('Paint', { parentId: 'p1' }), project('Done one', { parentId: 'p1', status: 'completed' })];
  assert.equal(completeBlocker(projects[0], projects), 'Complete its subproject first: “Paint”.');
  const more = [...projects, project('Clean', { parentId: 'p1' })];
  assert.equal(completeBlocker(projects[0], more), 'Complete its 2 open subprojects first: “Paint”, “Clean”.');
});
test('only direct subprojects are checked, since they each need their own to be complete first', () => {
  const projects = [project('p1'), project('s', { parentId: 'p1', status: 'completed' }), project('deep', { parentId: 's' })];
  assert.equal(completeBlocker(projects[0], projects), '');
});
test('a subproject cannot be reopened while its parent is completed', () => {
  const projects = [project('Parent', { status: 'completed' }), project('s', { parentId: 'Parent', status: 'completed' })];
  assert.equal(reopenBlocker(projects[1], projects), 'Reopen “Parent” first. A completed project can\'t have open subprojects.');
});
test('a subproject of an active project, or a top-level project, can be reopened', () => {
  const projects = [project('Parent'), project('s', { parentId: 'Parent', status: 'completed' }), project('top', { status: 'completed' })];
  assert.equal(reopenBlocker(projects[1], projects), '');
  assert.equal(reopenBlocker(projects[2], projects), '');
});
test("a subproject's checkbox works for its creator or an admin once nothing blocks it", () => {
  const projects = [project('Parent', { createdBy: 'pat' }), project('s', { parentId: 'Parent', createdBy: 'ann' })];
  assert.equal(projectCheckBlocker(projects[1], projects, { uid: 'ann' }), '');
  assert.equal(projectCheckBlocker(projects[1], projects, { uid: 'bob', isAdmin: true }), '');
});
test("anyone else can't tick or untick a subproject, and is told who can", () => {
  const open = project('s', { createdBy: 'ann' });
  const done = project('s', { createdBy: 'ann', status: 'completed' });
  assert.equal(projectCheckBlocker(open, [open], { uid: 'pat' }), 'Only whoever started this project can mark it complete.');
  assert.equal(projectCheckBlocker(done, [done], { uid: 'pat' }), 'Only whoever started this project can reopen it.');
});
test("a subproject can't be ticked while its own subprojects are open, and says which", () => {
  const projects = [project('s'), project('Paint', { parentId: 's' })];
  assert.equal(projectCheckBlocker(projects[0], projects, { uid: 'owner' }), 'Complete its subproject first: “Paint”.');
});
test("a completed subproject can't be unticked while the project above it is completed", () => {
  const projects = [project('Parent', { status: 'completed' }), project('s', { parentId: 'Parent', status: 'completed' })];
  assert.equal(projectCheckBlocker(projects[1], projects, { uid: 'owner' }), 'Reopen “Parent” first. A completed project can\'t have open subprojects.');
});
test('ticking completes a project, and unticking reopens it', () => {
  assert.equal(projectStatusWhenChecked(true), 'completed');
  assert.equal(projectStatusWhenChecked(false), 'active');
});
test('an active project offers Mark Complete, and pressing Completed on a completed one reopens it', () => {
  assert.deepEqual(projectStatusButton(project('p1')), { label: 'Mark Complete', status: 'completed' });
  assert.deepEqual(projectStatusButton(project('p1', { status: 'completed' })), { label: 'Completed', status: 'active' });
});
test('subprojects can only be added to an active project', () => {
  assert.equal(canAddSubproject(project('p1')), true);
  assert.equal(canAddSubproject(project('p1', { status: 'completed' })), false);
});

// ---- permissions ----
test('only the project creator or an admin can manage a project', () => {
  const p = project('p1', { createdBy: 'ann' });
  assert.equal(canManageProject(p, { uid: 'ann' }), true);
  assert.equal(canManageProject(p, { uid: 'bob' }), false);
  assert.equal(canManageProject(p, { uid: 'bob', isAdmin: true }), true);
});

const parent = task('parent', { createdBy: 'pat' });
const sub = task('sub', { parentId: 'parent', createdBy: 'sam', assigneeId: 'hal' });
const ctxFor = (uid, isAdmin = false) => ({
  uid,
  isAdmin,
  taskById: new Map([[parent.id, parent], [sub.id, sub]]),
  projectById: new Map([['p1', project('p1', { createdBy: 'owner' })]]),
});

test('the creator, the creator of the task above, and the project creator can edit a task', () => {
  for (const uid of ['sam', 'pat', 'owner']) assert.equal(canEditTask(sub, ctxFor(uid)), true, uid);
});
test('whoever holds a task cannot edit it', () => {
  assert.equal(canEditTask(sub, ctxFor('hal')), false);
});
test("the holder and the owners can change a task's status; others cannot", () => {
  for (const uid of ['hal', 'sam', 'pat', 'owner']) assert.equal(canChangeStatus(sub, ctxFor(uid)), true, uid);
  assert.equal(canChangeStatus(sub, ctxFor('stranger')), false);
  assert.equal(canChangeStatus(sub, ctxFor('stranger', true)), false);
});
test('anyone else cannot edit a task, and neither can an admin', () => {
  assert.equal(canEditTask(sub, ctxFor('stranger')), false);
  assert.equal(canEditTask(sub, ctxFor('stranger', true)), false);
});
test('a top-level task has no task above it', () => {
  assert.equal(canEditTask(parent, ctxFor('pat')), true);
  assert.equal(canEditTask(parent, ctxFor('sam')), false);
});
test('the creators and admins can delete a task, but its holder alone cannot', () => {
  for (const uid of ['sam', 'pat', 'owner']) assert.equal(canDeleteTask(sub, ctxFor(uid)), true, uid);
  assert.equal(canDeleteTask(sub, ctxFor('stranger', true)), true);
  assert.equal(canDeleteTask(sub, ctxFor('hal')), false);
  assert.equal(canDeleteTask(sub, ctxFor('stranger')), false);
});

// ---- paths ----
test('projects and tasks open at their own addresses', () => {
  assert.equal(projectPath('p1'), '/projects/p1');
  assert.equal(taskPath({ id: 'sub', projectId: 'p1', parentId: 'parent' }), '/projects/p1/tasks/sub');
});
test('a new task does not open: its form goes back to the project it was opened from', () => {
  assert.equal(taskFormReturnPath({ task: null, above: null, projectId: 'p1' }), '/projects/p1');
});
test('a new subtask does not open: its form goes back to the task it is under', () => {
  assert.equal(taskFormReturnPath({ task: null, above: { id: 'parent', projectId: 'p1' }, projectId: 'p1' }), '/projects/p1/tasks/parent');
});
test('editing a task goes back to the task', () => {
  assert.equal(taskFormReturnPath({ task: { id: 't1', projectId: 'p1' }, above: null, projectId: 'p1' }), '/projects/p1/tasks/t1');
});
test('a new project does not open: its form goes back to the projects list, or to the parent for a subproject', () => {
  assert.equal(projectFormReturnPath(undefined), '/projects');
  assert.equal(projectFormReturnPath('parent'), '/projects/parent');
});
test('dialogs over a page count as that page', () => {
  assert.equal(pageOf('/projects/p1/tasks/t1'), '/projects/p1');
  assert.equal(pageOf('/projects/p1/tasks/t1/edit'), '/projects/p1');
  assert.equal(pageOf('/projects/p1/tasks/t1/subtasks/new'), '/projects/p1');
  assert.equal(pageOf('/projects/p1/tasks/new'), '/projects/p1');
  assert.equal(pageOf('/projects/p1/subprojects/new'), '/projects/p1');
  assert.equal(pageOf('/projects/p1/edit'), '/projects/p1');
  assert.equal(pageOf('/projects/new'), '/projects');
  assert.equal(pageOf('/me/edit'), '/me');
});
test('different pages stay different', () => {
  assert.equal(pageOf('/projects/p1'), '/projects/p1');
  assert.equal(pageOf('/projects/p2'), '/projects/p2');
  assert.equal(pageOf('/calendar'), '/calendar');
});
