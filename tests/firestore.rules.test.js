// Firestore security rules tests. Run with: npm run test:rules
// (starts the Firestore emulator; needs Java 21 or newer).
import test, { before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails,
} from '@firebase/rules-unit-testing';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  deleteField,
  serverTimestamp,
  Timestamp,
  writeBatch,
} from 'firebase/firestore';

let env;
const when = Timestamp.fromDate(new Date('2026-01-01'));

const asUser = (id) => env.authenticatedContext(id, { email: `${id}@example.com` }).firestore();
const signedOut = () => env.unauthenticatedContext().firestore();

const member = (id, extra = {}) => ({
  name: id,
  email: `${id}@example.com`,
  phone: '(555) 555-0100',
  createdAt: serverTimestamp(),
  ...extra,
});
const project = (createdBy, extra = {}) => ({
  name: 'Food drive',
  description: 'Saturday',
  parentId: null,
  status: 'active',
  createdBy,
  createdAt: serverTimestamp(),
  ...extra,
});
const task = (createdBy, assigneeId, extra = {}) => ({
  projectId: 'proj1',
  parentId: null,
  title: 'Bring coffee',
  description: '',
  status: 'todo',
  assigneeId,
  createdBy,
  createdAt: serverTimestamp(),
  ...extra,
});
const comment = (authorId, extra = {}) => ({
  taskId: 'assigned',
  authorId,
  text: 'Thanks!',
  createdAt: serverTimestamp(),
  ...extra,
});

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-many-hands',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});

after(async () => {
  await env.cleanup();
});

// Seed: pam created project proj1. tom created the top-level tasks "parent" (unclaimed),
// "assigned" (held by alice) and "open" (unclaimed). sue created "sub", a subtask of "parent",
// held by alice. alice wrote comment1 on "assigned". root and root2 are admins.
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    for (const id of ['alice', 'bob', 'pam', 'tom', 'sue', 'root', 'root2']) {
      await setDoc(doc(db, `members/${id}`), member(id, { createdAt: when }));
    }
    await setDoc(doc(db, 'projects/proj1'), project('pam', { createdAt: when }));
    await setDoc(doc(db, 'tasks/parent'), task('tom', null, { createdAt: when }));
    await setDoc(doc(db, 'tasks/assigned'), task('tom', 'alice', { createdAt: when }));
    await setDoc(doc(db, 'tasks/open'), task('tom', null, { createdAt: when }));
    await setDoc(doc(db, 'tasks/sub'), task('sue', 'alice', { parentId: 'parent', createdAt: when }));
    await setDoc(doc(db, 'comments/comment1'), comment('alice', { createdAt: when }));
    await setDoc(doc(db, 'admins/root'), {});
    await setDoc(doc(db, 'admins/root2'), {});
  });
});

// ---- signed-out access ----
for (const path of ['members/alice', 'projects/proj1', 'tasks/open', 'tasks/sub', 'comments/comment1']) {
  test(`signed-out user cannot read ${path}`, async () => {
    await assertFails(getDoc(doc(signedOut(), path)));
  });
  test(`signed-in user can read ${path}`, async () => {
    await assertSucceeds(getDoc(doc(asUser('bob'), path)));
  });
}

// ---- members ----
test('member can create their own doc', async () => {
  await assertSucceeds(setDoc(doc(asUser('carol'), 'members/carol'), member('carol')));
});
test('member cannot create a doc under another uid', async () => {
  await assertFails(setDoc(doc(asUser('bob'), 'members/carol'), member('carol', { email: 'bob@example.com' })));
});
test('member doc must use the login email on create', async () => {
  await assertFails(setDoc(doc(asUser('carol'), 'members/carol'), member('carol', { email: 'alice@example.com' })));
});
test('owner can update their profile', async () => {
  await assertSucceeds(updateDoc(doc(asUser('alice'), 'members/alice'), { phone: '(555) 555-0199' }));
});
test('non-owner cannot update a profile', async () => {
  await assertFails(updateDoc(doc(asUser('bob'), 'members/alice'), { phone: '(555) 555-0199' }));
});
test('profile email cannot be set to something other than the login email', async () => {
  await assertFails(updateDoc(doc(asUser('alice'), 'members/alice'), { email: 'bob@example.com' }));
});
test('owner can delete their profile, non-owner cannot', async () => {
  await assertFails(deleteDoc(doc(asUser('bob'), 'members/alice')));
  await assertSucceeds(deleteDoc(doc(asUser('alice'), 'members/alice')));
});
test('member validation: missing field, extra field, and too-long name fail', async () => {
  const db = asUser('carol');
  const { phone, ...noPhone } = member('carol');
  await assertFails(setDoc(doc(db, 'members/carol'), noPhone));
  await assertFails(setDoc(doc(db, 'members/carol'), member('carol', { admin: true })));
  await assertFails(setDoc(doc(db, 'members/carol'), member('carol', { name: 'x'.repeat(81) })));
});
test('member phone must be a 10-digit number in (555) 123-4567 format', async () => {
  const db = asUser('carol');
  await assertFails(setDoc(doc(db, 'members/carol'), member('carol', { phone: '555-0100' })));
  await assertFails(setDoc(doc(db, 'members/carol'), member('carol', { phone: '5551234567' })));
  await assertFails(setDoc(doc(db, 'members/carol'), member('carol', { phone: '(555) 123-45678' })));
  await assertSucceeds(setDoc(doc(db, 'members/carol'), member('carol', { phone: '(555) 123-4567' })));
});
test('phone is optional: a member can sign up without one, saved as an empty string', async () => {
  await assertSucceeds(setDoc(doc(asUser('carol'), 'members/carol'), member('carol', { phone: '' })));
});
test('phone cannot be left out entirely, or be blank spaces or null', async () => {
  const db = asUser('carol');
  const { phone, ...noPhone } = member('carol');
  await assertFails(setDoc(doc(db, 'members/carol'), noPhone));
  await assertFails(setDoc(doc(db, 'members/carol'), member('carol', { phone: ' ' })));
  await assertFails(setDoc(doc(db, 'members/carol'), member('carol', { phone: null })));
});
test('a member can remove their phone and add one again later', async () => {
  const db = asUser('alice');
  await assertSucceeds(updateDoc(doc(db, 'members/alice'), { phone: '' }));
  await assertSucceeds(updateDoc(doc(db, 'members/alice'), { phone: '(555) 123-4567' }));
  await assertFails(updateDoc(doc(db, 'members/alice'), { phone: '555' }));
});

