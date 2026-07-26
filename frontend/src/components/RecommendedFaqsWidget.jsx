import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { fetchFaqRecommendations } from "../api/faqApi";
import "./RecommendedFaqsWidget.css";

function RecommendedFaqsWidget() {
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchFaqRecommendations(4)
      .then((res) => {
        if (res?.data && Array.isArray(res.data) && res.data.length > 0) {
          setRecommendations(res.data);
        }
      })
      .catch(() => {
        // quiet fallback
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <div className="rec-widget">
        <h4 className="rec-widget-title">💡 Recommended For You</h4>
        <div className="rec-loading">Loading suggestions...</div>
      </div>
    );
  }

  if (recommendations.length === 0) return null;

  return (
    <div className="rec-widget">
      <h4 className="rec-widget-title">💡 Recommended For You</h4>
      <ul className="rec-list">
        {recommendations.map((faq) => (
          <li key={faq._id || faq.id} className="rec-item">
            <Link to={`/questions/${faq._id || faq.id}`} className="rec-link">
              <span className="rec-question">{faq.question}</span>
              <span className="rec-meta">{faq.category || "General"} • ⭐ {faq.votes || 0} votes</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default RecommendedFaqsWidget;
