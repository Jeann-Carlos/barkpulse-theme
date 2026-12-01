/* Controls own their rendered section, including sections inserted after navigation. */
(() => {
  if (customElements.get('petpulse-catalog-controls')) return;
  class CatalogControls extends HTMLElement {
    connectedCallback() {
      if (this.life && !this.life.signal.aborted) return;
      this.life = new AbortController();
      const signal = this.life.signal;
      const desktop = window.matchMedia('(min-width: 901px)');
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
      const panels = [...this.querySelectorAll('.rt-facets')];
      const pairs = [];
      const setOpen = (toggle, panel, open, returnFocus = false, enter = false) => {
        panel.toggleAttribute('data-open', open);
        toggle.setAttribute('aria-expanded', String(open));
        const label = toggle.querySelector('[data-facet-toggle-label]');
        if (label) label.textContent = open ? 'Hide filters' : 'Filters';
        if (open && enter) {
          panel.querySelector('button, summary, input, select, a[href]')?.focus({ preventScroll: true });
          panel.scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth', block: 'start' });
        } else if (returnFocus) {
          const target = desktop.matches ? this.querySelector('h1') || toggle : toggle;
          if (!target.hasAttribute('tabindex') && target.tagName === 'H1') target.tabIndex = -1;
          target.focus({ preventScroll: true });
        }
      };
      this.querySelectorAll('[data-catalog-sort]').forEach(select => {
        select.addEventListener('change', event => {
          if (event.defaultPrevented) return;
          const url = new window.URL(window.location.href);
          url.searchParams.set('sort_by', select.value);
          url.searchParams.delete('page');
          this.navigate(url);
        }, { signal });
      });
      this.querySelectorAll('[data-facet-toggle]').forEach(toggle => {
        const panel = panels.find(panel => panel.id === toggle.getAttribute('aria-controls'));
        if (!panel) return;
        pairs.push({ toggle, panel });
        setOpen(toggle, panel, !desktop.matches && panel.hasAttribute('data-open'));
        toggle.addEventListener('click', () => setOpen(toggle, panel, !panel.hasAttribute('data-open'), false, true), { signal });
        panel.querySelectorAll('[data-facet-close]').forEach(close => {
          close.addEventListener('click', () => setOpen(toggle, panel, false, true), { signal });
        });
        panel.addEventListener('keydown', event => {
          if (event.key !== 'Escape' || event.defaultPrevented || !panel.hasAttribute('data-open')) return;
          event.preventDefault(); event.stopPropagation();
          setOpen(toggle, panel, false, true);
        }, { signal });
      });
      const resize = () => pairs.forEach(({toggle,panel}) => {
        setOpen(toggle, panel, !desktop.matches && panel.contains(document.activeElement));
      });
      if (desktop.addEventListener) desktop.addEventListener('change', resize, { signal });
      else desktop.addListener?.(resize);
      this.cleanup = () => { if (!desktop.addEventListener) desktop.removeListener?.(resize); };
      this.dataset.catalogReady = 'true';
    }
    disconnectedCallback() {
      this.life?.abort(); this.cleanup?.(); delete this.dataset.catalogReady;
    }
    navigate(url) { window.location.assign(url.toString()); }
  }
  customElements.define('petpulse-catalog-controls', CatalogControls);
})();
