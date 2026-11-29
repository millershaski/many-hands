export const MIN_PASSWORD_LENGTH = 8;

// Checks the sign-up passwords before anything is sent. Returns the message to show, or '' if they're fine.
export function signUpPasswordError({ password = '', confirmPassword = '' }) {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `That password is too short. Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (password !== confirmPassword) {
    return "The passwords don't match. Type the same password in both boxes.";
  }
  return '';
}
