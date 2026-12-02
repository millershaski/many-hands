import { useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { useData } from '../lib/data.jsx';
import { friendlyError, useAction } from '../lib/errors.js';
import { addProject, updateProject } from '../lib/api.js';
import { notify } from '../lib/notices.js';
import { hasUnsavedChanges } from '../lib/forms.js';
import { canAddSubproject, canManageProject } from '../lib/hierarchy.js';
import { projectFormReturnPath } from '../lib/paths.js';
import { ConfirmRow, ErrorNote, FormHead, LockNote, Modal, firstName } from '../components/ui.jsx';

// mode: 'new' (a top-level project), 'sub' (a subproject of the project in the address), or 'edit'.
export default function ProjectForm({ mode = 'new' }) {
  const { projectId } = useParams();
  const { user, isAdmin } = useAuth();
  const { projectById, nameOf } = useData();
  const navigate = useNavigate();
  const isEdit = mode === 'edit';
  const project = isEdit ? projectById.get(projectId) : null;
  const parent = mode === 'sub' ? projectById.get(projectId) : null;
  const [name, setName] = useState(project?.name || '');
  const [description, setDescription] = useState(project?.description || '');
  const [dueDate, setDueDate] = useState(project?.dueDate || '');
  const { busy, error, run } = useAction();

  // What the form opened with, kept so closing can tell whether anything was changed.
  const initial = useRef({ name, description, dueDate }).current;
  const [discarding, setDiscarding] = useState(false);
  const dirty = hasUnsavedChanges(initial, { name, description, dueDate });

  const close = () => navigate(projectFormReturnPath(projectId));
  // Cancel, Esc and a backdrop click all come through here. A successful save closes directly.
  const requestClose = () => (dirty ? setDiscarding(true) : close());

  const title = isEdit ? 'Edit project' : parent ? 'New subproject' : 'New project';
  if ((isEdit && !project) || (mode === 'sub' && !parent)) {
    return (
      <Modal title={title} onClose={close}>
        <FormHead title="This project is gone." />
      </Modal>
    );
  }
  if (isEdit && !canManageProject(project, { uid: user.uid, isAdmin })) {
    return (
      <Modal title={title} onClose={close}>
        <FormHead title="Not yours to edit." />
        <div className="form"><LockNote>Only {firstName(nameOf(project.createdBy))} or an admin can edit this project.</LockNote></div>
      </Modal>
    );
  }
  if (parent && !canAddSubproject(parent)) {
    return (
      <Modal title={title} onClose={close}>
        <FormHead title="This project is completed." />
        <div className="form"><LockNote>Reopen “{parent.name}” before adding a subproject to it.</LockNote></div>
      </Modal>
    );
  }

  const submit = (e) => {
    e.preventDefault();
    const values = { name: name.trim(), description: description.trim(), dueDate: dueDate || null };
    run(async () => {
      if (isEdit) {
        await updateProject(project.id, values);
        close();
      } else {
        // It shows straight away, so the form closes without waiting for the server (see TaskForm).
        const { saved } = addProject(user.uid, { ...values, parentId: parent?.id });
        saved.catch((e) => notify(`“${values.name}” couldn't be created. ${friendlyError(e)}`));
        // The new project doesn't open: back to where the form was opened from.
        close();
      }
    });
  };

  const subtitle = isEdit ? 'Rename it, or change what it is about.'
    : parent ? null
    : 'A collection of tasks the group can pitch in on.';

  return (
    <Modal title={title} hideTitle onClose={requestClose}>
      <FormHead title={`${title}.`} subtitle={subtitle} />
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
      <form className="form" aria-label={title} onSubmit={submit}>
        <label className="lbl">Name
          <input className="field" type="text" required maxLength={80} data-autofocus placeholder="e.g. Spring Coat Drive" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="lbl">Description
          <textarea className="field" rows={4} maxLength={2000} placeholder="What's this about? Where?" value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
        <label className="lbl">Due date
          <input className="field" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          {dueDate && <button type="button" className="textlink small" onClick={() => setDueDate('')}>Clear date</button>}
        </label>
        <ErrorNote>{error}</ErrorNote>
        <button type="submit" className="pill pill-lg" disabled={busy}>
          {busy ? 'Saving…' : isEdit ? 'Save changes' : `Create ${parent ? 'subproject' : 'project'}`}
        </button>
      </form>
    </Modal>
  );
}
