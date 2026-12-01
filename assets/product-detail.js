/* Product media and purchase state share one lifecycle. Native variant selection
   remains usable until this enhancement has successfully read its own data. */
(() => {
  if (customElements.get('petpulse-product-detail')) return;
  const money = value => window.PetPulseUI?.formatMoney(value) ?? new Intl.NumberFormat(document.documentElement.lang || 'en', { style: 'currency', currency: 'USD' }).format(value / 100);
  const disable = (control, value) => { if (control && control.disabled !== value) control.disabled = value; };

  class ProductDetail extends HTMLElement {
    connectedCallback() {
      if (this.life && !this.life.signal.aborted) return;
      this.life = new AbortController();
      this.cleanups = [];
      this.mountGallery();
      this.mountVariants();
      this.mountSticky();
    }

    disconnectedCallback() {
      this.life?.abort();
      this.cleanups?.forEach(cleanup => cleanup());
      this.cleanups = [];
    }

    on(target, type, listener, options = {}) {
      target?.addEventListener(type, listener, { ...options, signal: this.life.signal });
    }

    mountGallery() {
      const gallery = this.querySelector('[data-gallery]');
      const track = gallery?.querySelector('[data-gallery-slides]');
      const slides = [...(track?.children || [])];
      if (!track || !slides.length) return;
      const thumbs = [...gallery.querySelectorAll('[data-gallery-thumb]')];
      const previous = gallery.querySelector('[data-gallery-prev]');
      const next = gallery.querySelector('[data-gallery-next]');
      const controls = gallery.querySelector('[data-gallery-controls]');
      const position = gallery.querySelector('[data-gallery-position]');
      const message = gallery.querySelector('[data-gallery-message]');
      const status = gallery.querySelector('[data-gallery-status]');
      const retry = gallery.querySelector('[data-gallery-retry]');
      let index = 0, scrollTimer, imageTimer, frame;
      const behavior = animate => animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto';
      const pause = slide => {
        slide.querySelectorAll('video, model-viewer').forEach(media => { try { media.pause?.(); } catch (_) {} });
        slide.querySelectorAll('iframe').forEach(player => {
          try {
            const url = new URL(player.src, window.location.href);
            if (['www.youtube.com', 'www.youtube-nocookie.com', 'youtube.com'].includes(url.hostname)) player.contentWindow?.postMessage(JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }), url.origin);
            else if (url.hostname === 'player.vimeo.com') player.contentWindow?.postMessage({ method: 'pause' }, url.origin);
          } catch (_) {}
        });
      };
      const state = (text, canRetry = false) => {
        if (status) status.textContent = text;
        if (message) message.hidden = !text;
        if (retry) retry.hidden = !canRetry;
      };
      const imageState = () => {
        window.clearTimeout(imageTimer);
        const image = slides[index].querySelector(':scope > img');
        track.removeAttribute('aria-busy');
        if (!image) { state(''); return; }
        image.loading = 'eager';
        if (image.complete) {
          state(image.naturalWidth ? '' : 'This image could not load. Retry it or choose another media item.', !image.naturalWidth);
          return;
        }
        track.setAttribute('aria-busy', 'true');
        state('Loading image…');
        const current = index;
        imageTimer = window.setTimeout(() => {
          if (current !== index || !this.isConnected) return;
          track.removeAttribute('aria-busy');
          state('This image is taking too long to load. Retry it or choose another media item.', true);
        }, 12000);
      };
      const select = (value, scroll = true, animate = true, focusThumb = false) => {
        index = Math.min(slides.length - 1, Math.max(0, value));
        slides.forEach((slide, i) => {
          slide.inert = i !== index;
          slide.setAttribute('aria-hidden', String(i !== index));
          if (i !== index) pause(slide);
        });
        thumbs.forEach((thumb, i) => {
          thumb.setAttribute('aria-pressed', String(i === index));
          thumb.tabIndex = i === index ? 0 : -1;
        });
        disable(previous, index === 0);
        disable(next, index === slides.length - 1);
        if (position) position.textContent = (index + 1) + ' of ' + slides.length;
        if (controls) controls.hidden = slides.length < 2;
        if (scroll && track.clientWidth) {
          const viewport = track.getBoundingClientRect(), slide = slides[index].getBoundingClientRect();
          track.scrollBy({ left: slide.left + slide.width / 2 - (viewport.left + track.clientLeft + track.clientWidth / 2), behavior: behavior(animate) });
        }
        const thumb = thumbs[index];
        if (thumb?.parentElement && thumb.parentElement.scrollHeight > thumb.parentElement.clientHeight) {
          const rail = thumb.parentElement;
          rail.scrollTo({ top: Math.max(0, thumb.offsetTop - (rail.clientHeight - thumb.offsetHeight) / 2), behavior: behavior(animate) });
        }
        if (focusThumb) thumb?.focus({ preventScroll: true });
        else if (document.activeElement === next && next?.disabled) previous?.focus({ preventScroll: true });
        else if (document.activeElement === previous && previous?.disabled) next?.focus({ preventScroll: true });
        imageState();
      };
      const nearest = () => {
        if (!track.clientWidth) return;
        const bounds = track.getBoundingClientRect();
        const center = bounds.left + track.clientLeft + track.clientWidth / 2;
        let chosen = index, distance = Infinity;
        slides.forEach((slide, i) => {
          const rect = slide.getBoundingClientRect(), delta = Math.abs(rect.left + rect.width / 2 - center);
          if (delta < distance) { chosen = i; distance = delta; }
        });
        if (chosen !== index) select(chosen, false, false);
      };
      gallery.selectMedia = (id, animate = false) => {
        const target = slides.findIndex(slide => slide.dataset.mediaId === String(id));
        if (target >= 0) select(target, true, animate);
      };
      this.on(previous, 'click', () => select(index - 1));
      this.on(next, 'click', () => select(index + 1));
      thumbs.forEach((thumb, i) => this.on(thumb, 'click', () => select(i)));
      this.on(gallery, 'keydown', event => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const thumb = event.target.closest('[data-gallery-thumb]');
        if (event.target !== track && !thumb && event.target !== previous && event.target !== next) return;
        const rtl = getComputedStyle(track).direction === 'rtl';
        let value;
        if (event.key === 'Home') value = 0;
        else if (event.key === 'End') value = slides.length - 1;
        else if (event.key === 'ArrowRight') value = index + (rtl ? -1 : 1);
        else if (event.key === 'ArrowLeft') value = index + (rtl ? 1 : -1);
        else if (thumb && event.key === 'ArrowDown') value = index + 1;
        else if (thumb && event.key === 'ArrowUp') value = index - 1;
        else return;
        event.preventDefault();
        select(value, true, true, Boolean(thumb));
      });
      this.on(track, 'scroll', () => { window.clearTimeout(scrollTimer); scrollTimer = window.setTimeout(nearest, 100); }, { passive: true });
      this.on(track, 'scrollend', nearest);
      slides.forEach((slide, i) => {
        slide.querySelectorAll(':scope > img').forEach(image => {
          this.on(image, 'load', () => { if (i === index) imageState(); });
          this.on(image, 'error', () => { if (i === index) imageState(); });
        });
        slide.querySelectorAll('video').forEach(video => this.on(video, 'error', () => { if (i === index) state('This video could not load. Choose another media item.'); }));
      });
      this.on(retry, 'click', () => {
        const image = slides[index].querySelector(':scope > img');
        if (!image) return;
        const url = new URL(image.currentSrc || image.src, window.location.href);
        url.searchParams.set('_petpulse_retry', String(Date.now()));
        image.removeAttribute('srcset');
        image.src = url.href;
        imageState();
      });
      if ('ResizeObserver' in window) {
        const observer = new ResizeObserver(() => {
          window.cancelAnimationFrame(frame);
          frame = window.requestAnimationFrame(() => { if (this.isConnected) select(index, true, false); });
        });
        observer.observe(track);
        this.cleanups.push(() => observer.disconnect());
      }
      this.on(window, 'pagehide', () => { slides.forEach(pause); window.clearTimeout(imageTimer); });
      this.on(window, 'pageshow', event => { if (event.persisted) select(index, true, false); });
      this.cleanups.push(() => {
        window.clearTimeout(scrollTimer); window.clearTimeout(imageTimer); window.cancelAnimationFrame(frame);
        slides.forEach(pause); delete gallery.selectMedia;
      });
      select(0, false, false);
    }

    mountVariants() {
      const form = this.querySelector('#ProductForm');
      const data = this.querySelector('script[data-product-detail-json]');
      if (!form || !data) return;
      let product;
      try { product = JSON.parse(data.textContent); } catch (_) { return; }
      if (!Array.isArray(product.variants) || !product.variants.length || product.variants.some(variant => !Array.isArray(variant.options) || !Number.isFinite(variant.price) || !variant.id || typeof variant.available !== 'boolean')) return;
      const idInput = form.querySelector('[data-product-variant-id]');
      const native = form.querySelector('[data-native-variant]');
      const fallback = form.querySelector('[data-variant-fallback]');
      const submit = form.querySelector('[data-atc]');
      if (!idInput || !submit) return;
      const groups = [...form.querySelectorAll('.rt-opt[data-option-index]')];
      const selected = [];
      const plans = [...form.querySelectorAll('[name="selling_plan"]')];
      const planStatus = form.querySelector('[data-plan-status]');
      const payment = form.querySelector('[data-product-payment]');
      const summary = form.querySelector('[data-variant-summary-value]');
      const stock = this.querySelector('[data-stock]');
      const now = this.querySelector('[data-price-now]');
      const was = this.querySelector('[data-price-was]');
      const saving = this.querySelector('[data-price-save]');
      const gallerySale = this.querySelector('[data-gallery-sale]');
      const sticky = this.querySelector('[data-sticky-submit]');
      const stickyLabel = this.querySelector('[data-sticky-submit-label]');
      const stickyPrice = this.querySelector('[data-sticky-price]');
      const stickyOption = this.querySelector('[data-sticky-option]');
      const stickyImage = this.querySelector('.rt-sticky-atc__thumb');
      const gallery = this.querySelector('[data-gallery]');
      let current, canBuy = false;

      const choices = group => [...group.querySelectorAll('[role="radio"]')];
      const renderChoices = () => groups.forEach(group => {
        const index = Number(group.dataset.optionIndex), value = selected[index];
        choices(group).forEach(choice => {
          const checked = choice.dataset.value === value;
          const available = product.variants.some(variant => variant.available && variant.options[index] === choice.dataset.value && selected.every((other, i) => i === index || other === variant.options[i]));
          choice.setAttribute('aria-checked', String(checked));
          choice.tabIndex = checked ? 0 : -1;
          choice.dataset.available = String(available);
          choice.setAttribute('aria-label', (group.getAttribute('aria-label') || 'Option') + ': ' + choice.dataset.value + (available ? '' : ' (unavailable with current choices)'));
          choice.title = choice.dataset.value + (available ? '' : ' — unavailable with current choices');
        });
        const select = group.querySelector('select[data-option-index]');
        if (select) {
          select.value = value;
          [...select.options].forEach(option => {
            const available = product.variants.some(variant => variant.available && variant.options[index] === option.value && selected.every((other, i) => i === index || other === variant.options[i]));
            option.textContent = option.value + (available ? '' : ' — unavailable with current choices');
          });
        }
        const label = group.querySelector('[data-option-value]');
        if (label) label.textContent = value || '';
      });
      const syncButtons = () => {
        const busy = submit.classList.contains('is-loading');
        disable(submit, !canBuy || busy);
        submit.setAttribute('aria-busy', String(busy));
        submit.textContent = busy ? 'Adding…' : canBuy ? submit.dataset.labelAvailable || 'Add to cart' : !current ? 'Unavailable in this combination' : current.available ? 'Choose a purchase option' : 'Unavailable';
        disable(sticky, !canBuy || busy);
        if (sticky) { sticky.setAttribute('aria-disabled', String(!canBuy || busy)); sticky.setAttribute('aria-busy', String(busy)); }
        if (stickyLabel) stickyLabel.textContent = busy ? 'Adding…' : canBuy ? sticky?.dataset.labelAvailable || 'Add to cart' : 'Unavailable';
        if (payment) { payment.hidden = !canBuy; payment.inert = !canBuy || busy; }
      };
      const apply = (variant, animate = true, moveMedia = true, notify = true, history = true) => {
        current = variant;
        renderChoices();
        const changed = idInput.value !== String(variant?.id || '');
        this.querySelectorAll('[data-variant-spec]').forEach(row => {
          const value = variant?.[row.dataset.variantSpec];
          const cell = row.querySelector('td');
          if (cell) cell.textContent = value == null ? '' : String(value);
          row.hidden = value == null || String(value).trim() === '';
        });
        idInput.value = variant ? String(variant.id) : '';
        idInput.disabled = !variant;
        if (native && variant) native.value = String(variant.id);
        const quantity = form.querySelector('[name="quantity"]');
        if (quantity && variant) {
          const rule = variant.quantity_rule || {};
          quantity.min = String(rule.min || 1);
          quantity.step = String(rule.increment || 1);
          if (rule.max) quantity.max = String(rule.max); else quantity.removeAttribute('max');
        }
        const allocations = variant?.selling_plan_allocations || [];
        plans.forEach(input => {
          const allocation = allocations.find(allocation => String(allocation.id) === input.value);
          disable(input, !variant || (input.value !== '' && !allocation));
          const rowPrice = input.closest('.rt-mode')?.querySelector('[data-plan-price]');
          if (rowPrice) rowPrice.textContent = input.value === '' && variant ? money(variant.price) : allocation ? money(allocation.price) : 'Unavailable for this option';
        });
        const plan = plans.find(input => input.checked);
        const allocation = plan?.value ? allocations.find(allocation => String(allocation.id) === plan.value) : null;
        const requiresPlan = variant?.requires_selling_plan || product.requires_selling_plan;
        const validPlan = (!requiresPlan || Boolean(allocation)) && (!plans.length || Boolean(plan)) && (!plan?.value || Boolean(allocation));
        canBuy = Boolean(variant?.available && validPlan);
        submit.dataset.variantAvailable = String(canBuy);
        const planProblem = Boolean(variant?.available && !validPlan);
        if (planStatus) { planStatus.hidden = !planProblem; planStatus.textContent = planProblem ? 'Choose an available purchase option for this variant before adding it.' : ''; }
        if (summary) summary.textContent = variant ? variant.title : 'Unavailable combination';
        if (stickyOption) stickyOption.textContent = variant && variant.title !== 'Default Title' ? variant.title : variant ? '' : 'Unavailable combination';
        const price = variant && validPlan ? allocation?.price ?? variant.price : null;
        const compare = variant && validPlan ? allocation?.compare_at_price ?? variant.compare_at_price : 0;
        if (now) { now.textContent = price === null ? '—' : money(price); now.classList.toggle('rt-price__now--sale', price !== null && compare > price); }
        if (stickyPrice) stickyPrice.textContent = price === null ? '—' : money(price);
        const spokenPrice = form.querySelector('[data-variant-summary-price]');
        if (spokenPrice) spokenPrice.textContent = price === null ? 'Price unavailable.' : 'Price ' + money(price) + '.';
        const unit = this.querySelector('[data-unit-price]');
        if (unit) {
          const unitPrice = allocation ? allocation.unit_price : variant?.unit_price;
          unit.hidden = !variant || unitPrice == null || !variant.unit_price_reference;
          unit.textContent = unit.hidden ? '' : money(unitPrice) + ' per ' + variant.unit_price_reference;
        }
        if (was) { was.hidden = price === null || !(compare > price); was.textContent = compare ? money(compare) : ''; }
        const percent = compare > 0 && price !== null ? Math.round((compare - price) / compare * 100) : 0;
        for (const badge of [saving, gallerySale]) if (badge) { badge.hidden = percent <= 0; badge.textContent = percent > 0 ? 'Save ' + percent + '%' : ''; }
        if (stock) {
          stock.className = 'rt-stock rt-stock--' + (canBuy ? 'in' : 'out');
          stock.textContent = !variant ? 'This option combination is unavailable' : !variant.available ? product.variants.some(item => item.available) ? 'This option is unavailable. Try another option.' : 'No options are available to order' : !validPlan ? 'Choose an available purchase option' : 'Available to order';
        }
        if (stickyImage && variant) {
          const image = variant.featured_image_url || product.featured_image_url;
          if (image) { stickyImage.removeAttribute('srcset'); stickyImage.src = image; }
        }
        if (moveMedia && variant) gallery?.selectMedia?.(variant.featured_media_id || product.featured_media_id, animate);
        syncButtons();
        const error = form.querySelector('[data-atc-error]');
        if (error) { error.hidden = true; error.textContent = ''; }
        if (history) {
          try {
            const url = new URL(window.location.href);
            if (variant) url.searchParams.set('variant', String(variant.id)); else url.searchParams.delete('variant');
            if (allocation) url.searchParams.set('selling_plan', String(allocation.id)); else url.searchParams.delete('selling_plan');
            window.history.replaceState(window.history.state, '', url.href);
          } catch (_) {}
        }
        if (changed && notify) idInput.dispatchEvent(new Event('change', { bubbles: true }));
        form.dispatchEvent(new CustomEvent('petpulse:variant-change', { bubbles: true, detail: { variant: variant || null, allocation: allocation || null, available: canBuy } }));
      };
      const match = () => product.variants.find(variant => groups.every(group => variant.options[Number(group.dataset.optionIndex)] === selected[Number(group.dataset.optionIndex)]));
      const setVariant = variant => {
        groups.forEach(group => { selected[Number(group.dataset.optionIndex)] = variant.options[Number(group.dataset.optionIndex)]; });
      };
      const restore = (initial = false) => {
        const url = new URL(window.location.href);
        const variant = product.variants.find(item => String(item.id) === url.searchParams.get('variant'))
          || (initial && product.variants.find(item => String(item.id) === String(product.selected_variant_id)))
          || product.variants.find(item => item.available) || product.variants[0];
        setVariant(variant);
        if (plans.length) {
          const value = url.searchParams.get('selling_plan') || '';
          plans.forEach(input => { input.checked = input.value === value; });
        }
        apply(variant, false, true, false, initial);
      };
      this.on(form, 'click', event => {
        const guide = event.target.closest('[data-size-guide]');
        if (guide) {
          const panel = this.querySelector('#AccSizing'), button = this.querySelector('#AccSizingBtn');
          if (panel && button) {
            panel.dataset.open = 'true'; button.setAttribute('aria-expanded', 'true'); button.focus({ preventScroll: true });
            button.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
          }
          return;
        }
        const choice = event.target.closest('[role="radio"][data-value]');
        const group = choice?.closest('.rt-opt[data-option-index]');
        if (!group) return;
        selected[Number(group.dataset.optionIndex)] = choice.dataset.value;
        apply(match());
      });
      this.on(form, 'keydown', event => {
        const choice = event.target.closest('[role="radio"][data-value]');
        const group = choice?.closest('.rt-opt[data-option-index]');
        if (!group || event.altKey || event.metaKey || event.ctrlKey) return;
        const radios = choices(group).filter(item => !item.disabled), current = radios.indexOf(choice), rtl = getComputedStyle(group).direction === 'rtl';
        let index;
        if (event.key === 'Home') index = 0;
        else if (event.key === 'End') index = radios.length - 1;
        else if (event.key === 'ArrowRight') index = (current + (rtl ? -1 : 1) + radios.length) % radios.length;
        else if (event.key === 'ArrowLeft') index = (current + (rtl ? 1 : -1) + radios.length) % radios.length;
        else if (event.key === 'ArrowDown') index = (current + 1) % radios.length;
        else if (event.key === 'ArrowUp') index = (current - 1 + radios.length) % radios.length;
        else return;
        event.preventDefault();
        const target = radios[index];
        if (target) { target.click(); target.focus({ preventScroll: true }); }
      });
      this.on(form, 'change', event => {
        const select = event.target.closest('select[data-option-index]');
        if (select) { selected[Number(select.dataset.optionIndex)] = select.value; apply(match()); }
        else if (event.target.name === 'selling_plan') apply(current, false, false);
        else if (event.target === idInput) {
          const variant = product.variants.find(item => String(item.id) === idInput.value);
          // An app can introduce a new variant after this JSON was rendered.
          // Leave unknown app-owned IDs intact rather than restoring a base ID.
          if (variant && variant !== current) { setVariant(variant); apply(variant, false, true, false); }
        }
      });
      this.on(form, 'submit', event => {
        if (!canBuy || submit.classList.contains('is-loading')) {
          event.preventDefault();
          if (!canBuy) (planProblemTarget() || form.querySelector('[role="radio"][aria-checked="true"]') || native)?.focus();
        }
      });
      const planProblemTarget = () => plans.find(input => !input.disabled);
      this.on(window, 'popstate', () => restore());
      this.on(window, 'pageshow', event => { if (event.persisted) restore(); });
      const observer = new MutationObserver(syncButtons);
      observer.observe(submit, { attributes: true, attributeFilter: ['class', 'disabled'] });
      this.cleanups.push(() => observer.disconnect());
      this.cleanups.push(() => {
        delete form.dataset.variantReady;
        idInput.disabled = true;
        groups.forEach(group => { group.hidden = true; });
        if (fallback) fallback.hidden = false;
        if (native) {
          native.disabled = false;
          if (!native.selectedOptions[0] || native.selectedOptions[0].disabled) native.value = [...native.options].find(option => !option.disabled)?.value || '';
        }
        if (payment) { payment.hidden = true; payment.inert = true; }
        disable(submit, !product.variants.some(variant => variant.available));
      });
      groups.forEach(group => { group.hidden = false; });
      if (fallback) fallback.hidden = true;
      if (native) native.disabled = true;
      form.dataset.variantReady = 'true';
      this.form = form;
      this.submit = submit;
      restore(true);
    }

    mountSticky() {
      const bar = this.querySelector('[data-sticky-atc]');
      const anchor = this.querySelector('[data-atc-anchor]');
      if (!bar || !anchor) return;
      let past = false, nearFooter = false;
      const sync = () => {
        const shown = Boolean(this.form?.dataset.variantReady && ((past && !nearFooter) || bar.contains(document.activeElement)));
        bar.classList.toggle('is-shown', shown);
        bar.inert = !shown;
        bar.setAttribute('aria-hidden', String(!shown));
      };
      this.on(bar.querySelector('[data-sticky-submit]'), 'click', () => {
        if (!this.form || !this.submit || this.submit.disabled) return;
        if (this.form.requestSubmit) this.form.requestSubmit(this.submit); else this.submit.click();
      });
      this.on(bar, 'focusin', sync);
      this.on(bar, 'focusout', () => Promise.resolve().then(() => { if (this.isConnected) sync(); }));
      if ('IntersectionObserver' in window) {
        const main = new IntersectionObserver(entries => {
          const entry = entries[0];
          past = !entry.isIntersecting && entry.boundingClientRect.bottom <= (entry.rootBounds?.top || 0);
          sync();
        }, { rootMargin: '0px 0px -40px 0px' });
        main.observe(anchor);
        this.cleanups.push(() => main.disconnect());
        const footer = document.querySelector('.rt-footer');
        if (footer) {
          const bottom = new IntersectionObserver(entries => { nearFooter = entries[0].isIntersecting; sync(); }, { rootMargin: '0px 0px -25% 0px' });
          bottom.observe(footer);
          this.cleanups.push(() => bottom.disconnect());
        }
      }
      this.cleanups.push(() => { bar.inert = true; bar.setAttribute('aria-hidden', 'true'); bar.classList.remove('is-shown'); });
      sync();
    }
  }

  customElements.define('petpulse-product-detail', ProductDetail);
})();
