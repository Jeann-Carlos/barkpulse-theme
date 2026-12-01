/* Refresh structural cart changes from Liquid, including an initially empty cart.
   Keep the live note/discount controls and focus while replacing server content. */
(() => {
  if (customElements.get('petpulse-cart-page')) return;

  class CartPage extends HTMLElement {
    connectedCallback() {
      this.onHide = () => this.invalidate();
      this.onShow = event => { if (event.persisted) window.PetPulseCart?.refresh(); };
      window.addEventListener('pagehide', this.onHide);
      window.addEventListener('pageshow', this.onShow);
    }

    disconnectedCallback() {
      this.invalidate();
      window.removeEventListener('pagehide', this.onHide);
      window.removeEventListener('pageshow', this.onShow);
    }

    invalidate() { this.request?.cancel(); }

    async sync(cart) {
      const api = window.PetPulseProductCards;
      const content = this.querySelector('[data-cart-page-content]');
      if (!api || !content) return false;
      const job = api.request(this);
      const status = this.querySelector('[data-cart-page-status]');
      const recovery = this.querySelector('[data-cart-page-recovery]');
      const url = new URL(this.dataset.cartUrl, window.location.origin);
      url.searchParams.set('section_id', this.dataset.cartSection);
      content.setAttribute('aria-busy', 'true');
      if (status) status.textContent = 'Updating your cart…';
      if (recovery) recovery.hidden = true;

      try {
        const html = await api.read(url.pathname + url.search, 'text', job.signal);
        if (!job.current()) return false;
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const next = doc.querySelector('[data-cart-page-content]');
        // A concurrent external cart edit must not apply a mismatched snapshot.
        const rows = [...(next?.querySelectorAll('[data-line]') || [])];
        if (!next || rows.length !== cart.items.length || rows.some(row => {
          const item = cart.items.find(item => item.key === row.dataset.lineKey);
          return !item || item.quantity !== Number(row.dataset.lineQuantity);
        })) throw new Error('Cart content no longer matches');

        const replacement = document.importNode(next, true);
        const focused = document.activeElement;
        const hadFocus = content.contains(focused);
        const rowKey = focused?.closest('[data-line]')?.dataset.lineKey;
        const control = focused?.hasAttribute('data-line-remove') ? '[data-line-remove]'
          : focused?.hasAttribute('data-line-qty') ? '[data-line-qty]'
          : focused?.hasAttribute('data-line-step') ? '[data-line-step="' + focused.getAttribute('data-line-step') + '"]' : null;
        // Move these live nodes, rather than snapshotting their values before a
        // request. Typing, open details, pending note saves and app listeners survive.
        for (const selector of ['[data-cart-page-extras]', '[data-cart-page-accelerated]']) {
          const live = content.querySelector(selector);
          const target = replacement.querySelector(selector);
          if (live && target) target.replaceWith(live);
        }
        const retainedFocus = replacement.contains(focused);
        const heading = replacement.querySelector('h1');
        window.PetPulseUI?.replaceReturnFocus?.(content, heading);
        content.replaceWith(replacement);
        if (hadFocus && !replacement.closest('[inert]')) {
          const row = rowKey && [...replacement.querySelectorAll('[data-line]')].find(row => row.dataset.lineKey === rowKey);
          const target = retainedFocus ? focused : row && control ? row.querySelector(control) : null;
          (target || heading)?.focus({ preventScroll: true });
        }
        this.removeAttribute('data-cart-page-stale');
        if (status) status.textContent = 'Cart updated.';
        document.dispatchEvent(new CustomEvent('petpulse:cart-page-render'));
        return true;
      } catch (error) {
        if (!job.current()) return false;
        this.setAttribute('data-cart-page-stale', '');
        if (status) status.textContent = 'Your cart changed, but this page could not refresh. Reload your cart to review current products and quantities.';
        if (recovery) recovery.hidden = false;
        // A stale updates[] form could overwrite different line quantities.
        content.querySelectorAll('[data-line] button, [data-line] input, [data-cart-page-checkout]').forEach(control => { control.disabled = true; });
        return false;
      } finally {
        job.finish();
        if (job.current()) this.querySelector('[data-cart-page-content]')?.removeAttribute('aria-busy');
      }
    }
  }

  customElements.define('petpulse-cart-page', CartPage);
  window.PetPulseCartPage = {
    refresh: cart => document.querySelector('petpulse-cart-page')?.sync(cart) ?? Promise.resolve(true),
    invalidate: () => document.querySelector('petpulse-cart-page')?.invalidate()
  };
})();