// ---- projects ----
test('any member can start a project as themselves', async () => {
  await assertSucceeds(setDoc(doc(asUser('bob'), 'projects/new'), project('bob')));
});
test('cannot start a project in someone else\'s name', async () => {
  await assertFails(setDoc(doc(asUser('bob'), 'projects/new'), project('alice')));
});
test('a new project has to start out active', async () => {
  await assertFails(setDoc(doc(asUser('bob'), 'projects/new'), project('bob', { status: 'completed' })));
});
test('project validation: name and description length, status, exact fields', async () => {
  const db = asUser('bob');
  await assertFails(setDoc(doc(db, 'projects/a'), project('bob', { name: '' })));
  await assertFails(setDoc(doc(db, 'projects/b'), project('bob', { name: 'x'.repeat(81) })));
  await assertFails(setDoc(doc(db, 'projects/c'), project('bob', { description: 'x'.repeat(2001) })));
  await assertFails(setDoc(doc(db, 'projects/d'), project('bob', { extra: true })));
  const { parentId, ...noParent } = project('bob');
  await assertFails(setDoc(doc(db, 'projects/e'), noParent));
  await assertFails(updateDoc(doc(asUser('pam'), 'projects/proj1'), { status: 'archived' }));
});
test('any member can add a subproject, and subprojects can have subprojects', async () => {
  await assertSucceeds(setDoc(doc(asUser('bob'), 'projects/sub'), project('bob', { parentId: 'proj1' })));
  await assertSucceeds(setDoc(doc(asUser('alice'), 'projects/subsub'), project('alice', { parentId: 'sub' })));
});
test('a subproject needs a parent project that exists', async () => {
  await assertFails(setDoc(doc(asUser('bob'), 'projects/sub'), project('bob', { parentId: 'nope' })));
});
test('a completed project cannot get a new subproject', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await updateDoc(doc(ctx.firestore(), 'projects/proj1'), { status: 'completed' });
  });
  await assertFails(setDoc(doc(asUser('bob'), 'projects/sub'), project('bob', { parentId: 'proj1' })));
});
test('the creator can rename, complete and reopen a project; other members cannot', async () => {
  await assertSucceeds(updateDoc(doc(asUser('pam'), 'projects/proj1'), { name: 'Coat drive', description: 'Sunday' }));
  await assertSucceeds(updateDoc(doc(asUser('pam'), 'projects/proj1'), { status: 'completed' }));
  await assertSucceeds(updateDoc(doc(asUser('pam'), 'projects/proj1'), { status: 'active' }));
  await assertFails(updateDoc(doc(asUser('bob'), 'projects/proj1'), { name: 'Hijacked' }));
  await assertFails(updateDoc(doc(asUser('bob'), 'projects/proj1'), { status: 'completed' }));
});
test('an admin can rename, complete and delete a project they did not create', async () => {
  const db = asUser('root');
  await assertSucceeds(updateDoc(doc(db, 'projects/proj1'), { name: 'Renamed', status: 'completed' }));
  await assertSucceeds(deleteDoc(doc(db, 'projects/proj1')));
});
test('nobody can change a project\'s creator, start time, or parent', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'projects/proj2'), project('pam', { createdAt: when }));
  });
  const db = asUser('pam');
  await assertFails(updateDoc(doc(db, 'projects/proj1'), { createdBy: 'bob' }));
  await assertFails(updateDoc(doc(db, 'projects/proj1'), { createdAt: Timestamp.fromDate(new Date('2025-01-01')) }));
  await assertFails(updateDoc(doc(db, 'projects/proj1'), { parentId: 'proj2' }));
  await assertFails(updateDoc(doc(asUser('root'), 'projects/proj1'), { createdBy: 'root' }));
});
test('a subproject cannot be reopened while its parent is completed, but can once the parent is reopened', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await updateDoc(doc(ctx.firestore(), 'projects/proj1'), { status: 'completed' });
    await setDoc(doc(ctx.firestore(), 'projects/sub'), project('pam', { parentId: 'proj1', status: 'completed', createdAt: when }));
  });
  const db = asUser('pam');
  await assertFails(updateDoc(doc(db, 'projects/sub'), { status: 'active' }));
  await assertSucceeds(updateDoc(doc(db, 'projects/sub'), { name: 'Still done' }));
  await assertSucceeds(updateDoc(doc(db, 'projects/proj1'), { status: 'active' }));
  await assertSucceeds(updateDoc(doc(db, 'projects/sub'), { status: 'active' }));
});
test('the creator can pick a project icon from the list, change it, and go back to automatic', async () => {
  const db = asUser('pam');
  await assertSucceeds(updateDoc(doc(db, 'projects/proj1'), { icon: 'heart' }));
  await assertSucceeds(updateDoc(doc(db, 'projects/proj1'), { icon: 'calendar' }));
  await assertSucceeds(updateDoc(doc(db, 'projects/proj1'), { icon: deleteField() }));
});
test('an admin can change a project icon; other members cannot', async () => {
  await assertSucceeds(updateDoc(doc(asUser('root'), 'projects/proj1'), { icon: 'star' }));
  await assertFails(updateDoc(doc(asUser('bob'), 'projects/proj1'), { icon: 'leaf' }));
});
test('a project icon has to be one from the list', async () => {
  const db = asUser('pam');
  await assertFails(updateDoc(doc(db, 'projects/proj1'), { icon: 'rocket' }));
  await assertFails(updateDoc(doc(db, 'projects/proj1'), { icon: 'check' }));
  await assertFails(updateDoc(doc(db, 'projects/proj1'), { icon: null }));
  await assertFails(updateDoc(doc(db, 'projects/proj1'), { icon: 3 }));
});
test('a new project can start with an icon from the list, or none', async () => {
  await assertSucceeds(setDoc(doc(asUser('bob'), 'projects/new1'), project('bob', { icon: 'gift' })));
  await assertSucceeds(setDoc(doc(asUser('bob'), 'projects/new2'), project('bob')));
  await assertFails(setDoc(doc(asUser('bob'), 'projects/new3'), project('bob', { icon: 'rocket' })));
});
test('a project can start with a due date or without one; malformed dates fail', async () => {
  const db = asUser('bob');
  await assertSucceeds(setDoc(doc(db, 'projects/d1'), project('bob', { dueDate: '2026-12-10' })));
  await assertSucceeds(setDoc(doc(db, 'projects/d2'), project('bob', { dueDate: null })));
  await assertSucceeds(setDoc(doc(db, 'projects/d3'), project('bob')));
  await assertFails(setDoc(doc(db, 'projects/d4'), project('bob', { dueDate: 'Dec 10' })));
  await assertFails(setDoc(doc(db, 'projects/d5'), project('bob', { dueDate: when })));
});
test('the creator can set, change and clear a project due date; other members cannot', async () => {
  const db = asUser('pam');
  await assertSucceeds(updateDoc(doc(db, 'projects/proj1'), { dueDate: '2026-12-10' }));
  await assertSucceeds(updateDoc(doc(db, 'projects/proj1'), { dueDate: '2027-01-15' }));
  await assertSucceeds(updateDoc(doc(db, 'projects/proj1'), { dueDate: null }));
  await assertSucceeds(updateDoc(doc(db, 'projects/proj1'), { dueDate: deleteField() }));
  await assertFails(updateDoc(doc(db, 'projects/proj1'), { dueDate: '12/10/2026' }));
  await assertFails(updateDoc(doc(asUser('bob'), 'projects/proj1'), { dueDate: '2026-12-10' }));
});
test('the creator or an admin can delete a project; other members cannot', async () => {
  await assertFails(deleteDoc(doc(asUser('bob'), 'projects/proj1')));
  await assertSucceeds(deleteDoc(doc(asUser('pam'), 'projects/proj1')));
});

