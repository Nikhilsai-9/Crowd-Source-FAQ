import { useEffect, useRef } from "react";
import { useFAQ } from "../context/FAQContext";
import "./ProfileDropdown.css";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

// Tabler Icons represented as clean inline SVGs
const UserIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
);

const MessageSquareIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
  </svg>
);

const BookmarkIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
  </svg>
);



const LogOutIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <polyline points="16 17 21 12 16 7" />
    <line x1="21" y1="12" x2="9" y2="12" />
  </svg>
);

function ProfileDropdown({ isOpen, onClose, onLogout }) {
  const { contributors } = useFAQ();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const dropdownRef = useRef(null);

  // Attach outside click listener. Hooks must always run in the same order on every render,
  // so this effect is declared *before* any conditional returns.
  useEffect(() => {
    const handleOutsideClick = (e) => {
      // If the target is the avatar button, let Topbar's own toggle handler manage it
      if (e.target.closest(".avatar")) return;
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
    }

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [isOpen, onClose]);

  if (!user) return null;

  // Retrieve current user dynamically from FAQ Context (contributors list) or fall back to AuthContext properties
  const currentUser = contributors.find((c) => c.name === user.name) || {
    name: user.name,
    avatar: user.name.charAt(0).toUpperCase(),
    questions: user.questionsCount || 0,
    answers: user.answersCount || 0,
    reputation: user.reputation || 0,
  };

  const handleLogoutClick = () => {
    onClose();
    if (typeof onLogout === "function") {
      onLogout();
      return;
    }
    logout();
    navigate("/login");
  };

  return (
    <div className={`profile-dropdown ${isOpen ? "open" : ""}`} ref={dropdownRef}>
      <div className="profile-dropdown-header">
        <div className="profile-dropdown-avatar">
          {currentUser.avatar || user.name.charAt(0).toUpperCase()}
        </div>
        <div className="profile-dropdown-info">
          <h4>{user.name}</h4>
          <p>{user.email || "Member"}</p>
        </div>
      </div>

      <div className="profile-dropdown-stats">
        <div className="profile-stat-box">
          <span className="stat-val">{currentUser.questions}</span>
          <span className="stat-lbl">Questions</span>
        </div>
        <div className="profile-stat-box">
          <span className="stat-val">{currentUser.answers}</span>
          <span className="stat-lbl">Answers</span>
        </div>
        <div className="profile-stat-box">
          <span className="stat-val">{currentUser.reputation}</span>
          <span className="stat-lbl">Reputation</span>
        </div>
      </div>

      <ul className="profile-dropdown-menu">
        <li>
          <Link to="/profile" onClick={onClose}>
            <UserIcon />
            <span>Your Profile</span>
          </Link>
        </li>
        <li>
          <Link to="/bookmarks" onClick={onClose}>
            <BookmarkIcon />
            <span>Bookmarks</span>
          </Link>
        </li>
        <li>
          <Link to="/help" onClick={onClose}>
            <MessageSquareIcon />
            <span>Help Center</span>
          </Link>
        </li>
        <li className="dropdown-divider" />
        <li>
          <button type="button" className="logout-btn" onClick={handleLogoutClick} style={{ width: "100%", background: "none", border: "none", cursor: "pointer", textAlign: "left" }}>
            <LogOutIcon />
            <span>Sign Out</span>
          </button>
        </li>
      </ul>
    </div>
  );
}

export default ProfileDropdown;