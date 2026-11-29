// Runs the assistant's confirmed actions, only through the app's existing functions in src/lib/api.js.
// What it may do, and the cards it shows, are worked out in plan.js.
import { addComment, deleteComment, takeTask, updateTask } from '../lib/api.js';
import { TASK_STATUS, planAction } from './plan.js';

export { READ_TOOLS, TASK_STATUS, WRITE_TOOLS, findTasks, parseArgs, planAction } from './plan.js';

// Runs a confirmed action. Checks again first, because the task may have changed since the card appeared.
export async function runAction(action, ctx) {
  const fresh = planAction(action.name, action.args, ctx);
  if (fresh.status !== 'pending') {
    throw Object.assign(new Error('refused'), { friendly: fresh.reason });
  }
  const task = ctx.taskById.get(action.taskId);
  if (action.kind === 'take') {
    await takeTask(task.id, ctx.uid);
    return { undo: { prevStatus: task.status }, done: `You took “${task.title}”.` };
  }
  if (action.kind === 'status') {
    await updateTask(task.id, { status: fresh.next });
    return { undo: { prevStatus: task.status }, done: `“${task.title}” is now ${TASK_STATUS[fresh.next]}.` };
  }
  if (action.kind === 'comment') {
    const commentId = await addComment(ctx.uid, task.id, fresh.text);
    return { undo: { commentId }, done: `Comment posted on “${task.title}”.` };
  }
  throw new Error('unknown action');
}

// Undo, also through the existing functions: the same calls as "Give it back", the status control, and deleting a comment.
export async function undoAction(action) {
  const { kind, taskId, undo } = action;
  if (kind === 'take') await updateTask(taskId, { assigneeId: null, status: undo.prevStatus });
  else if (kind === 'status') await updateTask(taskId, { status: undo.prevStatus });
  else if (kind === 'comment') await deleteComment(undo.commentId);
  else throw new Error('unknown action');
}
