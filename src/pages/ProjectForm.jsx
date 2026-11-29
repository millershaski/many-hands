import { useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { useData } from '../lib/data.jsx';
import { useAction } from '../lib/errors.js';
import { createProject, updateProject } from '../lib/api.js';
import { hasUnsavedChanges } from '../lib/forms.js';
import { canAddSubproject, canManageProject } from '../lib/hierarchy.js';
import { projectPath } from '../lib/paths.js';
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
  const { busy, error, run } = useAction();

  // What the form opened with, kept so closing can tell whether anything was changed.
  const initial = useRef({ name, description }).current;
  const [discarding, setDiscarding] = useState(false);
  const dirty = hasUnsavedChanges(initial, { name, description });

  const close = () => navigate(projectId ? projectPath(projectId) : '/projects');
  // Cancel, Esc and a backdrop click all come through here. A successful save navigates directly.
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
    const values = { name: name.trim(), description: description.trim() };
    run(async () => {
      if (isEdit) {
        await updateProject(project.id, values);
        close();
      } else {
        const id = await createProject(user.uid, { ...values, parentId: parent?.id });
        navigate(projectPath(id));
      }
    });
  };

  const subtitle = isEdit ? 'Rename it, or change what it is about.'
    : parent ? `A part of “${parent.name}” that has to be completed before it can be.`
    : 'A collection of tasks the group can pitch in on.';

  return (
    <Modal title={title} onClose={requestClose}>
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
          <input className="field" type="text" required maxLength={80} placeholder="e.g. Spring Coat Drive" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="lbl">Description
          <textarea className="field" rows={4} maxLength={2000} placeholder="What's this about? Where?" value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
        {!isEdit && (
          <p className="note-box">
            Anyone can add tasks to it. You, or an admin, can rename, complete or delete it,
            and edit any task in it.
          </p>
        )}
        <ErrorNote>{error}</ErrorNote>
        <button type="submit" className="pill pill-lg" disabled={busy}>
          {busy ? 'Saving…' : isEdit ? 'Save changes' : `Create ${parent ? 'subproject' : 'project'}`}
        </button>
      </form>
    </Modal>
  );
}
