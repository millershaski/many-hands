// What the assistant can do, worked out without touching the database, so it can be tested.
// It acts as the signed-in member, so the Firestore rules still decide in the end. The checks here mirror
// those rules so the assistant can refuse up front, say why, and offer something the member can do instead.
// tools.js runs the confirmed actions.
import { canChangeStatus } from '../lib/hierarchy.js';

export const TASK_STATUS = { todo: 'To do', doing: 'In Progress', done: 'Done' };
export const READ_TOOLS = new Set(['find_tasks']);
export const WRITE_TOOLS = new Set(['take_task', 'set_my_task_status', 'add_comment']);
const COMMENT_MAX = 2000;
const FIND_LIMIT = 15;

export function parseArgs(raw) {
  try {
    const value = JSON.parse(raw || '{}');
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

// ctx: { uid, isAdmin, tasks, taskById, projectById, nameOf }. tasks are the visible ones (see hierarchy.js),
// so anything under a deleted project or task is already gone.
const findTask = (ctx, id) => (typeof id === 'string' ? ctx.taskById.get(id) : undefined);
const holderName = (ctx, task) => (task.assigneeId === ctx.uid ? 'you' : task.assigneeId ? ctx.nameOf(task.assigneeId) : 'no one');

const commentInstead = (title, who) => ({
  label: `Leave ${who} a comment instead`,
  draft: `Comment on “${title}”: `,
});

// Read-only search over the data the app already loaded (the same live listeners every screen uses).
export function findTasks(args, ctx) {
  const query = typeof args?.query === 'string' ? args.query.trim().toLowerCase() : '';
  const scope = ['needs_someone', 'mine', 'all'].includes(args?.scope) ? args.scope : 'all';
  const status = TASK_STATUS[args?.status] ? args.status : null;
  const rows = [];
  for (const task of ctx.tasks) {
    const project = ctx.projectById.get(task.projectId);
    const parent = task.parentId ? ctx.taskById.get(task.parentId) : null;
    if (scope === 'needs_someone' && (task.assigneeId || task.status === 'done')) continue;
    if (scope === 'mine' && task.assigneeId !== ctx.uid) continue;
    if (status && task.status !== status) continue;
    const text = `${task.title} ${task.description || ''} ${project?.name || ''} ${parent?.title || ''}`.toLowerCase();
    if (query && !text.includes(query)) continue;
    rows.push({
      task_id: task.id,
      title: task.title,
      project: project?.name,
      ...(parent && { subtask_of: parent.title }),
      status: TASK_STATUS[task.status],
      held_by: holderName(ctx, task),
    });
  }
  return { count: rows.length, tasks: rows.slice(0, FIND_LIMIT) };
}

// Turns a proposed action into a card: { status: 'pending', ... } or { status: 'refused', reason, alternative }.
export function planAction(name, rawArgs, ctx) {
  const args = parseArgs(rawArgs);
  const refuse = (reason, alternative = null) => ({ status: 'refused', reason, alternative });
  if (!args) return refuse("I couldn't read that request. Try asking again in different words.");

  const task = findTask(ctx, args.task_id);
  if (!task) return refuse("I can't find that task. It, or the project or task it was part of, may have been deleted.");
  const base = { taskId: task.id, projectId: task.projectId, title: task.title };
  const holder = task.assigneeId ? ctx.nameOf(task.assigneeId) : null;

  if (name === 'take_task') {
    if (task.assigneeId === ctx.uid) return refuse(`“${task.title}” is already yours.`);
    if (task.assigneeId) {
      return refuse(
        `${holder} already holds “${task.title}”. Only someone who holds a task, or set it up, can change it.`,
        commentInstead(task.title, holder.split(' ')[0]),
      );
    }
    return {
      ...base,
      status: 'pending',
      kind: 'take',
      summary: `Take “${task.title}”?`,
      detail: "It will be assigned to you, and you'll be able to change it.",
    };
  }

  if (name === 'set_my_task_status') {
    const next = args.status;
    if (!TASK_STATUS[next]) return refuse('That isn\'t a status I know. Tasks can be To do, In Progress or Done.');
    if (!task.assigneeId) {
      return refuse(
        `Nobody holds “${task.title}” yet. A task needs someone before its status can change.`,
        { label: 'Take it first', draft: `Take “${task.title}”` },
      );
    }
    if (!canChangeStatus(task, ctx)) {
      return refuse(
        `Only ${holder}, or whoever set up “${task.title}”, can change it.`,
        commentInstead(task.title, holder.split(' ')[0]),
      );
    }
    if (task.status === next) return refuse(`“${task.title}” is already ${TASK_STATUS[next]}.`);
    return {
      ...base,
      status: 'pending',
      kind: 'status',
      next,
      summary: `Mark “${task.title}” as ${TASK_STATUS[next]}?`,
      detail: `It's ${TASK_STATUS[task.status]} now.`,
    };
  }

  if (name === 'add_comment') {
    const text = typeof args.text === 'string' ? args.text.trim() : '';
    if (!text) return refuse('A comment needs some text.');
    if (text.length > COMMENT_MAX) return refuse(`Comments can be up to ${COMMENT_MAX} characters.`);
    return {
      ...base,
      status: 'pending',
      kind: 'comment',
      text,
      summary: `Comment on “${task.title}”?`,
      detail: text,
    };
  }

  return refuse("That's not something I can do. You can do it from the task or project screen.");
}
