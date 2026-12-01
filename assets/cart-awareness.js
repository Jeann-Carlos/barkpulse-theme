/* Cart awareness.
 *
 * Reads the real cart and marks what is already in it: product cards gain an
 * "In your cart" flag, and a matched PDP shows an "In your cart — view cart"
 * control (it carries `data-cart-open`, so the existing delegated drawer
 * handler opens the cart). Re-syncs whenever the cart changes (bureau.js
 * dispatches `petpulse:cart-refresh` after adds and quantity changes).
 * Purely additive: any failure leaves the page exactly as it was.
 */
(() => {
  if (!window.fetch) return;

  const sync = () => {
    fetch('/cart.js', { headers: { Accept: 'application/json' } })
      .then((response) => (response.ok ? response.json() : null))
      .then((cart) => {
        const handles = new Set(
          cart && Array.isArray(cart.items) ? cart.items.map((item) => item.handle) : []
        );

        document.querySelectorAll('.rt-card[data-product-handle]').forEach((card) => {
          const handle = card.getAttribute('data-product-handle');
          if (!handle || !handles.has(handle)) return;
          if (card.querySelector('.rt-flag--cart')) return;
          const flags = card.querySelector('.rt-card__flags');
          if (!flags) return;
          const flag = document.createElement('span');
          flag.className = 'rt-flag rt-flag--pine rt-flag--cart';
          flag.textContent = 'In your cart';
          flags.appendChild(flag);
        });

        // Removals clear the marks again so the page never claims a stale cart.
        document.querySelectorAll('.rt-flag--cart').forEach((flag) => {
          const card = flag.closest('[data-product-handle]');
          const handle = card ? card.getAttribute('data-product-handle') : '';
          if (!handle || !handles.has(handle)) flag.remove();
        });

        document.querySelectorAll('[data-cart-awareness]').forEach((notice) => {
          const handle = notice.getAttribute('data-cart-awareness');
          notice.hidden = !(handle && handles.has(handle));
        });
      })
      .catch(() => {});
  };

  let timer = 0;
  document.addEventListener('petpulse:cart-refresh', () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(sync, 150);
  });

  sync();
})();
