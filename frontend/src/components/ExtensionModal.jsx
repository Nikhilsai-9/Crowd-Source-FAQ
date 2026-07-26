import { useState } from "react";
import "./ExtensionModal.css";

function ExtensionModal({ isOpen, onClose, targetBrowser = "chrome" }) {
  const [activeTab, setActiveTab] = useState(targetBrowser);

  if (!isOpen) return null;

  const isChrome = activeTab === "chrome";

  return (
    <div className="ext-modal-overlay" onClick={onClose}>
      <div className="ext-modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="ext-modal-header">
          <div className="ext-modal-title">
            <span className="ext-modal-badge">{isChrome ? "Chrome Extension" : "Firefox Add-on"}</span>
            <h3>Install CrowdFAQ Browser Assistant</h3>
          </div>
          <button className="ext-modal-close" onClick={onClose}>×</button>
        </div>

        <div className="ext-tab-buttons">
          <button 
            className={`ext-tab-btn ${isChrome ? "active" : ""}`}
            onClick={() => setActiveTab("chrome")}
          >
            Google Chrome
          </button>
          <button 
            className={`ext-tab-btn ${!isChrome ? "active" : ""}`}
            onClick={() => setActiveTab("firefox")}
          >
            Mozilla Firefox
          </button>
        </div>

        <div className="ext-download-box">
          <div className="ext-download-info">
            <span className="ext-filename">
              {isChrome ? "crowdfaq-chrome-extension.zip" : "crowdfaq-firefox-addon.zip"}
            </span>
            <span className="ext-meta">Version 1.0.0 • Verified Package</span>
          </div>
          <a 
            href={isChrome ? "/extensions/crowdfaq-chrome-extension.zip" : "/extensions/crowdfaq-firefox-addon.zip"}
            download
            className="ext-download-btn"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="7 10 12 15 17 10"></polyline>
              <line x1="12" y1="15" x2="12" y2="3"></line>
            </svg>
            Download Extension Package
          </a>
        </div>

        <div className="ext-steps-container">
          <h4>Installation Instructions for {isChrome ? "Chrome" : "Firefox"}:</h4>
          {isChrome ? (
            <ol className="ext-steps-list">
              <li>Click <strong>Download Extension Package</strong> above and unzip the file on your computer.</li>
              <li>Open Google Chrome and navigate to <code>chrome://extensions</code> in your address bar.</li>
              <li>Enable <strong>Developer mode</strong> using the toggle switch in the top-right corner.</li>
              <li>Click <strong>Load unpacked</strong> and select the unzipped extension folder.</li>
              <li>Pin the CrowdFAQ icon to your toolbar to search answers instantly anywhere!</li>
            </ol>
          ) : (
            <ol className="ext-steps-list">
              <li>Click <strong>Download Extension Package</strong> above and save the zip file.</li>
              <li>Open Firefox and navigate to <code>about:debugging#/runtime/this-firefox</code> in your address bar.</li>
              <li>Click <strong>Load Temporary Add-on...</strong> button.</li>
              <li>Select the <code>manifest.json</code> file inside the unzipped extension package.</li>
              <li>CrowdFAQ Assistant is now ready on your Firefox toolbar!</li>
            </ol>
          )}
        </div>

        <div className="ext-modal-footer">
          <button className="ext-secondary-btn" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

export default ExtensionModal;
