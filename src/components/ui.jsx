import { useEffect, useId, useRef, useState } from 'react';
import { formatDue, isOverdue } from '../lib/dates.js';
import { inlineSaveValue } from '../lib/forms.js';
import { PROJECT_STATUS } from '../lib/hierarchy.js';
import { PHONE_PATTERN, PHONE_PLACEHOLDER, formatPhone } from '../lib/phone.js';
import { anchorPoint, popoverPosition } from '../lib/popover.js';

export const TASK_STATUS = { todo: 'To do', doing: 'In Progress', done: 'Done' };

export const firstName = (name = '') => name.trim().split(/\s+/)[0];


export function formatWhen(timestamp) {
  const date = timestamp?.toDate?.();
  if (!date) return 'Just now';
  const time = date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(date).setHours(0, 0, 0, 0)) / 86400000);
  if (days === 0) return `Today, ${time}`;
  if (days === 1) return `Yesterday, ${time}`;
  return `${date.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${time}`;
}

const svgProps = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
};

export const Icons = {
  home: (p) => (<svg width="24" height="24" strokeWidth="1.8" {...svgProps} {...p}><path d="M3 11l9-7 9 7" /><path d="M5 10v10h14V10" /></svg>),
  projects: (p) => (<svg width="24" height="24" strokeWidth="1.8" {...svgProps} {...p}><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M8 9h8" /><path d="M8 13h8" /><path d="M8 17h5" /></svg>),
  calendar: (p) => (<svg width="24" height="24" strokeWidth="1.8" {...svgProps} {...p}><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M3.5 10h17" /><path d="M8 3v4" /><path d="M16 3v4" /></svg>),
  chevronLeft: (p) => (<svg width="16" height="16" strokeWidth="2.2" {...svgProps} {...p}><path d="M15 6l-6 6 6 6" /></svg>),
  chevron: (p) => (<svg width="16" height="16" strokeWidth="2.2" {...svgProps} {...p}><path d="M9 6l6 6-6 6" /></svg>),
  plus: (p) => (<svg width="22" height="22" strokeWidth="2.2" {...svgProps} {...p}><path d="M12 5v14M5 12h14" /></svg>),
  search: (p) => (<svg width="20" height="20" strokeWidth="2" {...svgProps} {...p}><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /></svg>),
  arrowLeft: (p) => (<svg width="22" height="22" strokeWidth="2" {...svgProps} {...p}><path d="M19 12H5M11 6l-6 6 6 6" /></svg>),
  more: (p) => (<svg width="22" height="22" strokeWidth="2.6" {...svgProps} {...p}><path d="M12 5.5v.01M12 12v.01M12 18.5v.01" /></svg>),
  box: (p) => (<svg width="24" height="24" strokeWidth="1.8" {...svgProps} {...p}><path d="M21 8l-9-5-9 5v8l9 5 9-5z" /><path d="M3 8l9 5 9-5M12 13v8" /></svg>),
  mic: (p) => (<svg width="18" height="18" strokeWidth="2" {...svgProps} {...p}><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" /></svg>),
  check: (p) => (<svg width="18" height="18" strokeWidth="2.4" {...svgProps} {...p}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>),
  checkCircle: (p) => (<svg width="24" height="24" strokeWidth="1.8" {...svgProps} {...p}><circle cx="12" cy="12" r="9" /><path d="M8 12.5l2.5 2.5L16 9.5" /></svg>),
  archive: (p) => (<svg width="24" height="24" strokeWidth="1.8" {...svgProps} {...p}><rect x="3" y="4" width="18" height="5" rx="1.5" /><path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9M10 13h4" /></svg>),
  layers: (p) => (<svg width="24" height="24" strokeWidth="1.8" {...svgProps} {...p}><path d="M12 3l9 5-9 5-9-5z" /><path d="M3 13l9 5 9-5" /></svg>),
  clipboard: (p) => (<svg width="24" height="24" strokeWidth="1.8" {...svgProps} {...p}><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4V3h6v1M9 13l2 2 4-4" /></svg>),
  userPlus: (p) => (<svg width="22" height="22" strokeWidth="1.8" {...svgProps} {...p}><circle cx="10" cy="8" r="4" /><path d="M3 21c1.4-3.8 4-5.8 7-5.8 1.6 0 3 .5 4.2 1.4M19 14v6M16 17h6" /></svg>),
  unlock: (p) => (<svg width="20" height="20" strokeWidth="2" {...svgProps} {...p}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 7.5-2" /></svg>),
  heart: (p) => (<svg width="24" height="24" strokeWidth="1.8" {...svgProps} {...p}><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></svg>),
  leaf: (p) => (<svg width="24" height="24" strokeWidth="1.8" {...svgProps} {...p}><path d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15" /><path d="M5 19c3-4 6-6 10-8" /></svg>),
  book: (p) => (<svg width="24" height="24" strokeWidth="1.8" {...svgProps} {...p}><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" /><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5" /></svg>),
  star: (p) => (<svg width="24" height="24" strokeWidth="1.8" {...svgProps} {...p}><path d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" /></svg>),
  flag: (p) => (<svg width="24" height="24" strokeWidth="1.8" {...svgProps} {...p}><path d="M5 21V4M5 4h11l-2 4 2 4H5" /></svg>),
  wrench: (p) => (<svg width="24" height="24" strokeWidth="1.8" {...svgProps} {...p}><path d="M14.5 6.5a4 4 0 0 0 5 5L12 19a2.1 2.1 0 0 1-3-3l7.5-7.5a4 4 0 0 0-2-2z" /><path d="M14.5 6.5L17 4" /></svg>),
  gift: (p) => (<svg width="24" height="24" strokeWidth="1.8" {...svgProps} {...p}><rect x="3" y="8" width="18" height="4" rx="1" /><path d="M5 12v8h14v-8M12 8v12M12 8S10.5 4 8.5 4a2 2 0 0 0 0 4M12 8s1.5-4 3.5-4a2 2 0 0 1 0 4" /></svg>),
  people: (p) => (<svg width="24" height="24" strokeWidth="1.8" {...svgProps} {...p}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c1-3.5 3.6-5.5 6.5-5.5s5.5 2 6.5 5.5" /><circle cx="17" cy="9" r="2.5" /><path d="M16.5 14.6c2.4.3 4.2 2 5 5.4" /></svg>),
  food: (p) => (<svg width="24" height="24" strokeWidth="1.8" {...svgProps} {...p}><path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 21V3c-2 1-3 4-3 7h3" /></svg>),
  megaphone: (p) => (<svg width="24" height="24" strokeWidth="1.8" {...svgProps} {...p}><path d="M3 11v2a1 1 0 0 0 1 1h3l9 5V5L7 10H4a1 1 0 0 0-1 1z" /><path d="M7 14l1.5 5M19 9.5a3 3 0 0 1 0 5" /></svg>),
  lock: (p) => (<svg width="14" height="14" strokeWidth="2" {...svgProps} {...p}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>),
  admin: (p) => (<svg width="24" height="24" strokeWidth="1.8" {...svgProps} {...p}><path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6z" /><path d="M9 12l2 2 4-4" /></svg>),
  offline: (p) => (<svg width="16" height="16" strokeWidth="2" {...svgProps} {...p}><path d="M3 3l18 18" /><path d="M8.5 16.5a5 5 0 0 1 7 0" /><path d="M5 12.5a10 10 0 0 1 5-2.7" /><path d="M19 12.5a10 10 0 0 0-3-2" /><circle cx="12" cy="20" r="0.5" /></svg>),
};

// The drawing for each project icon key (see PROJECT_ICONS in project-look.js), plus the
// automatic check for a completed project.
export const PROJECT_ICON = {
  clipboard: Icons.clipboard, box: Icons.box, layers: Icons.layers, archive: Icons.archive,
  heart: Icons.heart, leaf: Icons.leaf, home: Icons.home, book: Icons.book,
  star: Icons.star, flag: Icons.flag, wrench: Icons.wrench, gift: Icons.gift,
  people: Icons.people, food: Icons.food, megaphone: Icons.megaphone, calendar: Icons.calendar,
  check: Icons.checkCircle,
};

export function Logo({ size = 26 }) {
  return (
    <span className="logo" style={{ width: size, height: size, borderRadius: size / 3.2 }} aria-hidden="true">
      <svg width={size * 0.6} height={size * 0.6} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 4.5V14.5" strokeWidth="2.6" />
        <circle cx="12" cy="19.5" r="1.6" fill="currentColor" stroke="none" />
      </svg>
    </span>
  );
}

// Five color pairs, defined per theme in theme.css (--avatar-N-bg / --avatar-N-fg).
const AVATAR_TONES = 5;

export function Avatar({ id = '', name = '', size = 36 }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?';
  const hash = [...id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return (
    <span
      className={`avatar avatar-tone-${hash % AVATAR_TONES}`}
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}
    >
      {initials}
    </span>
  );
}

const SCHEDULE_TONE = { on: 'covered', behind: 'thin', overdue: 'risk' };

function ScheduleGlyph({ status }) {
  const common = { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
  if (status === 'on') return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M8 12.5l2.5 2.5L16 9.5" /></svg>;
  if (status === 'behind') return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" /></svg>;
  return <svg {...common}><path d="M12 4l9 16H3z" /><path d="M12 10v4" /><path d="M12 17v.01" /></svg>;
}

// A project's schedule (see schedule.js). Always carries the label as text, so the meaning never
// depends on color alone.
export function ScheduleBadge({ status, label }) {
  return (
    <span className={`badge badge-icon tone-${SCHEDULE_TONE[status]}`}>
      <ScheduleGlyph status={status} />
      {label}
    </span>
  );
}

const STATUS_TONE = { todo: 'todo', doing: 'open', done: 'covered', active: 'open', completed: 'covered' };

export function StatusBadge({ status }) {
  return (
    <span className={`badge tone-${STATUS_TONE[status]}`}>{TASK_STATUS[status] || PROJECT_STATUS[status]}</span>
  );
}

// A task's status badge that can be pressed, to change the status.
export function StatusButton({ status, label, disabled, onClick }) {
  return (
    <button type="button" className={`badge status-btn tone-${STATUS_TONE[status]}`} aria-label={label} title="Change status" disabled={disabled} onClick={onClick}>
      {TASK_STATUS[status]}
    </button>
  );
}


// The text says "Overdue", so the warning never depends on color alone.
export function DueBadge({ item }) {
  if (!item.dueDate) return null;
  const when = formatDue(item.dueDate);
  return isOverdue(item)
    ? <span className="badge badge-due tone-risk">Overdue · {when}</span>
    : <span className="badge badge-due tone-todo">Due {when}</span>;
}

export function LockNote({ children }) {
  return (
    <span className="lock">
      <Icons.lock />
      {children}
    </span>
  );
}

export function ErrorNote({ children }) {
  if (!children) return null;
  return <div role="alert" className="error-note">{children}</div>;
}

// A problem with one field, shown right under it. Give the field aria-invalid and point
// its aria-describedby at this id so screen readers tie the two together.
export function FieldError({ id, children }) {
  if (!children) return null;
  return <span id={id} role="alert" className="field-error">{children}</span>;
}

export function Loading() {
  return <div className="loading" role="status">Loading…</div>;
}

// Password field with a Show/Hide button, so people can check what they typed before submitting.
// error marks the field as wrong and shows the message under it.
export function PasswordInput({ label = 'Password', hint, error, autoComplete, ...inputProps }) {
  const id = useId();
  const hintId = useId();
  const errorId = useId();
  const [shown, setShown] = useState(false);
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ');
  return (
    <div className="lbl">
      <label htmlFor={id}>{label}</label>
      <div className="pw-wrap">
        <input
          id={id}
          className="field"
          type={shown ? 'text' : 'password'}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-describedby={describedBy || undefined}
          aria-invalid={error ? true : undefined}
          {...inputProps}
        />
        <button
          type="button"
          className="pw-toggle"
          aria-controls={id}
          aria-pressed={shown}
          aria-label={shown ? 'Hide password' : 'Show password'}
          onClick={() => setShown(!shown)}
        >
          {shown ? 'Hide' : 'Show'}
        </button>
      </div>
      {hint && <span id={hintId} className="hint">{hint}</span>}
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
}

// Optional phone field that formats as you type and stops at 10 digits.
export function PhoneInput({ value, onChange, label = 'Phone' }) {
  return (
    <label className="lbl">{label}
      <input
        className="field"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        maxLength={14}
        placeholder={PHONE_PLACEHOLDER}
        pattern={PHONE_PATTERN}
        title={`Enter a 10-digit phone number, like ${PHONE_PLACEHOLDER}`}
        value={value}
        onChange={(e) => onChange(formatPhone(e.target.value))}
      />
      <span className="hint">Optional. 10-digit US number.</span>
    </label>
  );
}

// Real radio inputs, so arrow keys and focus work for free.
export function Segmented({ label, name, options, value, onChange, disabled }) {
  const id = useId();
  return (
    <div className="seg-wrap">
      <span id={id} className="field-label">{label}</span>
      <div role="radiogroup" aria-labelledby={id} className="seg" style={{ gridTemplateColumns: `repeat(${Object.keys(options).length}, minmax(0, 1fr))` }}>
        {Object.entries(options).map(([key, text]) => (
          <label key={key} className={`seg-item${value === key ? ' is-on' : ''}`}>
            <input type="radio" name={name} value={key} checked={value === key} disabled={disabled} onChange={() => onChange(key)} />
            <span>{text}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

// Edit in place: saves when you leave the field (see inlineSaveValue in forms.js).
// A required field left empty goes back to its value.
export function InlineField({ value, label, onSave, multiline = false, required = false, className = 'field', ...props }) {
  const [draft, setDraft] = useState(value);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (!focused) setDraft(value);
  }, [value, focused]);

  const commit = () => {
    setFocused(false);
    const next = inlineSaveValue(draft, value, required);
    if (next !== null) onSave(next);
    else setDraft(value);
  };

  const shared = {
    'aria-label': label,
    className,
    value: draft,
    onChange: (e) => setDraft(e.target.value),
    onFocus: () => setFocused(true),
    onBlur: commit,
    ...props,
  };
  return multiline
    ? <textarea rows={4} {...shared} />
    : <input type="text" {...shared} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />;
}

// A round "⋮" button that opens a short list of actions (menu-item buttons and links).
// Choosing one, pressing Esc, or clicking anywhere else closes it.
export function ActionsMenu({ label = 'More actions', className = '', children }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const listId = useId();
  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (e) => {
      if (!ref.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      ref.current?.querySelector('button')?.focus();
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return (
    <div ref={ref} className={`menu ${className}`}>
      <button type="button" className="icon-btn" aria-label={label} title={label} aria-expanded={open} aria-controls={listId} onClick={() => setOpen(!open)}>
        <Icons.more />
      </button>
      {open && <div id={listId} className="menu-list" onClick={() => setOpen(false)}>{children}</div>}
    </div>
  );
}

// Asks once more before anything is deleted or thrown away.
// autoFocusCancel moves focus to the safe choice when the question appears, so keyboard
// and screen reader users land on it and an accidental Enter doesn't destroy anything.
export function ConfirmRow({ question, onConfirm, onCancel, busy, confirmLabel = 'Delete', cancelLabel = 'Keep it', autoFocusCancel = false }) {
  const cancelRef = useRef(null);
  useEffect(() => {
    if (autoFocusCancel) cancelRef.current?.focus();
  }, [autoFocusCancel]);

  return (
    <div role="alertdialog" aria-label={question} className="confirm">
      <span className="confirm-q">{question}</span>
      <div className="confirm-actions">
        <button type="button" className="pill pill-danger pill-sm" onClick={onConfirm} disabled={busy}>{confirmLabel}</button>
        <button ref={cancelRef} type="button" className="pill pill-plain pill-sm" onClick={onCancel} disabled={busy}>{cancelLabel}</button>
      </div>
    </div>
  );
}

// Native <dialog>: focus trap, Esc, and backdrop come from the browser. CSS makes it a
// full-screen page under 900px, and a centered card or a side panel at 900px and up.
// With at (a point from clickPoint), it's a small popup opened there instead.
export function Modal({ title, variant = 'form', closeLabel = 'Cancel', onClose, hideTitle = false, action = null, at = null, children }) {
  const ref = useRef(null);
  const unmounting = useRef(false);
  const titleId = useId();
  // Where a popup opens is fixed when it opens.
  const openAt = useRef(at);

  useEffect(() => {
    const dialog = ref.current;
    unmounting.current = false;
    if (!dialog.open) {
      dialog.showModal();
      // On a fresh load of a nested address (a task's edit form, say), the inner dialog opened
      // first, since React runs children's effects first. Bring it back on top so it can be used.
      dialog.querySelectorAll('dialog[open]').forEach((inner) => {
        inner.close();
        inner.showModal();
      });
    }
    // Opening moves focus to the first button; a field marked data-autofocus gets it instead.
    dialog.querySelector('[data-autofocus]')?.focus();
    if (openAt.current) {
      // It stays hidden (see .modal-popover in styles.css) until it's placed, so it never flashes elsewhere.
      const { left, top } = popoverPosition(openAt.current, dialog.getBoundingClientRect(), { width: window.innerWidth, height: window.innerHeight });
      dialog.style.left = `${left}px`;
      dialog.style.top = `${top}px`;
      dialog.dataset.placed = 'true';
    }
    return () => {
      unmounting.current = true;
      dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className={`modal modal-${at ? 'popover' : variant}`}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        if (e.target === ref.current) onClose();
      }}
      onClose={(e) => {
        // Chrome ignores preventDefault on a second Esc with no click or keypress in between,
        // and closes the dialog itself. Reopen it and let onClose decide, so a form's
        // "Discard changes?" check can't be skipped by pressing Esc twice.
        const dialog = ref.current;
        if (unmounting.current || e.target !== dialog || dialog.open) return;
        dialog.showModal();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="modal-inner">
        {at ? (
          <header className="popover-bar">
            <span id={titleId} className="popover-title">{title}</span>
            <button type="button" className="popover-close" aria-label="Close" title="Close" onClick={onClose}>×</button>
          </header>
        ) : (
          <header className="modal-bar">
            <button type="button" className="modal-close" onClick={onClose}>{closeLabel}</button>
            <span id={titleId} className={hideTitle ? 'sr-only' : 'modal-title'}>{title}</span>
            {action ? <span className="modal-action">{action}</span> : <span className="modal-spacer" aria-hidden="true" />}
          </header>
        )}
        {children}
      </div>
    </dialog>
  );
}

// The point a popup opens at, from the click that opens it (see anchorPoint).
export const clickPoint = (e) => anchorPoint(e, e.currentTarget.getBoundingClientRect());

export function FormHead({ title, subtitle }) {
  return (
    <div className="form-head">
      <h1>{title}</h1>
      {subtitle && <p>{subtitle}</p>}
    </div>
  );
}

// An on/off switch for dark mode. role="switch" so screen readers announce it as on or off.
export function ThemeSwitch({ dark, onToggle }) {
  return (
    <button type="button" role="switch" aria-checked={dark} className="theme-toggle" onClick={onToggle}>
      <span>Use Dark Mode (experimental)</span>
      <span className="switch" aria-hidden="true" />
    </button>
  );
}
