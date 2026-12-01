(() => {
  const initialized = new WeakSet();

  const postVote = async (endpoint, payload) => {
    if (!endpoint) return;
    try {
      await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        keepalive: true
      });
    } catch (_) {
      // On-device personalization remains available if aggregation is offline.
    }
  };

  const init = root => {
    if (initialized.has(root) || !window.PetPulseScenarioMatcher) return;
    initialized.add(root);

    const productNode = root.querySelector('[data-fit-product]');
    const list = root.querySelector('[data-fit-list]');
    const loading = root.querySelector('[data-fit-loading]');
    const status = root.querySelector('[data-fit-status]');
    const panelHead = root.querySelector('[data-fit-panel-head]');
    const count = root.querySelector('[data-fit-count]');
    const total = root.querySelector('[data-fit-total]');
    const clear = root.querySelector('[data-fit-clear]');
    const addArea = root.querySelector('[data-fit-add]');
    const select = root.querySelector('[data-fit-select]');
    const addButton = root.querySelector('[data-fit-add-button]');
    const endpoint = root.dataset.feedbackEndpoint || '';
    const limit = Number.parseInt(root.dataset.limit, 10) || 6;
    let product;

    try {
      product = JSON.parse(productNode.textContent);
    } catch (_) {
      loading.textContent = 'Situation voting is unavailable for this product right now.';
      return;
    }

    const verified = window.PetPulseScenarioMatcher.suggestSituations(product, limit);
    const prompts = verified.length ? [] : window.PetPulseScenarioMatcher.reviewCandidates(product, Math.min(3, limit));
    const suggestions = verified.length ? verified : prompts;
    const promptCopy = 'No situation fit is verified yet. These are questions to review, not product recommendations. Choose Fits only if this product genuinely helps.';
    const eligible = window.PetPulseScenarioMatcher.voteableSituations(product);
    const shown = [...suggestions];
    loading.hidden = true;

    if (prompts.length) {
      loading.hidden = false;
      loading.textContent = promptCopy;
    } else if (!suggestions.length) {
      loading.hidden = false;
      loading.textContent = 'No clear situation match found for this product. If you know where it helps, choose a situation below and vote.';
    }

    const updateProgress = () => {
      const reviewed = shown.filter(situation => (
        window.PetPulseScenarioMatcher.voteFor(product.handle, situation.id) !== 0
      )).length;
      count.textContent = String(reviewed);
      total.textContent = String(shown.length);
      const noun = root.querySelector('[data-fit-noun]');
      if (noun) noun.textContent = shown.length === 1 ? 'situation' : 'situations';
      clear.hidden = reviewed === 0;
      panelHead.hidden = shown.length === 0;
    };

    const updateButtons = (row, vote) => {
      row.dataset.vote = String(vote);
      const group = row.querySelector('[data-fit-group]');
      group.textContent = vote === 1
        ? `${row.dataset.group} · your fit vote`
        : vote === -1
          ? `${row.dataset.group} · your no-fit vote`
          : row.dataset.unverified === 'true'
            ? `${row.dataset.group} · question to review`
            : row.dataset.group;
      row.querySelectorAll('[data-fit-vote]').forEach(button => {
        const selected = Number(button.dataset.fitVote) === vote;
        button.classList.toggle('is-selected', selected);
        button.setAttribute('aria-pressed', String(selected));
      });
    };

    const appendSituation = situation => {
      const row = document.createElement('article');
      row.className = 'rt-fit-vote__row';
      row.dataset.scenarioId = situation.id;
      row.dataset.group = situation.group;
      row.dataset.unverified = String(Boolean(situation.unverified));

      const copy = document.createElement('div');
      copy.className = 'rt-fit-vote__copy';

      const group = document.createElement('span');
      group.className = 'rt-fit-vote__group';
      group.dataset.fitGroup = '';

      const title = document.createElement('h3');
      title.className = 'rt-fit-vote__title';
      title.textContent = situation.title;

      const controls = document.createElement('div');
      controls.className = 'rt-fit-vote__controls';
      controls.setAttribute('role', 'group');
      controls.setAttribute('aria-label', `Does this product fit: ${situation.title}?`);

      [['1', 'Fits'], ['-1', 'Doesn\u2019t fit']].forEach(([value, label]) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `rt-fit-vote__button rt-fit-vote__button--${value === '1' ? 'yes' : 'no'}`;
        button.dataset.fitVote = value;
        button.setAttribute('aria-pressed', 'false');
        button.textContent = label;
        controls.append(button);
      });

      copy.append(group, title);
      row.append(copy, controls);
      updateButtons(row, situation.vote);
      list.append(row);
    };

    suggestions.forEach(appendSituation);

    const refreshChoices = () => {
      select.replaceChildren(new Option('Choose a situation', ''));
      const groups = new Map();
      eligible.filter(item => !shown.some(existing => existing.id === item.id)).forEach(item => {
        if (!groups.has(item.group)) {
          const group = document.createElement('optgroup');
          group.label = item.group;
          groups.set(item.group, group);
          select.append(group);
        }
        groups.get(item.group).append(new Option(item.title, item.id));
      });
      addArea.hidden = eligible.length === shown.length;
      addButton.disabled = true;
    };
    refreshChoices();

    select.addEventListener('change', () => {
      addButton.disabled = !select.value;
    });

    addButton.addEventListener('click', () => {
      const situation = eligible.find(item => item.id === select.value);
      if (!situation || shown.some(item => item.id === situation.id)) return;
      const added = { ...situation, vote: 0, unverified: true };
      shown.push(added);
      appendSituation(added);
      list.hidden = false;
      loading.hidden = true;
      refreshChoices();
      updateProgress();
      status.textContent = `Added “${situation.title}.” Choose Fits or Doesn’t fit to save your answer.`;
      list.lastElementChild?.querySelector('[data-fit-vote]')?.focus();
    });

    list.hidden = false;
    updateProgress();

    list.addEventListener('click', event => {
      const button = event.target.closest('[data-fit-vote]');
      if (!button) return;
      const row = button.closest('[data-scenario-id]');
      const scenarioId = row.dataset.scenarioId;
      const requestedVote = Number(button.dataset.fitVote);
      const currentVote = window.PetPulseScenarioMatcher.voteFor(product.handle, scenarioId);
      const nextVote = currentVote === requestedVote ? 0 : requestedVote;
      const saved = window.PetPulseScenarioMatcher.saveVote(product.handle, scenarioId, nextVote);

      if (!saved) {
        status.textContent = 'This browser could not save the vote. Check privacy settings and try again.';
        return;
      }

      updateButtons(row, nextVote);
      updateProgress();
      const scenario = window.PetPulseScenarioMatcher.scenarios[scenarioId];
      status.textContent = nextVote === 1
        ? `Saved. This product will rank higher for “${scenario.title}.”`
        : nextVote === -1
          ? `Saved. This product will no longer be recommended for “${scenario.title}.”`
          : `Vote removed for “${scenario.title}.”`;

      postVote(endpoint, {
        productId: product.id,
        productHandle: product.handle,
        scenarioId,
        vote: nextVote,
        source: 'product-page'
      });
    });

    clear.addEventListener('click', () => {
      const voted = eligible.filter(situation => (
        window.PetPulseScenarioMatcher.voteFor(product.handle, situation.id) !== 0
      ));
      let failed = false;
      voted.forEach(situation => {
        if (!window.PetPulseScenarioMatcher.saveVote(product.handle, situation.id, 0)) {
          failed = true;
          return;
        }
        const row = list.querySelector(`[data-scenario-id="${situation.id}"]`);
        if (row) updateButtons(row, 0);
        postVote(endpoint, {
          productId: product.id,
          productHandle: product.handle,
          scenarioId: situation.id,
          vote: 0,
          source: 'product-page'
        });
      });
      if (!failed && !window.PetPulseScenarioMatcher.suggestSituations(product, limit).length) {
        loading.hidden = false;
        loading.textContent = promptCopy;
        window.PetPulseScenarioMatcher.reviewCandidates(product, Math.min(3, limit)).forEach(situation => {
          const existing = shown.find(item => item.id === situation.id);
          if (existing) {
            const row = list.querySelector(`[data-scenario-id="${situation.id}"]`);
            if (row) {
              row.dataset.unverified = 'true';
              updateButtons(row, 0);
            }
          } else {
            shown.push(situation);
            appendSituation(situation);
          }
        });
        refreshChoices();
      }
      updateProgress();
      status.textContent = failed
        ? 'Some votes could not be cleared in this browser. Check privacy settings and try again.'
        : 'Your votes for this product were cleared.';
    });
  };

  const initAll = scope => scope.querySelectorAll('[data-product-situation-voting]').forEach(init);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => initAll(document));
  } else {
    initAll(document);
  }
  document.addEventListener('petpulse:matcher-ready', () => initAll(document));
  document.addEventListener('shopify:section:load', event => initAll(event.target));
})();
