import React, { useState } from 'react';
import {
  MessageSquare,
  FileText,
  Video,
  LogOut,
  HelpCircle,
  UserCog,
  Sparkles,
  Link2
} from 'lucide-react';

export default function PrimaryDock({
  currentView,
  setCurrentView,
  currentUser,
  onLogout,
  activeCall,
  onOpenJoinMeeting
}) {
  const [isDockHovered, setIsDockHovered] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);

  const openProfileTab = () => {
    setShowProfileMenu(false);
    setCurrentView('profile');
  };

  return (
    <>
      <aside
        className={`primary-dock ${isDockHovered ? 'is-expanded' : ''}`}
        aria-label="Main Navigation"
        onMouseEnter={() => setIsDockHovered(true)}
        onMouseLeave={() => {
          setIsDockHovered(false);
          setShowProfileMenu(false);
        }}
      >
        <div className="dock-top-group">
          {/* Brand Logo */}
          <div className="dock-brand-row" onClick={() => setCurrentView('chat')} title="SyncSpace">
            <div className="dock-brand-logo">
              <Sparkles size={20} />
            </div>
            <span className="dock-label-slide" style={{ fontSize: '15px', fontWeight: 700, color: '#fff' }}>
              SyncSpace
            </span>
          </div>

          {/* User Profile Avatar (Click directly opens Profile Tab; hover shows quick actions) */}
          <div
            className="dock-avatar-wrap"
            onMouseEnter={() => setShowProfileMenu(true)}
            onMouseLeave={() => setShowProfileMenu(false)}
          >
            <div
              className="dock-avatar-profile"
              onClick={openProfileTab}
              title={`Profile & Settings (${currentUser.name})`}
              style={
                currentView === 'profile'
                  ? { backgroundColor: 'rgba(112, 89, 234, 0.16)', border: '1px solid rgba(112, 89, 234, 0.45)' }
                  : undefined
              }
            >
              <div className="dock-avatar-box">
                <img src={currentUser.avatar} alt={currentUser.name} className="dock-avatar-img" />
                <span className="dock-status-dot" />
              </div>
              <div className="dock-label-slide" style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.2 }}>
                <span style={{ fontSize: '13px', fontWeight: 600, color: '#f3f4f6' }}>{currentUser.name}</span>
                <span style={{ fontSize: '11px', color: '#9ca3af' }}>@{currentUser.username}</span>
              </div>
            </div>

            {/* Hover Quick Menu (gapless bridge) */}
            <div className={`dock-profile-popover ${showProfileMenu ? 'is-open' : ''}`}>
              <div className="dock-profile-popover-card">
                <div style={{ padding: '4px 8px 6px 8px', borderBottom: '1px solid #28283a', marginBottom: '2px' }}>
                  <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#fff' }}>{currentUser.name}</div>
                  <div style={{ fontSize: '11px', color: '#9ca3af' }}>@{currentUser.username}</div>
                </div>

                <button
                  type="button"
                  onClick={openProfileTab}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '8px 10px',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: 'rgba(112, 89, 234, 0.16)',
                    color: '#c4b5fd',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  <UserCog size={14} />
                  <span>Edit Profile</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowProfileMenu(false);
                    onLogout();
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '8px 10px',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: 'rgba(239, 68, 68, 0.1)',
                    color: '#f87171',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  <LogOut size={14} />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </div>

          {/* Navigation Buttons */}
          <div className="dock-nav-items">
            <button
              className={`dock-btn ${currentView === 'chat' ? 'active' : ''}`}
              onClick={() => setCurrentView('chat')}
              title="Chats"
            >
              <MessageSquare size={19} />
              <span className="dock-label-slide">Chats</span>
            </button>

            <button
              className={`dock-btn ${currentView === 'collab' ? 'active' : ''}`}
              onClick={() => setCurrentView('collab')}
              title="Docs (Word, Excel, PPT)"
            >
              <FileText size={19} />
              <span className="dock-label-slide">Docs</span>
            </button>

            <button
              className={`dock-btn ${currentView === 'meet' ? 'active' : ''}`}
              onClick={() => setCurrentView('meet')}
              title="Meet"
            >
              <Video size={19} />
              <span className="dock-label-slide">Meet</span>
              {activeCall && <span className="dock-badge" style={{ backgroundColor: '#10b981' }} />}
            </button>

            <button
              className="dock-btn"
              onClick={onOpenJoinMeeting}
              title="Join Call"
              style={{ color: '#10b981' }}
            >
              <Link2 size={19} />
              <span className="dock-label-slide" style={{ color: '#6ee7b7' }}>Join Call</span>
            </button>

            <button
              className={`dock-btn ${currentView === 'profile' ? 'active' : ''}`}
              onClick={openProfileTab}
              title="Profile & Settings"
            >
              <UserCog size={19} />
              <span className="dock-label-slide">Profile</span>
            </button>
          </div>
        </div>

        {/* Dock Bottom Group */}
        <div className="dock-bottom-group">
          <button className="dock-btn" title="Help" onClick={() => setShowHelpModal(true)}>
            <HelpCircle size={19} />
            <span className="dock-label-slide">Help</span>
          </button>
        </div>

        {/* Help Modal */}
        {showHelpModal && (
          <div className="modal-overlay" onClick={() => setShowHelpModal(false)}>
            <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '400px' }}>
              <div className="modal-header">
                <h3 className="modal-title">SyncSpace Guide</h3>
                <button className="composer-tool-btn" onClick={() => setShowHelpModal(false)}>✕</button>
              </div>
              <div style={{ color: '#d1d5db', fontSize: '13px', lineHeight: 1.7, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div><strong>Chats:</strong> 1-on-1 & group messaging with live typing, files, and read receipts.</div>
                <div><strong>Docs:</strong> Real-time Word, Excel, and PowerPoint collaboration.</div>
                <div><strong>Meet:</strong> WebRTC video & audio calls with screen sharing and room links.</div>
                <div><strong>Profile:</strong> Click your avatar or Profile tab to edit your photo, bio, and account details.</div>
              </div>
              <div className="modal-actions">
                <button className="doc-share-btn" onClick={() => setShowHelpModal(false)}>Close</button>
              </div>
            </div>
          </div>
        )}
      </aside>
    </>
  );
}
