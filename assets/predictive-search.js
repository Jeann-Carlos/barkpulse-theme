(function () {
  'use strict';

  if (customElements.get('petpulse-search')) return;

  class PetPulseSearch extends HTMLElement {
    constructor() {
      super();
      this.input = this.querySelector('input[type="search"]');
      this.results = this.querySelector('[data-predictive-results]');
      this.abortController = null;
      this.timer = null;
      this.focusedIndex = -1;
      this.renderedTerm = '';
      this.boundOutside = this.onOutside.bind(this);
      this.boundInput = () => this.schedule();
      this.boundFocus = () => {
        const term = this.input.value.trim();
        if (term.length < 2) return;
        if (this.renderedTerm === term && this.results.innerHTML.trim()) this.open();
        else this.schedule();
      };
      this.boundKeydown = event => this.onKeydown(event);
      this.boundResultsKeydown = event => this.onResultsKeydown(event);
      this.boundFocusout = event => {
        if (!this.contains(event.relatedTarget)) this.close();
      };
    }

    connectedCallback() {
      this.input = this.querySelector('input[type="search"]');
      this.results = this.querySelector('[data-predictive-results]');
      if (!this.input || !this.results) return;
      this.input.addEventListener('input', this.boundInput);
      this.input.addEventListener('focus', this.boundFocus);
      this.input.addEventListener('keydown', this.boundKeydown);
      this.results.addEventListener('keydown', this.boundResultsKeydown);
      this.addEventListener('focusout', this.boundFocusout);
      document.addEventListener('pointerdown', this.boundOutside);
    }

    disconnectedCallback() {
      document.removeEventListener('pointerdown', this.boundOutside);
      this.input?.removeEventListener('input', this.boundInput);
      this.input?.removeEventListener('focus', this.boundFocus);
      this.input?.removeEventListener('keydown', this.boundKeydown);
      this.results?.removeEventListener('keydown', this.boundResultsKeydown);
      this.removeEventListener('focusout', this.boundFocusout);
      if (this.results && this.input) this.close();
    }

    schedule() {
      // Invalidate immediately, including during the debounce window. An old
      // response must never replace suggestions for the newly typed query.
      this.close();
      const term = this.input.value.trim();
      this.results.innerHTML = '';
      this.renderedTerm = '';
      if (term.length < 2) {
        return;
      }
      this.focusedIndex = -1;
      this.timer = window.setTimeout(() => this.fetch(term), 220);
    }

    async fetch(term) {
      if (this.abortController) this.abortController.abort();
      const controller = new AbortController();
      this.abortController = controller;
      let timedOut = false;
      const timeout = window.setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, 10000);
      const isCurrent = () => this.isConnected && this.abortController === controller
        && this.input.value.trim() === term;
      this.setAttribute('data-loading', 'true');
      this.results.setAttribute('aria-busy', 'true');
      try {
        const params = new URLSearchParams({
          q: term,
          section_id: 'predictive-search',
          'resources[type]': 'query,collection,product',
          'resources[limit]': '10',
          'resources[options][unavailable_products]': 'hide'
        });
        const response = await fetch(`${window.Shopify?.routes?.root || '/'}search/suggest?${params}`, { signal: controller.signal });
        if (!response.ok) throw new Error(String(response.status));
        const html = await response.text();
        if (!isCurrent() || controller.signal.aborted) return;
        const parsed = new DOMParser().parseFromString(html, 'text/html');
        const panel = parsed.querySelector('[data-predictive-panel]');
        this.results.innerHTML = panel ? panel.outerHTML : '';
        this.renderedTerm = term;
        if (panel) {
          this.addSituationIntent(term);
          this.open();
        } else this.close();
      } catch (error) {
        if (isCurrent() && (error.name !== 'AbortError' || timedOut)) {
          this.renderedTerm = '';
          this.results.innerHTML = '<div class="rt-predictive__error" role="status">Suggestions are temporarily unavailable. Press Enter to search the full catalogue.</div>';
          this.open();
        }
      } finally {
        window.clearTimeout(timeout);
        if (this.abortController === controller) {
          this.abortController = null;
          this.removeAttribute('data-loading');
          this.results.removeAttribute('aria-busy');
        }
      }
    }

    addSituationIntent(term) {
      const intent = window.PetPulseScenarioMatcher?.matchQuery?.(term, 1)?.[0];
      const panel = this.results.querySelector('[data-predictive-panel]');
      if (!intent || !panel) return;

      const notice = document.createElement('div');
      notice.className = 'rt-predictive__intent';
      notice.setAttribute('role', 'status');
      const title = document.createElement('strong');
      title.textContent = `Situation recognized: ${intent.title}`;
      const detail = document.createElement('small');
      detail.textContent = 'Submit this search to prioritize evidence-backed matches.';
      notice.append(title, detail);
      panel.prepend(notice);
    }

    open() {
      this.results.hidden = false;
      this.input.setAttribute('aria-expanded', 'true');
      document.documentElement.classList.add('has-predictive-search');
    }

    close() {
      window.clearTimeout(this.timer);
      if (this.abortController) this.abortController.abort();
      this.abortController = null;
      this.removeAttribute('data-loading');
      this.results.removeAttribute('aria-busy');
      this.results.hidden = true;
      this.focusedIndex = -1;
      this.input.setAttribute('aria-expanded', 'false');
      document.documentElement.classList.remove('has-predictive-search');
    }

    onOutside(event) {
      if (!this.contains(event.target)) this.close();
    }

    onKeydown(event) {
      if (event.key === 'Escape') {
        this.close();
        this.input.focus();
        return;
      }
      if (!['ArrowDown', 'ArrowUp'].includes(event.key) || this.results.hidden) return;
      const links = this.getResultLinks();
      if (links.length) {
        event.preventDefault();
        this.focusedIndex = event.key === 'ArrowUp' ? links.length - 1 : 0;
        links[this.focusedIndex].focus();
      }
    }

    onResultsKeydown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        this.input.focus();
        this.close();
        return;
      }

      const links = this.getResultLinks();
      if (!links.length) return;
      const current = links.indexOf(document.activeElement);
      if (current < 0) return;

      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const step = event.key === 'ArrowDown' ? 1 : -1;
        this.focusedIndex = (current + step + links.length) % links.length;
        links[this.focusedIndex].focus();
      } else if (event.key === 'Home' || event.key === 'End') {
        event.preventDefault();
        this.focusedIndex = event.key === 'Home' ? 0 : links.length - 1;
        links[this.focusedIndex].focus();
      }
    }

    getResultLinks() {
      return [...this.results.querySelectorAll('a[href]')];
    }
  }

  customElements.define('petpulse-search', PetPulseSearch);
})();
