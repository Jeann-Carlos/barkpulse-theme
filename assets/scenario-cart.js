(() => {
  const mount = root => {
    if (root.dataset.cartReady) return;
    root.dataset.cartReady = 'true';
    const results = root.querySelector('[data-scenario-results]');
    const add = root.querySelector('[data-setup-add]');
    const total = root.querySelector('[data-setup-total]');
    const message = root.querySelector('[data-setup-message]');
    const coverage = root.querySelector('[data-setup-coverage]');
    const money = new Intl.NumberFormat(document.documentElement.lang || 'en', {style:'currency', currency:root.querySelector('[data-setup-cart]').dataset.currency || 'USD'});
    let busy = false;
    let loading = false;
    let pendingAttempt = null;
    const products = () => [...results.querySelectorAll('[data-result-category]:not([hidden]) [data-scenario-product-card]')];
    const selected = () => products().filter(card => card.querySelector('[data-setup-include]').checked);
    const cartRoot = () => window.Shopify?.routes?.root || '/';
    const variantQuantities = cart => (cart?.items || []).reduce((quantities, item) => {
      const key = String(item.variant_id);
      quantities.set(key, (quantities.get(key) || 0) + (Number(item.quantity) || 0));
      return quantities;
    }, new Map());
    const renderCart = async cart => {
      const api = window.PetPulseCart;
      api.readVersion += 1;
      api.render(cart);
      await api.renderPage(cart);
      document.dispatchEvent(new CustomEvent('petpulse:cart-refresh'));
    };
    const update = () => {
      let price = 0;
      let quantity = 0;
      let incomplete = 0;
      const covered = new Set();
      const chosen = selected();
      chosen.forEach(card => {
        const input = card.querySelector('[data-setup-quantity]');
        const option = card.querySelector('[data-setup-variant]').selectedOptions[0];
        const count = Number(input.value);
        if (!input.checkValidity() || !Number.isInteger(count) || count < 1 || count > 99 || !option?.value || option.disabled) { incomplete++; return; }
        quantity += Number(input.value);
        price += Number(option.dataset.price || 0) * Number(input.value);
        try { JSON.parse(card.dataset.setupReasonIds || '[]').forEach(id => covered.add(id)); } catch (_) {}
      });
      total.textContent = `${chosen.length} product${chosen.length === 1 ? '' : 's'} selected · ${quantity} item${quantity === 1 ? '' : 's'} ready · ${money.format(price / 100)}${incomplete ? ` confirmed subtotal · ${incomplete} need an option or quantity` : ''}`;
      if (coverage) {
        let needed = [];
        try { needed = JSON.parse(root.dataset.setupSituationIds || '[]'); } catch (_) {}
        const count = needed.filter(id => covered.has(id)).length;
        coverage.textContent = needed.length ? `Your selection covers ${count} of ${needed.length} situations.${count < needed.length ? ' Review the uncovered needs before adding.' : ''}` : '';
      }
      add.disabled = busy || loading || (!pendingAttempt && (!chosen.length || incomplete > 0));
      if (!busy) add.textContent = pendingAttempt ? 'Check cart status' : 'Add selected to cart';
      root.querySelector('[data-setup-all]').disabled = busy || loading || !products().length;
      root.querySelector('[data-setup-clear]').disabled = busy || loading || !chosen.length;
    };
    root.addEventListener('setup:loading', () => { loading = true; if (!pendingAttempt) message.textContent = ''; update(); });
    root.addEventListener('setup:loaded', () => { loading = false; update(); });
    results.addEventListener('input', update);
    results.addEventListener('change', update);
    root.querySelector('[data-setup-all]').addEventListener('click', () => {
      products().forEach(card => { const input = card.querySelector('[data-setup-include]'); if (!input.disabled) input.checked = true; });
      message.textContent = 'All available products selected. Review options and quantities before adding.';
      update();
    });
    root.querySelector('[data-setup-clear]').addEventListener('click', () => {
      products().forEach(card => card.querySelector('[data-setup-include]').checked = false);
      message.textContent = ''; update();
    });
    add.addEventListener('click', async () => {
      if (busy || loading) return;
      const api = window.PetPulseCart;
      if (!api?.enqueue || !api.read || !api.request) {
        message.textContent = 'The cart is still loading. Please try again in a moment.';
        return;
      }
      const chosen = selected();
      if (!pendingAttempt && !chosen.length) return;
      const items = new Map();
      for (const card of pendingAttempt ? [] : chosen) {
        const input = card.querySelector('[data-setup-quantity]');
        if (!input.reportValidity()) return;
        const option = card.querySelector('[data-setup-variant]').selectedOptions[0];
        if (!option?.value || option.disabled) { message.textContent = 'Choose an available option for each product.'; return; }
        const quantity = Number(input.value);
        if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
          message.textContent = 'Enter a whole-number quantity from 1 to 99 for every selected product.';
          input.focus();
          return;
        }
        items.set(String(option.value), (items.get(String(option.value)) || 0) + quantity);
      }
      busy = true;
      root.dataset.setupBusy = 'true';
      const controls = [...root.querySelectorAll('button, input, select')];
      const disabledStates = controls.map(control => control.disabled);
      controls.forEach(control => control.disabled = true);
      add.textContent = pendingAttempt ? 'Checking cart…' : 'Adding to cart…';
      message.textContent = '';
      try {
        await api.enqueue(async () => {
          // A second click after an uncertain response only checks the original
          // attempt. Never replay an add that may already have reached Shopify.
          const attempt = pendingAttempt || { items, before: variantQuantities(await api.read()), cards: chosen.map(card => ({
            card, id: String(card.querySelector('[data-setup-variant]').value), quantity: Number(card.querySelector('[data-setup-quantity]').value)
          })) };
          if (!pendingAttempt) {
            pendingAttempt = attempt;
            try {
              const response = await api.request(`${cartRoot()}cart/add.js`, {
                method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({ items: [...items].map(([id, quantity]) => ({ id, quantity })) })
              });
              attempt.rejected = !response.ok && [400, 404, 422].includes(response.status);
              attempt.reason = response.body?.description || response.body?.message || '';
            } catch (_) { /* The following read may still confirm the addition. */ }
          }
          const cart = await api.read();
          const after = variantQuantities(cart);
          const completed = [...attempt.items].filter(([id, quantity]) => (
            Math.max(0, (after.get(id) || 0) - (attempt.before.get(id) || 0)) >= quantity
          )).map(([id]) => id);
          const accepted = new Map([...attempt.items].map(([id, quantity]) => [id,
            Math.min(quantity, Math.max(0, (after.get(id) || 0) - (attempt.before.get(id) || 0)))
          ]));
          attempt.cards.forEach(({ card, id, quantity }) => {
            const count = Math.min(quantity, accepted.get(id) || 0);
            accepted.set(id, Math.max(0, (accepted.get(id) || 0) - count));
            // Keep new edits after the original attempt. A confirmed partial
            // stock rejection leaves only the still-missing quantity.
            const field = card.querySelector('[data-setup-quantity]');
            if (!card.isConnected || String(card.querySelector('[data-setup-variant]').value) !== id || Number(field.value) !== quantity) return;
            if (count === quantity) card.querySelector('[data-setup-include]').checked = false;
            else if (attempt.rejected && count > 0) field.value = quantity - count;
          });
          await renderCart(cart);
          if (completed.length === attempt.items.size) {
            pendingAttempt = null;
            message.textContent = 'Your selected products were added. View your cart to review your setup.';
          } else if (attempt.rejected) {
            pendingAttempt = null;
            message.textContent = `${completed.length} of ${attempt.items.size} selected options were fully added. ${attempt.reason || 'Some options could not be added.'} Review your cart and the remaining selections before adding again.`;
          } else {
            message.textContent = `${completed.length} of ${attempt.items.size} selected options were confirmed. The addition is still uncertain. Check cart status or open your cart to review it; nothing will be added again automatically.`;
          }
        });
      } catch (error) {
        message.textContent = pendingAttempt
          ? 'We could not confirm this addition. Check cart status or open your cart before adding again. Your selection is kept.'
          : 'Your cart could not be reached, so nothing was sent. Your selection is kept; please try again.';
      } finally {
        controls.forEach((control, index) => control.disabled = disabledStates[index]);
        busy = false;
        root.dataset.setupBusy = 'false';
        update();
        root.dispatchEvent(new CustomEvent('setup:cart-settled'));
      }
    });
    update();
  };
  document.querySelectorAll('[data-scenario-builder]').forEach(mount);
  document.addEventListener('petpulse:setup-ready', event => { if (event.detail?.root) mount(event.detail.root); });
})();
