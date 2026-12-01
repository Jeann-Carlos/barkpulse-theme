/* One hero lifecycle: species, photo, example and motion state stay together. */
(() => {
  if (customElements.get('petpulse-home-hero')) return;
  const examples = {
    dog: [
      ['Muddy paws at the door', 'muddy paws'],
      ['Dinner disappears too fast', 'meal too quickly'],
      ['Car rides feel restless', 'car rides'],
      ['Pulls through every walk', 'pulls through every walk']
    ],
    cat: [
      ['Shedding reaches every room', 'shedding'],
      ['Dinner disappears too fast', 'meal too quickly'],
      ['Scratches the furniture', 'scratches household items'],
      ['The bed never stays clean', 'bed stays clean']
    ],
    bird: [
      ['Needs more foraging activity', 'foraging activity'],
      ['Feeder is hard to refill', 'feeder hard to refill'],
      ['Seed spills around the habitat', 'seed spill habitat'],
      ['Cage cleanup takes too long', 'cage floor cleanup']
    ],
    both: [
      ['Shedding reaches every room', 'shedding'],
      ['Dinner disappears too fast', 'meal too quickly'],
      ['Car rides feel restless', 'car rides'],
      ['The bed never stays clean', 'bed stays clean']
    ]
  };
  const mixed = [
    { label: 'Muddy paws at the door', query: 'muddy paws', species: 'dog' },
    { label: 'Shedding reaches every room', query: 'shedding', species: 'cat' },
    { label: 'Needs more foraging activity', query: 'foraging activity', species: 'bird' },
    { label: 'Dinner disappears too fast', query: 'meal too quickly', species: 'both' }
  ];

  class HomeHero extends HTMLElement {
    connectedCallback() {
      if (this.life && !this.life.signal.aborted) return;
      this.life = new AbortController();
      const signal = this.life.signal;
      const prompt = this.querySelector('[data-hero-situation]');
      const label = prompt?.querySelector('[data-hero-situation-label]');
      const motion = this.querySelector('[data-hero-motion]');
      if (!prompt || !label || !motion) return;
      const photos = [...this.querySelectorAll('[data-hero-visual]')];
      const fallback = this.querySelector('[data-hero-photo-fallback]');
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
      const on = (target, name, fn, options = {}) => target.addEventListener(name, fn, { ...options, signal });
      let index = 0, sequence = mixed, inView = !('IntersectionObserver' in window);
      let hover = false, focused = false, leaving = false, timer, changeTimer, photoTimer;
      let photoGeneration = 0, photoCleanup = () => {};
      let paused = reduced.matches || Boolean(navigator.connection?.saveData);
      try { paused ||= window.localStorage.getItem('petpulse-hero-paused-v1') === 'true'; } catch (_) {}
      const motionLabel = () => {
        motion.hidden = false;
        motion.setAttribute('aria-pressed', String(paused));
        motion.textContent = paused ? 'Play examples' : 'Pause examples';
      };
      const canRotate = () => this.isConnected && !leaving && inView && !document.hidden && !paused && !hover && !focused;
      const schedule = () => {
        window.clearTimeout(timer);
        if (canRotate()) timer = window.setTimeout(() => { show(index + 1); schedule(); }, 3600);
      };
      const paintPhoto = species => {
        photoCleanup();
        window.clearTimeout(photoTimer);
        const generation = ++photoGeneration;
        const photo = photos.find(image => image.dataset.heroVisual === species);
        if (!photos.length || !photo) return; // Merchant-provided static photography.
        photos.forEach(image => {
          image.classList.toggle('is-active', image === photo);
          image.setAttribute('aria-hidden', String(image !== photo));
        });
        if (fallback) fallback.hidden = true;
        let settled = false;
        const finish = success => {
          if (settled || generation !== photoGeneration || !this.isConnected) return;
          settled = true;
          photoCleanup();
          window.clearTimeout(photoTimer);
          photo.classList.toggle('is-active', success);
          photo.setAttribute('aria-hidden', String(!success));
          if (fallback) fallback.hidden = success;
        };
        const loaded = () => finish(true), failed = () => finish(false);
        photo.addEventListener('load', loaded);
        photo.addEventListener('error', failed);
        photoCleanup = () => { photo.removeEventListener('load', loaded); photo.removeEventListener('error', failed); };
        if (!photo.getAttribute('src') && photo.dataset.heroSrc) {
          photo.loading = 'eager';
          photo.src = photo.dataset.heroSrc;
        }
        if (photo.complete && photo.getAttribute('src')) finish(Boolean(photo.naturalWidth));
        if (!settled) photoTimer = window.setTimeout(() => finish(false), 10000);
      };
      const show = (next, animate = true) => {
        window.clearTimeout(changeTimer);
        index = next % sequence.length;
        const current = sequence[index];
        // Update the destination immediately; a quick click can never select the old pet.
        prompt.dataset.query = current.query;
        prompt.dataset.species = current.species;
        label.textContent = current.label;
        paintPhoto(current.species);
        prompt.classList.toggle('is-changing', animate && !reduced.matches);
        if (animate && !reduced.matches) changeTimer = window.setTimeout(() => prompt.classList.remove('is-changing'), 140);
      };
      const species = value => {
        sequence = examples[value]?.map(([label, query]) => ({ label, query, species: value })) || mixed;
        show(0, false);
        schedule();
      };
      on(motion, 'click', () => {
        paused = !paused;
        try { window.localStorage.setItem('petpulse-hero-paused-v1', String(paused)); } catch (_) {}
        motionLabel();
        schedule();
      });
      on(document, 'petpulse:species-change', event => species(event.detail?.species));
      on(window, 'storage', event => {
        if (event.key === 'petpulse-species-v1' || event.key === null) {
          let value = '';
          try { value = window.localStorage.getItem('petpulse-species-v1') || ''; } catch (_) {}
          species(value);
        }
        if (event.key === 'petpulse-hero-paused-v1' || event.key === null) {
          try { paused = reduced.matches || window.localStorage.getItem('petpulse-hero-paused-v1') === 'true'; } catch (_) {}
          motionLabel(); schedule();
        }
      });
      on(this, 'mouseenter', () => { hover = true; schedule(); });
      on(this, 'mouseleave', () => { hover = false; schedule(); });
      on(this, 'focusin', () => { focused = true; schedule(); });
      on(this, 'focusout', event => { focused = this.contains(event.relatedTarget); schedule(); });
      on(document, 'visibilitychange', schedule);
      on(window, 'pagehide', () => { leaving = true; schedule(); photoCleanup(); window.clearTimeout(photoTimer); });
      on(window, 'pageshow', event => { if (event.persisted) { leaving = false; show(index, false); schedule(); } });
      const preference = () => { if (reduced.matches) paused = true; motionLabel(); schedule(); };
      if (reduced.addEventListener) on(reduced, 'change', preference);
      else reduced.addListener?.(preference);
      let observer;
      if ('IntersectionObserver' in window) {
        observer = new IntersectionObserver(entries => { inView = entries[0]?.isIntersecting === true; schedule(); });
        observer.observe(this);
      }
      on(prompt, 'click', event => {
        const search = document.querySelector('[data-scenario-search]');
        const pet = document.querySelector('[data-species-choice="' + prompt.dataset.species + '"]');
        if (!search || !pet) return;
        event.preventDefault();
        const query = prompt.dataset.query;
        pet.click();
        document.querySelector('[data-scenario-filter="all"]')?.click();
        search.value = query;
        search.dispatchEvent(new Event('input', { bubbles: true }));
        search.focus({ preventScroll: true });
        search.scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth', block: 'center' });
        try { window.history.replaceState(window.history.state, '', '#scenario-builder'); } catch (_) {}
      });
      this.cleanup = () => {
        observer?.disconnect();
        photoCleanup();
        window.clearTimeout(timer); window.clearTimeout(changeTimer); window.clearTimeout(photoTimer);
        if (!reduced.addEventListener) reduced.removeListener?.(preference);
        motion.hidden = true;
        prompt.classList.remove('is-changing');
      };
      let stored = '';
      try { stored = window.localStorage.getItem('petpulse-species-v1') || ''; } catch (_) {}
      species(stored);
      motionLabel();
    }
    disconnectedCallback() { this.life?.abort(); this.cleanup?.(); }
  }
  customElements.define('petpulse-home-hero', HomeHero);
})();
