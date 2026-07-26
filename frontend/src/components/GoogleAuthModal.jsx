import { useState } from "react";
import { googleAuth } from "../api/faqApi";
import "./GoogleAuthModal.css";

function GoogleAuthModal({ isOpen, onClose, onSuccess, onError }) {
  const [email, setEmail] = useState("student.demo@gmail.com");
  const [name, setName] = useState("Google Student");
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleDemoSignIn = async (selectedEmail, selectedName) => {
    setSubmitting(true);
    try {
      const res = await googleAuth({
        email: selectedEmail || email,
        name: selectedName || name,
        googleId: "google_sub_" + Date.now(),
        picture: "https://lh3.googleusercontent.com/a/default-user"
      });
      const userObj = res.meta?.user || res.data;
      const token = res.meta?.token;
      onSuccess(userObj, token);
    } catch (err) {
      onError(err.message || "Google authentication failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitCustom = (e) => {
    e.preventDefault();
    if (!email.trim() || !name.trim()) return;
    handleDemoSignIn(email, name);
  };

  return (
    <div className="google-modal-overlay" onClick={onClose}>
      <div className="google-modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="google-modal-header">
          <svg width="24" height="24" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
          </svg>
          <h3>Sign in with Google</h3>
          <button className="google-modal-close" onClick={onClose}>×</button>
        </div>

        <p className="google-modal-desc">
          Choose a Google Account to continue to <strong>CrowdFAQ</strong>.
        </p>

        <div className="google-account-list">
          <button 
            type="button" 
            className="google-account-item"
            disabled={submitting}
            onClick={() => handleDemoSignIn("alex.student@gmail.com", "Alex Student")}
          >
            <div className="google-avatar-circle" style={{ background: "#4285f4" }}>A</div>
            <div className="google-account-info">
              <span className="account-name">Alex Student</span>
              <span className="account-email">alex.student@gmail.com</span>
            </div>
          </button>

          <button 
            type="button" 
            className="google-account-item"
            disabled={submitting}
            onClick={() => handleDemoSignIn("sarah.dev@gmail.com", "Sarah Developer")}
          >
            <div className="google-avatar-circle" style={{ background: "#ea4335" }}>S</div>
            <div className="google-account-info">
              <span className="account-name">Sarah Developer</span>
              <span className="account-email">sarah.dev@gmail.com</span>
            </div>
          </button>
        </div>

        <div className="google-divider">
          <span>or use another account</span>
        </div>

        <form onSubmit={handleSubmitCustom} className="google-custom-form">
          <input
            type="text"
            placeholder="Full Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={submitting}
            required
          />
          <input
            type="email"
            placeholder="Google Email Address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={submitting}
            required
          />
          <button type="submit" className="google-submit-btn" disabled={submitting}>
            {submitting ? "Signing in..." : "Continue with Google Account"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default GoogleAuthModal;
