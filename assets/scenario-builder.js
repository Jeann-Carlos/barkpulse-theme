/* Species-first setup planning. One evidence-ranked pool, one primary category
   per product, fresh option cards, and explicit coverage of the chosen needs. */
(() => {
  if (customElements.get('petpulse-scenario-builder')) return;
  const selectionKey = 'petpulse-scenarios-v3';
  const speciesKey = 'petpulse-species-v1';
  const validSpecies = ['dog', 'cat', 'bird', 'both'];
  const tagsFor = product => Array.isArray(product.tags) ? product.tags : String(product.tags || '').split(',').map(tag => tag.trim());

  class ScenarioBuilder extends HTMLElement {
    static plan(products, reasons, species, categories, limit) {
      const matcher = window.PetPulseScenarioMatcher;
      const classified = new Map();
      let unclassified = 0;
      products.forEach(product => {
        if (!window.PetPulseProductCards.validHandle(product?.handle) || classified.has(product.handle)) return;
        const tags = tagsFor(product);
        const possible = species === 'bird' ? categories.filter(category => category.handle === 'birds')
          : categories.filter(category => category.handle !== 'birds' && tags.includes(category.tag));
        if (possible.length !== 1) { unclassified++; return; }
        classified.set(product.handle, { product, category: possible[0].handle });
      });
      const eligible = [...classified.values()].map(item => item.product);
      const entries = matcher.plan(eligible, reasons, species, limit).map(item => ({ ...item, category: classified.get(item.product.handle).category }));
      return { entries, eligible, unclassified };
    }

    connectedCallback() {
      if (this.events || !window.PetPulseProductCards) return;
      this.events = new AbortController();
      const { signal } = this.events;
      this.cards = [...this.querySelectorAll('[data-scenario]')];
      this.panels = [...this.querySelectorAll('[data-result-category]')];
      this.categories = this.panels.map(panel => ({ handle: panel.dataset.resultCategory, tag: panel.dataset.categoryTag }));
      this.selected = new Set();
      this.choices = this.choices || new Map();
      this.species = '';
      this.filter = 'all';
      this.max = Math.max(1, Math.min(10, Number(this.dataset.maxSelected) || 5));
      const size = Number(this.dataset.pageSize) || 12;
      this.pageSize = window.matchMedia('(max-width: 640px)').matches ? Math.min(6, size) : size;
      this.visibleLimit = this.pageSize;
      this.search = this.querySelector('[data-scenario-search]');
      this.results = this.querySelector('[data-scenario-results]');
      this.buildButton = this.querySelector('[data-scenario-build]');
      this.status = this.querySelector('[data-scenario-status]');
      this.resultStatus = this.querySelector('[data-scenario-results-status]');
      this.retry = this.querySelector('[data-scenario-retry]');
      this.heading = this.results.querySelector('h3');
      this.addEventListener('click', event => this.onClick(event), { signal });
      this.addEventListener('input', event => {
        if (event.target === this.search) { this.visibleLimit = this.pageSize; this.updateVisible(); }
        else if (event.target.closest('[data-scenario-product-card]')) this.captureChoices();
      }, { signal });
      this.addEventListener('change', event => {
        if (event.target.closest('[data-scenario-product-card]')) this.captureChoices();
      }, { signal });
      this.addEventListener('setup:cart-settled', () => {
        if (this.refreshAfterCart) { this.refreshAfterCart = false; this.load(false); }
      }, { signal });
      this.onVote = () => {
        if (this.results.hidden) return;
        if (this.dataset.setupBusy === 'true') { this.refreshAfterCart = true; return; }
        this.request?.cancel();
        window.clearTimeout(this.refreshTimer);
        this.refreshTimer = window.setTimeout(() => this.load(false), 100);
      };
      document.addEventListener('petpulse:situation-vote', this.onVote, { signal });
      document.addEventListener('petpulse:matcher-ready', () => { this.buildButton.disabled = !this.selected.size; this.updateVisible(); }, { signal });
      window.addEventListener('storage', event => {
        if (!event.key || event.key === window.PetPulseScenarioMatcher?.feedbackStorageKey) this.onVote();
      }, { signal });
      window.addEventListener('pagehide', () => { this.request?.cancel(); window.clearTimeout(this.refreshTimer); }, { signal });
      window.addEventListener('pageshow', event => { if (event.persisted && !this.results.hidden) this.load(false); }, { signal });
      try {
        const species = window.localStorage.getItem(speciesKey);
        if (validSpecies.includes(species)) this.species = species;
        const stored = JSON.parse(window.localStorage.getItem(selectionKey) || '[]');
        if (Array.isArray(stored)) stored.forEach(id => {
          if (this.selected.size < this.max && this.cards.some(card => card.dataset.id === id && this.speciesFits(card))) this.selected.add(id);
        });
      } catch (_) {}
      this.updateSpecies();
      this.renderSelection(false);
      this.updateVisible();
      document.dispatchEvent(new CustomEvent('petpulse:setup-ready', { detail: { root: this } }));
    }

    disconnectedCallback() {
      this.request?.cancel();
      this.events?.abort();
      this.events = null;
      window.clearTimeout(this.refreshTimer);
      window.clearTimeout(this.limitTimer);
    }

    speciesFits(card) {
      return Boolean(this.species) && (this.species === 'bird' ? card.dataset.species === 'bird'
        : this.species === 'both' ? ['cat', 'dog', 'both'].includes(card.dataset.species)
          : card.dataset.species === 'both' || card.dataset.species === this.species);
    }

    updateSpecies() {
      this.dataset.selectedSpecies = this.species;
      this.querySelector('[data-scenario-explorer]').hidden = !this.species;
      this.querySelectorAll('[data-species-choice]').forEach(choice => {
        const active = choice.dataset.speciesChoice === this.species;
        choice.classList.toggle('is-selected', active);
        choice.setAttribute('aria-pressed', String(active));
      });
    }

    updateVisible() {
      const normalize = value => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
      const query = normalize(this.search.value);
      const intents = new Set((window.PetPulseScenarioMatcher?.matchQuery(query, this.cards.length) || []).map(item => item.id));
      const groups = this.filter.split(/\s+/);
      const matching = this.cards.filter(card => this.speciesFits(card) && (this.filter === 'all' || groups.includes(card.dataset.group))
        && (!query || normalize(card.dataset.searchText).includes(query) || intents.has(card.dataset.id)));
      this.cards.forEach(card => { const index = matching.indexOf(card); card.hidden = index < 0 || index >= this.visibleLimit; });
      const hasMore = matching.length > this.visibleLimit;
      this.querySelector('[data-scenario-more]').hidden = !hasMore;
      this.querySelector('[data-scenario-empty]').hidden = matching.length !== 0;
      const count = this.querySelector('[data-scenario-more-count]');
      count.hidden = !hasMore;
      count.textContent = hasMore ? `Showing ${Math.min(this.visibleLimit, matching.length)} of ${matching.length} situations` : '';
    }

    captureChoices() {
      this.results.querySelectorAll('[data-scenario-product-card]').forEach(card => {
        const handle = card.querySelector('.rt-card')?.dataset.productHandle;
        if (!handle) return;
        this.choices.set(handle, {
          included: card.querySelector('[data-setup-include]').checked,
          variant: card.querySelector('[data-setup-variant]').value,
          quantity: card.querySelector('[data-setup-quantity]').value
        });
      });
    }

    invalidateResults() {
      this.captureChoices();
      this.request?.cancel();
      window.clearTimeout(this.refreshTimer);
      this.results.hidden = true;
      this.results.removeAttribute('aria-busy');
      this.panels.forEach(panel => { panel.hidden = true; panel.querySelector('[data-result-products]').replaceChildren(); });
      this.dataset.setupSituationIds = '[]';
      this.dispatchEvent(new CustomEvent('setup:loaded'));
    }

    renderSelection(save = true) {
      this.invalidateResults();
      const chosen = this.querySelector('[data-scenario-chosen]');
      chosen.replaceChildren();
      this.cards.forEach(card => {
        const active = this.selected.has(card.dataset.id);
        card.classList.toggle('is-selected', active);
        card.setAttribute('aria-pressed', String(active));
        if (!active) return;
        const chip = document.createElement('button');
        chip.type = 'button'; chip.className = 'rt-scenarios__chosen-chip';
        chip.dataset.removeScenario = card.dataset.id;
        chip.textContent = card.dataset.title;
        chip.setAttribute('aria-label', 'Remove ' + card.dataset.title);
        chosen.append(chip);
      });
      if (!this.selected.size) {
        const placeholder = document.createElement('span'); placeholder.className = 'rt-scenarios__chosen-empty';
        placeholder.textContent = `Choose up to ${this.max} situations to build your page.`; chosen.append(placeholder);
      }
      this.querySelector('[data-scenario-count]').textContent = this.species ? this.selected.size + ' selected' : 'Choose a pet first';
      this.buildButton.disabled = !this.selected.size || !window.PetPulseScenarioMatcher;
      this.status.textContent = this.selected.size === this.max ? `You have chosen the maximum of ${this.max} situations.` : '';
      if (save) {
        try {
          window.localStorage.setItem(selectionKey, JSON.stringify([...this.selected]));
          window.localStorage.setItem(speciesKey, this.species);
        } catch (_) { this.status.textContent += ' Your choices work for this visit but could not be saved on this browser.'; }
      }
    }

    onClick(event) {
      const species = event.target.closest('[data-species-choice]');
      const scenario = event.target.closest('[data-scenario]');
      const remove = event.target.closest('[data-remove-scenario]');
      const filter = event.target.closest('[data-scenario-filter]');
      if (species) {
        if (!validSpecies.includes(species.dataset.speciesChoice)) return;
        this.species = species.dataset.speciesChoice;
        const before = this.selected.size;
        this.cards.forEach(card => { if (!this.speciesFits(card)) this.selected.delete(card.dataset.id); });
        this.updateSpecies(); this.renderSelection(); this.visibleLimit = this.pageSize; this.updateVisible();
        const dropped = before - this.selected.size;
        if (dropped) this.status.textContent = `Switching pets cleared ${dropped} situation${dropped === 1 ? '' : 's'} that do not apply.`;
        document.dispatchEvent(new CustomEvent('petpulse:species-change', { detail: { species: this.species } }));
        this.querySelector('[data-scenario-explorer]').scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      } else if (scenario) {
        if (!this.speciesFits(scenario)) return;
        const id = scenario.dataset.id;
        if (this.selected.has(id)) this.selected.delete(id);
        else if (this.selected.size < this.max) this.selected.add(id);
        else { this.status.textContent = `Choose up to ${this.max}. Remove one situation before adding another.`; return; }
        this.renderSelection();
      } else if (remove) {
        this.selected.delete(remove.dataset.removeScenario); this.renderSelection();
        (this.querySelector('[data-remove-scenario]') || this.search).focus({ preventScroll: true });
      } else if (filter) {
        this.filter = filter.dataset.scenarioFilter;
        this.querySelectorAll('[data-scenario-filter]').forEach(item => {
          item.classList.toggle('is-active', item === filter); item.setAttribute('aria-pressed', String(item === filter));
        });
        this.visibleLimit = this.pageSize; this.updateVisible();
      } else if (event.target.closest('[data-scenario-more]')) {
        this.visibleLimit += this.pageSize; this.updateVisible();
      } else if (event.target.closest('[data-scenario-build], [data-scenario-retry]')) this.load(true);
      else if (event.target.closest('[data-scenario-reset]')) {
        this.selected.clear(); this.species = ''; this.filter = 'all'; this.search.value = '';
        this.querySelectorAll('[data-scenario-filter]').forEach(filter => {
          const active = filter.dataset.scenarioFilter === 'all';
          filter.classList.toggle('is-active', active); filter.setAttribute('aria-pressed', String(active));
        });
        this.updateSpecies(); this.renderSelection(); this.choices.clear(); this.visibleLimit = this.pageSize; this.updateVisible();
        this.querySelector('[data-species-choice]').focus({ preventScroll: true });
        this.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      }
    }

    applyChoices(card, entry, reasons, selectNewEssentials) {
      const saved = this.choices.get(entry.product.handle);
      const include = card.querySelector('[data-setup-include]');
      const select = card.querySelector('[data-setup-variant]');
      const quantity = card.querySelector('[data-setup-quantity]');
      if (saved) {
        const option = [...select.options].find(option => option.value === saved.variant && !option.disabled);
        if (option) select.value = saved.variant;
        quantity.value = saved.quantity;
      }
      include.checked = !include.disabled && (saved ? saved.included : selectNewEssentials && entry.essential);
      card.dataset.setupReasonIds = JSON.stringify(entry.reasonIds);
      card.dataset.setupHandle = entry.product.handle;
      const labels = reasons.filter(reason => entry.reasonIds.includes(reason.id)).map(reason => reason.title);
      card.querySelector('[data-setup-match]').textContent = 'Matched to: ' + labels.join(' · ');
      const role = card.querySelector('[data-setup-role]');
      role.hidden = !entry.essential;
      role.textContent = entry.essential ? 'Suggested starting pick' : '';
    }

    async load(moveFocus) {
      if (!this.events || !this.isConnected || !this.species || !this.selected.size) return;
      if (this.dataset.setupBusy === 'true') { this.refreshAfterCart = true; return; }
      const api = window.PetPulseProductCards, matcher = window.PetPulseScenarioMatcher;
      if (!api || !matcher) return;
      this.captureChoices();
      const job = api.request(this, 20000);
      const selected = this.cards.filter(card => this.selected.has(card.dataset.id));
      const reasons = selected.map(card => ({ id: card.dataset.id, title: card.dataset.title }));
      const categoryHandles = new Set(selected.map(card => card.dataset.collection));
      const categoryTags = this.categories.filter(category => categoryHandles.has(category.handle)).map(category => category.tag);
      const pet = { dog: 'Dog', cat: 'Cat', bird: 'Bird', both: 'Dogs and cats' }[this.species];
      this.querySelector('[data-scenario-summary]').textContent = `${pet}: ${reasons.length} situation${reasons.length === 1 ? '' : 's'}. Review the suggested starting picks and compare alternatives below.`;
      this.dataset.setupSituationIds = JSON.stringify(reasons.map(reason => reason.id));
      this.results.hidden = false;
      this.results.setAttribute('aria-busy', 'true');
      this.buildButton.disabled = true;
      this.retry.hidden = true;
      this.resultStatus.textContent = 'Finding available products matched to all your selected situations…';
      this.dispatchEvent(new CustomEvent('setup:loading'));
      if (moveFocus) {
        this.results.focus({ preventScroll: true });
        this.results.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      }
      try {
        const pool = await api.setupPool(categoryTags, reasons, this.species, job.signal);
        if (!job.current()) return;
        const limit = Math.min(10, Math.max(6, reasons.length * 2));
        const loaded = new Map(), excluded = new Set();
        let partial = pool.incomplete, attempts = 0;
        while (!job.signal.aborted && attempts < 24) {
          const plan = ScenarioBuilder.plan(pool.products.filter(product => !excluded.has(product.handle)), reasons, this.species, this.categories, limit);
          const missing = plan.entries.filter(entry => !loaded.has(entry.product.handle)).slice(0, Math.min(4, 24 - attempts));
          if (!missing.length) break;
          attempts += missing.length;
          const cards = await Promise.allSettled(missing.map(entry => api.setupCard(entry.product.handle, job.signal)));
          if (!job.current()) return;
          cards.forEach((result, index) => {
            const handle = missing[index].product.handle;
            if (result.status === 'fulfilled' && result.value.querySelector('.rt-card')?.dataset.productAvailable === 'true') loaded.set(handle, result.value);
            else { excluded.add(handle); partial = true; }
          });
        }
        if (!job.current()) return;
        if (job.signal.aborted) partial = true;
        const plan = ScenarioBuilder.plan(pool.products.filter(product => loaded.has(product.handle)), reasons, this.species, this.categories, limit);
        this.captureChoices(); // Keep edits made while the new cards were loading.
        const active = document.activeElement;
        const oldCard = active?.closest('[data-scenario-product-card]');
        const oldHandle = oldCard?.querySelector('.rt-card')?.dataset.productHandle;
        const focusField = ['data-setup-include', 'data-setup-variant', 'data-setup-quantity', 'data-wishlist-toggle', 'data-quickview'].find(field => active?.hasAttribute(field));
        const restoreFocus = oldCard && this.results.contains(active);
        window.PetPulseUI?.replaceReturnFocus?.(this.results, this.heading);
        this.panels.forEach(panel => {
          const entries = plan.entries.filter(entry => entry.category === panel.dataset.resultCategory);
          panel.hidden = !entries.length;
          const cards = entries.map(entry => { const card = loaded.get(entry.product.handle); this.applyChoices(card, entry, reasons, Boolean(moveFocus)); return card; });
          panel.querySelector('[data-result-products]').replaceChildren(...cards);
          const ids = new Set(entries.flatMap(entry => entry.reasonIds));
          panel.querySelector('[data-result-reasons]').textContent = 'Matched to: ' + reasons.filter(reason => ids.has(reason.id)).map(reason => reason.title).join(' · ');
          panel.querySelector('[data-result-status]').hidden = true;
        });
        if (restoreFocus && !this.results.closest('[inert]')) {
          const card = loaded.get(oldHandle);
          (card?.isConnected && focusField ? card.querySelector('[' + focusField + ']') : this.heading)?.focus({ preventScroll: true });
        }
        const covered = new Set(plan.entries.flatMap(entry => entry.reasonIds));
        const missing = reasons.filter(reason => !covered.has(reason.id));
        this.resultStatus.textContent = `${plan.entries.length} product${plan.entries.length === 1 ? '' : 's'} shown; ${covered.size} of ${reasons.length} selected situations have a match.` +
          (missing.length ? ' No confirmed match yet for: ' + missing.map(reason => '“' + reason.title + '”').join(', ') + '.' : '') +
          (partial ? ' Some options could not be confirmed. Try again to refresh the matches.' : '');
        this.retry.hidden = !partial;
        window.PetPulseWishlist?.sync();
      } catch (_) {
        if (!job.current()) return;
        this.captureChoices();
        window.PetPulseUI?.replaceReturnFocus?.(this.results, this.heading);
        const lostFocus = this.panels.some(panel => panel.contains(document.activeElement));
        this.panels.forEach(panel => { panel.hidden = true; panel.querySelector('[data-result-products]').replaceChildren(); });
        if (lostFocus) this.heading.focus({ preventScroll: true });
        this.resultStatus.textContent = 'The setup could not load. Your situations are still selected. Try again or browse the catalogue.';
        this.retry.hidden = false;
      } finally {
        job.finish();
        if (job.current()) {
          this.results.removeAttribute('aria-busy');
          this.buildButton.disabled = !this.selected.size;
          this.dispatchEvent(new CustomEvent('setup:loaded'));
        }
      }
    }
  }

  customElements.define('petpulse-scenario-builder', ScenarioBuilder);
})();
