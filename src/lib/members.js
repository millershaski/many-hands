// The fields saved in members/{uid}. Phone is optional: '' means none was given.
export function memberProfile({ name, email, phone = '' }) {
  return { name, email, phone };
}

// The profile to put back when a ban is lifted, exactly as it was saved in the ban.
// Bans made before profiles were saved have no phone field at all, so there's nothing
// to restore: those people fill in their profile on next login. Returns null for them.
export function profileFromBan(ban) {
  if (typeof ban.phone !== 'string') return null;
  return { name: ban.name, email: ban.email, phone: ban.phone, createdAt: ban.memberCreatedAt };
}