// ---- tasks ----
test('any member can add a task to any project, assigned to anyone or no one', async () => {
  const db = asUser('bob');
  await assertSucceeds(setDoc(doc(db, 'tasks/t1'), task('bob', 'alice')));
  await assertSucceeds(setDoc(doc(db, 'tasks/t2'), task('bob', null)));
});
test('createdBy must be the current user', async () => {
  await assertFails(setDoc(doc(asUser('alice'), 'tasks/t1'), task('bob', null)));
});
test('a task cannot point at a missing project or a missing member', async () => {
  const db = asUser('alice');
  await assertFails(setDoc(doc(db, 'tasks/t1'), task('alice', null, { projectId: 'nope' })));
  await assertFails(setDoc(doc(db, 'tasks/t1'), task('alice', 'ghost')));
});
test('any member can add a subtask to any task, and subtasks can have subtasks', async () => {
  await assertSucceeds(setDoc(doc(asUser('bob'), 'tasks/s1'), task('bob', null, { parentId: 'parent' })));
  await assertSucceeds(setDoc(doc(asUser('bob'), 'tasks/s2'), task('bob', 'bob', { parentId: 's1' })));
  await assertSucceeds(setDoc(doc(asUser('alice'), 'tasks/s3'), task('alice', null, { parentId: 'sub' })));
});
test('a subtask needs a task above it that exists, in the same project', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'projects/proj2'), project('pam', { createdAt: when }));
    await setDoc(doc(ctx.firestore(), 'tasks/elsewhere'), task('tom', null, { projectId: 'proj2', createdAt: when }));
  });
  const db = asUser('bob');
  await assertFails(setDoc(doc(db, 'tasks/s1'), task('bob', null, { parentId: 'nope' })));
  await assertFails(setDoc(doc(db, 'tasks/s1'), task('bob', null, { parentId: 'elsewhere' })));
  await assertFails(setDoc(doc(db, 'tasks/s1'), task('bob', null, { parentId: 's1' })));
});
test('the holder can change status, and nothing else', async () => {
  const db = asUser('alice');
  await assertSucceeds(updateDoc(doc(db, 'tasks/assigned'), { status: 'doing' }));
  await assertSucceeds(updateDoc(doc(db, 'tasks/assigned'), { status: 'done' }));
  await assertFails(updateDoc(doc(db, 'tasks/assigned'), { title: 'New title' }));
  await assertFails(updateDoc(doc(db, 'tasks/assigned'), { description: 'Changed' }));
  await assertFails(updateDoc(doc(db, 'tasks/assigned'), { title: 'New title', status: 'doing' }));
  await assertFails(updateDoc(doc(db, 'tasks/assigned'), { assigneeId: 'bob' }));
  await assertFails(updateDoc(doc(db, 'tasks/assigned'), { parentId: 'parent' }));
  await assertFails(updateDoc(doc(db, 'tasks/assigned'), { status: 'blocked' }));
});
test('the holder can give a task up: unassigned and back to To do', async () => {
  const db = asUser('alice');
  await assertSucceeds(updateDoc(doc(db, 'tasks/assigned'), { status: 'doing' }));
  await assertFails(updateDoc(doc(db, 'tasks/assigned'), { assigneeId: null, status: 'doing' }));
  await assertSucceeds(updateDoc(doc(db, 'tasks/assigned'), { assigneeId: null, status: 'todo' }));
});
test('other members cannot give up a task someone else holds', async () => {
  await assertFails(updateDoc(doc(asUser('bob'), 'tasks/assigned'), { assigneeId: null, status: 'todo' }));
});
test('other members cannot edit, reassign, or take over a held task', async () => {
  const db = asUser('bob');
  await assertFails(updateDoc(doc(db, 'tasks/assigned'), { title: 'Hacked' }));
  await assertFails(updateDoc(doc(db, 'tasks/assigned'), { status: 'done' }));
  await assertFails(updateDoc(doc(db, 'tasks/assigned'), { assigneeId: 'bob' }));
  await assertFails(updateDoc(doc(db, 'tasks/sub'), { title: 'Hacked' }));
});
test('the task creator can edit a task someone else holds', async () => {
  await assertSucceeds(updateDoc(doc(asUser('tom'), 'tasks/assigned'), { title: 'Two coffees', assigneeId: 'bob' }));
  await assertSucceeds(updateDoc(doc(asUser('sue'), 'tasks/sub'), { status: 'doing' }));
});
test('whoever created the task above can edit a subtask', async () => {
  await assertSucceeds(updateDoc(doc(asUser('tom'), 'tasks/sub'), { title: 'Renamed by parent creator' }));
});
test('the project creator can edit any task or subtask in the project', async () => {
  await assertSucceeds(updateDoc(doc(asUser('pam'), 'tasks/assigned'), { title: 'Renamed by project creator' }));
  await assertSucceeds(updateDoc(doc(asUser('pam'), 'tasks/sub'), { assigneeId: 'bob' }));
});
test('claim: any member can take an unassigned task or subtask', async () => {
  await assertSucceeds(updateDoc(doc(asUser('bob'), 'tasks/open'), { assigneeId: 'bob' }));
  await assertSucceeds(updateDoc(doc(asUser('bob'), 'tasks/parent'), { assigneeId: 'bob' }));
});
test('claim: cannot assign an unassigned task to someone else', async () => {
  await assertFails(updateDoc(doc(asUser('bob'), 'tasks/open'), { assigneeId: 'alice' }));
});
test('claim: cannot change any other field in the same write', async () => {
  await assertFails(updateDoc(doc(asUser('bob'), 'tasks/open'), { assigneeId: 'bob', title: 'Mine now' }));
  await assertFails(updateDoc(doc(asUser('bob'), 'tasks/open'), { assigneeId: 'bob', status: 'done' }));
});
test('an unassigned task cannot be edited without claiming it, except by its overseers', async () => {
  await assertFails(updateDoc(doc(asUser('bob'), 'tasks/open'), { title: 'Edited' }));
  await assertSucceeds(updateDoc(doc(asUser('tom'), 'tasks/open'), { title: 'Edited by creator' }));
  await assertSucceeds(updateDoc(doc(asUser('pam'), 'tasks/open'), { title: 'Edited by project creator' }));
});
test("an unassigned task can be marked done and back by its overseers, but not by other members", async () => {
  await assertFails(updateDoc(doc(asUser('bob'), 'tasks/open'), { status: 'done' }));
  await assertSucceeds(updateDoc(doc(asUser('tom'), 'tasks/open'), { status: 'done' }));
  await assertSucceeds(updateDoc(doc(asUser('pam'), 'tasks/open'), { status: 'todo' }));
});
test('a second person cannot claim a task that was just taken', async () => {
  await assertSucceeds(updateDoc(doc(asUser('bob'), 'tasks/open'), { assigneeId: 'bob' }));
  await assertFails(updateDoc(doc(asUser('root'), 'tasks/open'), { assigneeId: 'root' }));
});
test('a task can be moved under another task in its project, and back to the top', async () => {
  const db = asUser('tom');
  await assertSucceeds(updateDoc(doc(db, 'tasks/open'), { parentId: 'parent' }));
  await assertSucceeds(updateDoc(doc(db, 'tasks/open'), { parentId: 'sub' }));
  await assertSucceeds(updateDoc(doc(db, 'tasks/open'), { parentId: null }));
  await assertSucceeds(updateDoc(doc(db, 'tasks/assigned'), { parentId: 'parent' }));
});
test('a task cannot be moved under itself, a missing task, or a task in another project', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'projects/proj2'), project('pam', { createdAt: when }));
    await setDoc(doc(ctx.firestore(), 'tasks/elsewhere'), task('tom', null, { projectId: 'proj2', createdAt: when }));
  });
  const db = asUser('tom');
  await assertFails(updateDoc(doc(db, 'tasks/open'), { parentId: 'open' }));
  await assertFails(updateDoc(doc(db, 'tasks/open'), { parentId: 'nope' }));
  await assertFails(updateDoc(doc(db, 'tasks/open'), { parentId: 'elsewhere' }));
});
test('other members cannot move a task', async () => {
  await assertFails(updateDoc(doc(asUser('bob'), 'tasks/open'), { parentId: 'parent' }));
});
test('a task\'s project and creator cannot change', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'projects/proj2'), project('pam', { createdAt: when }));
  });
  await assertFails(updateDoc(doc(asUser('pam'), 'tasks/open'), { projectId: 'proj2' }));
  await assertFails(updateDoc(doc(asUser('tom'), 'tasks/open'), { createdBy: 'bob' }));
});
test('task validation: bad status and removed required field fail', async () => {
  const db = asUser('alice');
  await assertFails(updateDoc(doc(db, 'tasks/assigned'), { status: 'blocked' }));
  await assertFails(updateDoc(doc(db, 'tasks/assigned'), { description: deleteField() }));
  await assertFails(updateDoc(doc(db, 'tasks/assigned'), { parentId: deleteField() }));
});
test('task validation: an unknown extra field fails', async () => {
  await assertFails(setDoc(doc(asUser('alice'), 'tasks/t1'), task('alice', null, { priority: 'high' })));
  await assertFails(updateDoc(doc(asUser('alice'), 'tasks/assigned'), { priority: 'high' }));
});

