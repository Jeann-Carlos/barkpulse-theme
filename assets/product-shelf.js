(() => {
  if (window.PetPulseProductCards) return;
  const root = window.Shopify?.routes?.root || '/';
  const validHandle = handle => typeof handle === 'string' && /^[a-z0-9][a-z0-9-]*$/i.test(handle);
  const categoryTags = new Set(['bp-walk', 'bp-apparel', 'bp-comfort', 'bp-feeding', 'bp-toys', 'bp-grooming', 'bp-health', 'bp-travel', 'bp-waste',
    'bird-feeding', 'bird-toys', 'bird-nesting', 'bird-habitat', 'bird-perches', 'bird-care', 'bird-accessories', 'bird-travel']);

  function abortable(promise, signal) {
    if (signal.aborted) return Promise.race([promise, Promise.reject(new Error('Product loading was cancelled'))]);
    let onAbort;
    const cancelled = new Promise((_, reject) => {
      onAbort = () => reject(new Error('Product loading was cancelled'));
      signal.addEventListener('abort', onAbort, { once: true });
    });
    return Promise.race([promise, cancelled]).finally(() => signal.removeEventListener('abort', onAbort));
  }

  function request(owner, timeout = 12000) {
    owner.request?.cancel();
    const controller = new AbortController();
    const job = {
      signal: controller.signal, cancelled: false,
      current: () => owner.isConnected && owner.request === job && !job.cancelled,
      finish: () => window.clearTimeout(job.timer),
      cancel() { job.cancelled = true; job.finish(); controller.abort(); }
    };
    owner.request = job;
    job.timer = window.setTimeout(() => controller.abort(), timeout);
    return job;
  }

  async function read(url, type, signal) {
    if (signal.aborted) throw new Error('Product loading was cancelled');
    const response = await abortable(fetch(url, { signal, headers: { Accept: type === 'json' ? 'application/json' : 'text/html' } }), signal);
    if (!response.ok) throw new Error(`Product request returned ${response.status}`);
    return abortable(response[type](), signal);
  }

  async function card(handle, signal) {
    if (!validHandle(handle)) throw new Error('Invalid product handle');
    const html = await read(`${root}products/${encodeURIComponent(handle)}?section_id=recommendation-product-card`, 'text', signal);
    const page = new DOMParser().parseFromString(html, 'text/html');
    const element = page.querySelector('[data-recommendation-product-card] .rt-card');
    if (element?.dataset.productHandle !== handle) throw new Error('The product card did not match');
    return document.importNode(element, true);
  }

  async function setupCard(handle, signal) {
    if (!validHandle(handle)) throw new Error('Invalid product handle');
    const html = await read(`${root}products/${encodeURIComponent(handle)}?section_id=scenario-product-card`, 'text', signal);
    const page = new DOMParser().parseFromString(html, 'text/html');
    const element = page.querySelector('[data-scenario-product-card]');
    if (element?.querySelector('.rt-card')?.dataset.productHandle !== handle) throw new Error('The setup card did not match');
    return document.importNode(element, true);
  }

  async function candidates(query, signal, maxPages = 8) {
    const initial = new URL(`${root}search`, window.location.origin);
    initial.search = new URLSearchParams({ q: query, type: 'product', section_id: 'situation-candidates', 'options[unavailable_products]': 'hide' });
    let url = initial;
    const products = new Map();
    for (let page = 0; page < maxPages; page++) {
      const html = await read(url.pathname + url.search, 'text', signal);
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const data = JSON.parse(doc.querySelector('[data-situation-candidates]')?.textContent || 'null');
      if (!data || !Array.isArray(data.products) || (data.next !== null && typeof data.next !== 'string')) {
        throw new Error('Situation candidates are incomplete');
      }
      data.products.forEach(product => { if (validHandle(product?.handle)) products.set(product.handle, product); });
      if (!data.next) return [...products.values()];
      const next = new URL(data.next, window.location.origin);
      if (next.origin !== initial.origin || next.pathname !== initial.pathname) throw new Error('Invalid next search page');
      next.searchParams.set('q', query);
      next.searchParams.set('type', 'product');
      next.searchParams.set('section_id', 'situation-candidates');
      next.searchParams.set('options[unavailable_products]', 'hide');
      url = next;
    }
    throw new Error('Situation candidates exceeded the complete-search limit');
  }

  function put(owner, grid, cards) {
    const focused = document.activeElement;
    const contained = grid.contains(focused);
    const handle = contained ? focused.closest('[data-product-handle]')?.dataset.productHandle : null;
    const selector = contained && focused.hasAttribute('data-wishlist-toggle') ? '[data-wishlist-toggle]'
      : contained && focused.hasAttribute('data-quickview') ? '[data-quickview]'
      : contained && focused.matches('button[type="submit"]') ? 'button[type="submit"]' : 'a[href]';
    const fallback = owner.querySelector('h2') || owner;
    if (!fallback.hasAttribute('tabindex')) fallback.setAttribute('tabindex', '-1');
    window.PetPulseUI?.replaceReturnFocus?.(grid, fallback);
    grid.replaceChildren(...cards);
    if (contained) {
      const replacement = cards.find(card => card.dataset.productHandle === handle)?.querySelector(selector);
      (replacement || fallback).focus({ preventScroll: true });
    }
    window.PetPulseWishlist?.sync();
  }

  function situationQuery(source, reasons, species) {
    const tags = Array.isArray(source.tags) ? source.tags : String(source.tags || '').split(',').map(tag => tag.trim());
    const category = tags.find(tag => categoryTags.has(tag));
    const needs = [...new Set(reasons.map(reason => reason.id))].filter(id => /^[sbw]\d+$/.test(id)).map(id => 'tag:need-' + id);
    if (!needs.length) return null;
    if (category) needs.push('tag:' + category);
    const scope = species === 'cat' ? ' AND tag:species-cat'
      : species === 'dog' ? ' AND -tag:species-cat AND -tag:species-bird'
      : species === 'bird' ? ' AND tag:species-bird' : ' AND -tag:species-bird';
    return (needs.length > 1 ? '(' + needs.join(' OR ') + ')' : needs[0]) + scope;
  }

  async function situationPool(source, reasons, species, signal, options = {}) {
    const query = situationQuery(source, reasons, species);
    if (!query) return { products: [], incomplete: false };
    const products = new Map();
    let incomplete = false, searchFailed = false;
    try {
      (await candidates(options.query || query, signal, options.maxPages || 8)).forEach(product => products.set(product.handle, product));
    } catch (error) {
      if (signal.aborted) throw error;
      incomplete = searchFailed = true;
    }
    // Explicit fit votes stay discoverable outside the primary category, even
    // without audited need tags. Four workers share the caller's total deadline.
    const voted = (window.PetPulseScenarioMatcher?.votedHandles(reasons) || [])
      .filter(handle => validHandle(handle) && handle !== source.handle && !products.has(handle));
    let next = 0;
    await Promise.all(Array.from({ length: Math.min(4, voted.length) }, async () => {
      while (next < voted.length && !signal.aborted) {
        const handle = voted[next++];
        try {
          const product = await read(root + 'products/' + encodeURIComponent(handle) + '.js', 'json', signal);
          if (product?.handle !== handle || !Array.isArray(product.variants)) throw new Error('Voted product did not match');
          products.set(handle, product);
        } catch (_) { incomplete = true; }
      }
    }));
    if (next < voted.length) incomplete = true;
    if (searchFailed && !products.size) throw new Error('Situation candidates could not load');
    return { products: [...products.values()], incomplete };
  }

  function setupPool(tags, reasons, species, signal) {
    const scope = species === 'cat' ? ' AND tag:species-cat'
      : species === 'dog' ? ' AND -tag:species-cat AND -tag:species-bird'
      : species === 'bird' ? ' AND tag:species-bird' : ' AND -tag:species-bird';
    const terms = [...new Set([
      ...reasons.filter(reason => /^[sbw]\d+$/.test(reason.id)).map(reason => 'tag:need-' + reason.id),
      ...tags.filter(tag => categoryTags.has(tag) || tag === 'species-bird').map(tag => 'tag:' + tag)
    ])];
    if (!terms.length) return Promise.resolve({ products: [], incomplete: false });
    return situationPool({ handle: '', tags: [] }, reasons, species, signal, {
      query: '(' + terms.join(' OR ') + ')' + scope, maxPages: 40
    });
  }

  window.PetPulseProductCards = Object.freeze({ root, validHandle, request, card, setupCard, candidates, situationQuery, situationPool, setupPool, put, read });
})();
