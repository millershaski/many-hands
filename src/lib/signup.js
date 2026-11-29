export const MIN_PASSWORD_LENGTH = 8;
export const EMAIL_MISMATCH = 'Emails do not match.';
export const PASSWORD_MISMATCH = 'Passwords do not match.';

// Email addresses aren't case-sensitive, and stray spaces are trimmed before sign-up anyway.
export const emailsMatch = (a = '', b = '') => a.trim().toLowerCase() === b.trim().toLowerCase();
export const passwordsMatch = (a = '', b = '') => a === b;

export function passwordLengthError(password = '') {
  return password.length < MIN_PASSWORD_LENGTH
    ? `That password is too short. Use at least ${MIN_PASSWORD_LENGTH} characters.`
    : '';
}

// Which pairs of boxes to mark as not matching. A pair is checked once its confirm box loses
// focus or the form is submitted, and fixing either box clears the mark straight away.
// An empty confirm box isn't marked: tabbing past it shouldn't look like a mistake, and the
// browser already asks for it on submit because it's required.
export function mismatches(form, checked = {}) {
  return {
    email: Boolean(checked.email && form.confirmEmail) && !emailsMatch(form.email, form.confirmEmail),
    password: Boolean(checked.password && form.confirmPassword) && !passwordsMatch(form.password, form.confirmPassword),
  };
}

// Whether the sign-up form is ready to send.
export function canSignUp({ email, confirmEmail, password, confirmPassword }) {
  return emailsMatch(email, confirmEmail)
    && !passwordLengthError(password)
    && passwordsMatch(password, confirmPassword);
}
