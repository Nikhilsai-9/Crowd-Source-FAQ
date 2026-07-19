(function() {
  // Prevent duplicate initialization
  if (window.CrowdFAQWidgetInitialized) return;
  window.CrowdFAQWidgetInitialized = true;

  // Configuration
  const API_BASE = 'http://localhost:5000';
  const siteId = document.currentScript ? document.currentScript.getAttribute('data-site-id') : 'default';
  // Expose widget metadata so host pages can read it (e.g. for analytics).
  window.CrowdFAQWidget = Object.freeze({ siteId, apiBase: API_BASE });

  // All API calls made by the widget forward the configured siteId so the
  // backend can attribute questions to the embedding site.
  const WIDGET_HEADERS = {
    'Content-Type': 'application/json',
    'X-CrowdFAQ-Site-Id': siteId,
  };

  const WIDGET_UNSYNCED_KEY = "crowdfaq_widget_unsynced_questions";

  function widgetReadUnsynced() {
    try {
      return JSON.parse(localStorage.getItem(WIDGET_UNSYNCED_KEY) || "[]");
    } catch {
      return [];
    }
  }

  function widgetWriteUnsynced(items) {
    try {
      localStorage.setItem(WIDGET_UNSYNCED_KEY, JSON.stringify(items));
    } catch {
      // Ignore quota / private mode failures.
    }
  }

  function widgetMergeItems(newItems, existing) {
    const map = new Map();
    [...existing, ...newItems].forEach((item) => {
      if (item && item.id && !map.has(item.id)) map.set(item.id, item);
    });
    return Array.from(map.values());
  }

  // Inject minimal styles so the widget works even when the host page
  // does not import our stylesheet.
  const style = document.createElement('style');
  style.textContent = `
    .cf-launcher { position: fixed; bottom: 24px; right: 24px; width: 60px; height: 60px; border-radius: 50%; background: #4f46e5; color: white; border: none; cursor: pointer; box-shadow: 0 4px 12px rgba(0,0,0,0.2); z-index: 99998; font-size: 24px; display: flex; align-items: center; justify-content: center; transition: transform 0.2s ease; }
    .cf-launcher:hover { transform: scale(1.05); }
    .cf-panel { position: fixed; bottom: 100px; right: 24px; width: 360px; max-width: calc(100vw - 32px); height: 520px; max-height: calc(100vh - 140px); background: #fff; border-radius: 12px; box-shadow: 0 12px 32px rgba(0,0,0,0.18); display: none; flex-direction: column; overflow: hidden; z-index: 99999; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    .cf-panel.open { display: flex; }
    .cf-header { padding: 14px 16px; background: #4f46e5; color: white; font-weight: 600; display: flex; justify-content: space-between; align-items: center; }
    .cf-close { background: transparent; border: none; color: white; font-size: 18px; cursor: pointer; }
    .cf-body { flex: 1; overflow-y: auto; padding: 12px 16px; background: #f9fafb; }
    .cf-item { background: white; border-radius: 8px; padding: 10px 12px; margin-bottom: 8px; border: 1px solid #e5e7eb; cursor: pointer; transition: background 0.15s ease; }
    .cf-item:hover { background: #f3f4f6; }
    .cf-item h4 { margin: 0 0 4px; font-size: 14px; color: #111827; }
    .cf-item p { margin: 0; font-size: 12px; color: #6b7280; }
    .cf-item.pending { border-left: 3px solid #f59e0b; }
    .cf-empty { text-align: center; color: #6b7280; padding: 24px 12px; font-size: 13px; }
    .cf-footer { padding: 10px 16px; background: white; border-top: 1px solid #e5e7eb; display: flex; gap: 8px; }
    .cf-footer input { flex: 1; padding: 8px 10px; border: 1px solid #d1d5db; border-radius: 6px; font-size: 13px; }
    .cf-footer button { padding: 8px 12px; background: #4f46e5; color: white; border: none; border-radius: 6px; font-size: 13px; cursor: pointer; }
    .cf-footer button:disabled { background: #9ca3af; cursor: not-allowed; }
    .cf-toast { position: absolute; bottom: 16px; left: 16px; right: 16px; padding: 8px 12px; border-radius: 6px; font-size: 12px; text-align: center; opacity: 0; transition: opacity 0.25s ease; pointer-events: none; }
    .cf-toast.show { opacity: 1; }
    .cf-toast.success { background: #d1fae5; color: #065f46; }
    .cf-toast.error { background: #fee2e2; color: #991b1b; }
    .cf-toast.info { background: #dbeafe; color: #1e40af; }
  `;
  document.head.appendChild(style);

  // Build DOM elements
  const launcher = document.createElement('button');
  launcher.className = 'cf-launcher';
  launcher.setAttribute('aria-label', 'Open FAQ widget');
  launcher.innerHTML = '?';

  const panel = document.createElement('div');
  panel.className = 'cf-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'FAQ widget');
  panel.innerHTML = `
    <div class="cf-header">
      <span>Frequently Asked Questions</span>
      <button class="cf-close" aria-label="Close">×</button>
    </div>
    <div class="cf-body"><div class="cf-empty">Loading FAQs…</div></div>
    <form class="cf-footer">
      <input type="text" placeholder="Ask a question…" aria-label="Your question" maxlength="280" required />
      <button type="submit">Ask</button>
    </form>
  `;

  document.body.appendChild(launcher);
  document.body.appendChild(panel);

  const closeBtn = panel.querySelector('.cf-close');
  const bodyEl = panel.querySelector('.cf-body');
  const form = panel.querySelector('.cf-footer');
  const askInput = panel.querySelector('.cf-footer input');
  const submitBtn = panel.querySelector('.cf-footer button');
  const toast = document.createElement('div');
  toast.className = 'cf-toast';
  panel.appendChild(toast);

  let activeFaqs = [];

  function renderFaqs(faqs) {
    if (!faqs.length) {
      bodyEl.innerHTML = '<div class="cf-empty">No FAQs yet. Ask a question below!</div>';
      return;
    }
    bodyEl.innerHTML = faqs
      .map((f) => {
        const isPending = f.status === 'pending' || f.pendingSync;
        const question = escapeHtml(f.question || f.title || 'Untitled');
        const snippet = f.answer ? escapeHtml(f.answer.slice(0, 80)) : (isPending ? '<em>Pending sync…</em>' : '<em>No answer yet</em>');
        return `<div class="cf-item${isPending ? ' pending' : ''}" data-id="${escapeHtml(f.id || '')}">
          <h4>${question}</h4>
          <p>${snippet}</p>
        </div>`;
      })
      .join('');
  }

  async function fetchFaqsAndQueries() {
    try {
      const [faqRes, queryRes] = await Promise.all([
        fetch(`${API_BASE}/api/faqs`, { headers: { ...WIDGET_HEADERS } }),
        fetch(`${API_BASE}/api/queries`, { headers: { ...WIDGET_HEADERS } }),
      ]);
      if (!faqRes.ok || !queryRes.ok) throw new Error('API responded with non-OK status');

      const [faqs, queries] = await Promise.all([faqRes.json(), queryRes.json()]);
      const serverFaqs = [
        ...((faqs.data || []).map((f) => ({ ...f, sourceType: 'faq' }))),
        ...((queries.data || []).map((q) => ({
          id: q._id,
          sourceType: 'query',
          question: q.question || q.title,
          answer: q.answer,
          status: q.status || 'answered',
        }))),
      ];

      const unsynced = widgetReadUnsynced();
      activeFaqs = widgetMergeItems(serverFaqs, unsynced);
      renderFaqs(activeFaqs);
    } catch (err) {
      console.warn('CrowdFAQ widget: falling back to local cache.', err);
      activeFaqs = widgetReadUnsynced();
      renderFaqs(activeFaqs);
    }
  }

  // Open / close behaviour
  launcher.addEventListener('click', () => panel.classList.toggle('open'));
  closeBtn.addEventListener('click', () => panel.classList.remove('open'));

  // Item click -> navigate to FAQ page when available
  bodyEl.addEventListener('click', (e) => {
    const item = e.target.closest('.cf-item');
    if (!item) return;
    const id = item.getAttribute('data-id');
    if (id && id.startsWith('local-')) {
      showToast('This question is queued for sync.', 'info');
    }
  });

  // Submit new question
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const questionText = askInput.value.trim();
    if (!questionText) return;

    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending…';

    const tempQuestion = {
      id: `local-${Date.now()}`,
      sourceType: "query",
      question: questionText,
      status: "pending",
      pendingSync: true,
      createdAt: new Date().toISOString()
    };

    const currentUnsynced = widgetReadUnsynced();
    widgetWriteUnsynced(widgetMergeItems([tempQuestion], currentUnsynced));

    try {
      const response = await fetch(`${API_BASE}/api/queries`, {
        method: 'POST',
        headers: { ...WIDGET_HEADERS },
        body: JSON.stringify({ question: questionText, siteId })
      });

      if (!response.ok) throw new Error('API server rejected request');

      const remainingUnsynced = widgetReadUnsynced().filter((item) => item.id !== tempQuestion.id);
      widgetWriteUnsynced(remainingUnsynced);

      showToast('Question submitted successfully!', 'success');
      askInput.value = '';
      await fetchFaqsAndQueries();
    } catch (err) {
      console.error('Failed to submit question to backend:', err);
      showToast('Offline Mode: Question saved locally!', 'success');
      activeFaqs = widgetMergeItems([tempQuestion], activeFaqs);
      renderFaqs(activeFaqs);
      askInput.value = '';
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Ask';
    }
  });

  // Show Toast Message inside Widget
  let toastTimeout;
  function showToast(message, type = 'success') {
    clearTimeout(toastTimeout);
    toast.textContent = message;
    toast.className = `cf-toast ${type} show`;

    toastTimeout = setTimeout(() => {
      toast.classList.remove('show');
    }, 3500);
  }

  // Helper Escape HTML function to prevent XSS
  function escapeHtml(text) {
    if (!text) return '';
    const map = {
      '&': '&',
      '<': '<',
      '>': '>',
      '"': '"',
      "'": '&#039;'
    };
    return text.replace(/[&<>"']/g, function(m) { return map[m]; });
  }

  // Bootstrap fetching
  fetchFaqsAndQueries();
})();
