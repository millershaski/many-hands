import { createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { separateConnection } from '../firebase.js';
import { createProject, createTask } from './api.js';
import { memberProfile } from './members.js';
import { STRESS_PEOPLE, buildStressData, stressEmail } from './stress-data.js';

// A password nobody knows, so the test accounts can't be logged into.
function throwawayPassword() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

// Writes in groups, so hundreds of writes don't all go at once.
async function inGroups(items, size, write) {
  const results = [];
  for (let i = 0; i < items.length; i += size) {
    results.push(...(await Promise.all(items.slice(i, i + size).map(write))));
  }
  return results;
}

// Generates the stress test data (see stress-data.js) as the signed-in member (uid), who
// creates every project, task and subtask. Each test person is a real account, signed up on a
// separate connection, since the rules only let people create their own profile.
// onProgress gets { done, total } as it goes. Returns the new project's id.
export async function generateStressData(uid, onProgress = () => {}) {
  const runId = Date.now().toString(36);
  const data = buildStressData({ now: new Date(), seed: Date.now() });
  const total = STRESS_PEOPLE.length + 1 + data.subprojects.length + data.tasks.length + data.subtasks.length;
  let done = 0;
  const tick = () => onProgress({ done: (done += 1), total });
  onProgress({ done, total });

  // The people, one at a time: the separate connection is signed in as one person at a time.
  const separate = separateConnection(`stress-${runId}`);
  const uids = [];
  try {
    for (const name of STRESS_PEOPLE) {
      const email = stressEmail(name, runId);
      const { user } = await createUserWithEmailAndPassword(separate.auth, email, throwawayPassword());
      await setDoc(doc(separate.db, 'members', user.uid), { ...memberProfile({ name, email }), createdAt: serverTimestamp() });
      await signOut(separate.auth);
      uids.push(user.uid);
      tick();
    }
  } finally {
    await separate.close();
  }
  const who = (index) => (index === null ? null : uids[index]);

  // Each level waits for the one above, since the rules check that a parent already exists.
  const projectIds = new Map();
  projectIds.set(data.project.key, await createProject(uid, { ...data.project, parentId: null }));
  tick();
  await inGroups(data.subprojects, 10, async (s) => {
    projectIds.set(s.key, await createProject(uid, { ...s, parentId: projectIds.get(data.project.key) }));
    tick();
  });

  const taskIds = new Map();
  const taskProject = new Map();
  await inGroups(data.tasks, 20, async (t) => {
    const projectId = projectIds.get(t.projectKey);
    taskIds.set(t.key, await createTask(uid, { ...t, projectId, parentId: null, assigneeId: who(t.assignee) }));
    taskProject.set(t.key, projectId);
    tick();
  });
  await inGroups(data.subtasks, 20, async (s) => {
    await createTask(uid, { ...s, projectId: taskProject.get(s.taskKey), parentId: taskIds.get(s.taskKey), assigneeId: who(s.assignee) });
    tick();
  });

  return projectIds.get(data.project.key);
}
