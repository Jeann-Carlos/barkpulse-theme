/* Native scrolling remains the baseline; controls appear only for an overflowing shelf. */
(() => {
  if (customElements.get('petpulse-product-rail')) return;

  class ProductRail extends HTMLElement {
    connectedCallback() {
      queueMicrotask(() => {
        if (!this.isConnected || this.controller) return;
        this.mount();
      });
    }

    mount() {
      this.track = this.querySelector('[data-product-rail-track]');
      this.controls = this.querySelector('[data-product-rail-controls]');
      this.previous = this.querySelector('[data-product-rail-previous]');
      this.next = this.querySelector('[data-product-rail-next]');
      this.position = this.querySelector('[data-product-rail-position]');
      if (!this.track || !this.controls || !this.previous || !this.next || !this.position) return;
      this.cards = [...this.track.children];
      this.controller = new AbortController();
      const { signal } = this.controller;
      const schedule = () => {
        if (this.frame) return;
        this.frame = requestAnimationFrame(() => {
          this.frame = 0;
          this.update();
        });
      };
      this.track.addEventListener('scroll', schedule, { passive: true, signal });
      window.addEventListener('resize', schedule, { passive: true, signal });
      this.previous.addEventListener('click', () => this.go(this.firstVisible - 1), { signal });
      this.next.addEventListener('click', () => this.go(this.firstVisible + 1), { signal });
      this.track.addEventListener('keydown', event => {
        if (event.target !== this.track || this.controls.hidden || event.altKey || event.ctrlKey || event.metaKey) return;
        const target = {
          ArrowLeft: this.firstVisible - 1,
          ArrowRight: this.firstVisible + 1,
          Home: 0,
          End: this.cards.length - 1
        }[event.key];
        if (target === undefined) return;
        event.preventDefault();
        this.go(target);
      }, { signal });
      if ('ResizeObserver' in window) {
        this.observer = new ResizeObserver(schedule);
        this.observer.observe(this.track);
        this.cards.forEach(card => this.observer.observe(card));
      }
      if ('MutationObserver' in window) {
        this.mutations = new MutationObserver(() => {
          this.cards = [...this.track.children];
          this.observer?.disconnect();
          this.observer?.observe(this.track);
          this.cards.forEach(card => this.observer?.observe(card));
          schedule();
        });
        this.mutations.observe(this.track, { childList: true });
      }
      this.update();
    }

    update() {
      const overflow = this.cards.length > 1 && this.track.scrollWidth > this.track.clientWidth + 2;
      this.controls.hidden = !overflow;
      if (!overflow) {
        this.track.removeAttribute('tabindex');
        return;
      }
      this.track.tabIndex = 0;
      const port = this.track.getBoundingClientRect();
      const rectangles = this.cards.map(card => card.getBoundingClientRect());
      const visible = rectangles.map((rect, index) => ({ rect, index }))
        .filter(({ rect }) => Math.min(rect.right, port.right) - Math.max(rect.left, port.left) >= rect.width / 2);
      this.firstVisible = visible[0]?.index ?? 0;
      const lastVisible = visible.at(-1)?.index ?? this.firstVisible;
      const first = this.firstVisible + 1;
      const last = lastVisible + 1;
      const label = `${first === last ? first : `${first}–${last}`} of ${this.cards.length} products`;
      if (this.position.textContent !== label) this.position.textContent = label;
      this.previous.disabled = rectangles[0].left >= port.left - 2;
      this.next.disabled = rectangles.at(-1).right <= port.right + 2;
    }

    go(index) {
      this.update();
      if (this.controls.hidden) return;
      const card = this.cards[Math.max(0, Math.min(index, this.cards.length - 1))];
      const port = this.track.getBoundingClientRect();
      const inset = parseFloat(getComputedStyle(this.track).paddingInlineStart) || 0;
      this.track.scrollTo({
        left: this.track.scrollLeft + card.getBoundingClientRect().left - port.left - inset,
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
      });
    }

    disconnectedCallback() {
      this.controller?.abort();
      this.controller = null;
      this.observer?.disconnect();
      this.mutations?.disconnect();
      if (this.frame) cancelAnimationFrame(this.frame);
      this.frame = 0;
    }
  }

  customElements.define('petpulse-product-rail', ProductRail);
})();