// ---- task due dates (seeded tasks have no dueDate; it's optional) ----
test('dueDate: a task can be created with a date or with null', async () => {
  const db = asUser('alice');
  await assertSucceeds(setDoc(doc(db, 'tasks/t1'), task('alice', null, { dueDate: '2026-11-15' })));
  await assertSucceeds(setDoc(doc(db, 'tasks/t2'), task('alice', 'bob', { dueDate: null })));
});
test('dueDate: malformed values fail', async () => {
  const db = asUser('alice');
  await assertFails(setDoc(doc(db, 'tasks/t1'), task('alice', null, { dueDate: 'Nov 15' })));
  await assertFails(setDoc(doc(db, 'tasks/t2'), task('alice', null, { dueDate: 20261115 })));
  await assertFails(setDoc(doc(db, 'tasks/t3'), task('alice', null, { dueDate: when })));
  await assertFails(setDoc(doc(db, 'tasks/t4'), task('alice', null, { dueDate: '2026-11-15T00:00' })));
});
test('dueDate: the task creator can set, change and clear it', async () => {
  const db = asUser('tom');
  await assertSucceeds(updateDoc(doc(db, 'tasks/assigned'), { dueDate: '2026-11-15' }));
  await assertSucceeds(updateDoc(doc(db, 'tasks/assigned'), { dueDate: '2026-12-01' }));
  await assertSucceeds(updateDoc(doc(db, 'tasks/assigned'), { dueDate: null }));
  await assertSucceeds(updateDoc(doc(db, 'tasks/assigned'), { dueDate: deleteField() }));
});
test('dueDate: the holder and other members cannot set it, and a claim cannot set it', async () => {
  await assertFails(updateDoc(doc(asUser('alice'), 'tasks/assigned'), { dueDate: '2026-11-15' }));
  await assertFails(updateDoc(doc(asUser('bob'), 'tasks/assigned'), { dueDate: '2026-11-15' }));
  await assertFails(updateDoc(doc(asUser('bob'), 'tasks/open'), { assigneeId: 'bob', dueDate: '2026-11-15' }));
});

