// Popup windows (the assign, status and project icon windows) open where they were clicked.

// The point to open at, from a click and the clicked element's box. A click made with the
// keyboard (Enter or Space) has no pointer position, so the popup opens under the element.
export function anchorPoint({ clientX, clientY, detail }, rect) {
  if (detail === 0 || (clientX === 0 && clientY === 0)) return { x: rect.left, y: rect.bottom };
  return { x: clientX, y: clientY };
}

// Where the popup's top-left corner goes: at the point, kept on screen with a margin. Too close
// to the right edge, it moves left. Too close to the bottom, it opens above the point instead, or
// as low as it fits when there's no room above either.
export function popoverPosition(at, size, viewport, margin = 8) {
  let left = at.x;
  let top = at.y;
  if (left + size.width > viewport.width - margin) left = viewport.width - margin - size.width;
  if (top + size.height > viewport.height - margin) {
    top = at.y - size.height >= margin ? at.y - size.height : viewport.height - margin - size.height;
  }
  return { left: Math.max(margin, left), top: Math.max(margin, top) };
}
