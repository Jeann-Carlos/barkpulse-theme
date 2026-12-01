/* ==========================================================================
   BARK PULSE BUREAU — storefront behaviour
   Progressive enhancement only: every control works as a link or a native
   form submit if this file fails to load.
   ========================================================================== */

(function () {
  'use strict';

  var root = document.documentElement;
  var live = null;

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function cleanSupplierText(value) {
    var cleaned = String(value == null ? '' : value);
    var decoder = document.createElement('textarea');

    // Supplier feeds sometimes double-encode non-breaking spaces. Decode a
    // bounded number of times so visible text never leaks HTML entities.
    for (var pass = 0; pass < 2; pass += 1) {
      decoder.innerHTML = cleaned;
      var decoded = decoder.value;
      if (decoded === cleaned) break;
      cleaned = decoded;
    }

    return cleaned
      .replace(/&(?:amp;)?nbsp;|\u00a0/gi, ' ')
      .replace(/\[([^\]]+)\]\s*:/g, '$1: ')
      .replace(/\bM\s+aterial\b/gi, 'Material')
      .replace(/\bS\s+pecification\b/gi, 'Specification')
      .replace(/\b(Name|Material|Specification)\s*:\s*/gi, '$1: ')
      .replace(/\bundefined\b/gi, '')
      // Display-only spacing for supplier feeds that glue measurements
      // together: "52cm(13.39in)" / "(0.79 inch)Length:120cm".
      .replace(/([A-Za-z0-9%)\]])\(/g, '$1 (')
      .replace(/\)(?=[A-Za-z0-9])/g, ') ')
      .replace(/([A-Za-z]):(?=[A-Za-z0-9(])/g, '$1: ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function cleanSupplierValue(value, label) {
    var cleaned = cleanSupplierText(value).replace(/^[:：]\s*/, '');
    if (/^\[.*\]$/.test(cleaned)) {
      try {
        var parsed = JSON.parse(cleaned);
        if (Array.isArray(parsed)) cleaned = parsed.filter(Boolean).join(', ');
      } catch (_) {
        cleaned = cleaned.replace(/^\[\s*["']?|["']?\s*\]$/g, '');
      }
    }
    return cleaned;
  }

  function announce(msg) {
    live = live || document.getElementById('RtLiveRegion');
    if (!live) return;
    live.textContent = '';
    window.setTimeout(function () { live.textContent = msg; }, 60);
  }

  /* --- Money ------------------------------------------------------------- */

  var moneyFormat = '${{amount}}';

  function formatMoney(cents, template) {
    var value = '';
    var activeFormat = typeof template === 'string' ? template : moneyFormat;
    var placeholder = /\{\{\s*(\w+)\s*\}\}/;

    function decimals(number, precision, thousands, decimal) {
      precision = isNaN(precision) ? 2 : precision;
      thousands = thousands || ',';
      decimal = decimal || '.';
      if (isNaN(number) || number === null) return '0';
      var fixed = (number / 100.0).toFixed(precision);
      var parts = fixed.split('.');
      var whole = parts[0].replace(/(\d)(?=(\d\d\d)+(?!\d))/g, '$1' + thousands);
      var frac = parts[1] ? decimal + parts[1] : '';
      return whole + frac;
    }

    var match = activeFormat.match(placeholder);
    switch (match && match[1]) {
      case 'amount':                                  value = decimals(cents, 2); break;
      case 'amount_no_decimals':                      value = decimals(cents, 0); break;
      case 'amount_with_comma_separator':             value = decimals(cents, 2, '.', ','); break;
      case 'amount_no_decimals_with_comma_separator': value = decimals(cents, 0, '.', ','); break;
      case 'amount_with_space_separator':             value = decimals(cents, 2, ' ', ','); break;
      default:                                        value = decimals(cents, 2);
    }
    return activeFormat.replace(placeholder, value);
  }

  /* --- Focus management -------------------------------------------------- */

  var FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
  var overlayStack = [];

  function trap(container, event) {
    var items = $$(FOCUSABLE, container).filter(function (el) { return el.offsetParent !== null; });
    if (!items.length) return;
    var first = items[0];
    var last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  var lockCount = 0;
  function lockScroll(on) {
    // Reference-counted: closing one overlay must not unlock scroll while
    // another (quick view + cart drawer) is still open.
    lockCount = Math.max(0, lockCount + (on ? 1 : -1));
    if (lockCount > 0) {
      root.style.setProperty('--sbw', (window.innerWidth - root.clientWidth) + 'px');
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
  }

  /* --- Overlay base (drawer + quick view) -------------------------------- */

  function Overlay(el) {
    if (!el) return null;
    var returnFocus = null;
    el.inert = true;
    var api = {
      el: el,
      open: function (trigger) {
        if (api.isOpen()) return;
        returnFocus = trigger || document.activeElement;
        var previous = overlayStack[overlayStack.length - 1];
        if (previous) previous.el.inert = true;
        overlayStack.push(api);
        el.inert = false;
        el.classList.add('is-open');
        el.setAttribute('aria-hidden', 'false');
        lockScroll(true);
        window.setTimeout(function () {
          if (!api.isOpen() || overlayStack[overlayStack.length - 1] !== api) return;
          var target = $('[data-autofocus]', el) || $(FOCUSABLE, el);
          if (target) target.focus();
        }, 60);
      },
      close: function () {
        if (!api.isOpen()) return;
        var wasTop = overlayStack[overlayStack.length - 1] === api;
        overlayStack = overlayStack.filter(function (overlay) { return overlay !== api; });
        // A cart opened from Quick View must eventually return to the card,
        // even when Quick View closes underneath the cart confirmation.
        overlayStack.forEach(function (overlay) { overlay.replaceReturnFocus(el, returnFocus); });
        el.classList.remove('is-open');
        el.setAttribute('aria-hidden', 'true');
        el.inert = true;
        lockScroll(false);
        el.dispatchEvent(new CustomEvent('petpulse:overlay-close'));
        if (!wasTop) return;
        var top = overlayStack[overlayStack.length - 1];
        if (top) top.el.inert = false;
        if (returnFocus && returnFocus.isConnected && !returnFocus.closest('[inert]')) {
          returnFocus.focus({ preventScroll: true });
        } else if (top) {
          var target = $('[data-autofocus]', top.el) || $(FOCUSABLE, top.el);
          if (target) target.focus({ preventScroll: true });
        }
      },
      replaceReturnFocus: function (closed, replacement) {
        if (returnFocus && closed.contains(returnFocus)) returnFocus = replacement;
      },
      isOpen: function () { return el.classList.contains('is-open'); }
    };

    el.addEventListener('click', function (e) {
      if (e.target.hasAttribute('data-overlay-close') || e.target.closest('[data-overlay-close]')) {
        e.preventDefault();
        api.close();
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.defaultPrevented || !api.isOpen() || overlayStack[overlayStack.length - 1] !== api) return;
      if (e.key === 'Escape') { e.preventDefault(); api.close(); }
      if (e.key === 'Tab') trap(el, e);
    });

    return api;
  }

  /* --- Cart -------------------------------------------------------------- */

  function cartOptionLabel(name, value) {
    var key = String(name || '').toLowerCase();
    var color = String(value || '').toLowerCase().trim();
    var recognizedColors = ['black', 'white', 'red', 'blue', 'green', 'pink', 'purple', 'yellow', 'orange', 'brown', 'grey', 'gray', 'beige', 'navy', 'teal', 'gold', 'silver', 'khaki', 'rose', 'coffee', 'mint'];
    if (/^specifications?$/.test(key)) return 'Pack option';
    if (key === 'quantity') return 'Pack quantity';
    if (key === 'style' && recognizedColors.indexOf(color) !== -1) return 'Color';
    if (key === 'title') return 'Option';
    return key ? key.charAt(0).toUpperCase() + key.slice(1) : 'Option';
  }

  function isDefaultTitleOption(option) {
    return String(option.name || '').toLowerCase() === 'title' &&
      String(option.value || '').toLowerCase().replace(/[\s-]+/g, '') === 'defaulttitle';
  }

  var Cart = {
    drawer: null,
    titleOverrides: {},
    changing: false,
    mutation: null,
    readVersion: 0,

    request: function (url, options) {
      // Bound both the response and JSON decoding. Aborting a POST does not
      // prove that Shopify rejected it, so callers must reconcile, never replay.
      options = options || {};
      return new Promise(function (resolve, reject) {
        var controller = new AbortController();
        var settled = false;
        var timer;
        function finish(error, value) {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          if (error) {
            error.uncertain = String(options.method || 'GET').toUpperCase() !== 'GET';
            reject(error);
          } else resolve(value);
        }
        timer = window.setTimeout(function () {
          controller.abort();
          finish(new Error('The cart took too long to respond.'));
        }, 12000);
        try {
          fetch(url, Object.assign({}, options, { signal: controller.signal }))
            .then(function (response) {
              return response.json().then(function (body) {
                finish(null, { ok: response.ok, status: response.status, body: body });
              });
            }).catch(function (error) { finish(error); });
        } catch (error) { finish(error); }
      });
    },

    read: function () {
      var root = window.Shopify && window.Shopify.routes ? window.Shopify.routes.root : '/';
      return Cart.request(root + 'cart.js', { headers: { 'Accept': 'application/json' }, cache: 'no-store' })
        .then(function (response) {
          if (!response.ok || !Array.isArray(response.body.items)) throw new Error('Your cart could not be read.');
          return response.body;
        });
    },

    enqueue: function (operation) {
      // Quantity edits and adds share one mutation order. An older change
      // response must never replace a more recently accepted addition.
      if (Cart.mutation) return Cart.mutation.then(function () { return Cart.enqueue(operation); });
      Cart.readVersion += 1;
      if (window.PetPulseCartPage) window.PetPulseCartPage.invalidate();
      var result;
      try { result = Promise.resolve(operation()); }
      catch (error) { result = Promise.reject(error); }
      Cart.mutation = result.then(function () { Cart.mutation = null; }, function () { Cart.mutation = null; });
      return result;
    },

    init: function () {
      var el = document.getElementById('RtCartDrawer');
      if (!el) return;
      moneyFormat = el.getAttribute('data-money-format') || moneyFormat;
      this.drawer = Overlay(el);

      document.addEventListener('click', function (e) {
        var opener = e.target.closest('[data-cart-open]');
        if (!opener) return;
        e.preventDefault();
        Cart.refresh();
        Cart.drawer.open(opener);
      });
    },

    setCount: function (count) {
      $$('[data-cart-open]').forEach(function (el) {
        el.setAttribute('aria-label', 'Open cart, ' + count + ' items');
      });
      $$('[data-cart-count]').forEach(function (el) {
        el.textContent = count;
        el.setAttribute('data-count', count);
      });
    },

    stale: function () {
      var page = $('petpulse-cart-page');
      if (page) {
        page.setAttribute('data-cart-page-stale', '');
        var status = $('[data-cart-page-status]', page);
        var recovery = $('[data-cart-page-recovery]', page);
        if (status) status.textContent = 'Your cart could not refresh. Reload it before changing quantities or checking out.';
        if (recovery) recovery.hidden = false;
        $$('[data-line] button, [data-line] input, [data-cart-page-checkout]', page).forEach(function (control) { control.disabled = true; });
      }
      var drawer = $('#RtCartDrawer');
      if (drawer) {
        drawer.setAttribute('data-cart-stale', '');
        var notice = $('[data-cart-recovery]', drawer);
        if (notice) notice.hidden = false;
        $$('[data-line] button, [data-line] input, [data-cart-drawer-checkout]', drawer).forEach(function (control) { control.disabled = true; });
      }
    },

    add: function (formData, button, displayTitle, origin) {
      if (button && (button.disabled || button.classList.contains('is-loading'))) return Promise.resolve(null);
      if (button) {
        button.disabled = true;
        button.classList.add('is-loading');
      }
      return Cart.enqueue(function () { return Cart.request((window.Shopify && window.Shopify.routes ? window.Shopify.routes.root : '/') + 'cart/add.js', {
        method: 'POST',
        headers: { 'Accept': 'application/json' },
        body: formData
      })
        .then(function (r) {
          if (!r.ok) {
            Cart.showError(button, r.body.description || r.body.message || 'That variant is unavailable.');
            // Stock limits can accept part of an addition and still return 422.
            return Cart.refresh().then(function () { return null; });
          }
          if (displayTitle && r.body.handle) Cart.titleOverrides[r.body.handle] = displayTitle;
          announce((displayTitle || r.body.product_title || r.body.title) + ' added to your cart.');
          return Cart.refresh().then(function (cart) {
            if (!cart) {
              Cart.showError(button, 'Your product was added, but the cart could not refresh. Open your cart to review it before adding again.');
              return r.body;
            }
            var sameQuickView = origin && origin.quickViewSession === QuickView.session;
            var newerQuickView = origin && !sameQuickView && QuickView.overlay && QuickView.overlay.isOpen();
            // A late confirmation must not interrupt a product opened since
            // submission. The count and live announcement still confirm A.
            var originIsCurrent = !origin || typeof origin.isCurrent !== 'function' || origin.isCurrent();
            if (!newerQuickView && originIsCurrent && Cart.drawer) {
              var returnFocus = origin ? origin.returnFocus : button;
              // A cart alternative can disappear when the server refreshes
              // this page. Its confirmation needs a connected return target.
              if (returnFocus && !returnFocus.isConnected) returnFocus = $('petpulse-cart-page h1');
              Cart.drawer.open(returnFocus);
            }
            if (sameQuickView && QuickView.overlay && QuickView.overlay.isOpen()) QuickView.overlay.close();
            document.dispatchEvent(new CustomEvent('petpulse:cart-refresh'));
            return r.body;
          });
        })
        .catch(function () {
          return Cart.refresh().then(function () {
            Cart.showError(button, 'We could not confirm this addition. Check your cart before trying again.');
            return null;
          });
        })
        .finally(function () {
          if (!button) return;
          button.disabled = button.getAttribute('data-variant-available') === 'false';
          button.classList.remove('is-loading');
        }); });
    },

    showError: function (button, message) {
      announce(message);
      if (!button) { window.alert(message); return; }
      var slot = button.closest('form') && $('[data-atc-error]', button.closest('form'));
      if (slot) {
        slot.textContent = message;
        slot.hidden = false;
      } else {
        window.alert(message);
      }
    },

    change: function (key, quantity, sourceRow) {
      if (this.changing || !key) return Promise.resolve(null);
      this.changing = true;
      var status = $('[data-cart-page-status]');
      var pageSummary = $('[data-cart-page-summary]');
      var checkoutButton = $('[data-cart-page-checkout]');
      var focusWasInRow = sourceRow && sourceRow.contains(document.activeElement);
      var sourceDrawer = sourceRow && sourceRow.closest('#RtCartDrawer');
      var focusedControl = document.activeElement;
      var focusAttribute = focusedControl && ['data-line-step', 'data-line-qty', 'data-line-remove'].find(function (attr) {
        return focusedControl.hasAttribute(attr);
      });
      var focusValue = focusAttribute ? focusedControl.getAttribute(focusAttribute) : '';
      var focusMoved = false;
      var trackFocus = function (event) {
        if (event.target !== focusedControl && event.target !== document.body) focusMoved = true;
      };
      if (sourceRow) {
        sourceRow.setAttribute('aria-busy', 'true');
      }
      // A removal changes every later line number. Lock both cart surfaces
      // until Shopify confirms the change, and identify the exact item by key.
      $$('[data-line] button, [data-line] input').forEach(function (control) { control.disabled = true; });
      if (pageSummary) pageSummary.setAttribute('aria-busy', 'true');
      if (checkoutButton) checkoutButton.disabled = true;
      if (status) status.textContent = 'Updating your cart…';
      if (focusWasInRow) document.addEventListener('focusin', trackFocus);
      return Cart.enqueue(function () { return Cart.request((window.Shopify && window.Shopify.routes ? window.Shopify.routes.root : '/') + 'cart/change.js', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ id: String(key), quantity: quantity })
      }).then(function (response) {
        if (!response.ok) throw new Error(response.body.description || response.body.message || 'That quantity is not available.');
        if (!Array.isArray(response.body.items)) throw new Error('The quantity change could not be confirmed.');
        return response.body;
      }).then(function (cart) {
        Cart.readVersion += 1;
        Cart.render(cart);
        return Promise.resolve(Cart.renderPage(cart)).then(function (updated) {
          if (updated !== false && status) status.textContent = 'Cart updated.';
          announce('Cart updated.');
          document.dispatchEvent(new CustomEvent('petpulse:cart-refresh'));
          return cart;
        });
      }).catch(function (error) {
        var message = error.message || 'The cart could not be updated. Check your connection and try again.';
        // The attempted quantity may have been rejected by inventory rules or
        // the network. Re-read Shopify's cart so the field never keeps showing
        // a value the server did not accept.
        return Cart.refresh().then(function (cart) {
          if (status && !$('[data-cart-page-stale]')) status.textContent = message + (cart ? ' Current quantities were reloaded.' : ' Reload the page before trying again.');
          announce(message + (cart ? ' Current quantities were reloaded.' : ''));
          return null;
        });
      }).finally(function () {
        document.removeEventListener('focusin', trackFocus);
        Cart.changing = false;
        if (sourceRow && sourceRow.isConnected) sourceRow.removeAttribute('aria-busy');
        $$('[data-line] button, [data-line] input').forEach(function (control) { if (!control.closest('[data-cart-page-stale], [data-cart-stale]')) control.disabled = false; });
        if (pageSummary) pageSummary.removeAttribute('aria-busy');
        var currentCheckout = $('[data-cart-page-checkout]');
        if (currentCheckout && !currentCheckout.closest('[data-cart-page-stale]')) currentCheckout.disabled = false;
        var focusLost = document.activeElement === document.body || document.activeElement === focusedControl
          || !document.activeElement || !document.activeElement.isConnected;
        if (focusWasInRow && !focusMoved && focusLost && (!sourceDrawer || Cart.drawer.isOpen())) {
          var scope = sourceDrawer || $('[data-cart-page-content]');
          var replacement = scope && $$('[data-line]', scope).find(function (row) {
            return row.getAttribute('data-line-key') === key;
          });
          var focusTarget = replacement && focusAttribute
            ? $('[' + focusAttribute + (focusValue ? '="' + focusValue + '"' : '') + ']', replacement)
            : null;
          if (!focusTarget && scope) focusTarget = $(FOCUSABLE, scope);
          if (focusTarget && !focusTarget.closest('[inert]')) focusTarget.focus({ preventScroll: true });
        }
      }); });
    },

    renderPage: function (cart) {
      return window.PetPulseCartPage ? window.PetPulseCartPage.refresh(cart) : Promise.resolve(true);
    },

    refresh: function () {
      var version = ++Cart.readVersion;
      var url = (window.Shopify && window.Shopify.routes ? window.Shopify.routes.root : '/') + 'cart.js';
      return Cart.request(url, { headers: { 'Accept': 'application/json' }, cache: 'no-store' }).then(function (response) {
          if (!response.ok) throw new Error('Cart returned ' + response.status);
          var cart = response.body;
          if (version !== Cart.readVersion) return null;
          Cart.render(cart);
          return Promise.resolve(Cart.renderPage(cart)).then(function () { return cart; });
        }).catch(function () { if (version === Cart.readVersion) Cart.stale(); return null; });
    },

    render: function (cart) {
      Cart.setCount(cart.item_count);

      var drawer = $('#RtCartDrawer');
      if (drawer) {
        drawer.removeAttribute('data-cart-stale');
        var notice = $('[data-cart-recovery]', drawer);
        if (notice) notice.hidden = true;
        var checkout = $('[data-cart-drawer-checkout]', drawer);
        if (checkout) checkout.disabled = false;
      }

      var body = $('[data-cart-body]');
      var foot = $('[data-cart-foot]');
      if (!body) return;

      if (!cart.item_count) {
        body.innerHTML = '<div class="rt-empty" style="border:0;background:transparent;padding:3rem 0;">' +
          '<h2 class="rt-h3">Your cart is empty</h2>' +
          '<p>Start with your pet or build a setup around an everyday situation.</p>' +
          '<div class="rt-empty__actions"><a class="rt-btn rt-btn--primary" href="/collections">Browse categories</a><a class="rt-btn rt-btn--outline" href="/#scenario-builder">Build a setup</a></div>' +
          '</div>';
        if (foot) foot.hidden = true;
        return;
      }
      if (foot) foot.hidden = false;

      body.innerHTML = cart.items.map(function (item, i) {
        var displayTitle = escapeHtml(Cart.titleOverrides[item.handle] || item.product_title);
        var img = item.image
          ? '<img src="' + item.image.replace(/(\.[a-z]+)(\?|$)/i, '_160x160_crop_center$1$2') + '" alt="' + displayTitle + '" width="72" height="72" loading="lazy">'
          : '';
        var opts = item.options_with_values && item.options_with_values.length
          ? item.options_with_values
            .filter(function (o) { return !isDefaultTitleOption(o); })
            .map(function (o) { return escapeHtml(cartOptionLabel(o.name, o.value)) + ': ' + escapeHtml(o.value); })
            .join(' &middot; ')
          : '';
        var properties = Object.keys(item.properties || {})
          .filter(function (key) { return key.charAt(0) !== '_' && item.properties[key] != null && item.properties[key] !== ''; })
          .map(function (key) { return '<li><strong>' + escapeHtml(key) + ':</strong> ' + escapeHtml(item.properties[key]) + '</li>'; })
          .join('');
        return '' +
          '<div class="rt-line" data-line="' + (i + 1) + '" data-line-key="' + escapeHtml(item.key) + '" data-line-quantity="' + item.quantity + '">' +
            '<a class="rt-line__media" href="' + escapeHtml(item.url) + '" aria-label="View ' + displayTitle + '">' + img + '</a>' +
            '<div>' +
              '<h3 class="rt-line__title"><a href="' + escapeHtml(item.url) + '">' + displayTitle + '</a></h3>' +
              (opts ? '<p class="rt-line__opts">' + opts + '</p>' : '') +
              (properties ? '<ul class="rt-line__properties" aria-label="Product details">' + properties + '</ul>' : '') +
              '<div class="rt-line__controls">' +
                '<div class="rt-qty">' +
                  '<button type="button" data-line-step="-1" aria-label="Decrease quantity of ' + displayTitle + '">&minus;</button>' +
                  '<input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="3" value="' + item.quantity + '" data-line-qty aria-label="Quantity of ' + displayTitle + '">' +
                  '<button type="button" data-line-step="1" aria-label="Increase quantity of ' + displayTitle + '">+</button>' +
                '</div>' +
                '<button type="button" class="rt-line__remove" data-line-remove>Remove</button>' +
              '</div>' +
            '</div>' +
            '<div class="rt-line__total rt-num"><span data-line-total>' + formatMoney(item.final_line_price) + '</span>' +
              '<span class="rt-line__unit" data-line-unit' + (item.quantity === 1 ? ' hidden' : '') + '>' + formatMoney(item.final_price) + ' each</span></div>' +
          '</div>';
      }).join('');

      $$('[data-cart-subtotal]').forEach(function (el) { el.textContent = formatMoney(cart.total_price); });
    }
  };

  /* Delegated cart line controls */
  document.addEventListener('click', function (e) {
    var step = e.target.closest('[data-line-step]');
    var remove = e.target.closest('[data-line-remove]');
    var row = e.target.closest('[data-line]');
    if (!row) return;
    var key = row.getAttribute('data-line-key');

    if (step) {
      var input = $('[data-line-qty]', row);
      var next = Math.max(0, (parseInt(input.value, 10) || 0) + parseInt(step.getAttribute('data-line-step'), 10));
      Cart.change(key, next, row);
    } else if (remove) {
      Cart.change(key, 0, row);
    }
  });

  document.addEventListener('beforeinput', function (e) {
    var input = e.target.closest && e.target.closest('[data-line-qty]');
    if (!input || !e.inputType || e.inputType.indexOf('insert') !== 0 || e.data == null) return;
    if (/\D/.test(e.data)) e.preventDefault();
  });

  document.addEventListener('input', function (e) {
    var input = e.target.closest && e.target.closest('[data-line-qty]');
    if (!input) return;
    var digits = String(input.value || '').replace(/\D/g, '').slice(0, 3);
    if (input.value !== digits) input.value = digits;
  });

  document.addEventListener('change', function (e) {
    var input = e.target.closest('.rt-cartpage [data-line-qty]');
    if (!input) return;
    var row = input.closest('[data-line]');
    var key = row.getAttribute('data-line-key');
    var raw = String(input.value || '').trim();
    if (!/^\d+$/.test(raw)) {
      var previousQuantity = row.getAttribute('data-line-quantity') || '1';
      input.value = previousQuantity;
      // Some autofill/input-method implementations finish their value write
      // after the change event. Confirm the rollback on the next frame too.
      window.requestAnimationFrame(function () {
        if (!/^\d+$/.test(String(input.value || '').trim())) input.value = previousQuantity;
      });
      var invalidStatus = $('[data-cart-page-status]');
      if (invalidStatus) invalidStatus.textContent = 'Enter a whole-number quantity, or use Remove to delete the item.';
      announce('Enter a whole-number quantity. The previous quantity was restored.');
      return;
    }
    var quantity = Math.min(999, Math.max(0, parseInt(raw, 10)));
    Cart.change(key, quantity, row);
  });

  /* --- Supplier description imagery ------------------------------------- */

  function replaceSupplierLead(lead, structured) {
    var leadImages = $$('img', lead);
    if (!leadImages.length) {
      lead.replaceWith(structured);
      return;
    }
    var replacement = document.createDocumentFragment();
    replacement.appendChild(structured);
    leadImages.forEach(function (image) { replacement.appendChild(image); });
    lead.replaceWith(replacement);
  }

  function initSupplierImages() {
    $$('[data-supplier-copy]').forEach(function (copy) {
      var lead = $('p', copy);
      if (lead && lead.textContent.trim().length > 100) {
        var raw = cleanSupplierText(lead.textContent)
          .replace(/^(?:description|product information|product details)\s*:?\s*/i, '')
          .replace(/\s+Feature\s+(?=\d+[.,])/gi, ' Features: ');

        var bulletPieces = raw.split(/\s*[•●▪]\s*/)
          .map(function (piece) { return piece.trim(); })
          .filter(Boolean);
        if (bulletPieces.length >= 2) {
          var bulletStructured = document.createElement('div');
          bulletStructured.className = 'rt-supplier-structured';
          var bulletHeading = document.createElement('h3');
          bulletHeading.textContent = 'Product highlights';
          bulletStructured.appendChild(bulletHeading);
          var bulletList = document.createElement('ul');
          bulletList.className = 'rt-supplier-highlights';

          bulletPieces.forEach(function (piece) {
            var item = document.createElement('li');
            var separator = piece.search(/\s*[:：]\s*/);
            var possibleLabel = separator >= 0 ? piece.slice(0, separator).trim() : '';
            var detail = separator >= 0 ? piece.slice(separator).replace(/^\s*[:：]\s*/, '').trim() : piece;
            if (possibleLabel && possibleLabel.length <= 64 && detail) {
              var label = document.createElement('strong');
              label.textContent = possibleLabel.replace(/\s+/g, ' ') + ':';
              item.append(label, document.createTextNode(' ' + detail));
            } else {
              item.textContent = piece;
            }
            bulletList.appendChild(item);
          });

          bulletStructured.appendChild(bulletList);
          replaceSupplierLead(lead, bulletStructured);
          lead = null;
        }

        if (lead) {
          var labelPattern = /(?:^|\s)(Overview|Description|Product name|Product category|Material|Main material|Color|Scope of application|Product size|Size|Specifications?(?:\s*\(length\s*\*\s*width\))?|Features?|Function|Packing list|Package contents?|Weight|Net weight|Style|Applicable object|Applicable gender|Charging time)\s*[:：]\s*/gi;
          var labels = [];
          var match;
          while ((match = labelPattern.exec(raw)) !== null) {
            labels.push({ label: match[1], start: match.index, valueStart: labelPattern.lastIndex });
          }

          if (labels.length >= 2) {
            var facts = [];
            var narratives = [];
            labels.forEach(function (item, index) {
              var value = raw.slice(item.valueStart, labels[index + 1] ? labels[index + 1].start : raw.length).trim();
              if (!value || /^undefined$/i.test(value)) return;
              if (/^(overview|description|features?|function)$/i.test(item.label)) narratives.push(value);
              else if (!/^product name$/i.test(item.label)) facts.push({ label: item.label, value: value });
            });

            var structured = document.createElement('div');
            structured.className = 'rt-supplier-structured';
            narratives.forEach(function (narrative) {
              var pieces = narrative.split(/\s+(?=(?:Feature\s*)?\d+[.,]\s*)/i)
                .map(function (piece) { return piece.replace(/^(?:Feature\s*)?\d+[.,]\s*/i, '').trim(); })
                .filter(Boolean);
              if (!pieces.length) return;
              var heading = document.createElement('h3');
              heading.textContent = 'Product highlights';
              structured.appendChild(heading);
              if (pieces.length === 1) {
                var paragraph = document.createElement('p');
                paragraph.textContent = pieces[0];
                structured.appendChild(paragraph);
              } else {
                var list = document.createElement('ul');
                pieces.forEach(function (piece) {
                  var item = document.createElement('li');
                  item.textContent = piece;
                  list.appendChild(item);
                });
                structured.appendChild(list);
              }
            });

            if (facts.length) {
              var factHeading = document.createElement('h3');
              factHeading.textContent = 'Supplier specifications';
              structured.appendChild(factHeading);
              var factList = document.createElement('dl');
              factList.className = 'rt-supplier-facts';
              facts.forEach(function (fact) {
                var term = document.createElement('dt');
                var detail = document.createElement('dd');
                term.textContent = fact.label.replace(/\b\w/g, function (letter) { return letter.toUpperCase(); });
                detail.textContent = fact.value;
                factList.append(term, detail);
              });
              structured.appendChild(factList);
            }

            if (structured.childElementCount) {
              replaceSupplierLead(lead, structured);
            }
          }
        }
      }

      var knownFacts = {};
      $$('.rt-supplier-facts dt', copy).forEach(function (term) {
        var detail = term.nextElementSibling;
        if (!detail || detail.tagName !== 'DD') return;
        knownFacts[cleanSupplierText(term.textContent).toLowerCase()] = cleanSupplierValue(detail.textContent, term.textContent).toLowerCase();
      });

      $$('li', copy).forEach(function (item) {
        var labelNode = $('strong, b', item);
        if (!labelNode) return;
        var label = cleanSupplierText(labelNode.textContent).replace(/:\s*$/, '');
        if (/^(?:estimated delivery|delivery time|shipping time)$/i.test(label)) {
          item.remove();
          return;
        }
        var value = cleanSupplierValue(item.textContent.slice(labelNode.textContent.length), label);
        if (!value) {
          item.remove();
          return;
        }
        if (knownFacts[label.toLowerCase()] === value.toLowerCase()) {
          item.remove();
          return;
        }
        labelNode.textContent = label + ':';
        item.replaceChildren(labelNode, document.createTextNode(' ' + value));
      });

      var textWalker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
      var textNodes = [];
      while (textWalker.nextNode()) textNodes.push(textWalker.currentNode);
      textNodes.forEach(function (node) {
        node.nodeValue = node.nodeValue.replace(/\bProduct\s+Images?\s*:\s*/gi, '');
      });

      $$('p', copy).forEach(function (paragraph) {
        var label = paragraph.textContent.replace(/\s+/g, ' ').trim();
        if (!paragraph.querySelector('img') && /^Product Images?:?$/i.test(label)) {
          paragraph.remove();
        }
      });
      $$('b, strong', copy).forEach(function (emphasis) {
        var label = emphasis.textContent.replace(/\s+/g, ' ').trim();
        if (/^Product Images?:?$/i.test(label)) emphasis.remove();
      });

      var images = $$('img', copy);
      if (!images.length) return;

      var productName = $('main h1') ? $('main h1').textContent.trim() : 'Product';
      images.forEach(function (img, index) {
        img.removeAttribute('style');
        img.removeAttribute('width');
        img.removeAttribute('height');
        img.removeAttribute('max-width');
        img.removeAttribute('contenteditable');
        img.loading = 'lazy';
        img.decoding = 'async';
        img.classList.add('rt-supplier-copy__image');
        if (!img.alt || /^undefined$/i.test(img.alt)) {
          img.alt = productName + ' supplier image ' + (index + 1);
        }
        if (index >= 3) img.hidden = true;
      });

      if (images.length <= 3) return;

      var hiddenCount = images.length - 3;
      var toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'rt-supplier-copy__toggle';
      toggle.setAttribute('aria-expanded', 'false');
      toggle.textContent = 'Show ' + hiddenCount + ' more supplier image' + (hiddenCount === 1 ? '' : 's');
      toggle.addEventListener('click', function () {
        var expanded = toggle.getAttribute('aria-expanded') === 'true';
        images.slice(3).forEach(function (img) { img.hidden = !expanded ? false : true; });
        toggle.setAttribute('aria-expanded', String(!expanded));
        toggle.textContent = expanded
          ? 'Show ' + hiddenCount + ' more supplier image' + (hiddenCount === 1 ? '' : 's')
          : 'Show fewer supplier images';
      });
      copy.appendChild(toggle);
    });
  }

  /* Delegated add-to-cart on any product form */
  document.addEventListener('submit', function (e) {
    if (e.defaultPrevented) return;
    var form = e.target.closest('form[action$="/cart/add"]');
    if (!form || form.hasAttribute('data-no-ajax')) return;
    if (form.id === 'ProductForm' && form.querySelector('[data-native-variant]') && form.dataset.variantReady !== 'true') return;
    e.preventDefault();
    if (!form.reportValidity()) return;
    var slot = $('[data-atc-error]', form);
    if (slot) slot.hidden = true;
    var titleField = $('[data-display-title]', form);
    var origin = form.closest('#RtQuickView') ? {
      quickViewSession: QuickView.session,
      returnFocus: QuickView.trigger
    } : null;
    Cart.add(new FormData(form), $('[type="submit"]', form), titleField ? titleField.value : '', origin);
  });

  /* --- Quantity steppers (outside cart lines) ---------------------------- */

  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-qty-step]');
    if (!btn) return;
    var wrap = btn.closest('.rt-qty');
    var input = $('input', wrap);
    var min = parseInt(input.getAttribute('min'), 10) || 1;
    var max = parseInt(input.getAttribute('max'), 10) || 9999;
    var increment = parseInt(input.getAttribute('step'), 10) || 1;
    var next = (parseInt(input.value, 10) || min) + parseInt(btn.getAttribute('data-qty-step'), 10) * increment;
    input.value = Math.min(max, Math.max(min, next));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });

  /* --- Accordions -------------------------------------------------------- */

  document.addEventListener('click', function (e) {
    var btn = e.target.closest('.rt-acc__btn');
    if (!btn) return;
    var open = btn.getAttribute('aria-expanded') === 'true';
    var panel = document.getElementById(btn.getAttribute('aria-controls'));
    btn.setAttribute('aria-expanded', String(!open));
    if (panel) panel.setAttribute('data-open', String(!open));
  });

  /* --- Quick view -------------------------------------------------------- */

  var QuickView = {
    overlay: null,
    controller: null,
    session: 0,
    trigger: null,
    init: function () {
      var el = document.getElementById('RtQuickView');
      if (!el) return;
      QuickView.overlay = Overlay(el);
      el.addEventListener('petpulse:overlay-close', function () {
        if (QuickView.controller) QuickView.controller.abort();
        QuickView.controller = null;
        el.removeAttribute('aria-busy');
      });

      document.addEventListener('click', function (e) {
        var trigger = e.target.closest('[data-quickview]');
        if (!trigger) return;
        e.preventDefault();
        QuickView.load(
          trigger.getAttribute('data-quickview'),
          trigger.getAttribute('data-quickview-title'),
          trigger
        );
      });
    },

    load: function (handle, preferredTitle, trigger) {
      var el = document.getElementById('RtQuickView');
      var body = $('[data-quickview-body]', el);
      QuickView.session += 1;
      if (trigger) QuickView.trigger = trigger;
      // Retry replaces the body, so first move focus to a control that survives.
      if (QuickView.overlay.isOpen() && body.contains(document.activeElement)) {
        var closeControl = $('[data-autofocus]', el);
        if (closeControl) closeControl.focus({ preventScroll: true });
      }
      if (QuickView.controller) QuickView.controller.abort();
      var controller = new AbortController();
      QuickView.controller = controller;
      var timedOut = false;
      var timeout = window.setTimeout(function () {
        timedOut = true;
        controller.abort();
      }, 15000);
      var isCurrent = function () {
        return QuickView.controller === controller && QuickView.overlay.isOpen();
      };
      var storeRoot = window.Shopify && window.Shopify.routes ? window.Shopify.routes.root : '/';
      var productPath = storeRoot + 'products/' + encodeURIComponent(handle);
      body.innerHTML = '<div class="rt-qv__state" role="status">Loading product&hellip;</div>';
      el.setAttribute('aria-busy', 'true');
      el.setAttribute('aria-label', 'Product quick view');
      QuickView.overlay.open(QuickView.trigger);

      return fetch(productPath + '.js', { headers: { 'Accept': 'application/json' }, signal: controller.signal })
        .then(function (res) {
          if (!res.ok) throw new Error('Product returned ' + res.status);
          return res.json();
        })
        .then(function (p) {
          if (!isCurrent() || controller.signal.aborted) return;
          if (!Array.isArray(p.variants) || !p.variants.length) throw new Error('Product options unavailable');
          var availableVariants = p.variants.filter(function (x) { return x.available; });
          var isAvailable = availableVariants.length > 0;
          var v = availableVariants[0] || p.variants[0];
          var defaultImage = p.featured_image || '';
          var img = v.featured_image && v.featured_image.src ? v.featured_image.src : defaultImage;
          var onSale = v.compare_at_price > v.price;
          var displayTitle = preferredTitle || p.title;
          var safeDisplayTitle = escapeHtml(displayTitle);
          var descriptionDoc = new DOMParser().parseFromString(p.description || '', 'text/html');
          var description = cleanSupplierText(descriptionDoc.body.textContent || '')
            .replace(/^\s*Name:\s*.*?(?=Material:|Specification:|$)/i, '')
            .trim();
          var specificationFields = description.match(/(?:^|\s)[A-Z][A-Za-z0-9 ()/.,-]{2,30}:\s/g) || [];
          var isSpecDump = /^\s*(?:product information|specification)\s*:/i.test(description)
            || /\b(?:packing list|product image)\s*:/i.test(description)
            || specificationFields.length >= 3;
          var descriptionPreview = !isSpecDump && description
            ? (description.length > 240 ? description.slice(0, 237).trimEnd() + '…' : description)
            : 'Choose an available option here, or open the full product page to review measurements, materials, and supplier details.';
          var productTags = Array.isArray(p.tags) ? p.tags : [];
          var situationCount = productTags.filter(function (tag) { return /^need-/i.test(tag); }).length;
          var optionNames = (p.options || []).map(function (option) {
            return cartOptionLabel(option.name, option.values && option.values[0]);
          }).filter(function (name) { return name !== 'Option'; });
          var optionLabel = optionNames.length ? 'Choose ' + optionNames.join(' / ') : 'Choose an option';

          body.innerHTML = '' +
            '<div class="rt-qv__grid">' +
              '<div class="rt-qv__media">' + (img ? '<img src="' + escapeHtml(img) + '" alt="' + safeDisplayTitle + '" data-qv-image>' : '') + '</div>' +
              '<div class="rt-qv__info">' +
                '<div class="rt-qv__title-row">' +
                  '<h2 class="rt-h3">' + safeDisplayTitle + '</h2>' +
                  '<button type="button" class="rt-qv__wish" data-wishlist-toggle="' + escapeHtml(p.handle) + '" aria-pressed="false" aria-label="Save ' + safeDisplayTitle + ' to saved items">' +
                    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 20.2s-7.4-4.6-7.4-9.6A4.2 4.2 0 0 1 12 7.6a4.2 4.2 0 0 1 7.4 3c0 5-7.4 9.6-7.4 9.6z"/></svg>' +
                  '</button>' +
                '</div>' +
                (situationCount ? '<p class="rt-qv__match">' + situationCount + ' situation ' + (situationCount === 1 ? 'match' : 'matches') + '</p>' : '') +
                '<div class="rt-price">' +
                  '<span class="rt-price__now' + (onSale ? ' rt-price__now--sale' : '') + '" data-qv-price>' + formatMoney(v.price) + '</span>' +
                  '<s class="rt-price__was" data-qv-compare' + (onSale ? '' : ' hidden') + '>' + (onSale ? formatMoney(v.compare_at_price) : '') + '</s>' +
                '</div>' +
                '<p class="rt-qv__description' + (isSpecDump ? ' rt-qv__description--handoff' : '') + '">' + escapeHtml(descriptionPreview) + '</p>' +
                (isAvailable && p.variants.length > 1
                  ? '<label class="rt-opt__name" for="RtQvVariant">' + escapeHtml(optionLabel) + '</label>' +
                    '<select class="rt-select" id="RtQvVariant">' +
                      p.variants.map(function (x) {
                        return '<option value="' + x.id + '"' + (x.available ? '' : ' disabled') + (x.id === v.id ? ' selected' : '') + '>' + escapeHtml(x.title) + (x.available ? '' : ' — unavailable') + '</option>';
                      }).join('') +
                    '</select>'
                  : '') +
                (isAvailable ? '<p class="rt-stock rt-stock--in" data-qv-stock>Available to order</p>' : '') +
                (isAvailable
                  ? '<form action="' + storeRoot + 'cart/add" method="post">' +
                      '<input type="hidden" name="id" value="' + escapeHtml(String(v.id)) + '" data-qv-id>' +
                      '<input type="hidden" value="' + safeDisplayTitle + '" data-display-title>' +
                      '<button type="submit" class="rt-btn rt-btn--primary rt-btn--block rt-btn--lg">Add to cart</button>' +
                      '<p class="rt-news__err" data-atc-error hidden></p>' +
                    '</form>'
                  : '<p class="rt-stock rt-stock--out">Not available to order</p>') +
                '<a class="rt-textlink" data-qv-details href="' + productPath + '?variant=' + encodeURIComponent(v.id) + '">View full product details</a>' +
              '</div>' +
            '</div>';

          var initialIdInput = $('[data-qv-id]', body);
          var displayTitleInput = $('[data-display-title]', body);
          if (initialIdInput) initialIdInput.value = String(v.id);
          if (displayTitleInput) displayTitleInput.value = displayTitle;
          el.setAttribute('aria-label', displayTitle + ' — quick view');
          if (window.PetPulseWishlist) window.PetPulseWishlist.sync();

          var select = $('#RtQvVariant', body);
          if (select) {
            select.addEventListener('change', function () {
              var selectedVariant = p.variants.find(function (variant) { return String(variant.id) === select.value; });
              if (!selectedVariant) return;
              var idInput = $('[data-qv-id]', body);
              var price = $('[data-qv-price]', body);
              var compare = $('[data-qv-compare]', body);
              var image = $('[data-qv-image]', body);
              var details = $('[data-qv-details]', body);
              var selectedOnSale = selectedVariant.compare_at_price > selectedVariant.price;
              if (idInput) idInput.value = selectedVariant.id;
              if (price) {
                price.textContent = formatMoney(selectedVariant.price);
                price.classList.toggle('rt-price__now--sale', selectedOnSale);
              }
              if (compare) {
                compare.hidden = !selectedOnSale;
                compare.textContent = selectedOnSale ? formatMoney(selectedVariant.compare_at_price) : '';
              }
              if (image) image.src = selectedVariant.featured_image && selectedVariant.featured_image.src
                ? selectedVariant.featured_image.src : defaultImage;
              if (details) details.href = productPath + '?variant=' + encodeURIComponent(selectedVariant.id);
            });
          }
        })
        .catch(function (error) {
          if (!isCurrent() || (error.name === 'AbortError' && !timedOut)) return;
          body.innerHTML = '<div class="rt-qv__state rt-qv__state--error">' +
            '<p role="status">We could not load this product right now.</p>' +
            '<button type="button" class="rt-btn rt-btn--primary" data-qv-retry>Try again</button>' +
            '<a class="rt-btn rt-btn--outline" href="' + productPath + '">Open the product page</a></div>';
          $('[data-qv-retry]', body).addEventListener('click', function () {
            QuickView.load(handle, preferredTitle);
          }, { once: true });
        })
        .finally(function () {
          window.clearTimeout(timeout);
          if (QuickView.controller === controller) {
            QuickView.controller = null;
            el.removeAttribute('aria-busy');
          }
        });
    }
  };

  /* --- Carousels --------------------------------------------------------- */

  function initCarousels() {
    $$('[data-carousel]').forEach(function (wrap) {
      var track = $('[data-carousel-track]', wrap);
      if (!track) return;
      $$('[data-carousel-step]', wrap).forEach(function (btn) {
        btn.addEventListener('click', function () {
          var dir = parseInt(btn.getAttribute('data-carousel-step'), 10);
          var card = track.firstElementChild;
          var amount = card ? card.getBoundingClientRect().width + 16 : track.clientWidth * 0.8;
          track.scrollBy({ left: amount * dir, behavior: 'smooth' });
        });
      });
    });
  }

  /* --- Header shadow on scroll ------------------------------------------- */

  function initHeader() {
    var header = $('.rt-header');
    if (!header) return;

    var apply = function () { header.classList.toggle('is-stuck', window.scrollY > 4); };
    apply();
    window.addEventListener('scroll', apply, { passive: true });

    // Everything else that sticks (collection toolbar, facet rail, PDP gallery,
    // cart summary) has to clear the header, so publish its real height rather
    // than guessing at a magic rem value that breaks when the nav wraps.
    var measure = function () {
      // On mobile the header is released from the top, so nothing below it
      // needs to reserve space.
      var sticky = getComputedStyle(header).position === 'sticky';
      root.style.setProperty('--rt-header-h', sticky ? header.getBoundingClientRect().height + 'px' : '0px');
    };
    measure();
    if ('ResizeObserver' in window) {
      new ResizeObserver(measure).observe(header);
    } else {
      window.addEventListener('resize', measure);
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);

    $$('[data-nav-catalogue]', header).forEach(function (catalogue) {
      var rail = $('[data-nav-scroll-area]', catalogue);
      var previous = $('[data-nav-scroll="-1"]', catalogue);
      var next = $('[data-nav-scroll="1"]', catalogue);
      if (!rail || !previous || !next) return;

      var updateControls = function () {
        var overflow = rail.scrollWidth > rail.clientWidth + 2;
        previous.hidden = !overflow;
        next.hidden = !overflow;
        if (!overflow) return;
        previous.disabled = rail.scrollLeft <= 2;
        next.disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 2;
      };

      var scrollRail = function (direction) {
        rail.scrollBy({
          left: Math.max(240, rail.clientWidth * 0.72) * direction,
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
        });
      };

      previous.addEventListener('click', function () { scrollRail(-1); });
      next.addEventListener('click', function () { scrollRail(1); });
      rail.addEventListener('scroll', updateControls, { passive: true });
      rail.addEventListener('keydown', function (event) {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        scrollRail(event.key === 'ArrowRight' ? 1 : -1);
      });

      updateControls();
      if ('ResizeObserver' in window) new ResizeObserver(updateControls).observe(rail);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(updateControls);
    });
  }

  /* --- Boot -------------------------------------------------------------- */

  function initProductReturn() {
    var link = $('[data-product-return]');
    if (!link || !document.referrer) return;
    var source;
    try {
      source = new URL(document.referrer);
    } catch (_) {
      return;
    }
    if (source.origin !== window.location.origin) return;
    var fromSearch = /\/search\/?$/.test(source.pathname);
    var fromCollection = /\/collections\/[^/]+\/?$/.test(source.pathname);
    if (!fromSearch && !fromCollection) return;
    link.href = source.pathname + source.search;
    $('[data-product-return-label]', link).textContent = fromSearch ? 'Back to search results' : 'Back to category';
    link.hidden = false;
  }

  function boot() {
    Cart.init();
    QuickView.init();
    initSupplierImages();
    initCarousels();
    initHeader();
    initProductReturn();
  }

  // Shared cart surface so other client components (the saved-items drawer)
  // can add to cart with the same confirmation, error, and drawer behavior.
  window.PetPulseCart = Cart;
  window.PetPulseUI = {
    createOverlay: Overlay,
    formatMoney: formatMoney,
    replaceReturnFocus: function (region, replacement) {
      overlayStack.forEach(function (overlay) { overlay.replaceReturnFocus(region, replacement); });
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