// ---- deleting tasks ----
test('the task creator can delete it; its holder and other members cannot', async () => {
  await assertFails(deleteDoc(doc(asUser('alice'), 'tasks/assigned')));
  await assertFails(deleteDoc(doc(asUser('bob'), 'tasks/assigned')));
  await assertFails(deleteDoc(doc(asUser('bob'), 'tasks/open')));
  await assertSucceeds(deleteDoc(doc(asUser('tom'), 'tasks/assigned')));
});
test('whoever created the subtask, the task above it, or the project can delete a subtask', async () => {
  const reseed = () => env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'tasks/sub'), task('sue', 'alice', { parentId: 'parent', createdAt: when }));
  });
  await assertFails(deleteDoc(doc(asUser('alice'), 'tasks/sub')));
  await assertSucceeds(deleteDoc(doc(asUser('tom'), 'tasks/sub')));
  await reseed();
  await assertSucceeds(deleteDoc(doc(asUser('pam'), 'tasks/sub')));
  await reseed();
  await assertSucceeds(deleteDoc(doc(asUser('sue'), 'tasks/sub')));
});

// ---- comments ----
test('any member can comment as themselves, on tasks and subtasks', async () => {
  await assertSucceeds(setDoc(doc(asUser('bob'), 'comments/c2'), comment('bob')));
  await assertSucceeds(setDoc(doc(asUser('bob'), 'comments/c3'), comment('bob', { taskId: 'sub' })));
});
test('cannot comment as someone else', async () => {
  await assertFails(setDoc(doc(asUser('bob'), 'comments/c2'), comment('alice')));
});
test('comments must be on a task that exists', async () => {
  await assertFails(setDoc(doc(asUser('bob'), 'comments/c2'), comment('bob', { taskId: 'nope' })));
});
test('author can update a comment', async () => {
  await assertSucceeds(updateDoc(doc(asUser('alice'), 'comments/comment1'), { text: 'Edited' }));
});
test('non-author cannot update a comment', async () => {
  await assertFails(updateDoc(doc(asUser('bob'), 'comments/comment1'), { text: 'Hacked' }));
});
test('taskId and authorId cannot change', async () => {
  const db = asUser('alice');
  await assertFails(updateDoc(doc(db, 'comments/comment1'), { taskId: 'open' }));
  await assertFails(updateDoc(doc(db, 'comments/comment1'), { authorId: 'bob' }));
});
test('comment validation: empty and too-long text fail', async () => {
  const db = asUser('alice');
  await assertFails(updateDoc(doc(db, 'comments/comment1'), { text: '' }));
  await assertFails(updateDoc(doc(db, 'comments/comment1'), { text: 'x'.repeat(2001) }));
});
test('author can delete a comment, non-author cannot', async () => {
  await assertFails(deleteDoc(doc(asUser('bob'), 'comments/comment1')));
  await assertSucceeds(deleteDoc(doc(asUser('alice'), 'comments/comment1')));
});

