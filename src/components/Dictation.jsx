import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { canDictate, insertTranscript, micPosition } from '../lib/dictation.js';
import { Icons } from './ui.jsx';

// The browser's speech recognition, where it has one (Chrome, Edge and Safari; not Firefox).
const Recognition = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

// Sets a field's text the way typing would, so React's onChange sees it.
function typeInto(el, value, caret) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.setSelectionRange?.(caret, caret);
}

// Speech-to-text for every text field in the app (see canDictate in dictation.js). Mounted once:
// while a text field has the cursor, a microphone button shows inside its right edge. Pressing it
// listens, and what's said is typed in where the cursor is. Pressing it again stops listening.
// Without speech recognition in the browser, it shows nothing.
export default function Dictation() {
  const [field, setField] = useState(null);
  const [listening, setListening] = useState(false);
  const [pos, setPos] = useState(null);
  const recognition = useRef(null);

  const stop = useCallback(() => {
    recognition.current?.stop();
    recognition.current = null;
    setListening(false);
  }, []);

  // Follow the cursor from field to field.
  useEffect(() => {
    if (!Recognition) return undefined;
    const onFocusIn = (e) => setField(canDictate(e.target) ? e.target : null);
    const onFocusOut = (e) => {
      if (e.relatedTarget && canDictate(e.relatedTarget)) return;
      setField((current) => (current === e.target ? null : current));
    };
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
    };
  }, []);

  // Moving to another field, or away, stops listening.
  useEffect(() => stop, [field, stop]);

  // Keep the button on the field as the page scrolls or the field grows.
  useEffect(() => {
    if (!field) return undefined;
    field.dataset.dictating = '';
    let frame;
    const place = () => {
      setPos((old) => {
        const next = micPosition(field.getBoundingClientRect(), field.tagName === 'TEXTAREA');
        return old && old.left === next.left && old.top === next.top ? old : next;
      });
      frame = requestAnimationFrame(place);
    };
    place();
    return () => {
      cancelAnimationFrame(frame);
      delete field.dataset.dictating;
      setPos(null);
    };
  }, [field]);

  if (!Recognition || !field || !pos) return null;

  const listen = () => {
    if (listening) {
      stop();
      return;
    }
    const r = new Recognition();
    r.lang = document.documentElement.lang || navigator.language || 'en-US';
    r.interimResults = false;
    r.continuous = false;
    r.onresult = (e) => {
      const transcript = Array.from(e.results).filter((res) => res.isFinal).map((res) => res[0].transcript).join(' ');
      const next = insertTranscript(
        { value: field.value, selectionStart: field.selectionStart, selectionEnd: field.selectionEnd, maxLength: field.maxLength },
        transcript,
      );
      typeInto(field, next.value, next.caret);
    };
    r.onend = () => {
      if (recognition.current === r) {
        recognition.current = null;
        setListening(false);
      }
    };
    recognition.current = r;
    setListening(true);
    r.start();
  };

  // In a dialog, the button has to be inside it: everything outside an open dialog can't be pressed.
  return createPortal(
    <button
      type="button"
      className={`dictate-btn${listening ? ' is-listening' : ''}`}
      style={{ left: pos.left, top: pos.top }}
      aria-label={listening ? 'Stop dictating' : 'Dictate'}
      aria-pressed={listening}
      title={listening ? 'Stop dictating' : 'Dictate'}
      // Keeps the cursor in the field, so the words go where it is.
      onMouseDown={(e) => e.preventDefault()}
      onClick={listen}
    >
      <Icons.mic />
    </button>,
    field.closest('dialog') || document.body,
  );
}
