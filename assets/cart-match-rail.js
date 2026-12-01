(() => {
  if (customElements.get('cart-match-rail')) return;
  const CATEGORY_TAGS = new Set(['bp-walk', 'bp-apparel', 'bp-comfort', 'bp-feeding', 'bp-toys', 'bp-grooming', 'bp-health', 'bp-travel', 'bp-waste']);

  class CartMatchRail extends HTMLElement {
    connectedCallback() {
      if (this.connected || !window.PetPulseProductCards) return;
      this.connected = true;
      this.onRefresh = () => {
        this.request?.cancel();
        window.clearTimeout(this.refreshTimer);
        this.refreshTimer = window.setTimeout(() => this.load(), 100);
      };
      this.onRetry = () => this.load();
      this.onStorage = event => { if (!event.key || event.key === window.PetPulseScenarioMatcher?.feedbackStorageKey) this.onRefresh(); };
      this.onHide = () => { this.request?.cancel(); window.clearTimeout(this.refreshTimer); };
      this.onShow = event => { if (event.persisted) this.load(); };
      document.addEventListener('petpulse:cart-refresh', this.onRefresh);
      document.addEventListener('petpulse:situation-vote', this.onRefresh);
      document.addEventListener('petpulse:matcher-ready', this.onRefresh);
      window.addEventListener('pagehide', this.onHide);
      window.addEventListener('storage', this.onStorage);
      window.addEventListener('pageshow', this.onShow);
      this.querySelector('[data-cart-match-retry]')?.addEventListener('click', this.onRetry);
      this.load();
    }

    disconnectedCallback() {
      this.connected = false;
      this.onHide?.();
      document.removeEventListener('petpulse:cart-refresh', this.onRefresh);
      document.removeEventListener('petpulse:situation-vote', this.onRefresh);
      document.removeEventListener('petpulse:matcher-ready', this.onRefresh);
      window.removeEventListener('pagehide', this.onHide);
      window.removeEventListener('storage', this.onStorage);
      window.removeEventListener('pageshow', this.onShow);
      this.querySelector('[data-cart-match-retry]')?.removeEventListener('click', this.onRetry);
    }

    async load() {
      const api = window.PetPulseProductCards;
      const matcher = window.PetPulseScenarioMatcher;
      const grid = this.querySelector('[data-cart-match-grid]');
      const status = this.querySelector('[data-cart-match-status]');
      const heading = this.querySelector('[data-cart-match-heading]');
      const sub = this.querySelector('[data-cart-match-sub]');
      const allLink = this.querySelector('[data-cart-match-all]');
      const retry = this.querySelector('[data-cart-match-retry]');
      if (!grid || !status || !matcher) return;
      const job = api.request(this);
      api.put(this, grid, []);
      if (retry && document.activeElement === retry) heading?.focus({ preventScroll: true });
      grid.setAttribute('aria-busy', 'true');
      if (retry) retry.hidden = true;
      if (allLink) allLink.hidden = true;
      status.textContent = 'Finding alternatives for the situations in your cart…';
      try {
        const cart = await api.read(api.root + 'cart.js', 'json', job.signal);
        if (!job.current()) return;
        if (!Array.isArray(cart?.items)) throw new Error('Cart response is incomplete');
        if (!cart.items.length) { this.hidden = true; return; }
        const cartHandles = new Set(cart.items.map(item => item.handle));
        const handles = [...cartHandles].filter(api.validHandle).slice(0, 3);
        const seeds = await Promise.allSettled(handles.map(handle => api.read(api.root + 'products/' + encodeURIComponent(handle) + '.js', 'json', job.signal)));
        if (!job.current()) return;
        let source = null;
        let reason = null;
        for (let i = 0; i < seeds.length; i++) {
          const result = seeds[i];
          if (result.status !== 'fulfilled' || result.value?.handle !== handles[i]) continue;
          const situations = matcher.suggestSituations(result.value, 6).filter(item => item.vote !== -1);
          if (situations.length) { source = result.value; reason = situations[0]; break; }
        }
        if (!source || !reason) {
          if (seeds.length && seeds.every(result => result.status === 'rejected')) throw new Error('Cart product details could not load');
          this.hidden = true;
          return;
        }

        const species = matcher.speciesFor(source);
        const scope = species === 'cat' ? ' AND tag:species-cat'
          : species === 'dog' ? ' AND -tag:species-cat AND -tag:species-bird'
          : species === 'bird' ? ' AND tag:species-bird' : ' AND -tag:species-bird';
        const sourceTags = Array.isArray(source.tags) ? source.tags : String(source.tags || '').split(',').map(tag => tag.trim());
        const category = sourceTags.find(tag => CATEGORY_TAGS.has(tag));
        const needQuery = 'tag:need-' + reason.id;
        // Legacy products may have precise listing evidence without an audited
        // need tag. Fetch the primary category too; the matcher still decides
        // whether each candidate actually helps this situation.
        const pool = await api.situationPool(source, [reason], species, job.signal);
        if (!job.current()) return;
        const ranked = matcher.rank(pool.products.filter(product => !cartHandles.has(product.handle)), [reason], species, 4);
        if (!ranked.length) { if (pool.incomplete) throw new Error('Some candidates could not load'); this.hidden = true; return; }
        const results = await Promise.allSettled(ranked.map(product => api.card(product.handle, job.signal)));
        if (!job.current()) return;
        const cards = results.filter(result => result.status === 'fulfilled' && result.value.dataset.productAvailable === 'true').map(result => result.value);
        if (!cards.length) throw new Error('Matching product cards could not load');
        if (heading) heading.textContent = 'More for “' + reason.title + '”';
        if (sub) { sub.textContent = 'Available alternatives matched to this pet and situation. Compare the options before ordering.'; sub.hidden = false; }
        if (allLink) {
          const params = new URLSearchParams({ type: 'product', q: (category ? 'tag:' + category : needQuery) + scope, intent: reason.id, 'options[unavailable_products]': 'hide' });
          allLink.href = api.root + 'search?' + params;
          const label = allLink.querySelector('[data-cart-match-all-label]');
          if (label) label.textContent = category ? 'Browse the category' : 'Browse all matches';
          allLink.hidden = false;
        }
        this.hidden = false;
        api.put(this, grid, cards);
        const partial = pool.incomplete || cards.length < ranked.length;
        status.textContent = cards.length + (cards.length === 1 ? ' alternative shown.' : ' alternatives shown.') +
          (partial ? ' Some options could not load. Use Try again to retry.' : '');
        if (retry) retry.hidden = !partial;
      } catch (_) {
        if (!job.current()) return;
        this.hidden = false;
        if (sub) sub.hidden = true;
        status.textContent = 'Related options could not load. Your cart is unchanged. Check your connection and try again.';
        if (retry) retry.hidden = false;
      } finally {
        job.finish();
        if (job.current()) {
          grid.setAttribute('aria-busy', 'false');
          if (retry?.hidden && document.activeElement === retry) heading?.focus({ preventScroll: true });
        }
      }
    }
  }

  customElements.define('cart-match-rail', CartMatchRail);
})();
