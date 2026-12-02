import { useId, useState } from 'react';
import AppDownloads from '../components/AppDownloads.jsx';
import DemoVideo from '../components/DemoVideo.jsx';
import { COMMUNITY_NAME } from '../firebase.config.js';
import { useAuth } from '../lib/auth.jsx';
import { useAction } from '../lib/errors.js';
import { saveNewMember } from '../lib/api.js';
import { EMAIL_MISMATCH, PASSWORD_MISMATCH, canSignUp, mismatches, passwordLengthError, secretCodeError } from '../lib/signup.js';
import { ErrorNote, FieldError, FormHead, Logo, PasswordInput } from '../components/ui.jsx';

export default function AuthPage() {
  const { logIn, signUp, resetPassword } = useAuth();
  const [tab, setTab] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', confirmEmail: '', password: '', confirmPassword: '', secretCode: '' });
  const [notice, setNotice] = useState('');
  // Which confirm boxes have been checked against the box above them (see mismatches()).
  const [checked, setChecked] = useState({});
  const { busy, error, setError, run } = useAction();
  const isLogin = tab === 'login';
  const bad = isLogin ? {} : mismatches(form, checked);
  const emailErrorId = useId();

  const field = (key) => ({
    value: form[key],
    onChange: (e) => setForm({ ...form, [key]: e.target.value }),
    required: true,
  });

  const switchTab = (next) => {
    setTab(next);
    setError('');
    setNotice('');
    setChecked({});
  };

  const submit = (e) => {
    e.preventDefault();
    setNotice('');
    const email = form.email.trim();
    if (isLogin) {
      run(() => logIn(email, form.password));
      return;
    }
    if (!canSignUp(form)) {
      // Mismatches show on the boxes themselves, so the note covers the password length and secret code.
      setChecked({ email: true, password: true });
      setError(passwordLengthError(form.password) || secretCodeError(form.secretCode));
      return;
    }
    run(() => signUp({ name: form.name.trim(), email, password: form.password }));
  };

  const forgot = () => {
    const email = form.email.trim();
    if (!email) {
      setError('Enter your email above first, and we can send you a reset link.');
      return;
    }
    run(async () => {
      await resetPassword(email);
      setNotice(`If ${email} has an account, a reset link is on its way.`);
    });
  };

  return (
    <div className="auth-page">
      <div className="auth-card enter">
        <div className="form-head">
          <Logo size={64} />
          <h1>{isLogin ? 'Welcome back.' : 'Join Action!'}</h1>
          <p>{COMMUNITY_NAME}</p>
        </div>
        <div role="tablist" aria-label="Choose" className="seg seg-two">
          <button type="button" role="tab" aria-selected={isLogin} className={`seg-tab${isLogin ? ' is-on' : ''}`} onClick={() => switchTab('login')}>Log in</button>
          <button type="button" role="tab" aria-selected={!isLogin} className={`seg-tab${!isLogin ? ' is-on' : ''}`} onClick={() => switchTab('signup')}>Sign up</button>
        </div>
        <form className="form" aria-label={isLogin ? 'Log in' : 'Sign up'} onSubmit={submit}>
          {!isLogin && (
            <label className="lbl">Your name
              <input className="field" type="text" autoComplete="name" maxLength={80} {...field('name')} />
            </label>
          )}
          <label className="lbl">Email
            <input className="field" type="email" autoComplete="email" maxLength={254} aria-invalid={bad.email || undefined} {...field('email')} />
          </label>
          {!isLogin && (
            <label className="lbl">Confirm email
              <input
                className="field"
                type="email"
                autoComplete="email"
                maxLength={254}
                aria-invalid={bad.email || undefined}
                aria-describedby={bad.email ? emailErrorId : undefined}
                onBlur={() => setChecked({ ...checked, email: true })}
                {...field('confirmEmail')}
              />
              <FieldError id={emailErrorId}>{bad.email && EMAIL_MISMATCH}</FieldError>
            </label>
          )}
          <PasswordInput autoComplete={isLogin ? 'current-password' : 'new-password'} aria-invalid={bad.password || undefined} {...field('password')} />
          {!isLogin && (
            <PasswordInput
              label="Confirm password"
              autoComplete="new-password"
              error={bad.password && PASSWORD_MISMATCH}
              onBlur={() => setChecked({ ...checked, password: true })}
              {...field('confirmPassword')}
            />
          )}
          {!isLogin && (
            <label className="lbl">Secret Code
              <input className="field" type="text" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} {...field('secretCode')} />
            </label>
          )}
          <ErrorNote>{error}</ErrorNote>
          {error.startsWith('That email already') && (
            <button type="button" className="textlink center" onClick={() => switchTab('login')}>Log in instead</button>
          )}
          {notice && <div role="status" className="saved-note">{notice}</div>}
          <button type="submit" className="pill pill-lg" disabled={busy}>
            {busy ? 'One moment…' : isLogin ? 'Log in' : 'Create account'}
          </button>
          {isLogin ? (
            <button type="button" className="textlink center" onClick={forgot}>Forgot your password?</button>
          ) : (
            <p className="hint center-text">Others will be able to see your name and email.</p>
          )}
        </form>
        <DemoVideo />
        <AppDownloads />
      </div>
    </div>
  );
}

// Safety net: the login worked, but the profile doc didn't get saved at sign-up.
export function FinishProfile() {
  const { user, logOut } = useAuth();
  const [name, setName] = useState('');
  const { busy, error, run } = useAction();

  const submit = (e) => {
    e.preventDefault();
    run(() => saveNewMember(user.uid, { name: name.trim(), email: user.email }));
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <FormHead title="Almost there." subtitle="Add your name to finish setting up your profile." />
        <form className="form" aria-label="Finish your profile" onSubmit={submit}>
          <label className="lbl">Your name
            <input className="field" type="text" autoComplete="name" maxLength={80} required value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <ErrorNote>{error}</ErrorNote>
          <button type="submit" className="pill pill-lg" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
          <button type="button" className="textlink center muted-link" onClick={logOut}>Log out</button>
        </form>
      </div>
    </div>
  );
}