// ---- admins ----
// A ban must hold an exact copy of the member's profile (alice's seeded profile here).
const ban = (by, extra = {}) => ({ name: 'alice', email: 'alice@example.com', phone: '(555) 555-0100', memberCreatedAt: when, bannedBy: by, createdAt: serverTimestamp(), ...extra });
const savedBan = { name: 'alice', email: 'alice@example.com', phone: '(555) 555-0100', memberCreatedAt: when, bannedBy: 'root', createdAt: when };

test('nobody can make themselves an admin from the app', async () => {
  await assertFails(setDoc(doc(asUser('bob'), 'admins/bob'), {}));
  await assertFails(setDoc(doc(asUser('root'), 'admins/bob'), {}));
  await assertFails(deleteDoc(doc(asUser('root'), 'admins/root2')));
});
test('admin can delete any task and release a held one, but not edit or reassign it', async () => {
  const db = asUser('root');
  await assertFails(updateDoc(doc(db, 'tasks/assigned'), { title: 'Edited' }));
  await assertFails(updateDoc(doc(db, 'tasks/assigned'), { assigneeId: 'bob' }));
  await assertSucceeds(updateDoc(doc(db, 'tasks/assigned'), { assigneeId: null }));
  await assertSucceeds(deleteDoc(doc(db, 'tasks/assigned')));
});
test('non-admins still cannot release or delete tasks they do not oversee', async () => {
  await assertFails(updateDoc(doc(asUser('bob'), 'tasks/assigned'), { assigneeId: null }));
  await assertFails(deleteDoc(doc(asUser('bob'), 'tasks/assigned')));
});
test('admin can kick a member: ban, free their tasks, and delete their profile in one batch', async () => {
  const db = asUser('root');
  const batch = writeBatch(db);
  batch.set(doc(db, 'bans/alice'), ban('root'));
  batch.update(doc(db, 'tasks/assigned'), { assigneeId: null });
  batch.delete(doc(db, 'members/alice'));
  await assertSucceeds(batch.commit());
});
test('non-admin cannot ban or delete another member', async () => {
  await assertFails(setDoc(doc(asUser('bob'), 'bans/alice'), ban('bob')));
  await assertFails(deleteDoc(doc(asUser('bob'), 'members/alice')));
});
test('admin cannot ban themselves or another admin, or ban in someone else\'s name', async () => {
  const db = asUser('root');
  await assertFails(setDoc(doc(db, 'bans/root'), ban('root')));
  await assertFails(setDoc(doc(db, 'bans/root2'), ban('root')));
  await assertFails(deleteDoc(doc(db, 'members/root2')));
  await assertFails(setDoc(doc(db, 'bans/alice'), ban('root2')));
});
test('ban list is readable by admins and by the banned person only', async () => {
  await assertSucceeds(setDoc(doc(asUser('root'), 'bans/alice'), ban('root')));
  await assertSucceeds(getDoc(doc(asUser('root2'), 'bans/alice')));
  await assertSucceeds(getDoc(doc(asUser('alice'), 'bans/alice')));
  await assertFails(getDoc(doc(asUser('bob'), 'bans/alice')));
});

// ---- banned members ----
test('a banned member is locked out of reading and writing everything', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'bans/alice'), savedBan);
  });
  const db = asUser('alice');
  for (const path of ['members/bob', 'projects/proj1', 'tasks/open', 'comments/comment1', 'sidePanes/alice']) {
    await assertFails(getDoc(doc(db, path)));
  }
  await assertFails(setDoc(doc(db, 'projects/new'), project('alice')));
  await assertFails(setDoc(doc(db, 'tasks/new'), task('alice', null)));
  await assertFails(updateDoc(doc(db, 'tasks/open'), { assigneeId: 'alice' }));
  await assertFails(updateDoc(doc(db, 'tasks/assigned'), { status: 'done' }));
  await assertFails(setDoc(doc(db, 'sidePanes/alice'), { pinned: [], seen: [] }));
  await assertFails(setDoc(doc(db, 'comments/c2'), comment('alice')));
  await assertFails(deleteDoc(doc(db, 'members/alice')));
  await assertFails(setDoc(doc(db, 'bans/alice'), ban('alice')));
  await assertFails(deleteDoc(doc(db, 'bans/alice')));
});
test('a banned member cannot sign up again with a fresh profile', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await deleteDoc(doc(ctx.firestore(), 'members/alice'));
    await setDoc(doc(ctx.firestore(), 'bans/alice'), savedBan);
  });
  await assertFails(setDoc(doc(asUser('alice'), 'members/alice'), member('alice')));
});
test('after an admin lifts the ban, the member can set up a profile again', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await deleteDoc(doc(ctx.firestore(), 'members/alice'));
    await setDoc(doc(ctx.firestore(), 'bans/alice'), savedBan);
  });
  await assertSucceeds(deleteDoc(doc(asUser('root'), 'bans/alice')));
  await assertSucceeds(setDoc(doc(asUser('alice'), 'members/alice'), member('alice')));
});

