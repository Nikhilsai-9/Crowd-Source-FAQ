const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";

const API_TIMEOUT_MS = 15000;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function request(path, options = {}, attempt = 0) {
  const token = localStorage.getItem("crowdfaq-token");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), API_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {})
      }
    });

    const text = await response.text();
    let payload = {};
    try {
      payload = text ? JSON.parse(text) : {};
    } catch {
      payload = { raw: text };
    }

    if (!response.ok) {
      throw new Error(
        payload.message || payload.error || `Request failed: ${response.status}`
      );
    }

    // Normalize the API envelope so callers always see a flat object.
    // Backend wraps success responses as { status, data, meta }.
    if (payload && typeof payload === "object" && "data" in payload) {
      return payload.data;
    }
    return payload;
  } catch (error) {
    const retryable =
      error.name === "AbortError" ||
      (typeof error.message === "string" &&
        (error.message.includes("Failed to fetch") ||
          error.message.includes("NetworkError")));

    if (retryable && attempt < 1) {
      await sleep(400);
      return request(path, options, attempt + 1);
    }

    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Send a chat message to the AI assistant.
 *
 * @param {string} message - the user message to send
 * @param {Array} [history=[]] - optional prior chat history
 * @returns {Promise<{ answer: string, sources?: Array, confidence?: number }>}
 */
export async function chatWithAI(message, history = []) {
  if (!message || !String(message).trim()) {
    throw new Error("Message cannot be empty");
  }

  return request("/chat", {
    method: "POST",
    body: JSON.stringify({ message: String(message).trim(), history })
  });
}

/**
 * Generate a summary for a question + answers pair.
 *
 * @param {{ question: string, answers: string[] }} payload
 */
export async function summarizeAnswers(payload) {
  if (!payload || !payload.question) {
    throw new Error("question is required");
  }
  return request("/summary", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export default { chatWithAI, summarizeAnswers };