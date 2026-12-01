/* Native disclosure navigation, with keyboard recovery and section ownership. */
(() => {
  if (customElements.get('petpulse-category-menu')) return;
  class CategoryMenu extends HTMLElement {
    connectedCallback() {
      if (this.life && !this.life.signal.aborted) return;
      this.life = new AbortController();
      const menu = this.querySelector('[data-department-menu]');
      const summary = menu?.querySelector('summary');
      if (!menu || !summary) return;
      const signal = this.life.signal;
      menu.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || !menu.open || event.defaultPrevented) return;
        event.preventDefault();
        event.stopPropagation();
        menu.open = false;
        summary.focus({ preventScroll: true });
      }, { signal });
      menu.addEventListener('focusout', event => {
        if (menu.open && event.relatedTarget && !menu.contains(event.relatedTarget)) menu.open = false;
      }, { signal });
      document.addEventListener('click', event => {
        if (menu.open && !menu.contains(event.target)) menu.open = false;
      }, { signal });
      const narrow = window.matchMedia('(max-width: 900px)');
      const resize = () => {
        // The desktop introduction link disappears on narrow layouts.
        if (narrow.matches && menu.open && this.contains(document.activeElement) && document.activeElement.closest('.pp-departments__intro')) {
          menu.open = false;
          summary.focus({ preventScroll: true });
        }
      };
      if (narrow.addEventListener) narrow.addEventListener('change', resize, { signal });
      else narrow.addListener?.(resize);
      this.cleanup = () => { if (!narrow.addEventListener) narrow.removeListener?.(resize); };
    }
    disconnectedCallback() { this.life?.abort(); this.cleanup?.(); }
  }
  customElements.define('petpulse-category-menu', CategoryMenu);
})();