// ---- letting someone back in ----
const restored = { name: 'alice', email: 'alice@example.com', phone: '(555) 555-0100', createdAt: when };
async function seedKickedAlice() {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await deleteDoc(doc(ctx.firestore(), 'members/alice'));
    await setDoc(doc(ctx.firestore(), 'bans/alice'), savedBan);
  });
}

test('kicking must save an exact copy of the profile in the ban', async () => {
  const db = asUser('root');
  await assertFails(setDoc(doc(db, 'bans/alice'), ban('root', { phone: '(555) 555-9999' })));
  await assertFails(setDoc(doc(db, 'bans/alice'), ban('root', { name: 'Someone else' })));
  await assertFails(setDoc(doc(db, 'bans/carol'), ban('root', { name: 'carol', email: 'carol@example.com' })));
});
test('admin lets a member back in: ban lifted and profile restored in one batch', async () => {
  await seedKickedAlice();
  const db = asUser('root');
  const batch = writeBatch(db);
  batch.delete(doc(db, 'bans/alice'));
  batch.set(doc(db, 'members/alice'), restored);
  await assertSucceeds(batch.commit());
  const snap = await getDoc(doc(asUser('bob'), 'members/alice'));
  if (snap.data().phone !== '(555) 555-0100') throw new Error('profile not restored');
});
test('admin cannot restore a profile without lifting the ban, or with changed details', async () => {
  await seedKickedAlice();
  const db = asUser('root');
  await assertFails(setDoc(doc(db, 'members/alice'), restored));
  const batch = writeBatch(db);
  batch.delete(doc(db, 'bans/alice'));
  batch.set(doc(db, 'members/alice'), { ...restored, phone: '(555) 555-9999' });
  await assertFails(batch.commit());
});
test('non-admin cannot let someone back in', async () => {
  await seedKickedAlice();
  const db = asUser('bob');
  const batch = writeBatch(db);
  batch.delete(doc(db, 'bans/alice'));
  batch.set(doc(db, 'members/alice'), restored);
  await assertFails(batch.commit());
});
test('admin cannot create a profile for someone who was never banned', async () => {
  await assertFails(setDoc(doc(asUser('root'), 'members/carol'), { name: 'carol', email: 'carol@example.com', phone: '(555) 555-0100', createdAt: when }));
});
test('a member without a phone can be kicked and let back in', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await updateDoc(doc(ctx.firestore(), 'members/alice'), { phone: '' });
  });
  const db = asUser('root');
  await assertSucceeds(setDoc(doc(db, 'bans/alice'), ban('root', { phone: '' })));
  await assertSucceeds(deleteDoc(doc(db, 'members/alice')));
  const batch = writeBatch(db);
  batch.delete(doc(db, 'bans/alice'));
  batch.set(doc(db, 'members/alice'), { ...restored, phone: '' });
  await assertSucceeds(batch.commit());
});

// ---- side panes ----
test('a member can save and read their own side pane', async () => {
  const db = asUser('bob');
  await assertSucceeds(setDoc(doc(db, 'sidePanes/bob'), { pinned: ['proj1'], seen: ['proj1'] }));
  await assertSucceeds(getDoc(doc(db, 'sidePanes/bob')));
  await assertSucceeds(updateDoc(doc(db, 'sidePanes/bob'), { pinned: [] }));
  await assertSucceeds(deleteDoc(doc(db, 'sidePanes/bob')));
});
test('nobody can read or change someone else\'s side pane', async () => {
  await assertSucceeds(setDoc(doc(asUser('bob'), 'sidePanes/bob'), { pinned: ['proj1'], seen: ['proj1'] }));
  await assertFails(getDoc(doc(asUser('alice'), 'sidePanes/bob')));
  await assertFails(setDoc(doc(asUser('alice'), 'sidePanes/bob'), { pinned: [], seen: [] }));
  await assertFails(deleteDoc(doc(asUser('root'), 'sidePanes/bob')));
  await assertFails(getDoc(doc(signedOut(), 'sidePanes/bob')));
});
test('a side pane holds at most 20 projects', async () => {
  const db = asUser('bob');
  const ids = (n) => Array.from({ length: n }, (_, i) => `p${i + 1}`);
  await assertSucceeds(setDoc(doc(db, 'sidePanes/bob'), { pinned: ids(20), seen: ids(25) }));
  await assertFails(setDoc(doc(db, 'sidePanes/bob'), { pinned: ids(21), seen: [] }));
});
test('side pane validation: both lists, and nothing else', async () => {
  const db = asUser('bob');
  await assertFails(setDoc(doc(db, 'sidePanes/bob'), { pinned: [] }));
  await assertFails(setDoc(doc(db, 'sidePanes/bob'), { pinned: 'proj1', seen: [] }));
  await assertFails(setDoc(doc(db, 'sidePanes/bob'), { pinned: [], seen: 'proj1' }));
  await assertFails(setDoc(doc(db, 'sidePanes/bob'), { pinned: [], seen: [], extra: true }));
});

