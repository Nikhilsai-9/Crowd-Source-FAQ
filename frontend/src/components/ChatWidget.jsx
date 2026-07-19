import { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import { chatWithAI } from "../api/chatApi";
import "./ChatWidget.css";

function ChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: "model",
      text: "Hi! I'm your AI FAQ assistant. Ask me anything about the platform or browse existing questions."
    }
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async (e) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    const userMessage = { role: "user", text: trimmed };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setLoading(true);

    try {
      const response = await chatWithAI(trimmed);
      // Backend returns { answer, sources, confidence } (newer shape)
      // or { reply } (legacy). Normalize before reading the text.
      const replyText =
        response?.answer ??
        response?.reply ??
        response?.text ??
        "I couldn't find an answer right now. Please try again.";

      // sources are reserved for future citation UI; capture here so
      // we don't lose the server-side grounding data when it arrives.
      const _citations = Array.isArray(response?.sources) ? response.sources : [];

      setMessages((prev) => [
        ...prev,
        {
          role: "model",
          text: replyText,
          // Keep citations array attached so UI extensions can render it later.
          citations: _citations,
        }
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: "model", text: `Sorry, I encountered an error: ${err.message}. Please try again.` }
      ]);
    } finally {
      setLoading(false);
    }
  };

  // Parse model response text into an array of React nodes, replacing
  // inline [FAQ ID: <id>] markers with clickable citation links.
  // The _citations argument is kept for parity with future server-side
  // citation metadata (see handleSend above).
  const parseResponseWithCitations = (text, _citations = []) => {
    // eslint-disable-next-line no-unused-vars
    const _ = _citations; // documented future use; suppress unused-var without renaming
    const regex = /\[FAQ ID:\s*([a-zA-Z0-9_-]+)\]/g;
    const parts = [];
    let lastIndex = 0;
    let match;

    while ((match = regex.exec(text)) !== null) {
      const matchIndex = match.index;
      if (matchIndex > lastIndex) {
        parts.push(text.substring(lastIndex, matchIndex));
      }

      const faqId = match[1];
      parts.push(
        <Link
          key={`cite-${matchIndex}`}
          to={`/questions/${faqId}`}
          className="chat-citation-link"
          onClick={() => setIsOpen(false)}
        >
          [Source FAQ]
        </Link>
      );

      lastIndex = regex.lastIndex;
    }

    if (lastIndex < text.length) {
      parts.push(text.substring(lastIndex));
    }

    return parts.length > 0 ? parts : text;
  };

  return (
    <div className="chat-widget-container">
      {/* Floating Chat Button */}
      <button
        className={`chat-widget-bubble ${isOpen ? "open" : ""}`}
        onClick={() => setIsOpen(!isOpen)}
        title="Chat with AI Assistant"
        aria-label="Open chat assistant"
      >
        {isOpen ? (
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        ) : (
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
          </svg>
        )}
      </button>

      {isOpen && (
        <div className="chat-widget-panel" role="dialog" aria-label="AI FAQ chat">
          <div className="chat-widget-header">
            <div className="chat-widget-title">
              <span className="chat-widget-status-dot" aria-hidden="true"></span>
              <h3>AI Assistant</h3>
            </div>
            <button
              className="chat-widget-close"
              onClick={() => setIsOpen(false)}
              aria-label="Close chat"
            >
              ×
            </button>
          </div>

          <div className="chat-widget-messages">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`chat-message chat-message-${msg.role}`}
              >
                <div className="chat-message-content">
                  {msg.role === "model"
                    ? parseResponseWithCitations(msg.text, msg.citations)
                    : msg.text}
                </div>
              </div>
            ))}
            {loading && (
              <div className="chat-message chat-message-model">
                <div className="chat-message-content">
                  <div className="chat-typing-indicator">
                    <span></span>
                    <span></span>
                    <span></span>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <form onSubmit={handleSend} className="chat-widget-input">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask me anything..."
              disabled={loading}
              maxLength="500"
            />
            <button type="submit" disabled={loading || !input.trim()}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="22" y1="2" x2="11" y2="13"></line>
                <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
              </svg>
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export default ChatWidget;