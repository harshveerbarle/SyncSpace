import React, { useState, useEffect } from 'react';
import { Camera, ArrowLeft, LogOut, User, Mail, AtSign, FileText, Check } from 'lucide-react';
import { api } from '../services/api';
import { authService } from '../services/auth';

const AVATAR_COLORS = [
  { name: 'Indigo', hex: '7059ea' },
  { name: 'Pink', hex: 'ec4899' },
  { name: 'Cyan', hex: '06b6d4' },
  { name: 'Emerald', hex: '10b981' },
  { name: 'Amber', hex: 'f59e0b' },
  { name: 'Blue', hex: '3b82f6' },
  { name: 'Purple', hex: '8b5cf6' },
  { name: 'Rose', hex: 'f43f5e' }
];

export default function ProfileView({ currentUser, onProfileUpdated, onLogout, onBack }) {
  const [name, setName] = useState(currentUser.name || '');
  const [username, setUsername] = useState(currentUser.username || '');
  const [email, setEmail] = useState(currentUser.email || '');
  const [bio, setBio] = useState(currentUser.bio || 'Hey there! I am using SyncSpace.');
  const [avatarPreview, setAvatarPreview] = useState(
    currentUser.avatar ||
      `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(currentUser.name || 'User')}&backgroundColor=7059ea`
  );
  const [pendingAvatarFile, setPendingAvatarFile] = useState(null);
  const [color, setColor] = useState(currentUser.color || '#7059ea');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    setName(currentUser.name || '');
    setUsername(currentUser.username || '');
    setEmail(currentUser.email || '');
    setBio(currentUser.bio || 'Hey there! I am using SyncSpace.');
    setColor(currentUser.color || '#7059ea');
    setAvatarPreview(
      currentUser.avatar ||
        `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(currentUser.name || 'User')}&backgroundColor=7059ea`
    );
  }, [currentUser]);

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Please select an image file (PNG, JPG, WebP, GIF)');
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      setError('Image must be under 8MB');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setAvatarPreview(reader.result);
      setPendingAvatarFile({
        name: file.name,
        type: file.type,
        data: reader.result
      });
      setError('');
    };
    reader.readAsDataURL(file);
  };

  const handleSelectPreset = (hex) => {
    setColor(`#${hex}`);
    setPendingAvatarFile(null);
    setAvatarPreview(
      `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(name || currentUser.name)}&backgroundColor=${hex}`
    );
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Display name is required');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      let finalAvatar = avatarPreview;
      // Keep smaller images inline in MongoDB so avatars survive ephemeral container restarts;
      // upload larger images to /uploads
      if (pendingAvatarFile && pendingAvatarFile.data.length > 512 * 1024) {
        try {
          const uploaded = await api.uploadFile(pendingAvatarFile);
          if (uploaded?.url) finalAvatar = uploaded.url;
        } catch {
          // Keep base64 preview as fallback if upload endpoint is unavailable
        }
      }

      const payload = {
        name: name.trim(),
        username: (username || currentUser.username).trim(),
        email: (email || currentUser.email).trim(),
        avatar: finalAvatar,
        bio: bio.trim(),
        color
      };

      const res = await api.updateProfile(payload);
      const updatedUser = {
        ...currentUser,
        ...(res.user || payload)
      };

      authService.setSession(authService.getToken(), updatedUser);
      setPendingAvatarFile(null);
      if (onProfileUpdated) onProfileUpdated(updatedUser);
      setSuccess('Profile updated');
      setTimeout(() => setSuccess(''), 2500);
    } catch (err) {
      setError(err.message || 'Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="main-view-container view-slide-enter">
      {/* Top Bar */}
      <div className="space-top-bar">
        <div className="space-title-cluster">
          <button
            type="button"
            className="header-action-icon-btn"
            onClick={onBack}
            title="Back to Chats"
          >
            <ArrowLeft size={18} />
          </button>
          <h2 className="space-header-name">Profile & Settings</h2>
        </div>

        <button
          type="button"
          onClick={onLogout}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '7px 14px',
            borderRadius: '9999px',
            border: '1px solid rgba(239, 68, 68, 0.35)',
            backgroundColor: 'rgba(239, 68, 68, 0.12)',
            color: '#fca5a5',
            fontSize: '12.5px',
            fontWeight: 600,
            cursor: 'pointer'
          }}
        >
          <LogOut size={14} />
          <span>Sign Out</span>
        </button>
      </div>

      {/* Centered Scrollable Form */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '28px 20px', display: 'flex', justifyContent: 'center', alignItems: 'flex-start' }}>
        <form
          onSubmit={handleSave}
          style={{
            width: '100%',
            maxWidth: '520px',
            backgroundColor: '#161622',
            border: '1px solid #2b2b3e',
            borderRadius: '18px',
            padding: '28px',
            boxShadow: '0 20px 40px rgba(0,0,0,0.45)',
            display: 'flex',
            flexDirection: 'column',
            gap: '18px'
          }}
        >
          {error && (
            <div style={{ backgroundColor: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.35)', padding: '10px 14px', borderRadius: '8px', color: '#fca5a5', fontSize: '13px' }}>
              {error}
            </div>
          )}

          {success && (
            <div style={{ backgroundColor: 'rgba(16, 185, 129, 0.15)', border: '1px solid rgba(16, 185, 129, 0.35)', padding: '10px 14px', borderRadius: '8px', color: '#6ee7b7', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Check size={15} />
              <span>{success}</span>
            </div>
          )}

          {/* Avatar Section */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '12px',
              padding: '18px',
              backgroundColor: '#1b1b2a',
              borderRadius: '14px',
              border: '1px solid #29293e'
            }}
          >
            <div style={{ position: 'relative', width: '96px', height: '96px' }}>
              <img
                src={avatarPreview}
                alt={name}
                style={{
                  width: '96px',
                  height: '96px',
                  borderRadius: '50%',
                  objectFit: 'cover',
                  border: `3px solid ${color}`,
                  boxShadow: '0 6px 20px rgba(112, 89, 234, 0.3)'
                }}
              />
              <label
                htmlFor="profile-avatar-input"
                style={{
                  position: 'absolute',
                  bottom: 0,
                  right: 0,
                  backgroundColor: '#7059ea',
                  color: '#ffffff',
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  border: '2px solid #161622'
                }}
                title="Upload photo"
              >
                <Camera size={15} />
              </label>
              <input
                id="profile-avatar-input"
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                style={{ display: 'none' }}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
              {AVATAR_COLORS.map((col) => (
                <button
                  key={col.hex}
                  type="button"
                  onClick={() => handleSelectPreset(col.hex)}
                  title={col.name}
                  style={{
                    width: '24px',
                    height: '24px',
                    borderRadius: '50%',
                    backgroundColor: `#${col.hex}`,
                    border: color === `#${col.hex}` ? '2px solid #ffffff' : '2px solid transparent',
                    cursor: 'pointer'
                  }}
                />
              ))}
            </div>
          </div>

          <div>
            <label style={{ fontSize: '12px', color: '#cbd5e1', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
              <User size={14} color="#818cf8" />
              <span>Full Name</span>
            </label>
            <input
              type="text"
              className="modal-input"
              style={{ width: '100%' }}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your full name"
              required
            />
          </div>

          <div>
            <label style={{ fontSize: '12px', color: '#cbd5e1', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
              <AtSign size={14} color="#818cf8" />
              <span>Username</span>
            </label>
            <input
              type="text"
              className="modal-input"
              style={{ width: '100%' }}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="username"
              required
            />
          </div>

          <div>
            <label style={{ fontSize: '12px', color: '#cbd5e1', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
              <Mail size={14} color="#818cf8" />
              <span>Email</span>
            </label>
            <input
              type="email"
              className="modal-input"
              style={{ width: '100%' }}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
          </div>

          <div>
            <label style={{ fontSize: '12px', color: '#cbd5e1', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
              <FileText size={14} color="#818cf8" />
              <span>Bio</span>
            </label>
            <textarea
              className="modal-input"
              style={{ width: '100%', minHeight: '72px', fontSize: '13px', resize: 'vertical' }}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Write a short bio..."
              rows={3}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', paddingTop: '6px' }}>
            <button type="button" className="composer-pill-btn" onClick={onBack}>
              Back
            </button>
            <button type="submit" className="doc-share-btn" disabled={loading}>
              {loading ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
