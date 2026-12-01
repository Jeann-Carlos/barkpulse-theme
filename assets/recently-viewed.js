(() => {
  if (customElements.get('recently-viewed')) return;
  const STORAGE_KEY = 'petpulse-recent-v1';
  const MAX_STORED = 12;

  function readStored() {
    try {
      const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(parsed)
        ? [...new Set(parsed.filter(window.PetPulseProductCards.validHandle))].slice(0, MAX_STORED) : [];
    } catch (_) { return []; }
  }

  class RecentlyViewed extends HTMLElement {
    connectedCallback() {
      if (this.connected || !window.PetPulseProductCards) return;
      this.connected = true;
      this.onRetry = () => this.load();
      this.onStorage = event => { if (event.key === STORAGE_KEY || event.key === null) this.load(); };
      this.onHide = () => this.request?.cancel();
      this.onShow = event => { if (event.persisted) this.load(); };
      this.querySelector('[data-recently-viewed-retry]')?.addEventListener('click', this.onRetry);
      window.addEventListener('storage', this.onStorage);
      window.addEventListener('pagehide', this.onHide);
      window.addEventListener('pageshow', this.onShow);

      const api = window.PetPulseProductCards;
      const current = this.dataset.current || '';
      if (api.validHandle(current)) {
        try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify([current, ...readStored().filter(handle => handle !== current)].slice(0, MAX_STORED))); }
        catch (_) { /* Optional history must not interfere with shopping. */ }
      }
      this.load();
    }

    disconnectedCallback() {
      this.connected = false;
      this.request?.cancel();
      this.querySelector('[data-recently-viewed-retry]')?.removeEventListener('click', this.onRetry);
      window.removeEventListener('storage', this.onStorage);
      window.removeEventListener('pagehide', this.onHide);
      window.removeEventListener('pageshow', this.onShow);
    }

    async load() {
      const api = window.PetPulseProductCards;
      const grid = this.querySelector('[data-recently-viewed-grid]');
      const status = this.querySelector('[data-recently-viewed-status]');
      const retry = this.querySelector('[data-recently-viewed-retry]');
      if (!grid || !status) return;
      const job = api.request(this);
      if (retry && document.activeElement === retry) {
        const heading = this.querySelector('h2');
        heading?.setAttribute('tabindex', '-1');
        heading?.focus({ preventScroll: true });
      }
      const handles = readStored().filter(handle => handle !== this.dataset.current)
        .slice(0, Math.max(2, Math.min(6, Number(this.dataset.limit) || 4)));
      if (!handles.length) {
        api.put(this, grid, []);
        this.hidden = true;
        job.finish();
        return;
      }
      status.textContent = 'Loading recently viewed products…';
      grid.setAttribute('aria-busy', 'true');
      if (retry) retry.hidden = true;
      try {
        const results = await Promise.allSettled(handles.map(handle => api.card(handle, job.signal)));
        if (!job.current()) return;
        const cards = results.filter(result => result.status === 'fulfilled').map(result => result.value);
        this.hidden = false;
        api.put(this, grid, cards);
        const failures = handles.length - cards.length;
        status.textContent = cards.length
          ? cards.length + ' recently viewed ' + (cards.length === 1 ? 'product' : 'products') +
            (failures ? '. ' + failures + ' could not be loaded. Use Try again to retry.' : '.')
          : 'Recently viewed products could not be loaded. Check your connection and try again.';
        if (retry) retry.hidden = failures === 0;
        if (window.location.hash === '#RecentlyViewed' && cards.length) this.scrollIntoView({ block: 'start' });
      } finally {
        job.finish();
        if (job.current()) {
          grid.setAttribute('aria-busy', 'false');
          if (retry?.hidden && document.activeElement === retry) this.querySelector('h2')?.focus({ preventScroll: true });
        }
      }
    }
  }

  customElements.define('recently-viewed', RecentlyViewed);
})();
