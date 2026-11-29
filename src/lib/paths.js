// Where each project and task lives in the app.
export const projectPath = (projectId) => `/projects/${projectId}`;
export const taskPath = (task) => `/projects/${task.projectId}/tasks/${task.id}`;

// The page underneath any dialog open on top of it (a task panel, or an edit or new form), so
// opening a dialog doesn't count as changing page.
export const pageOf = (pathname) => pathname.replace(/\/(tasks\/.*|subprojects\/new|edit|new)$/, '');
