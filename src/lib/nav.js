// The main menu: a left side pane on wide screens, a bar along the bottom on phones.
// Kept short on purpose, to keep the app simple. Home opens your account page (Me) for now, until
// the home page is redesigned. Members, Messages and Chat are left out: their pages still exist
// and are reached from links elsewhere (member profiles from project creators and task assignees).
// On wide screens, the side pane also lists up to 20 of your projects, under Quick Access (see side-pane.js).
// Where the app starts, after logging in or from the logo: your account page, for now.
export const START_PATH = '/me';

// Search (AI search, pages/Search.jsx) sits under Calendar in the side pane. The phone bar has no
// room for both, so there Search takes Calendar's place: Calendar is wideOnly.
const LINKS = [
  { to: START_PATH, label: 'Home' },
  { to: '/projects', label: 'Projects' },
  { to: '/calendar', label: 'Calendar', wideOnly: true },
  { to: '/search', label: 'Search' },
];
const ADMIN_LINK = { to: '/admin', label: 'Admin' };

export function navLinks(isAdmin) {
  return isAdmin ? [...LINKS, ADMIN_LINK] : LINKS;
}

// The links in the bar along the bottom on phones.
export const phoneLinks = (links) => links.filter((link) => !link.wideOnly);
