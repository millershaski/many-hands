// The main menu: a left side pane on wide screens, a bar along the bottom on phones.
// Kept short on purpose, to keep the app simple. Home opens your account page (Me) for now, until
// the home page is redesigned. Members, Messages and Chat are left out: their pages still exist
// and are reached from links elsewhere (member profiles from project creators and task assignees).
// On wide screens, the side pane also lists up to 20 of your projects, under Quick Access (see side-pane.js).
const LINKS = [
  { to: '/me', label: 'Home' },
  { to: '/projects', label: 'Projects' },
  { to: '/calendar', label: 'Calendar' },
];
const ADMIN_LINK = { to: '/admin', label: 'Admin' };

export function navLinks(isAdmin) {
  return isAdmin ? [...LINKS, ADMIN_LINK] : LINKS;
}
