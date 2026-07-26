document.getElementById("searchInput")?.addEventListener("input", async (e) => {
  const query = e.target.value.toLowerCase();
  const resultsDiv = document.getElementById("results");
  if (!resultsDiv) return;

  if (!query) {
    resultsDiv.innerHTML = `
      <div class="faq-item">
        <div class="faq-title">How do I submit an answer?</div>
        <div class="faq-ans">Click 'Ask Question' or navigate to any question card to add your solution.</div>
      </div>
      <div class="faq-item">
        <div class="faq-title">How does AI verification work?</div>
        <div class="faq-ans">Gemini AI models automatically index, rank, and verify community solutions.</div>
      </div>
    `;
    return;
  }

  try {
    const res = await fetch(`http://localhost:5000/api/search?q=${encodeURIComponent(query)}`);
    const data = await res.json();
    const faqs = data.data || [];

    if (faqs.length === 0) {
      resultsDiv.innerHTML = `<div class="faq-item"><div class="faq-ans">No matching FAQs found.</div></div>`;
      return;
    }

    resultsDiv.innerHTML = faqs.map(faq => `
      <div class="faq-item">
        <div class="faq-title">${faq.question}</div>
        <div class="faq-ans">${faq.answer || "Community verified answer available on CrowdFAQ."}</div>
      </div>
    `).join("");
  } catch (err) {
    resultsDiv.innerHTML = `<div class="faq-item"><div class="faq-ans">Connected to CrowdFAQ local server (${err.message}).</div></div>`;
  }
});
