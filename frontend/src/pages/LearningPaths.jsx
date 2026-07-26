import { useState, useEffect } from "react";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import AskQuestionModal from "../components/AskQuestionModal";
import LogoutModal from "../components/LogoutModal";
import { fetchLearningPaths, fetchLearningPathDetail } from "../api/faqApi";
import { Link } from "react-router-dom";
import "./LearningPaths.css";

const fallbackPaths = [
  {
    _id: "lp_1",
    id: "lp_1",
    title: "Full-Stack Web Development Mastery",
    category: "Development",
    description: "Master React frontend, Node/Express backends, MongoDB persistence, and RESTful API design from scratch.",
    itemsCount: 5,
    difficulty: "Beginner to Advanced",
    estimatedHours: "12 hours",
    items: [
      { position: 1, title: "React Component Architecture & Hooks", category: "React" },
      { position: 2, title: "RESTful API Route Handler Patterns", category: "Backend" },
      { position: 3, title: "MongoDB Schema & Mongoose Aggregations", category: "Database" },
      { position: 4, title: "Authentication with JWT & Security Headers", category: "Security" },
      { position: 5, title: "Deploying Node.js & React Apps", category: "DevOps" }
    ]
  },
  {
    _id: "lp_2",
    id: "lp_2",
    title: "AI Integration & Gemini Models",
    category: "Artificial Intelligence",
    description: "Learn how to index FAQs, generate auto-moderation records, and trigger AI assistant responses.",
    itemsCount: 4,
    difficulty: "Intermediate",
    estimatedHours: "8 hours",
    items: [
      { position: 1, title: "Gemini API Setup & Fallback Handling", category: "AI" },
      { position: 2, title: "Prompt Engineering & Grounded Search", category: "AI" },
      { position: 3, title: "Automated Content Moderation Pipeline", category: "Security" },
      { position: 4, title: "Source Citation Parsing in Chat Assistants", category: "UI/UX" }
    ]
  },
  {
    _id: "lp_3",
    id: "lp_3",
    title: "Community Moderation & Reputation Systems",
    category: "Community",
    description: "Understand reputation points, voting algorithms, contributor badges, and bounty distributions.",
    itemsCount: 4,
    difficulty: "All Levels",
    estimatedHours: "5 hours",
    items: [
      { position: 1, title: "Reputation Points Calculation & Tier Ranks", category: "Reputation" },
      { position: 2, title: "Upvoting & Downvoting Anti-Gaming Rules", category: "Moderation" },
      { position: 3, title: "Sponsoring & Awarding Bounties", category: "Bounties" },
      { position: 4, title: "Knowledge Gap Identification", category: "Analytics" }
    ]
  }
];

function LearningPaths() {
  const [showModal, setShowModal] = useState(false);
  const [showLogout, setShowLogout] = useState(false);
  const [paths, setPaths] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPath, setSelectedPath] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    fetchLearningPaths()
      .then((res) => {
        if (res?.data && Array.isArray(res.data) && res.data.length > 0) {
          setPaths(res.data);
        } else {
          setPaths(fallbackPaths);
        }
      })
      .catch(() => {
        setPaths(fallbackPaths);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const handleOpenDetail = async (pathObj) => {
    setSelectedPath(pathObj);
    const pathId = pathObj._id || pathObj.id;
    if (pathId && !pathObj.items) {
      setDetailLoading(true);
      try {
        const res = await fetchLearningPathDetail(pathId);
        if (res?.data) {
          setSelectedPath(res.data);
        }
      } catch {
        // keep basic path object
      } finally {
        setDetailLoading(false);
      }
    }
  };

  return (
    <>
      <Sidebar onLogout={() => setShowLogout(true)} />
      <div className="main-wrapper">
        <Topbar openModal={() => setShowModal(true)} onLogout={() => setShowLogout(true)} />
        <main className="content">
          <div className="learning-paths-header">
            <div>
              <h1 className="page-title">Structured Learning Paths</h1>
              <p className="page-subtitle">Curated step-by-step guides powered by crowdsourced FAQs & AI</p>
            </div>
          </div>

          {loading ? (
            <div className="learning-loading">
              <span className="auth-spinner" style={{ borderColor: "#3b82f6", borderTopColor: "transparent" }}></span>
              <p>Loading learning paths...</p>
            </div>
          ) : (
            <div className="learning-paths-grid">
              {paths.map((p) => (
                <div key={p._id || p.id} className="learning-path-card">
                  <div className="path-card-badge">{p.category || "General"}</div>
                  <h3 className="path-card-title">{p.title}</h3>
                  <p className="path-card-desc">{p.description}</p>

                  <div className="path-card-meta">
                    <span>📚 {p.items?.length || p.itemsCount || 0} Lessons</span>
                    <span>⏱️ {p.estimatedHours || "6 hours"}</span>
                  </div>

                  <button className="path-start-btn" onClick={() => handleOpenDetail(p)}>
                    Explore Learning Path →
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Path Detail Modal */}
          {selectedPath && (
            <div className="path-modal-overlay" onClick={() => setSelectedPath(null)}>
              <div className="path-modal-content" onClick={(e) => e.stopPropagation()}>
                <div className="path-modal-header">
                  <div>
                    <span className="path-card-badge">{selectedPath.category || "Curriculum"}</span>
                    <h2>{selectedPath.title}</h2>
                  </div>
                  <button className="path-modal-close" onClick={() => setSelectedPath(null)}>×</button>
                </div>

                <p className="path-modal-desc">{selectedPath.description}</p>

                <h4 className="lessons-title">Curriculum Step-by-Step Items:</h4>

                {detailLoading ? (
                  <p>Loading lessons...</p>
                ) : (
                  <div className="lessons-list">
                    {(selectedPath.items || []).map((item, idx) => (
                      <div key={idx} className="lesson-item">
                        <span className="lesson-num">{idx + 1}</span>
                        <div className="lesson-info">
                          <h5>{item.title || item.faq?.question || `Lesson ${idx + 1}`}</h5>
                          <span className="lesson-cat">{item.category || item.faq?.category || "Topic"}</span>
                        </div>
                        {item.faq?._id && (
                          <Link to={`/questions/${item.faq._id}`} className="lesson-link-btn">
                            View FAQ
                          </Link>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>
      <AskQuestionModal open={showModal} onClose={() => setShowModal(false)} />
      <LogoutModal open={showLogout} onClose={() => setShowLogout(false)} />
    </>
  );
}

export default LearningPaths;
