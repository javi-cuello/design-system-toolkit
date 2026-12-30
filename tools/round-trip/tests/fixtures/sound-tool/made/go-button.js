/* The Go button as a web component: a submit button holding the wording and the placed Caret icon. */
import { caretIcon } from './CaretIcon.js';
class GoButton extends HTMLElement {
  static observedAttributes = ['weight', 'scale', 'caret', 'disabled'];
  connectedCallback() {
    if (!this.button) {
      const words = this.textContent.trim();
      this.textContent = '';
      this.button = document.createElement('button');
      this.button.type = 'submit';
      this.button.className = 'go-button';
      const label = document.createElement('span');
      label.textContent = words;
      this.button.append(label, caretIcon());
      this.button.addEventListener('click', () => this.dispatchEvent(new CustomEvent('advance', { bubbles: true })));
      this.append(this.button);
    }
    this.render();
  }
  attributeChangedCallback() { if (this.button) this.render(); }
  render() {
    const b = this.button;
    b.dataset.weight = this.getAttribute('weight') || 'strong';
    b.dataset.scale = this.getAttribute('scale') || 'm';
    b.dataset.caret = String(this.hasAttribute('caret'));
    b.disabled = this.hasAttribute('disabled');
  }
}
customElements.define('go-button', GoButton);
