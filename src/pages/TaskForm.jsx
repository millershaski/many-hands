
import { useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { useData } from '../lib/data.jsx';
import { useAction } from '../lib/errors.js';
import { createTask, updateTask } from '../lib/api.js';
import { hasUnsavedChanges } from '../lib/forms.js';
import { canEditTask, moveTargets } from '../lib/hierarchy.js';
import { projectPath, taskPath } from '../lib/paths.js';
import {
  Avatar,
  ConfirmRow,
  ErrorNote,
  FormHead,
  LockNote,
  Modal,
  Segmented,
  TASK_STATUS,
  firstName,
  workloadLabel,
} from '../components/ui.jsx';

// mode: 'new' (a task in the project in the address), 'sub' (a subtask of the task in the
// address), or 'edit' (the task in the address).
export default function TaskForm({ mode = 'new' }) {
  const { projectId, taskId } = useParams();
  const { user, isAdmin } = useAuth();
  const { tasks, taskById, projectById, members, nameOf, activeTaskCount } = useData();
  const navigate = useNavigate();

  const isEdit = mode === 'edit';
  const task = isEdit ? taskById.get(taskId) : null;
  const above = mode === 'sub' ? taskById.get(taskId) : null;

  const [title, setTitle] = useState(task?.title || '');
  const [description, setDescription] = useState(task?.description || '');
  const [status, setStatus] = useState(task?.status || 'todo');
  const [assigneeId, setAssigneeId] = useState(task?.assigneeId ?? '');
  const [dueDate, setDueDate] = useState(task?.dueDate || '');
  // '' means a main task of the project, with nothing above it.
  const [parentId, setParentId] = useState((isEdit ? task?.parentId : above?.id) || '');

  // Software Change 2:
  // Track whether the user clicked Clear date.
  const [dateCleared, setDateCleared] = useState(false);

  const { busy, error, run } = useAction();

  // Remember the original form values so we can detect unsaved changes.
  const current = {
    title,
    description,
    status,
    assigneeId,
    dueDate,
    parentId,
  };

  const initial = useRef(current).current;
  const [discarding, setDiscarding] = useState(false);
  const dirty = hasUnsavedChanges(initial, current);

  // Back to where the form was opened from.
  const close = () => navigate(task ? taskPath(task) : above ? taskPath(above) : projectPath(projectId));

  // Warn users before discarding unsaved changes.
  const requestClose = () =>
    dirty ? setDiscarding(true) : close();

  if ((isEdit && !task) || (mode === 'sub' && !above) || !projectById.get(projectId)) {
    return (
      <Modal title={isEdit ? 'Edit task' : 'New task'} onClose={close}>
        <FormHead title="This task is gone." />
      </Modal>
    );
  }

  // The holder, or whoever created the task, the task above it, or the project.
  if (isEdit && !canEditTask(task, { uid: user.uid, isAdmin, taskById, projectById })) {
    return (
      <Modal title="Edit task" onClose={close}>
        <FormHead title="Not yours to edit." />

        <div className="form">
          <LockNote>
            {task.assigneeId
              ? `${firstName(nameOf(task.assigneeId))} holds this task, so only they and whoever set it up can edit it.`
              : 'Take this task first, then you can edit it.'}
          </LockNote>
        </div>
      </Modal>
    );
  }

  // Display the current user first in the assignment list.
  const people = [...members].sort(
    (a, b) => (b.id === user.uid) - (a.id === user.uid)
  );

  // Any task in the project except this one and the tasks under it.
  const places = moveTargets(tasks, task || { projectId });

  const unassigned = assigneeId === '';

  const holder = unassigned
    ? null
    : assigneeId === user.uid
      ? 'you'
      : firstName(nameOf(assigneeId));

  // Software Change 2:
  // Clear the date locally and explain that saving is required.
  const clearDueDate = () => {
    setDueDate('');
    setDateCleared(true);
  };

  // Software Change 2:
  // Selecting a new date removes the cleared-date confirmation.
  const changeDueDate = (e) => {
    setDueDate(e.target.value);
    setDateCleared(false);
  };

  const submit = (e) => {
    e.preventDefault();

    const values = {
      title: title.trim(),
      description: description.trim(),
      assigneeId: assigneeId || null,
      dueDate: dueDate || null,
      parentId: parentId || null,

      // An unassigned task cannot be underway.
      status: unassigned ? 'todo' : status,
    };

    run(async () => {
      if (isEdit) {
        await updateTask(task.id, values);

        // Return to the task details after saving.
        close();
      } else {
        const id = await createTask(user.uid, {
          ...values,
          projectId,
        });

        navigate(taskPath({ id, projectId }));
      }
    });
  };

  return (
    <Modal
      title={isEdit ? 'Edit task' : above ? 'New subtask' : 'New task'}
      onClose={requestClose}
    >
      <FormHead
        title={isEdit ? 'Edit task.' : above ? 'New subtask.' : 'New task.'}
        subtitle={
          isEdit
            ? 'You can change anything on this task, including which task it sits under.'
            : above
              ? `A smaller step of “${above.title}”.`
              : 'Add something the group needs done.'
        }
      />

      {discarding && (
        <div className="form">
          <ConfirmRow
            question="Discard changes?"
            confirmLabel="Discard"
            cancelLabel="Keep editing"
            autoFocusCancel
            onConfirm={close}
            onCancel={() => setDiscarding(false)}
          />
        </div>
      )}

      <form
        className="form"
        aria-label={isEdit ? 'Edit task' : above ? 'New subtask' : 'New task'}
        onSubmit={submit}
      >
        <label className="lbl">
          Title

          <input
            className="field"
            type="text"
            required
            maxLength={120}
            placeholder="e.g. Bring 2 folding tables"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>

        <label className="lbl">
          Description

          <textarea
            className="field"
            rows={4}
            maxLength={2000}
            placeholder="What does this involve? Where?"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>

        {/* Software Change 2: Due date confirmation */}
        <label className="lbl">
          Due date

          <input
            className="field"
            type="date"
            value={dueDate}
            onChange={changeDueDate}
          />

          <span className="hint">
            Optional.{' '}

            {dueDate && (
              <button
                type="button"
                className="textlink small"
                onClick={clearDueDate}
              >
                Clear date
              </button>
            )}
          </span>

          {dateCleared && (
            <span role="status" className="hint">
              Due date cleared. Save changes to apply.
            </span>
          )}
        </label>

        <label className="lbl">
          Subtask of

          <select
            className="field"
            value={parentId}
            onChange={(e) => setParentId(e.target.value)}
          >
            <option value="">Nothing: a main task of the project</option>
            {places.map(({ item, depth }) => (
              <option key={item.id} value={item.id}>
                {'\u00a0\u00a0'.repeat(depth)}{item.title}
              </option>
            ))}
          </select>

          <span className="hint">Put it under another task to make it a subtask of that task.</span>
        </label>

        {!unassigned && (
          <Segmented
            label="Status"
            name="task-form-status"
            options={TASK_STATUS}
            value={status}
            onChange={setStatus}
          />
        )}

        <fieldset className="assign">
          <legend className="field-label">
            Assign to
          </legend>

          <div className="assign-list">
            <label className="assign-row">
              <input
                type="radio"
                name="assignee"
                checked={unassigned}
                onChange={() => setAssigneeId('')}
              />

              <span
                className="avatar avatar-none"
                aria-hidden="true"
              >
                ?
              </span>

              <span className="assign-name">
                Leave unassigned
                <small>Anyone can take it</small>
              </span>
            </label>

            {people.map((p) => (
              <label className="assign-row" key={p.id}>
                <input
                  type="radio"
                  name="assignee"
                  checked={assigneeId === p.id}
                  onChange={() => setAssigneeId(p.id)}
                />

                <Avatar
                  id={p.id}
                  name={p.name}
                  size={34}
                />

                <span className="assign-name">
                  {/* Member Workload Indicator */}
                  {p.name} {workloadLabel(activeTaskCount(p.id))}

                  {p.id === user.uid && (
                    <small>You</small>
                  )}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        {!isEdit && (
          <p className="note-box">
            {unassigned
              ? 'You can create a task for anyone. Whoever takes it can then edit it and change its status, and so can you, since you created it.'
              : holder === 'you'
                ? "You'll hold it, so you can edit it and change its status."
                : <>You can create a task for anyone. <strong>{holder}</strong> will hold it and can edit it and change its status, and so can you, since you created it.</>}
          </p>
        )}

        <ErrorNote>{error}</ErrorNote>

        <button
          type="submit"
          className="pill pill-lg"
          disabled={busy}
        >
          {busy
            ? 'Saving…'
            : isEdit
              ? 'Save changes'
              : `Create ${above ? 'subtask' : 'task'}`}
        </button>
      </form>
    </Modal>
  );
}
