export const MIN_PASSWORD_LENGTH = 8;

// Email addresses aren't case-sensitive, and stray spaces are trimmed before sign-up anyway.
const sameEmail = (a = '', b = '') => a.trim().toLowerCase() === b.trim().toLowerCase();

// Checks the sign-up form before anything is sent. Returns the message to show, or '' if it's fine.
// Problems are reported in the order the fields appear on the form.
export function signUpError({ email = '', confirmEmail = '', password = '', confirmPassword = '' }) {
  if (!sameEmail(email, confirmEmail)) {
    return "The emails don't match. Type the same email in both boxes.";
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `That password is too short. Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (password !== confirmPassword) {
    return "The passwords don't match. Type the same password in both boxes.";
  }
  return '';
}
