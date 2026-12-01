/* Situation-aware search with section-owned lifecycle and live shopping cards. */
(() => {
  if (customElements.get('petpulse-search-results')) return;
  const tagsFor = product => Array.isArray(product.tags) ? product.tags : String(product.tags || '').split(',').map(tag => tag.trim());
  const petForQuery = (query, scope) => {
    if (['dog', 'cat', 'bird'].includes(scope)) return scope;
    const positive = query.replace(/(?:\bNOT\s+|-)tag:\s*(?:"[^"]*"|'[^']*'|[^\s()]+)/gi, ' ');
    for (const pet of ['bird', 'cat', 'dog']) if (new RegExp('\\btag:\\s*["\x27]?species-' + pet + '\\b', 'i').test(positive)) return pet;
    const text = positive.replace(/\btag:\s*(?:"[^"]*"|'[^']*'|[^\s()]+)/gi, ' ');
    const cat = /\b(cats?|kittens?|feline)\b/i.test(text);
    const dog = /\b(dogs?|pupp(?:y|ies)|canine)\b/i.test(text);
    const bird = /\b(birds?|parrots?|parakeets?|cockatiels?|hummingbirds?)\b/i.test(text);
    if (bird && !cat && !dog) return 'bird';
    return cat !== dog ? cat ? 'cat' : 'dog' : 'both';
  };

  class SearchResults extends HTMLElement {
    connectedCallback() {
      if (this.life && !this.life.signal.aborted) return;
      const life = this.life = new AbortController();
      this.leaving = false;
      document.addEventListener('petpulse:matcher-ready', () => this.enhance(), { signal: life.signal });
      document.addEventListener('petpulse:situation-vote', () => this.enhance(), { signal: life.signal });
      window.addEventListener('storage', event => {
        if (!event.key || event.key === window.PetPulseScenarioMatcher?.feedbackStorageKey) this.enhance();
      }, { signal: life.signal });
      window.addEventListener('pagehide', () => { this.leaving = true; this.request?.cancel(); }, { signal: life.signal });
      window.addEventListener('pageshow', event => {
        if (event.persisted) { this.leaving = false; this.enhance(); }
      }, { signal: life.signal });
      queueMicrotask(() => {
        if (!this.isConnected || this.life !== life || life.signal.aborted) return;
        this.notice = this.querySelector('[data-search-intent]');
        this.shelf = this.querySelector('[data-search-intent-shelf]');
        this.retry = this.querySelector('[data-search-intent-retry]');
        this.retry?.addEventListener('click', () => this.enhance(), { signal: life.signal });
        this.dataset.searchIntentReady = 'true';
        this.enhance();
      });
    }

    disconnectedCallback() {
      this.request?.cancel();
      this.life?.abort();
      this.restoreMetadata();
      this.shelf?.removeAttribute('aria-busy');
      delete this.dataset.searchIntentReady;
    }

    restoreMetadata() {
      if (!this.metadata || this.metadata.url !== window.location.href) return;
      if (document.title === this.metadata.title.applied) document.title = this.metadata.title.before;
      this.metadata.tags.forEach(({ node, before, applied, created }) => {
        if (!node.isConnected || node.getAttribute('content') !== applied) return;
        if (created) node.remove();
        else if (before === null) node.removeAttribute('content');
        else node.setAttribute('content', before);
      });
      this.metadata = null;
    }

    applyMetadata(intent) {
      if (this.metadata) return;
      const heading = this.notice.dataset.intentCollection ? this.querySelector('h1')?.textContent.trim() : '';
      const title = `${intent.title}${heading ? ': ' + heading : ''} – Pet Pulse`;
      const description = `Compare products for “${intent.title}”. Check options, prices and supplier-provided details before ordering.`;
      this.metadata = { url: window.location.href, title: { before: document.title, applied: title }, tags: [] };
      document.title = title;
      for (const [attribute, value, content] of [
        ['name', 'description', description], ['property', 'og:title', title], ['property', 'og:description', description],
        ['name', 'twitter:title', title], ['name', 'twitter:description', description]
      ]) {
        let node = document.head.querySelector(`meta[${attribute}="${value}"]`);
        const created = !node;
        if (created) { node = document.createElement('meta'); node.setAttribute(attribute, value); document.head.append(node); }
        this.metadata.tags.push({ node, before: node.getAttribute('content'), applied: content, created });
        node.setAttribute('content', content);
      }
    }

    preserveNavigation(intent, query) {
      const path = new URL(`${window.Shopify?.routes?.root || '/'}search`, window.location.origin).pathname;
      const current = new URL(window.location.href).searchParams;
      this.querySelectorAll('[data-scope-pet]').forEach(link => {
        const bird = link.dataset.scopePet === 'bird';
        if (bird !== /^[bw]/.test(intent.id) && (bird || /^[bw]/.test(intent.id))) return;
        let url = new URL(link.href, window.location.href);
        if (link.dataset.scopePet === 'all' && this.notice.dataset.intentCategoryTag) {
          url = new URL(path, window.location.origin);
          url.search = new URLSearchParams({ q: 'tag:' + this.notice.dataset.intentCategoryTag, type: 'product', 'options[unavailable_products]': 'hide' });
        }
        if (url.origin !== window.location.origin || url.pathname !== path) return;
        url.searchParams.set('intent', intent.id);
        url.searchParams.delete('page');
        if (current.has('sort_by')) url.searchParams.set('sort_by', current.get('sort_by'));
        for (const [key] of [...url.searchParams]) if (key.startsWith('filter.')) url.searchParams.delete(key);
        for (const [key, value] of current) if (key.startsWith('filter.') && value !== '') url.searchParams.append(key, value);
        link.href = url.pathname + url.search;
      });
      const form = this.querySelector('#SearchFacetForm');
      if (form) {
        let input = form.querySelector('input[name="intent"]');
        if (!input) { input = document.createElement('input'); input.type = 'hidden'; input.name = 'intent'; form.append(input); }
        input.value = intent.id;
      }
      this.querySelectorAll('.rt-applied__chip, .rt-empty__actions a').forEach(link => {
        const url = new URL(link.href, window.location.href);
        if (url.origin !== window.location.origin || url.pathname !== path || url.searchParams.get('q') !== query) return;
        url.searchParams.set('intent', intent.id);
        link.href = url.pathname + url.search;
      });
    }

    clearShelf() {
      if (!this.shelf) return;
      const fallback = this.querySelector('h1');
      if (fallback) {
        if (!fallback.hasAttribute('tabindex')) fallback.tabIndex = -1;
        window.PetPulseUI?.replaceReturnFocus?.(this.shelf, fallback);
        if (this.shelf.contains(document.activeElement)) fallback.focus({ preventScroll: true });
      }
      this.shelf.hidden = true;
      delete this.shelf.dataset.matchCount;
      this.shelf.querySelector('[data-intent-shelf-grid]')?.replaceChildren();
    }

    promote(reason, species, matcher) {
      const grid = this.querySelector('.rt-search-results .rt-grid');
      const entries = [...(grid?.querySelectorAll('.rt-card') || [])].map((card, position) => ({
        card, position, product: {
          handle: card.dataset.productHandle, title: card.dataset.productTitle, product_type: card.dataset.productType,
          tags: (card.dataset.productTags || '').split(',').map(tag => tag.trim()).filter(Boolean),
          variants: [{ available: card.dataset.productAvailable === 'true' }]
        }
      }));
      entries.forEach(item => { item.score = matcher.score(item.product, [reason], species); });
      const matched = entries.filter(item => item.score >= 0);
      const params = new URL(window.location.href).searchParams;
      const sort = params.get('sort_by') || this.notice.dataset.sortBy || 'relevance';
      if (sort !== 'relevance' || !grid || !matched.length) return { entries, matched: 0, sort };
      const promoted = matcher.rank(matched.map(item => item.product), [reason], species, Math.min(6, matched.length));
      const positions = new Map(promoted.map((product, index) => [product.handle, index]));
      // Native cards move only synchronously. Optional responses never reshuffle
      // keyword results after the visitor has started choosing a product.
      entries.sort((left, right) => (positions.get(left.product.handle) ?? 1000) - (positions.get(right.product.handle) ?? 1000) || right.score - left.score || left.position - right.position);
      const active = document.activeElement;
      const restoreFocus = grid.contains(active);
      const fragment = document.createDocumentFragment();
      entries.forEach(item => fragment.append(item.card));
      grid.append(fragment);
      if (restoreFocus && active.isConnected) active.focus({ preventScroll: true });
      return { entries, matched: promoted.length, sort };
    }

    async enhance() {
      const matcher = window.PetPulseScenarioMatcher;
      if (!this.notice || !matcher?.matchQuery || !this.isConnected || this.life.signal.aborted || this.leaving) return;
      this.request?.cancel();
      const query = this.notice.dataset.query || '';
      const params = new URL(window.location.href).searchParams;
      const requested = params.get('intent');
      const intent = matcher.scenarios?.[requested] ? { id: requested, ...matcher.scenarios[requested] } : matcher.matchQuery(query, 1)[0];
      if (!intent) return;
      const species = petForQuery(query, this.notice.dataset.petScope);
      if ((species === 'bird') !== /^[bw]/.test(intent.id)) return;
      const reason = { id: intent.id, title: intent.title };
      this.notice.hidden = false;
      this.notice.querySelector('[data-search-intent-title]').textContent = intent.title;
      this.preserveNavigation(intent, query);
      if (matcher.scenarios?.[requested]) this.applyMetadata(intent);
      const message = this.notice.querySelector('[data-search-intent-copy]');
      const { entries, matched, sort } = this.promote(reason, species, matcher);
      this.clearShelf();
      if (this.retry) { this.retry.hidden = true; this.retry.disabled = false; }
      if (sort !== 'relevance') {
        message.textContent = 'Your chosen sort order is preserved. Use Relevance to bring situation matches to the front.';
        return;
      }
      const filtered = [...params].some(([key, value]) => key.startsWith('filter.') && value !== '');
      message.textContent = matched ? `${matched} evidence-backed ${matched === 1 ? 'match' : 'matches'} moved to the front of this page.`
        : 'No confident matches are available in these keyword results yet.';
      if (filtered || this.notice.dataset.intentShelfEnabled !== 'true') {
        if (!matched) message.textContent = 'No confident matches remain in these filtered results. Adjust the filters to see more options.';
        return;
      }
      const api = window.PetPulseProductCards;
      if (!api?.setupPool || !api?.card || !api?.request) {
        message.textContent = 'Additional situation matches could not load. The keyword results below are still available.';
        if (this.retry) this.retry.hidden = false;
        return;
      }
      const job = api.request(this, 12000);
      const initialURL = window.location.href;
      const mounted = () => this.isConnected && !this.life.signal.aborted && !this.leaving && this.request === job && job.current() && window.location.href === initialURL;
      const current = () => mounted() && !job.signal.aborted;
      const reportFailure = () => {
        if (!mounted()) return;
        message.textContent = 'Additional situation matches could not load. The keyword results below are still available.';
        this.shelf?.removeAttribute('aria-busy');
        if (this.retry) { this.retry.hidden = false; this.retry.disabled = false; }
      };
      // allSettled intentionally absorbs individual card failures. The overall
      // deadline must still expose recovery when it interrupts that batch.
      job.signal.addEventListener('abort', reportFailure, { once: true });
      message.textContent = 'Finding additional available products for this situation…';
      this.shelf?.setAttribute('aria-busy', 'true');
      if (this.retry) this.retry.disabled = true;
      try {
        const category = this.notice.dataset.intentCategoryTag;
        const tags = category ? [category] : matcher.categoriesForSituations([reason]);
        const pool = await api.setupPool(tags, [reason], species, job.signal);
        if (!current()) return;
        const visible = new Set(entries.map(item => item.product.handle));
        const products = pool.products.filter(product => !visible.has(product.handle) && (!category || tagsFor(product).includes(category)));
        const candidates = matcher.rank(products, [reason], species, 16);
        const cards = [];
        let partial = pool.incomplete, failures = 0;
        for (let offset = 0; offset < candidates.length && cards.length < 4 && current();) {
          const batch = candidates.slice(offset, offset + 4 - cards.length);
          offset += batch.length;
          const results = await Promise.allSettled(batch.map(product => api.card(product.handle, job.signal)));
          if (!current()) return;
          for (const result of results) {
            if (result.status === 'rejected') { partial = true; failures++; }
            else if (result.value.dataset.productAvailable === 'true') cards.push(result.value);
          }
        }
        if (!current()) return;
        if (!cards.length && failures) throw new Error('Matching product cards could not load');
        if (candidates.length === 16 && cards.length < 4) partial = true;
        if (cards.length && this.shelf) {
          this.shelf.querySelector('[data-intent-shelf-grid]').replaceChildren(...cards);
          this.shelf.dataset.matchCount = String(cards.length);
          this.shelf.querySelector('[data-intent-shelf-copy]').textContent = `Available matches for “${intent.title}” beyond this page of keyword results. Check each listing for your pet’s size and needs.`;
          this.shelf.hidden = false;
          window.PetPulseWishlist?.sync();
        }
        message.textContent = cards.length ? `${cards.length} additional available ${cards.length === 1 ? 'match is' : 'matches are'} shown below.`
          : 'No additional matches could be confirmed for this shortlist. Browse the keyword results or build a complete setup.';
        if (partial) message.textContent += ' Some products could not be checked. Try again to refresh the matches.';
        if (this.retry) this.retry.hidden = !partial;
      } catch (_) {
        reportFailure();
      } finally {
        job.finish();
        job.signal.removeEventListener('abort', reportFailure);
        if (mounted()) {
          this.shelf?.removeAttribute('aria-busy');
          if (this.retry) this.retry.disabled = false;
        }
      }
    }
  }
  customElements.define('petpulse-search-results', SearchResults);
})();
