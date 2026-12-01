(() => {
  if (customElements.get('product-recommendations')) return;

  class ProductRecommendations extends HTMLElement {
    connectedCallback() {
      if (this.connected || !window.PetPulseProductCards) return;
      this.connected = true;
      this.onRefresh = () => {
        if (!this.started) return;
        this.request?.cancel();
        window.clearTimeout(this.refreshTimer);
        this.refreshTimer = window.setTimeout(() => this.load(true), 80);
      };
      this.onStorage = event => {
        if (!event.key || event.key === window.PetPulseScenarioMatcher?.feedbackStorageKey) this.onRefresh();
      };
      this.onRetry = () => this.load();
      this.onHide = () => { this.request?.cancel(); window.clearTimeout(this.refreshTimer); };
      this.onShow = event => { if (event.persisted && this.started) this.load(); };
      this.onReady = () => this.observe();
      document.addEventListener('petpulse:situation-vote', this.onRefresh);
      document.addEventListener('petpulse:matcher-ready', this.onReady);
      window.addEventListener('storage', this.onStorage);
      window.addEventListener('pagehide', this.onHide);
      window.addEventListener('pageshow', this.onShow);
      this.querySelector('[data-recommendation-retry]')?.addEventListener('click', this.onRetry);
      this.observe();
    }

    disconnectedCallback() {
      this.connected = false;
      this.onHide?.();
      this.observer?.disconnect();
      document.removeEventListener('petpulse:situation-vote', this.onRefresh);
      document.removeEventListener('petpulse:matcher-ready', this.onReady);
      window.removeEventListener('storage', this.onStorage);
      window.removeEventListener('pagehide', this.onHide);
      window.removeEventListener('pageshow', this.onShow);
      this.querySelector('[data-recommendation-retry]')?.removeEventListener('click', this.onRetry);
    }

    observe() {
      if (!this.connected || !this.isConnected || !window.PetPulseScenarioMatcher) return;
      this.observer?.disconnect();
      const sentinel = this.previousElementSibling;
      if (!('IntersectionObserver' in window) || !sentinel?.matches('[data-recommendation-sentinel]') || this.started) {
        this.load();
        return;
      }
      this.observer = new IntersectionObserver(entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        this.observer.disconnect();
        this.load();
      }, { rootMargin: '600px 0px' });
      this.observer.observe(sentinel);
    }

    async load(fromVote = false) {
      if (!this.connected || !this.isConnected) return;
      const api = window.PetPulseProductCards;
      const matcher = window.PetPulseScenarioMatcher;
      const grid = this.querySelector('[data-recommendation-grid]');
      const status = this.querySelector('[data-recommendation-status]');
      const empty = this.querySelector('[data-recommendation-empty]');
      const retry = this.querySelector('[data-recommendation-retry]');
      const heading = this.querySelector('h2');
      if (!api || !matcher || !grid || !status || !empty) return;
      this.started = true;
      const job = api.request(this);
      if (document.activeElement === retry) heading?.focus({ preventScroll: true });
      api.put(this, grid, []);
      this.hidden = false;
      empty.hidden = true;
      if (retry) retry.hidden = true;
      grid.setAttribute('aria-busy', 'true');
      status.textContent = 'Comparing available alternatives for this pet and situation…';
      try {
        const source = JSON.parse(this.querySelector('[data-current-product]')?.textContent || 'null');
        if (!api.validHandle(source?.handle)) throw new Error('Product details are incomplete');
        const suggestions = matcher.suggestSituations(source, 6).filter(item => item.vote !== -1);
        const affirmed = suggestions.filter(item => item.vote === 1);
        const reasons = affirmed.concat(suggestions.filter(item => item.vote !== 1).slice(0, Math.max(0, 3 - affirmed.length)));
        if (!reasons.length) {
          empty.textContent = 'No situation fit is verified for this product yet. Review the voting questions above or browse its category.';
          empty.hidden = false;
          status.textContent = 'No verified situation matches.';
          return;
        }
        const species = matcher.speciesFor(source);
        const pool = await api.situationPool(source, reasons, species, job.signal);
        if (!job.current()) return;
        const limit = Math.max(2, Math.min(8, Number(this.dataset.limit) || 4));
        const ranked = matcher.rank(pool.products.filter(product => product.handle !== source.handle), reasons, species, 24);
        const cards = [];
        let partial = pool.incomplete;
        for (let index = 0; index < ranked.length && cards.length < limit && !job.signal.aborted;) {
          const batch = ranked.slice(index, index + Math.min(4, limit - cards.length));
          index += batch.length;
          const results = await Promise.allSettled(batch.map(product => api.card(product.handle, job.signal)));
          if (!job.current()) return;
          results.forEach(result => {
            if (result.status === 'fulfilled' && result.value.dataset.productAvailable === 'true') cards.push(result.value);
            else partial = true;
          });
        }
        if (!job.current()) return;
        api.put(this, grid, cards);
        if (!cards.length) {
          empty.textContent = partial ? 'Matching alternatives could not be confirmed. Try again or browse the category.'
            : 'No available alternatives match this pet and your current situation votes. You can review the votes above or browse the category.';
          empty.hidden = false;
        }
        status.textContent = (fromVote ? 'Updated using your situation votes. ' : '') + cards.length +
          (cards.length === 1 ? ' alternative shown.' : ' alternatives shown.') +
          (partial ? ' Some options could not load or are no longer available. Try again to refresh them.' : '');
        if (retry) retry.hidden = !partial;
      } catch (_) {
        if (!job.current()) return;
        status.textContent = 'Alternatives could not load. Your product selection is unchanged. Check your connection and try again.';
        if (retry) retry.hidden = false;
      } finally {
        job.finish();
        if (job.current()) grid.setAttribute('aria-busy', 'false');
      }
    }
  }

  customElements.define('product-recommendations', ProductRecommendations);
})();
