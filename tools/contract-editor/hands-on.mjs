// The mouse and the keyboard on a page in headless Chrome, as a person's hands: `mouse(type, x, y)`, `key(name, modifiers)` a
// key pressed and let go, `type(text)`, `ctrlZ(shift)`; where they go, `box(selector)`; and what the page answers, `js(expression)`. `waitedFor(expression)` waits
// and never throws: one that ran out is said by `caseText(name)`, the words of the case after it. For test-editor.mjs.
import { waitFor } from '../shared/cdp.mjs';

export function handsOn(tab) {
  const js = (expr) => tab.evaluate(expr);
  const box = (sel) => js(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, top: r.top, bottom: r.bottom }; })()`);
  // Ctrl+Z, or with Shift Ctrl+Z, pressed where the focus is, or on the page where that is a text field (it keeps its own undo)
  const ctrlZ = (shift) => js(`(document.activeElement.matches('input:not([type=radio], [type=checkbox]), textarea') ? document.body : document.activeElement).dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, shiftKey: ${shift}, bubbles: true }))`);
  const mouse = (type, x, y) => tab.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'mouse' });
  const CODES = { Backspace: 8, ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39, Escape: 27, Enter: 13 };
  const key = async (k, modifiers = 0) => {
    await tab.send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code: k, windowsVirtualKeyCode: CODES[k], modifiers, ...(k === 'Enter' ? { text: '\r' } : {}) });
    await tab.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: k, modifiers });
  };
  const type = (text) => tab.send('Input.insertText', { text });
  // (dropped, its error left the next case to fail under a wrong cause)
  const ranOut = [];
  const waitedFor = (expression, { on = tab, ...how } = {}) => waitFor(on, expression, how).catch((e) => { ranOut.push(e.message); });
  const caseText = (name) => { const late = ranOut.splice(0); return late.length ? `${name} (before it: ${late.join('; ')})` : name; };
  return { js, box, ctrlZ, mouse, key, type, waitedFor, caseText };
}
