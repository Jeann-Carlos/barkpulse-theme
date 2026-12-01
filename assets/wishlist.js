(() => {
  if (window.PetPulseWishlist) return;

  const STORAGE_KEY = 'petpulse-wishlist-v1';
  const HANDLE_PATTERN = /^[a-z0-9][a-z0-9-]*$/i;
  const MAX_SAVED = 24;
  const storePath = window.Shopify?.routes?.root || '/';
  const knownTitles = new Map();
  let storageAvailable = true;

  function read() {
    let raw;
    try {
      raw = window.localStorage.getItem(STORAGE_KEY);
      storageAvailable = true;
    } catch (_) {
      storageAvailable = false;
      return [];
    }
    try {
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed)
        ? [...new Set(parsed.filter((handle) => typeof handle === 'string' && HANDLE_PATTERN.test(handle)))].slice(0, MAX_SAVED)
        : [];
    } catch (_) {
      return [];
    }
  }

  function write(handles) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(handles.slice(0, MAX_SAVED)));
      return true;
    } catch (_) { return false; }
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[ch]));
  }

  function sizedImage(url, width) {
    if (typeof url !== 'string' || !url) return '';
    if (new RegExp('_' + width + 'x').test(url)) return url;
    return url.replace(/(\.(?:jpe?g|png|webp|gif|avif))(\?.*)?$/i, '_' + width + 'x$1$2');
  }

  function formatMoney(cents, format) {
    if (window.PetPulseUI?.formatMoney) return window.PetPulseUI.formatMoney(cents, format);
    const amount = (cents / 100).toFixed(2);
    const parts = amount.split('.');
    const whole = Number(parts[0]).toLocaleString('en-US');
    if (format.indexOf('{{amount_no_decimals}}') !== -1) {
      return format.replace(/\{\{\s*amount_no_decimals\s*\}\}/, whole);
    }
    return format.replace(/\{\{\s*amount\s*\}\}/, whole + '.' + parts[1]);
  }

  async function fetchProduct(handle, signal) {
    const response = await fetch(storePath + 'products/' + encodeURIComponent(handle) + '.js', {
      headers: { Accept: 'application/json' }, signal
    });
    if (response.status === 404 || response.status === 410) return { handle, missing: true };
    if (!response.ok) throw new Error('Product details could not be loaded');
    const product = await response.json();
    if (signal.aborted || product?.handle !== handle || !Array.isArray(product.variants)) {
      throw new Error('Product details are incomplete');
    }
    knownTitles.set(handle, product.title);
    return { handle, product };
  }

  function drawer() {
    return document.getElementById('RtWishlistDrawer');
  }

  function syncButtons() {
    const saved = read();
    if (!storageAvailable) return;
    document.querySelectorAll('[data-wishlist-toggle]').forEach((button) => {
      const isSaved = saved.indexOf(button.getAttribute('data-wishlist-toggle')) !== -1;
      button.classList.toggle('is-saved', isSaved);
      button.setAttribute('aria-pressed', String(isSaved));
    });
    document.querySelectorAll('[data-wishlist-count]').forEach((el) => {
      el.textContent = saved.length;
      el.setAttribute('data-count', String(saved.length));
    });
    document.querySelectorAll('[data-wishlist-open]').forEach((el) => {
      el.setAttribute('aria-label', 'Open saved items, ' + saved.length + ' saved');
    });
  }

  let overlay = null;
  let session = 0;
  let opener = null;
  let requestSerial = 0;
  let activeRequest = null;

  function cancelRender() {
    requestSerial += 1;
    if (!activeRequest) return;
    activeRequest.controller.abort();
    window.clearTimeout(activeRequest.timer);
    activeRequest.cancel();
    activeRequest = null;
  }

  function ensureOverlay() {
    const el = drawer();
    if (!el || !window.PetPulseUI?.createOverlay) return null;
    if (overlay?.el === el) return overlay;
    overlay?.close();
    overlay = window.PetPulseUI.createOverlay(el);
    el.addEventListener('petpulse:overlay-close', () => { session += 1; cancelRender(); });
    return overlay;
  }

  function openDrawer(trigger) {
    const surface = ensureOverlay();
    if (!surface || surface.isOpen()) return;
    session += 1;
    opener = trigger || document.activeElement;
    surface.open(opener);
    renderDrawer();
  }

  function closeDrawer() { overlay?.close(); }

  function notify(message) {
    const live = document.getElementById('RtLiveRegion');
    if (live) live.textContent = message;
    if (overlay?.isOpen()) {
      const status = drawer()?.querySelector('[data-wishlist-status]');
      if (status) { status.textContent = message; status.hidden = false; }
    }
  }

  function lineMarkup(product, moneyFormat) {
    const url = escapeHtml(storePath + 'products/' + encodeURIComponent(product.handle));
    const title = escapeHtml(product.title);
    const image = sizedImage(product.featured_image, 160);
    const onSale = product.compare_at_price && product.compare_at_price > product.price;
    const variants = Array.isArray(product.variants) ? product.variants : [];
    const availableVariants = variants.filter((variant) => variant.available);
    // Preserve every real choice, even when only one of several variants is
    // currently available. Direct add is for a genuinely single-variant item.
    let action = '';
    if (product.available && variants.length === 1 && availableVariants.length === 1) {
      action = '<button type="button" class="rt-btn rt-btn--outline rt-btn--sm" data-wishlist-add="' +
        escapeHtml(availableVariants[0].id) + '" data-wishlist-add-title="' + title + '">Add to cart</button>';
    } else if (product.available && variants.length > 1) {
      action = '<a class="rt-btn rt-btn--outline rt-btn--sm" href="' + url + '">Choose options</a>';
    }
    return '<li class="rt-line" data-wishlist-item="' + escapeHtml(product.handle) + '">' +
      '<a class="rt-line__media" href="' + url + '" aria-label="View ' + title + '">' +
        (image ? '<img src="' + escapeHtml(image) + '" alt="" width="160" height="160" loading="lazy" decoding="async">' : '') +
      '</a>' +
      '<div>' +
        '<h3 class="rt-line__title"><a href="' + url + '">' + title + '</a></h3>' +
        (product.available ? '' : '<p class="rt-line__opts">Currently unavailable to order</p>') +
        '<div class="rt-line__controls">' +
          action +
          '<button type="button" class="rt-line__remove" data-wishlist-remove="' + escapeHtml(product.handle) + '">Remove</button>' +
        '</div>' +
      '</div>' +
      '<div class="rt-line__total rt-num">' +
        (onSale ? '<s class="rt-price__was">' + formatMoney(product.compare_at_price, moneyFormat) + '</s> ' : '') +
        '<span>' + (product.price_varies ? 'From ' : '') + formatMoney(product.price, moneyFormat) + '</span>' +
      '</div>' +
    '</li>';
  }

  function failedLine(result) {
    const card = [...document.querySelectorAll('[data-product-handle]')]
      .find(el => el.getAttribute('data-product-handle') === result.handle);
    const title = knownTitles.get(result.handle) || card?.getAttribute('data-product-title')
      || (result.missing ? 'Listing could not be found' : 'Product details could not be loaded');
    const message = result.missing
      ? 'This saved listing is no longer available here. You can remove it from your list.'
      : 'Your item is still saved. Retry loading to see its current price and options.';
    return '<li class="rt-line rt-wishlist__unloaded" data-wishlist-item="' + escapeHtml(result.handle) + '"><div>' +
      '<h3 class="rt-line__title">' + escapeHtml(title) + '</h3><p class="rt-line__opts">' + message + '</p>' +
      '<button type="button" class="rt-line__remove" data-wishlist-remove="' + escapeHtml(result.handle) + '">Remove</button>' +
      '</div></li>';
  }

  async function renderDrawer() {
    cancelRender();
    const el = drawer();
    if (!el || !overlay?.isOpen()) return;
    const listEl = el.querySelector('[data-wishlist-list]');
    const emptyEl = el.querySelector('[data-wishlist-empty]');
    const statusEl = el.querySelector('[data-wishlist-status]');
    const retryEl = el.querySelector('[data-wishlist-retry]');
    if (!listEl) return;
    const clearList = () => {
      const hadFocus = listEl.contains(document.activeElement);
      listEl.innerHTML = '';
      if (hadFocus && !el.inert) el.querySelector('[data-autofocus]')?.focus({ preventScroll: true });
    };

    const handles = read();
    listEl.setAttribute('aria-busy', 'false');
    if (retryEl) retryEl.hidden = true;
    if (!storageAvailable) {
      clearList();
      if (emptyEl) emptyEl.hidden = true;
      if (statusEl) {
        statusEl.hidden = false;
        statusEl.textContent = 'This browser could not read your saved items. Check its privacy or storage settings, then retry.';
      }
      if (retryEl) retryEl.hidden = false;
      return;
    }
    if (!handles.length) {
      clearList();
      if (emptyEl) emptyEl.hidden = false;
      if (statusEl) { statusEl.textContent = ''; statusEl.hidden = true; }
      return;
    }

    if (emptyEl) emptyEl.hidden = true;
    if (statusEl) { statusEl.hidden = false; statusEl.textContent = 'Loading saved items…'; }
    listEl.setAttribute('aria-busy', 'true');

    const moneyFormat = el.getAttribute('data-money-format') || '${{amount}}';
    const request = { id: requestSerial, controller: new AbortController(), cancel() {}, timer: null };
    activeRequest = request;
    const settled = handles.map(handle => ({ handle, error: true }));
    const interrupted = new Promise(resolve => {
      request.cancel = () => resolve(null);
      request.timer = window.setTimeout(() => {
        request.controller.abort();
        resolve(null);
      }, 10000);
    });
    const loading = Promise.all(handles.map(async (handle, index) => {
      try { settled[index] = await fetchProduct(handle, request.controller.signal); }
      catch (_) { settled[index] = { handle, error: true }; }
      return settled[index];
    }));
    const completed = await Promise.race([loading, interrupted]);
    window.clearTimeout(request.timer);
    if (request.id !== requestSerial || !el.isConnected || !overlay.isOpen() || overlay.el !== el) return;
    if (activeRequest === request) activeRequest = null;
    const results = completed || settled;
    const failed = results.filter(result => !result.product).length;
    const retryable = results.some(result => result.error);
    const focused = document.activeElement;
    const focusedRow = listEl.contains(focused) ? focused.closest('[data-wishlist-item]') : null;
    const focusedHandle = focusedRow?.getAttribute('data-wishlist-item');
    const oldIndex = focusedRow ? [...listEl.querySelectorAll('[data-wishlist-item]')].indexOf(focusedRow) : -1;
    const focusWasAdd = focused?.hasAttribute?.('data-wishlist-add');
    listEl.innerHTML = results.map(result => result.product ? lineMarkup(result.product, moneyFormat) : failedLine(result)).join('');
    listEl.setAttribute('aria-busy', 'false');
    if (retryEl) retryEl.hidden = !retryable;
    if (statusEl) {
      statusEl.textContent = handles.length + (handles.length === 1 ? ' saved item' : ' saved items') +
        (failed ? '. ' + failed + (failed === 1 ? ' listing could not be loaded.' : ' listings could not be loaded.') : '');
    }
    if (focusedRow && !el.inert) {
      const rows = [...listEl.querySelectorAll('[data-wishlist-item]')];
      const replacement = rows.find(row => row.getAttribute('data-wishlist-item') === focusedHandle)
        || rows[Math.min(oldIndex, rows.length - 1)];
      const target = replacement?.querySelector(focusWasAdd ? '[data-wishlist-add], [data-wishlist-remove]' : '[data-wishlist-remove]')
        || el.querySelector('[data-autofocus]');
      target?.focus({ preventScroll: true });
    }
  }

  function acknowledge(button) {
    if (!button || !button.classList) return;
    button.classList.remove('is-popping');
    void button.offsetWidth;
    button.classList.add('is-popping');
    button.addEventListener('animationend', () => button.classList.remove('is-popping'), { once: true });
  }

  function bumpCounts() {
    document.querySelectorAll('[data-wishlist-count]').forEach((el) => {
      el.classList.remove('is-bumping');
      void el.offsetWidth;
      el.classList.add('is-bumping');
      el.addEventListener('animationend', () => el.classList.remove('is-bumping'), { once: true });
    });
  }

  function toggle(handle, sourceButton, removeOnly = false) {
    if (!handle || !HANDLE_PATTERN.test(handle)) return false;
    const list = read();
    if (!storageAvailable) {
      notify('This browser could not read your saved items. Check its privacy or storage settings, then retry.');
      return false;
    }
    const index = list.indexOf(handle);
    if (index === -1) {
      if (removeOnly) return true;
      if (list.length >= MAX_SAVED) {
        notify('You can save up to 24 products. Remove a saved item before adding another.');
        return false;
      }
      list.unshift(handle);
    } else {
      list.splice(index, 1);
    }
    if (!write(list)) {
      notify('This browser could not save that change. Check its privacy or storage settings, then try again.');
      return false;
    }
    syncButtons();
    if (sourceButton && index === -1) acknowledge(sourceButton);
    bumpCounts();
    if (drawer() && drawer().classList.contains('is-open')) renderDrawer();
    return true;
  }

  document.addEventListener('click', (event) => {
    const toggleButton = event.target.closest('[data-wishlist-toggle]');
    if (toggleButton) {
      event.preventDefault();
      toggle(toggleButton.getAttribute('data-wishlist-toggle'), toggleButton);
      return;
    }
    const removeButton = event.target.closest('[data-wishlist-remove]');
    if (removeButton) {
      event.preventDefault();
      toggle(removeButton.getAttribute('data-wishlist-remove'), null, true);
      return;
    }
    const addButton = event.target.closest('[data-wishlist-add]');
    if (addButton) {
      event.preventDefault();
      const cart = window.PetPulseCart;
      if (!cart || typeof cart.add !== 'function' || addButton.disabled) return;
      const formData = new FormData();
      formData.append('id', addButton.getAttribute('data-wishlist-add'));
      formData.append('quantity', '1');
      const addSession = session;
      const origin = { returnFocus: opener, isCurrent: () => session === addSession && overlay?.isOpen() };
      cart.add(formData, addButton, addButton.getAttribute('data-wishlist-add-title') || '', origin)
        .then((body) => {
          if (body && origin.isCurrent()) closeDrawer();
        });
      return;
    }
    if (event.target.closest('[data-wishlist-open]')) {
      event.preventDefault();
      openDrawer(event.target.closest('[data-wishlist-open]'));
      return;
    }
    if (event.target.closest('[data-wishlist-retry]')) {
      event.preventDefault();
      renderDrawer();
    }
  });

  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    syncButtons();
    if (overlay?.isOpen()) renderDrawer();
  });
  window.addEventListener('pagehide', () => { session += 1; cancelRender(); });
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return;
    syncButtons();
    if (overlay?.isOpen()) { session += 1; renderDrawer(); }
  });

  window.PetPulseWishlist = { toggle, sync: syncButtons, open: openDrawer, close: closeDrawer };

  const init = () => { ensureOverlay(); syncButtons(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