// ---- public chat rooms ----
const room = (createdBy, extra = {}) => ({
  name: 'Park cleanup',
  description: 'Saturday crew',
  createdBy,
  createdAt: serverTimestamp(),
  ...extra,
});
const roomMessage = (senderId, extra = {}) => ({
  senderId,
  text: 'Hello everyone',
  createdAt: serverTimestamp(),
  ...extra,
});
const seedRoom = () => env.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, 'chatRooms/room1'), room('alice', { createdAt: when }));
  await setDoc(doc(db, 'chatRooms/room1/messages/m1'), roomMessage('alice', { createdAt: when }));
  await setDoc(doc(db, 'chatRooms/general/messages/g1'), roomMessage('alice', { createdAt: when }));
});

test('members can read rooms and their messages; signed-out users cannot', async () => {
  await seedRoom();
  for (const path of ['chatRooms/room1', 'chatRooms/room1/messages/m1', 'chatRooms/general/messages/g1']) {
    await assertFails(getDoc(doc(signedOut(), path)));
    await assertSucceeds(getDoc(doc(asUser('bob'), path)));
  }
});
test('any member can start a room as themselves', async () => {
  await assertSucceeds(setDoc(doc(asUser('bob'), 'chatRooms/r2'), room('bob')));
  await assertFails(setDoc(doc(asUser('bob'), 'chatRooms/r3'), room('alice')));
});
test('room validation: name and description length, exact fields', async () => {
  const db = asUser('bob');
  await assertFails(setDoc(doc(db, 'chatRooms/r2'), room('bob', { name: '' })));
  await assertFails(setDoc(doc(db, 'chatRooms/r3'), room('bob', { name: 'x'.repeat(61) })));
  await assertFails(setDoc(doc(db, 'chatRooms/r4'), room('bob', { description: 'x'.repeat(281) })));
  await assertFails(setDoc(doc(db, 'chatRooms/r5'), room('bob', { extra: true })));
});
test('nobody can create, edit or delete the built-in General room document', async () => {
  await assertFails(setDoc(doc(asUser('bob'), 'chatRooms/general'), room('bob')));
  await assertFails(setDoc(doc(asUser('root'), 'chatRooms/general'), room('root')));
});
test('rooms cannot be edited after creation', async () => {
  await seedRoom();
  await assertFails(updateDoc(doc(asUser('alice'), 'chatRooms/room1'), { name: 'Renamed' }));
});
test('creator or admin can close a room, others cannot', async () => {
  await seedRoom();
  await assertFails(deleteDoc(doc(asUser('bob'), 'chatRooms/room1')));
  await assertSucceeds(deleteDoc(doc(asUser('root'), 'chatRooms/room1')));
  await seedRoom();
  await assertSucceeds(deleteDoc(doc(asUser('alice'), 'chatRooms/room1')));
});
test('any member can post in General and in an existing room as themselves', async () => {
  await seedRoom();
  await assertSucceeds(setDoc(doc(asUser('bob'), 'chatRooms/general/messages/g2'), roomMessage('bob')));
  await assertSucceeds(setDoc(doc(asUser('bob'), 'chatRooms/room1/messages/m2'), roomMessage('bob')));
  await assertFails(setDoc(doc(asUser('bob'), 'chatRooms/room1/messages/m3'), roomMessage('alice')));
});
test('cannot post in a room that does not exist', async () => {
  await assertFails(setDoc(doc(asUser('bob'), 'chatRooms/nope/messages/m1'), roomMessage('bob')));
});
test('room message validation: empty, too long and extra fields fail', async () => {
  const db = asUser('bob');
  await assertFails(setDoc(doc(db, 'chatRooms/general/messages/a'), roomMessage('bob', { text: '' })));
  await assertFails(setDoc(doc(db, 'chatRooms/general/messages/b'), roomMessage('bob', { text: 'x'.repeat(2001) })));
  await assertFails(setDoc(doc(db, 'chatRooms/general/messages/c'), roomMessage('bob', { extra: 1 })));
});
test('room messages cannot be edited', async () => {
  await seedRoom();
  await assertFails(updateDoc(doc(asUser('alice'), 'chatRooms/general/messages/g1'), { text: 'Edited' }));
});
test('sender or admin can delete a room message, others cannot', async () => {
  await seedRoom();
  await assertFails(deleteDoc(doc(asUser('bob'), 'chatRooms/general/messages/g1')));
  await assertSucceeds(deleteDoc(doc(asUser('root'), 'chatRooms/general/messages/g1')));
  await assertSucceeds(deleteDoc(doc(asUser('alice'), 'chatRooms/room1/messages/m1')));
});
test('a banned member cannot read or post in public chat', async () => {
  await seedRoom();
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'bans/alice'), savedBan);
  });
  const db = asUser('alice');
  await assertFails(getDoc(doc(db, 'chatRooms/room1')));
  await assertFails(getDoc(doc(db, 'chatRooms/general/messages/g1')));
  await assertFails(setDoc(doc(db, 'chatRooms/general/messages/g2'), roomMessage('alice')));
  await assertFails(setDoc(doc(db, 'chatRooms/r9'), room('alice')));
});
