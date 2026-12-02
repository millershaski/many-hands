import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase.js';
import { memberProfile, profileFromBan } from './members.js';

// Firestore queues writes while offline and their promises never settle, which would
// leave buttons spinning. Fail straight away instead, so two people can't both "take" a task.
function requireOnline() {
  if (navigator.onLine === false) {
    throw Object.assign(new Error('offline'), { code: 'app/offline' });
  }
}

export async function saveNewMember(uid, details) {
  await setDoc(doc(db, 'members', uid), { ...memberProfile(details), createdAt: serverTimestamp() });
}

export async function updateMember(uid, patch) {
  requireOnline();
  await updateDoc(doc(db, 'members', uid), patch);
}

// A new project, or a subproject when parentId is set. Projects always start out active.
// It shows in the app straight away; saved settles once the server has it (or turns it down).
export function addProject(uid, { name, description, parentId, dueDate }) {
  requireOnline();
  const ref = doc(collection(db, 'projects'));
  const saved = setDoc(ref, {
    name,
    description,
    parentId: parentId || null,
    dueDate: dueDate || null,
    status: 'active',
    createdBy: uid,
    createdAt: serverTimestamp(),
  });
  return { id: ref.id, saved };
}

// The same, waiting until the server has it.
export async function createProject(uid, fields) {
  const { id, saved } = addProject(uid, fields);
  await saved;
  return id;
}

export async function updateProject(id, patch) {
  requireOnline();
  await updateDoc(doc(db, 'projects', id), patch);
}

// icon is one of PROJECT_ICONS (project-look.js), or null to go back to the automatic icon.
export async function setProjectIcon(id, icon) {
  requireOnline();
  await updateDoc(doc(db, 'projects', id), { icon: icon || deleteField() });
}

// Its subprojects, tasks and subtasks disappear from the app along with it (see hierarchy.js).
export async function deleteProject(id) {
  requireOnline();
  await deleteDoc(doc(db, 'projects', id));
}

// A task, or a subtask when parentId is set (the task it sits under, in the same project).
// It shows in the app straight away; saved settles once the server has it (or turns it down).
export function addTask(uid, { projectId, parentId, title, description, status, assigneeId, dueDate }) {
  requireOnline();
  const ref = doc(collection(db, 'tasks'));
  const saved = setDoc(ref, {
    projectId,
    parentId: parentId || null,
    title,
    description,
    status,
    assigneeId,
    dueDate: dueDate || null,
    createdBy: uid,
    createdAt: serverTimestamp(),
  });
  return { id: ref.id, saved };
}

// The same, waiting until the server has it.
export async function createTask(uid, fields) {
  const { id, saved } = addTask(uid, fields);
  await saved;
  return id;
}

export async function updateTask(id, patch) {
  requireOnline();
  await updateDoc(doc(db, 'tasks', id), patch);
}

export async function takeTask(id, uid) {
  requireOnline();
  try {
    await updateDoc(doc(db, 'tasks', id), { assigneeId: uid });
  } catch (e) {
    // The rules only let this fail when someone else claimed it first.
    if (e.code === 'permission-denied') {
      throw Object.assign(new Error('taken'), { code: 'app/already-taken' });
    }
    throw e;
  }
}

// Its subtasks disappear from the app along with it (see hierarchy.js).
export async function deleteTask(id) {
  requireOnline();
  await deleteDoc(doc(db, 'tasks', id));
}

export async function addComment(uid, taskId, text) {
  requireOnline();
  const ref = await addDoc(collection(db, 'comments'), {
    taskId,
    authorId: uid,
    text,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateComment(id, text) {
  requireOnline();
  await updateDoc(doc(db, 'comments', id), { text });
}

export async function deleteComment(id) {
  requireOnline();
  await deleteDoc(doc(db, 'comments', id));
}

// ---- Admin ----

// Removes a member: records the ban, deletes their profile, and frees the tasks they held.
// Their login still exists, but the rules refuse everything they try while the ban is in place.
export async function kickMember(adminUid, member, heldTaskIds) {
  requireOnline();
  const batch = writeBatch(db);
  batch.set(doc(db, 'bans', member.id), {
    name: member.name,
    email: member.email,
    phone: member.phone,
    memberCreatedAt: member.createdAt,
    bannedBy: adminUid,
    createdAt: serverTimestamp(),
  });
  heldTaskIds.forEach((id) => batch.update(doc(db, 'tasks', id), { assigneeId: null }));
  batch.delete(doc(db, 'members', member.id));
  await batch.commit();
}

// Lets a removed person back in and puts their profile back exactly as it was.
// Their old tasks stay Unclaimed: someone else may have taken them since.
export async function unbanMember(ban) {
  requireOnline();
  const batch = writeBatch(db);
  batch.delete(doc(db, 'bans', ban.id));
  const profile = profileFromBan(ban);
  if (profile) batch.set(doc(db, 'members', ban.id), profile);
  await batch.commit();
}

// ---- Side pane ----

// Saves this member's own side pane list (see side-pane.js). Not tied to being online: it's only
// a preference, so it can wait in Firestore's queue until the connection comes back.
export async function saveSidePane(uid, { pinned, seen }) {
  await setDoc(doc(db, 'sidePanes', uid), { pinned, seen });
}
