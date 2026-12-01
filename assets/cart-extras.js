/* Preserve native checkout fields. AJAX note confirmation and discount
   navigation use the same ordered, bounded requests as other cart mutations. */
(() => {
  function init() {
    const root = document.querySelector('[data-cart-extras]');
    if (!root || root.hasAttribute('data-cart-extras-bound')) return;
    root.setAttribute('data-cart-extras-bound', '');
    const note = document.querySelector('#CartNote');
    const noteStatus = document.querySelector('[data-note-status]');
    const retry = document.querySelector('[data-note-retry]');
    const input = root.querySelector('[data-discount-input]');
    const apply = root.querySelector('[data-discount-apply]');
    const status = root.querySelector('[data-discount-status]');
    const updateUrl = (root.dataset.cartUpdateUrl || '/cart/update') + '.js';
    let savedNote = note?.value ?? null;
    let notePending = null;
    let applying = false;
    const setStatus = text => { if (noteStatus) noteStatus.textContent = text; };
    const update = () => {
      if (!retry) return;
      retry.hidden = !note || note.value === savedNote;
      retry.disabled = Boolean(notePending);
      retry.textContent = notePending ? 'Saving note…' : 'Save note';
    };
    async function saveNote() {
      if (notePending) {
        const confirmed = await notePending;
        return confirmed ? saveNote() : false;
      }
      if (!note || note.value === savedNote) return true;
      const api = window.PetPulseCart;
      if (!api?.enqueue || !api.request || !api.read) {
        setStatus('Your note has not been saved. Try saving again before leaving this page.');
        update();
        return false;
      }
      const value = note.value;
      setStatus('Saving your note…');
      const task = api.enqueue(async () => {
        try {
          const response = await api.request(updateUrl, {
            method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ note: value })
          });
          if (!response.ok || String(response.body?.note ?? '') !== value) throw new Error('Note not confirmed');
          savedNote = value;
          return true;
        } catch (_) {
          // Check once after a lost response. Never promise an unconfirmed
          // note will survive the discount redirect or replay the write.
          try {
            const cart = await api.read();
            savedNote = String(cart.note ?? '');
            return savedNote === value;
          } catch (_) { return false; }
        }
      });
      notePending = task;
      update();
      const confirmed = await task;
      if (notePending === task) notePending = null;
      update();
      if (confirmed && note.value !== savedNote) return saveNote();
      setStatus(confirmed ? 'Note saved.' : 'Your note has not been saved. Try saving again before leaving this page.');
      return confirmed;
    }
    note?.addEventListener('input', () => { setStatus('Your changes have not been saved yet.'); update(); });
    note?.addEventListener('change', () => { saveNote(); });
    retry?.addEventListener('click', () => { saveNote(); });
    update();
    async function submitDiscount() {
      if (applying) return;
      const code = (input.value || '').trim();
      if (!code) {
        if (status) status.textContent = 'Enter a code first.';
        input.focus();
        return;
      }
      applying = true;
      apply.disabled = true;
      if (status) status.textContent = 'Saving your note before applying the code…';
      try {
        if (!await saveNote()) {
          if (status) status.textContent = 'Save your note before applying the code so it is kept when the cart reloads.';
          if (retry && !retry.hidden) retry.focus();
          return;
        }
        const storeRoot = window.Shopify?.routes?.root || '/';
        window.location.href = storeRoot + 'discount/' + encodeURIComponent(code) + '?redirect=' + encodeURIComponent(root.dataset.cartUrl || storeRoot + 'cart');
      } finally {
        applying = false;
        apply.disabled = false;
      }
    }
    apply?.addEventListener('click', event => { event.preventDefault(); submitDiscount(); });
    input?.addEventListener('keydown', event => {
      if (event.key === 'Enter') { event.preventDefault(); submitDiscount(); }
    });
  }
  init();
  document.addEventListener('petpulse:cart-page-render', init);
})();
