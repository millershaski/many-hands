import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../firebase.js';
import { useAuth } from './auth.jsx';
import { saveSidePane } from './api.js';
import { childrenOf, visibleProjects, visibleTasks } from './hierarchy.js';
import { pinnedProjects, syncSidePane } from './side-pane.js';

const DataContext = createContext(null);
export const useData = () => useContext(DataContext);

const createdMillis = (item) => item.createdAt?.toMillis?.() ?? Date.now();
const oldestFirst = (a, b) => createdMillis(a) - createdMillis(b);
const toRows = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort(oldestFirst);

// A community is small, so live listeners on the shared collections keep every screen simple and current.
export function DataProvider({ children }) {
  const { user } = useAuth();
  const [members, setMembers] = useState(null);
  const [allProjects, setAllProjects] = useState(null);
  const [projectsConfirmed, setProjectsConfirmed] = useState(false);
  const [allTasks, setAllTasks] = useState(null);
  const [sidePane, setSidePane] = useState(undefined); // undefined = still loading, null = never saved

  useEffect(() => {
    const onError = (error) => console.error(error);
    const listeners = [
      onSnapshot(collection(db, 'members'), (s) => setMembers(toRows(s)), onError),
      onSnapshot(collection(db, 'projects'), { includeMetadataChanges: true }, (s) => {
        setAllProjects(toRows(s));
        // The side pane only updates itself from the server's full list, never a partial cache.
        setProjectsConfirmed(!s.metadata.fromCache);
      }, onError),
      onSnapshot(collection(db, 'tasks'), (s) => setAllTasks(toRows(s)), onError),
      onSnapshot(doc(db, 'sidePanes', user.uid), (s) => setSidePane(s.exists() ? s.data() : null), (error) => {
        console.error(error);
        setSidePane(null);
      }),
    ];
    return () => listeners.forEach((stop) => stop());
  }, [user.uid]);

  // Anything under a deleted project or task is left out everywhere.
  const projects = useMemo(() => visibleProjects(allProjects || []), [allProjects]);
  const tasks = useMemo(() => visibleTasks(allTasks || [], projects), [allTasks, projects]);

  // New projects join the side pane while it has room, once per member (see side-pane.js).
  useEffect(() => {
    if (!projectsConfirmed || sidePane === undefined) return;
    const synced = syncSidePane(sidePane, projects);
    if (synced.changed) saveSidePane(user.uid, synced).catch((error) => console.error(error));
  }, [projectsConfirmed, sidePane, projects, user.uid]);

  const value = useMemo(() => {
    const memberById = new Map((members || []).map((m) => [m.id, m]));
    const projectById = new Map(projects.map((p) => [p.id, p]));
    const taskById = new Map(tasks.map((t) => [t.id, t]));
    return {
      loading: !members || !allProjects || !allTasks,
      members: members ? [...members].sort((a, b) => a.name.localeCompare(b.name)) : [],
      projects,
      tasks,
      memberById,
      projectById,
      taskById,
      // The project's own top-level tasks, without the subtasks under them.
      topTasksOf: (projectId) => childrenOf(tasks.filter((t) => t.projectId === projectId), null),
      subtasksOf: (taskId) => childrenOf(tasks, taskId),
      subprojectsOf: (projectId) => childrenOf(projects, projectId),
      nameOf: (id) => memberById.get(id)?.name || 'A former member',
      // Member Workload Indicator: tasks a member holds across all projects, not counting finished ones.
      activeTaskCount: (id) => tasks.filter((t) => t.assigneeId === id && t.status !== 'done').length,
      sidePane: sidePane || null,
      sidePaneProjects: pinnedProjects(sidePane, projects),
    };
  }, [members, allProjects, allTasks, projects, tasks, sidePane]);

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

// Comments load per task, so comments left behind by a deleted task never show up anywhere.
export function useComments(taskId) {
  const [comments, setComments] = useState(null);
  useEffect(() => {
    setComments(null);
    return onSnapshot(
      query(collection(db, 'comments'), where('taskId', '==', taskId)),
      (s) => setComments(toRows(s)),
      (error) => console.error(error),
    );
  }, [taskId]);
  return comments;
}

export function useOnline() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  return online;
}
