import React, { useState, useEffect } from 'react';
import { authService } from './services/auth';
import { api } from './services/api';
import socket from './services/socket';
import AuthScreen from './components/AuthScreen';
import PrimaryDock from './components/PrimaryDock';
import RealChatView from './components/RealChatView';
import CollabWorkView from './components/CollabWorkView';
import RealWebRTCCallView from './components/RealWebRTCCallView';
import ProfileView from './components/ProfileView';
import IncomingCallModal from './components/IncomingCallModal';
import JoinMeetingModal from './components/JoinMeetingModal';
import { parseMeetingRoomId } from './utils/meetingUtils';

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [currentView, setCurrentView] = useState('chat'); // 'chat' | 'collab' | 'meet'
  const [showGlobalJoinModal, setShowGlobalJoinModal] = useState(false);

  // Call States
  const [incomingCall, setIncomingCall] = useState(null);
  const [activeCall, setActiveCall] = useState(null); // { roomId, callPartner, callType }
  const [callNotice, setCallNotice] = useState('');

  // Check existing session
  useEffect(() => {
    authService.getMe()
      .then((user) => {
        if (user) {
          setCurrentUser(user);
        }
      })
      .catch((err) => console.log('No active session:', err))
      .finally(() => setLoadingAuth(false));
  }, []);

  // Connect user to socket when authenticated (and re-auth on reconnect)
  useEffect(() => {
    if (!currentUser) return;

    const authenticateSocket = () => {
      const token = authService.getToken();
      if (token) {
        socket.emit('auth:connect', token);
      }
    };

    authenticateSocket();
    socket.on('connect', authenticateSocket);

    // Listen for incoming call notifications
    const handleIncomingCall = (callData) => {
      console.log('📞 Incoming call:', callData);
      setIncomingCall(callData);
    };

    const handleCallAccepted = ({ roomId, responder, chatId, callType }) => {
      setActiveCall((prev) => ({
        roomId,
        chatId: chatId || prev?.chatId || null,
        callPartner: responder || prev?.callPartner || null,
        callType: callType || prev?.callType || 'video'
      }));
      setCurrentView('meet');
    };

    const handleCallRejected = ({ responder }) => {
      setCallNotice(`${responder?.name || 'User'} declined the call.`);
      setTimeout(() => setCallNotice(''), 4000);
      setActiveCall(null);
      setCurrentView((prevView) => (prevView === 'meet' ? 'chat' : prevView));
    };

    const handleUserOffline = () => {
      setCallNotice('User is currently offline. Missed call logged.');
      setTimeout(() => setCallNotice(''), 4000);
    };

    socket.on('call:incoming', handleIncomingCall);
    socket.on('call:accepted', handleCallAccepted);
    socket.on('call:rejected', handleCallRejected);
    socket.on('call:user_offline', handleUserOffline);

    return () => {
      socket.off('connect', authenticateSocket);
      socket.off('call:incoming', handleIncomingCall);
      socket.off('call:accepted', handleCallAccepted);
      socket.off('call:rejected', handleCallRejected);
      socket.off('call:user_offline', handleUserOffline);
    };
  }, [currentUser]);

  // Check URL query parameters for ?meet=... to auto-join meeting via link
  useEffect(() => {
    if (!currentUser) return;
    const urlParams = new URLSearchParams(window.location.search);
    const meetParam = urlParams.get('meet') || urlParams.get('room');
    if (meetParam) {
      const cleanRoom = parseMeetingRoomId(meetParam);
      if (cleanRoom) {
        setActiveCall({
          roomId: cleanRoom,
          callPartner: null,
          callType: 'video'
        });
        setCurrentView('meet');
      }
    }
  }, [currentUser]);

  // Auth Success
  const handleAuthSuccess = (user) => {
    setCurrentUser(user);
    const token = authService.getToken();
    socket.emit('auth:connect', token);
  };

  // Logout
  const handleLogout = () => {
    authService.clearSession();
    setCurrentUser(null);
    setActiveCall(null);
    setIncomingCall(null);
  };

  const [selectedCollabChat, setSelectedCollabChat] = useState(null);

  // Direct Join Meeting handler for pasted links or room codes
  const handleJoinMeeting = (linkOrCode, callType = 'video') => {
    const roomId = parseMeetingRoomId(linkOrCode);
    if (!roomId) return;

    setActiveCall({
      roomId,
      callPartner: null,
      callType
    });
    setCurrentView('meet');
  };

  // Start outgoing call or join active meeting
  const handleStartCall = async (chatOrUser, callType = 'video', existingRoomId = null) => {
    let resolvedChat = chatOrUser;

    // Support starting a call directly from a User object (e.g. ContactProfileModal)
    if (chatOrUser && !chatOrUser.type && chatOrUser.id) {
      try {
        resolvedChat = await api.createDirectChat(chatOrUser.id);
      } catch (err) {
        console.error('Failed to resolve direct chat for call:', err);
        resolvedChat = {
          id: null,
          type: 'direct',
          partnerId: chatOrUser.id,
          partner: chatOrUser,
          name: chatOrUser.name,
          avatar: chatOrUser.avatar
        };
      }
    }

    const roomId =
      existingRoomId ||
      (resolvedChat?.activeMeeting ? resolvedChat.activeMeeting.roomId : `room_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`);
    const targetUserId = resolvedChat?.type === 'direct' ? resolvedChat.partnerId : null;

    if (!existingRoomId && !resolvedChat?.activeMeeting && (resolvedChat?.id || targetUserId)) {
      socket.emit('call:initiate', {
        chatId: resolvedChat?.id || null,
        targetUserId,
        callType,
        roomId
      });
    }

    setActiveCall({
      roomId,
      chatId: resolvedChat?.id || null,
      callPartner:
        resolvedChat?.type === 'direct'
          ? (resolvedChat.partner || { name: resolvedChat.name, avatar: resolvedChat.avatar })
          : { name: resolvedChat?.name || 'Meeting', icon: resolvedChat?.icon || '📹' },
      callType
    });
    setCurrentView('meet');
  };

  // Accept incoming call
  const handleAcceptCall = () => {
    if (!incomingCall) return;
    socket.emit('call:accept', {
      roomId: incomingCall.roomId,
      callerId: incomingCall.caller.id,
      chatId: incomingCall.chatId,
      callType: incomingCall.callType
    });
    setActiveCall({
      roomId: incomingCall.roomId,
      chatId: incomingCall.chatId,
      callPartner: incomingCall.caller,
      callType: incomingCall.callType
    });
    setIncomingCall(null);
    setCurrentView('meet');
  };

  // Decline incoming call
  const handleRejectCall = () => {
    if (!incomingCall) return;
    socket.emit('call:reject', {
      callerId: incomingCall.caller.id,
      chatId: incomingCall.chatId,
      callType: incomingCall.callType
    });
    setIncomingCall(null);
  };

  // End active call
  const handleEndCall = () => {
    setActiveCall(null);
    setCurrentView('chat');
  };

  if (loadingAuth) {
    return (
      <div style={{ height: '100vh', width: '100vw', backgroundColor: '#0e0e12', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#9ca3af', fontFamily: 'var(--font-sans)' }}>
        Loading SyncSpace...
      </div>
    );
  }

  // If not logged in, show Auth Screen
  if (!currentUser) {
    return <AuthScreen onAuthSuccess={handleAuthSuccess} />;
  }

  return (
    <div className="syncspace-root">
      {/* Primary Left Navigation Dock */}
      <PrimaryDock
        currentView={currentView}
        setCurrentView={setCurrentView}
        currentUser={currentUser}
        setCurrentUser={setCurrentUser}
        onLogout={handleLogout}
        activeCall={activeCall}
        onOpenJoinMeeting={() => setShowGlobalJoinModal(true)}
      />

      {/* Main Selected View */}
      {currentView === 'chat' && (
        <RealChatView
          currentUser={currentUser}
          onStartCall={handleStartCall}
          onOpenCollabWork={(chat) => {
            setSelectedCollabChat(chat);
            setCurrentView('collab');
          }}
        />
      )}

      {currentView === 'collab' && (
        <CollabWorkView
          currentUser={currentUser}
          activeChat={selectedCollabChat}
          onSwitchChat={(chat) => setSelectedCollabChat(chat)}
          onLaunchMeeting={() => {
            if (selectedCollabChat) {
              handleStartCall(selectedCollabChat, 'video');
            } else {
              const roomId = `collab_${Date.now()}`;
              setActiveCall({ roomId, callPartner: null, callType: 'video' });
              setCurrentView('meet');
            }
          }}
        />
      )}

      {currentView === 'meet' && (
        <RealWebRTCCallView
          currentUser={currentUser}
          roomId={activeCall?.roomId || 'syncspace-general-room'}
          callPartner={activeCall?.callPartner}
          callType={activeCall?.callType || 'video'}
          chatId={activeCall?.chatId}
          onEndCall={handleEndCall}
          onOpenCollabWork={() => setCurrentView('collab')}
        />
      )}

      {currentView === 'profile' && (
        <ProfileView
          currentUser={currentUser}
          onProfileUpdated={(updated) => setCurrentUser(updated)}
          onLogout={handleLogout}
          onBack={() => setCurrentView('chat')}
        />
      )}

      {/* Incoming Call Ringing Modal */}
      {incomingCall && (
        <IncomingCallModal
          callData={incomingCall}
          onAccept={handleAcceptCall}
          onReject={handleRejectCall}
        />
      )}

      {/* Global Join Meeting Modal */}
      <JoinMeetingModal
        isOpen={showGlobalJoinModal}
        onClose={() => setShowGlobalJoinModal(false)}
        onJoinMeeting={handleJoinMeeting}
      />

      {/* Call Status Toast */}
      {callNotice && (
        <div
          style={{
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            backgroundColor: '#1f1f2e',
            border: '1px solid #ef4444',
            color: '#fca5a5',
            padding: '10px 16px',
            borderRadius: '10px',
            fontSize: '13px',
            fontWeight: 600,
            boxShadow: '0 10px 25px rgba(0,0,0,0.6)',
            zIndex: 1200
          }}
        >
          {callNotice}
        </div>
      )}
    </div>
  );
}
