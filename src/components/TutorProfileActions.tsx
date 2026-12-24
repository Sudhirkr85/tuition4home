'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Share2, MessageCircle, MessageSquare, Check, ExternalLink, Loader2 } from 'lucide-react';
import Link from 'next/link';

interface TutorProfileActionsProps {
  tutorName: string;
  tutorId: string;
  subjects: string[];
  highestDegree: string;
  phone?: string;
}

export default function TutorProfileActions({
  tutorName,
  tutorId,
  subjects,
  highestDegree,
}: TutorProfileActionsProps) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [startingChat, setStartingChat] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [roleBlocked, setRoleBlocked] = useState(false);

  const handleSwitchToParent = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {}
    try {
      localStorage.removeItem('tutor_session');
      localStorage.removeItem('tutor_session_raw');
      localStorage.removeItem('parent_session');
      localStorage.removeItem('parent_session_raw');
      window.dispatchEvent(new Event('storage'));
    } catch {}
    const redirectPath = encodeURIComponent(`/parent/dashboard?tab=chats&startChat=${tutorId}`);
    router.push(`/parent/login?redirect=${redirectPath}`);
  };

  const handleChatNow = async () => {
    if (startingChat) return;
    setStartingChat(true);
    setChatError(null);
    setRoleBlocked(false);
    try {
      let parentLatitude: number | undefined;
      let parentLongitude: number | undefined;
      let parentLocality: string | undefined;
      if (typeof window !== 'undefined') {
        try {
          const saved =
            localStorage.getItem('user_detected_location') ||
            localStorage.getItem('tfh_parent_location');
          if (saved) {
            const parsed = JSON.parse(saved);
            if (typeof parsed?.lat === 'number' && typeof parsed?.lng === 'number' && parsed?.source !== 'DEFAULT') {
              parentLatitude = parsed.lat;
              parentLongitude = parsed.lng;
            }
            if (parsed?.address && parsed?.source !== 'DEFAULT') {
              parentLocality = parsed.address;
            }
          }
        } catch {}
      }

      const res = await fetch('/api/chat/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tutorId,
          ...(parentLatitude !== undefined ? { parentLatitude } : {}),
          ...(parentLongitude !== undefined ? { parentLongitude } : {}),
          ...(parentLocality ? { parentLocality } : {}),
        }),
      });
      if (res.status === 401) {
        const redirectPath = encodeURIComponent(`/parent/dashboard?tab=chats&startChat=${tutorId}`);
        router.push(`/parent/login?redirect=${redirectPath}`);
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 403) {
          setRoleBlocked(true);
        }
        setChatError(data?.error || 'Could not start chat. Please try again.');
        return;
      }
      const roomId = data?.room?.id || data?.id;
      if (roomId) {
        router.push(`/parent/dashboard?tab=chats&roomId=${encodeURIComponent(roomId)}`);
      } else {
        router.push('/parent/dashboard?tab=chats');
      }
    } catch {
      setChatError('Network error while starting chat.');
    } finally {
      setStartingChat(false);
    }
  };

  const shareTitle = `${tutorName} - Verified Home Tutor in Gurgaon`;
  const shareText = `Check out ${tutorName}'s profile on TuitionForHome. Specializes in ${subjects.slice(0, 3).join(', ')} (${highestDegree}). Verified by SSSAM Academy.`;
  
  const handleShare = async () => {
    const url = typeof window !== 'undefined' ? window.location.href : `https://tuitionforhome.com/tutors/${tutorId}`;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url,
        });
      } catch {
        handleCopy(url);
      }
    } else {
      handleCopy(url);
    }
  };

  const handleCopy = (url: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(url).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      });
    }
  };

  const whatsappMessage = encodeURIComponent(
    `Hello SSSAM Academy, I want to book teacher ${tutorName} (${subjects.slice(0, 2).join(', ')}) for home tuition in Gurgaon. Please share available timings.`
  );
  const whatsappUrl = `https://wa.me/919217031899?text=${whatsappMessage}`;

  return (
    <div id="tutor-profile-actions" style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
      {/* Primary Direct Chat Button */}
      <button
        type="button"
        onClick={handleChatNow}
        disabled={startingChat}
        className="btn-chat-cta"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.55rem',
          backgroundColor: '#0F766E',
          color: '#FFFFFF',
          padding: '0.85rem 1rem',
          borderRadius: '12px',
          fontWeight: 800,
          fontSize: '0.94rem',
          border: 'none',
          cursor: startingChat ? 'wait' : 'pointer',
          boxShadow: '0 2px 10px rgba(15, 118, 110, 0.25)',
          transition: 'all 0.2s ease',
        }}
      >
        {startingChat ? <Loader2 size={18} className="animate-spin" /> : <MessageSquare size={18} />}
        <span>{startingChat ? 'Opening Chat...' : `Chat Now with ${tutorName.split(' ')[0]}`}</span>
      </button>
      {chatError && (
        <div
          style={{
            fontSize: '0.78rem',
            color: '#B91C1C',
            fontWeight: 600,
            textAlign: 'center',
            backgroundColor: '#FEF2F2',
            border: '1px solid #FECACA',
            borderRadius: '10px',
            padding: '0.55rem 0.7rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.4rem',
          }}
        >
          <span>{chatError}</span>
          {roleBlocked && (
            <button
              type="button"
              onClick={handleSwitchToParent}
              style={{
                background: '#FFFFFF',
                border: '1px solid #FCA5A5',
                color: '#991B1B',
                borderRadius: '8px',
                padding: '0.35rem 0.65rem',
                fontSize: '0.76rem',
                fontWeight: 800,
                cursor: 'pointer',
                alignSelf: 'center',
              }}
            >
              Switch to Parent Account →
            </button>
          )}
        </div>
      )}

      {/* Help Center Button */}
      <a
        href="/help"
        target="_blank"
        rel="noopener noreferrer"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.55rem',
          backgroundColor: '#25D366',
          color: '#FFFFFF',
          padding: '0.8rem 1rem',
          borderRadius: '12px',
          fontWeight: 700,
          fontSize: '0.92rem',
          textDecoration: 'none',
          boxShadow: '0 2px 8px rgba(37, 211, 102, 0.25)',
          transition: 'all 0.2s ease',
        }}
      >
        <MessageCircle size={18} />
        <span>Help &amp; Support</span>
      </a>

      {/* Share / Copy Link Button */}
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <button
          type="button"
          onClick={handleShare}
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.45rem',
            backgroundColor: '#F8FAFC',
            color: '#334155',
            border: '1px solid #CBD5E1',
            padding: '0.65rem 0.85rem',
            borderRadius: '10px',
            fontSize: '0.84rem',
            fontWeight: 600,
            cursor: 'pointer',
            transition: 'all 0.15s ease',
          }}
        >
          {copied ? (
            <>
              <Check size={16} color="#059669" />
              <span style={{ color: '#059669' }}>Link Copied!</span>
            </>
          ) : (
            <>
              <Share2 size={16} color="#64748B" />
              <span>Share Profile</span>
            </>
          )}
        </button>

        <Link
          href={`/tutor/review/${tutorId}`}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.4rem',
            backgroundColor: '#EFF6FF',
            color: '#1D4ED8',
            border: '1px solid #BFDBFE',
            padding: '0.65rem 0.85rem',
            borderRadius: '10px',
            fontSize: '0.84rem',
            fontWeight: 600,
            textDecoration: 'none',
            whiteSpace: 'nowrap',
          }}
        >
          <span>Rate Tutor</span>
          <ExternalLink size={14} />
        </Link>
      </div>
    </div>
  );
}
