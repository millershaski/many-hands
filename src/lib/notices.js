// App-wide notices: short messages shown at the bottom of the screen (see Notice in Layout.jsx),
// for things that happen after the place that started them has closed. A new task's form closes
// straight away, say, so a save the server turns down is reported here.
const listeners = new Set();

export function notify(message) {
  for (const listener of listeners) listener(message);
}

// Returns a function that stops listening.
export function onNotice(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
