'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { MapPin, Phone, MessageCircle, Send, Loader2, ShieldCheck, Info, ArrowLeft, ExternalLink, Maximize2, Minimize2 } from 'lucide-react';
import { CHAT_MAX_MESSAGE_LENGTH, DEFAULT_SUPPORT_PHONE } from '@/lib/constants';
import { requestAndSaveFcmToken } from '@/lib/firebase-client';

const ChatLocationPicker = dynamic(() => import('@/components/ChatLocationPicker'), {
  ssr: false,
});

export interface ChatParticipant {
  id: string;
  name?: string;
  phone?: string | null;
  email?: string | null;
  avatarUrl?: string | null;
  image?: string | null;
  user?: {
    id?: string;
    name?: string;
    phone?: string | null;
    email?: string | null;
    image?: string | null;
  } | null;
}

function getParticipantAvatar(p?: ChatParticipant | null): string | null {
  const url = p?.avatarUrl || p?.image || p?.user?.image;
  return url && url.trim() ? url.trim() : null;
}

function getInitials(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function getParticipantName(p?: ChatParticipant | null, fallback = ''): string {
  return p?.name || p?.user?.name || fallback;
}

function getParticipantPhone(p?: ChatParticipant | null): string | null | undefined {
  return p?.phone ?? p?.user?.phone;
}

export interface ChatRoomInfo {
  id: string;
  status?: string;
  approxDistanceKm?: number | null;
  parentLocality?: string | null;
  messageCount?: number;
  parentUnreadCount?: number;
  tutorUnreadCount?: number;
  supportPhone?: string | null;
  parent?: ChatParticipant | null;
  tutor?: ChatParticipant | null;
}

export interface ChatMessageItem {
  id: string;
  roomId: string;
  senderId: string;
  senderRole: 'PARENT' | 'TUTOR' | 'SUPER_ADMIN' | string;
  senderName: string;
  content: string;
  createdAt: string;
}

export interface ChatBoxProps {
  roomId: string;
  currentRole: 'PARENT' | 'TUTOR' | 'SUPER_ADMIN';
  currentUserId?: string;
  readOnly?: boolean;
  initialRoom?: ChatRoomInfo | null;
  supportPhone?: string | null;
  onMessagesRead?: (roomId: string) => void;
  onBack?: () => void;
  className?: string;
}

function extractMapUrl(text: string): string | null {
  const match = text.match(/https?:\/\/(?:maps\.google\.com|www\.google\.com\/maps)\/\?q=[^\s]+/i);
  return match ? match[0] : null;
}

function normalizePhoneForTel(phone?: string | null): string {
  if (!phone) return '';
  return phone.replace(/[^\d+]/g, '');
}

function normalizePhoneForWhatsApp(phone?: string | null): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

function formatDistanceLabel(km?: number | null): string | null {
  if (km === null || km === undefined || Number.isNaN(Number(km))) return null;
  const val = Number(km);
  if (val < 1) {
    return `~${Math.max(100, Math.round(val * 1000))} m away`;
  }
  return `~${val < 10 ? val.toFixed(1) : Math.round(val)} km away`;
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

export default function ChatBox({
  roomId,
  currentRole,
  currentUserId,
  readOnly = false,
  initialRoom = null,
  supportPhone: propSupportPhone = null,
  onMessagesRead,
  onBack,
  className = '',
}: ChatBoxProps) {
  const [room, setRoom] = useState<ChatRoomInfo | null>(initialRoom);
  const [showInfo, setShowInfo] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showLocationPicker, setShowLocationPicker] = useState(false);

  useEffect(() => {
    if (!readOnly && currentRole !== 'SUPER_ADMIN') {
      requestAndSaveFcmToken().catch(() => {});
    }
  }, [readOnly, currentRole]);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [supportPhone, setSupportPhone] = useState<string>(
    propSupportPhone || initialRoom?.supportPhone || DEFAULT_SUPPORT_PHONE
  );

  const lastTimestampRef = useRef<string | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const isAtBottomRef = useRef(true);
  const onMessagesReadRef = useRef(onMessagesRead);
  useEffect(() => {
    onMessagesReadRef.current = onMessagesRead;
  }, [onMessagesRead]);

  const scrollToBottom = useCallback(() => {
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, []);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    isAtBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };

  const fetchRoomDetails = useCallback(async () => {
    try {
      const res = await fetch(`/api/chat/rooms/${encodeURIComponent(roomId)}`, {
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = await res.json();
      const fetchedRoom: ChatRoomInfo | null = data?.room || data || null;
      if (fetchedRoom) {
        setRoom(fetchedRoom);
        const resolvedSupport = data?.supportPhone || fetchedRoom?.supportPhone;
        if (resolvedSupport) {
          setSupportPhone(resolvedSupport);
        }
      }
    } catch {
      // Non-fatal; room details can be retried
    }
  }, [roomId]);

  const fetchMessages = useCallback(
    async (isInitial = false) => {
      try {
        // Use a 5-second overlap window so concurrent messages from the other participant are never skipped
        let afterParam = '';
        if (!isInitial && lastTimestampRef.current) {
          const safeCursor = new Date(new Date(lastTimestampRef.current).getTime() - 5000);
          if (!Number.isNaN(safeCursor.getTime())) {
            afterParam = `?after=${encodeURIComponent(safeCursor.toISOString())}`;
          }
        }
        const res = await fetch(
          `/api/chat/rooms/${encodeURIComponent(roomId)}/messages${afterParam}`,
          { cache: 'no-store' }
        );
        if (!res.ok) {
          if (isInitial) {
            const errData = await res.json().catch(() => ({}));
            setError(errData?.error || 'Could not load chat messages.');
          }
          return;
        }
        const data = await res.json();
        const incoming: ChatMessageItem[] = Array.isArray(data?.messages)
          ? data.messages
          : Array.isArray(data)
            ? data
            : [];

        const sortByTime = (list: ChatMessageItem[]) =>
          [...list].sort(
            (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
          );

        if (isInitial) {
          const sorted = sortByTime(incoming);
          setMessages(sorted);
          if (sorted.length > 0) {
            lastTimestampRef.current = sorted[sorted.length - 1].createdAt;
          }
          setError(null);
          if (onMessagesReadRef.current && !readOnly) onMessagesReadRef.current(roomId);
          setTimeout(scrollToBottom, 50);
        } else if (incoming.length > 0) {
          setMessages((prev) => {
            const seen = new Set(prev.map((m) => m.id));
            const uniqueNew = incoming.filter((m) => !seen.has(m.id));
            if (uniqueNew.length === 0) return prev;
            const merged = sortByTime([...prev, ...uniqueNew]);
            lastTimestampRef.current = merged[merged.length - 1].createdAt;
            if (isAtBottomRef.current) {
              setTimeout(scrollToBottom, 50);
            }
            return merged;
          });
          if (onMessagesReadRef.current && !readOnly) onMessagesReadRef.current(roomId);
        }
      } catch {
        if (isInitial) {
          setError('Network error while loading messages.');
        }
      } finally {
        if (isInitial) setLoading(false);
      }
    },
    [roomId, readOnly, scrollToBottom]
  );

  const initialRoomRef = useRef(initialRoom);
  const propSupportPhoneRef = useRef(propSupportPhone);
  useEffect(() => {
    initialRoomRef.current = initialRoom;
  }, [initialRoom]);
  useEffect(() => {
    propSupportPhoneRef.current = propSupportPhone;
  }, [propSupportPhone]);

  useEffect(() => {
    setLoading(true);
    setError(null);
    setMessages([]);
    lastTimestampRef.current = null;
    if (initialRoomRef.current) {
      setRoom(initialRoomRef.current);
      if (initialRoomRef.current.supportPhone) setSupportPhone(initialRoomRef.current.supportPhone);
    }
    if (propSupportPhoneRef.current) {
      setSupportPhone(propSupportPhoneRef.current);
    }

    fetchRoomDetails();
    fetchMessages(true);

    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
        return;
      }
      fetchMessages(false);
    }, 1500);

    return () => clearInterval(interval);
  }, [roomId, fetchRoomDetails, fetchMessages]);

  const sendTextMessage = async (text: string) => {
    setSending(true);
    setError(null);
    try {
      const res = await fetch(`/api/chat/rooms/${encodeURIComponent(roomId)}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: text }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || 'Failed to send message.');
        return false;
      }
      const created: ChatMessageItem | null = data?.message || (data?.id ? data : null);
      if (created) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === created.id)) return prev;
          return [...prev, created].sort(
            (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
          );
        });
      } else {
        await fetchMessages(false);
      }
      setTimeout(scrollToBottom, 50);
      return true;
    } catch {
      setError('Failed to send message. Please check your connection.');
      return false;
    } finally {
      setSending(false);
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (readOnly || sending) return;
    const trimmed = input.trim();
    if (!trimmed) return;
    if (trimmed.length > CHAT_MAX_MESSAGE_LENGTH) {
      setError(`Message cannot exceed ${CHAT_MAX_MESSAGE_LENGTH} characters.`);
      return;
    }
    const ok = await sendTextMessage(trimmed);
    if (ok) setInput('');
  };

  const handleShareLocation = () => {
    if (readOnly || sending) return;
    setError(null);
    setShowLocationPicker(true);
  };

  const handleConfirmLocationFromMap = async (loc: { lat: number; lng: number; address: string }) => {
    setShowLocationPicker(false);
    const lat = loc.lat.toFixed(6);
    const lng = loc.lng.toFixed(6);
    await sendTextMessage(`📍 ${loc.address}\nhttps://maps.google.com/?q=${lat},${lng}`);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const distanceLabel = formatDistanceLabel(room?.approxDistanceKm);
  const supportTel = normalizePhoneForTel(supportPhone);
  const counterpart =
    currentRole === 'PARENT' ? room?.tutor : currentRole === 'TUTOR' ? room?.parent : null;

  const parentPhoneTel = normalizePhoneForTel(getParticipantPhone(room?.parent));
  const parentPhoneWa = normalizePhoneForWhatsApp(getParticipantPhone(room?.parent));
  const tutorPhoneTel = normalizePhoneForTel(getParticipantPhone(room?.tutor));
  const tutorPhoneWa = normalizePhoneForWhatsApp(getParticipantPhone(room?.tutor));

  return (
    <div
      className={className}
      style={
        isFullscreen
          ? {
              position: 'fixed',
              inset: 0,
              zIndex: 9999,
              display: 'flex',
              flexDirection: 'column',
              height: '100dvh',
              width: '100vw',
              backgroundColor: '#FFFFFF',
              borderRadius: 0,
              overflow: 'hidden',
            }
          : {
              display: 'flex',
              flexDirection: 'column',
              height: '100%',
              minHeight: '420px',
              maxHeight: '680px',
              backgroundColor: '#FFFFFF',
              border: '1px solid #E2E8F0',
              borderRadius: '16px',
              overflow: 'hidden',
              boxShadow: '0 4px 18px rgba(15, 23, 42, 0.06)',
            }
      }
    >
      {/* Clean Minimal Header — Extra info hidden until ⓘ tapped */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.6rem',
          padding: '0.65rem 0.9rem',
          borderBottom: '1px solid #E2E8F0',
          backgroundColor: '#FFFFFF',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0, flex: 1 }}>
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to chats"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                border: 'none',
                backgroundColor: '#F1F5F9',
                color: '#0F172A',
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              <ArrowLeft size={17} />
            </button>
          )}
          {/* WhatsApp-style Profile Avatar */}
          {(() => {
            const avatarName = readOnly
              ? getParticipantName(room?.parent, 'Parent')
              : getParticipantName(counterpart, 'Direct Chat');
            const avatarSrc = readOnly
              ? getParticipantAvatar(room?.tutor) || getParticipantAvatar(room?.parent)
              : getParticipantAvatar(counterpart);

            return (
              <div style={{ position: 'relative', flexShrink: 0 }}>
                {avatarSrc ? (
                  <img
                    src={avatarSrc}
                    alt={avatarName}
                    style={{
                      width: '40px',
                      height: '40px',
                      borderRadius: '50%',
                      objectFit: 'cover',
                      border: '2px solid #99F6E4',
                      display: 'block',
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: '40px',
                      height: '40px',
                      borderRadius: '50%',
                      background: 'linear-gradient(135deg, #0F766E 0%, #059669 100%)',
                      color: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '0.86rem',
                      fontWeight: 800,
                      letterSpacing: '0.02em',
                      border: '2px solid #CCFBF1',
                    }}
                  >
                    {getInitials(avatarName)}
                  </div>
                )}
                {!readOnly && (
                  <span
                    title="Live chat active"
                    style={{
                      position: 'absolute',
                      right: '0',
                      bottom: '0',
                      width: '10px',
                      height: '10px',
                      borderRadius: '50%',
                      backgroundColor: '#22C55E',
                      border: '2px solid #FFFFFF',
                    }}
                  />
                )}
              </div>
            );
          })()}

          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '0.96rem', fontWeight: 800, color: '#0F172A', lineHeight: 1.2 }}>
              {readOnly
                ? `${getParticipantName(room?.parent, 'Parent')} ↔ ${getParticipantName(room?.tutor, 'Tutor')}`
                : getParticipantName(counterpart, 'Direct Chat')}
            </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.2rem' }}>
            {distanceLabel && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  color: '#065F46',
                  backgroundColor: '#ECFDF5',
                  border: '1px solid #A7F3D0',
                  padding: '0.15rem 0.5rem',
                  borderRadius: '999px',
                }}
              >
                <MapPin size={11} />
                {distanceLabel}
                {room?.parentLocality ? ` • ${room.parentLocality}` : ''}
              </span>
            )}
            {!readOnly && distanceLabel && (
              <span style={{ fontSize: '0.73rem', color: '#059669', fontWeight: 600 }}>
                {distanceLabel}
              </span>
            )}
            {readOnly && (
              <span
                style={{
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  color: '#475569',
                  backgroundColor: '#E2E8F0',
                  padding: '0.15rem 0.45rem',
                  borderRadius: '6px',
                }}
              >
                Read-only Admin View
              </span>
            )}
          </div>
          </div>
        </div>

        {/* Header Action Icons: Full-screen + Info */}
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}>
          <button
            type="button"
            onClick={() => setIsFullscreen((v) => !v)}
            aria-label={isFullscreen ? 'Exit full screen' : 'Full screen chat'}
            title={isFullscreen ? 'Exit Full Screen' : 'Full Screen'}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '34px',
              height: '34px',
              borderRadius: '50%',
              border: '1px solid',
              borderColor: isFullscreen ? '#99F6E4' : '#E2E8F0',
              backgroundColor: isFullscreen ? '#F0FDFA' : '#F8FAFC',
              color: isFullscreen ? '#0F766E' : '#475569',
              cursor: 'pointer',
            }}
          >
            {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>
          <button
            type="button"
            onClick={() => setShowInfo((v) => !v)}
            aria-label="Toggle chat info"
            title="Chat & Support Info"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '34px',
              height: '34px',
              borderRadius: '50%',
              border: '1px solid',
              borderColor: showInfo ? '#99F6E4' : '#E2E8F0',
              backgroundColor: showInfo ? '#F0FDFA' : '#F8FAFC',
              color: showInfo ? '#0F766E' : '#475569',
              cursor: 'pointer',
            }}
          >
            <Info size={17} />
          </button>
        </div>

        {/* Admin Read-only Direct Call / WhatsApp Links */}
        {readOnly && (
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            {room?.parent && (parentPhoneTel || parentPhoneWa) && (
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  backgroundColor: '#FFFFFF',
                  border: '1px solid #E2E8F0',
                  padding: '0.25rem 0.5rem',
                  borderRadius: '8px',
                  fontSize: '0.74rem',
                }}
              >
                <span style={{ fontWeight: 700, color: '#334155' }}>Parent:</span>
                {parentPhoneTel && (
                  <a
                    href={`tel:${parentPhoneTel}`}
                    style={{ color: '#0F766E', fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}
                  >
                    <Phone size={12} /> Call
                  </a>
                )}
                {parentPhoneWa && (
                  <a
                    href={`https://wa.me/${parentPhoneWa}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: '#16A34A', fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}
                  >
                    <MessageCircle size={12} /> WhatsApp
                  </a>
                )}
              </div>
            )}
            {room?.tutor && (tutorPhoneTel || tutorPhoneWa) && (
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  backgroundColor: '#FFFFFF',
                  border: '1px solid #E2E8F0',
                  padding: '0.25rem 0.5rem',
                  borderRadius: '8px',
                  fontSize: '0.74rem',
                }}
              >
                <span style={{ fontWeight: 700, color: '#334155' }}>Tutor:</span>
                {tutorPhoneTel && (
                  <a
                    href={`tel:${tutorPhoneTel}`}
                    style={{ color: '#0F766E', fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}
                  >
                    <Phone size={12} /> Call
                  </a>
                )}
                {tutorPhoneWa && (
                  <a
                    href={`https://wa.me/${tutorPhoneWa}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: '#16A34A', fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}
                  >
                    <MessageCircle size={12} /> WhatsApp
                  </a>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Collapsible Info Drawer (Hidden by default) */}
      {showInfo && (
        <div
          style={{
            padding: '0.75rem 0.95rem',
            backgroundColor: '#F0FDFA',
            borderBottom: '1px solid #CCFBF1',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.45rem',
            fontSize: '0.8rem',
            color: '#0F172A',
          }}
        >
          {(distanceLabel || room?.parentLocality) && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#065F46', fontWeight: 600 }}>
              <MapPin size={14} />
              <span>
                {[distanceLabel, room?.parentLocality].filter(Boolean).join(' • ')}
              </span>
            </div>
          )}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: '#0F766E', fontWeight: 600 }}>
              <ShieldCheck size={14} />
              Official Support Helpline
            </span>
            {supportTel ? (
              <a
                href={`tel:${supportTel}`}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  fontWeight: 700,
                  color: '#0F766E',
                  textDecoration: 'none',
                  backgroundColor: '#FFFFFF',
                  border: '1px solid #99F6E4',
                  padding: '0.2rem 0.6rem',
                  borderRadius: '999px',
                }}
              >
                <Phone size={12} />
                {supportPhone}
              </a>
            ) : (
              <span style={{ fontWeight: 700, color: '#0F766E' }}>{supportPhone}</span>
            )}
          </div>
        </div>
      )}

      {/* Messages List (Modern WhatsApp-style clean thread) */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '1rem 1.15rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.5rem',
          backgroundColor: '#EEF2F6',
          backgroundImage: 'radial-gradient(rgba(15, 118, 110, 0.08) 1px, transparent 1px)',
          backgroundSize: '18px 18px',
        }}
      >
        {loading ? (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem',
              color: '#64748B',
              padding: '2.5rem 0',
              fontSize: '0.88rem',
            }}
          >
            <Loader2 size={16} className="animate-spin" />
            Loading conversation...
          </div>
        ) : messages.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              color: '#64748B',
              padding: '2.5rem 1.25rem',
              fontSize: '0.86rem',
              backgroundColor: 'rgba(255,255,255,0.85)',
              borderRadius: '14px',
              margin: 'auto 0',
              border: '1px solid #E2E8F0',
            }}
          >
            {readOnly
              ? 'No messages in this chat room yet.'
              : 'Say hello 👋 Discuss class timings, subjects, and tuition fees directly here.'}
          </div>
        ) : (
          messages.map((msg) => {
            const isMine =
              !readOnly &&
              ((currentUserId && msg.senderId === currentUserId) || msg.senderRole === currentRole);
            const isParentMsg = msg.senderRole === 'PARENT';
            const alignRight = readOnly ? !isParentMsg : isMine;

            return (
              <div
                key={msg.id}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: alignRight ? 'flex-end' : 'flex-start',
                }}
              >
                <div
                  style={{
                    maxWidth: '78%',
                    minWidth: '84px',
                    padding: '0.5rem 0.8rem 0.35rem',
                    borderRadius: alignRight
                      ? '16px 16px 4px 16px'
                      : '16px 16px 16px 4px',
                    backgroundColor: isMine
                      ? '#0F766E'
                      : readOnly
                        ? isParentMsg
                          ? '#FFFFFF'
                          : '#DBEAFE'
                        : '#FFFFFF',
                    color: isMine ? '#FFFFFF' : '#0F172A',
                    border: isMine ? 'none' : '1px solid rgba(15, 23, 42, 0.06)',
                    fontSize: '0.9rem',
                    lineHeight: 1.45,
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                    boxShadow: isMine
                      ? '0 2px 6px rgba(15, 118, 110, 0.22)'
                      : '0 1px 3px rgba(15, 23, 42, 0.06)',
                  }}
                >
                  {readOnly && (
                    <div
                      style={{
                        fontSize: '0.66rem',
                        fontWeight: 800,
                        color: isParentMsg ? '#0F766E' : '#1D4ED8',
                        marginBottom: '0.15rem',
                      }}
                    >
                      {msg.senderName} • {msg.senderRole}
                    </div>
                  )}
                  {(() => {
                    const mapUrl = extractMapUrl(msg.content);
                    if (!mapUrl) return <div>{msg.content}</div>;
                    const labelLine = msg.content.replace(mapUrl, '').replace(/^📍\s*/, '').trim();
                    return (
                      <a
                        href={mapUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.2rem',
                          padding: '0.5rem 0.7rem',
                          borderRadius: '10px',
                          textDecoration: 'none',
                          backgroundColor: isMine ? 'rgba(255,255,255,0.16)' : '#ECFDF5',
                          color: isMine ? '#FFFFFF' : '#065F46',
                          border: isMine ? '1px solid rgba(255,255,255,0.28)' : '1px solid #A7F3D0',
                          fontSize: '0.82rem',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 800 }}>
                          <MapPin size={15} style={{ flexShrink: 0 }} />
                          <span>Shared Location</span>
                          <ExternalLink size={12} style={{ flexShrink: 0, opacity: 0.85, marginLeft: 'auto' }} />
                        </div>
                        {labelLine && (
                          <div style={{ fontSize: '0.74rem', opacity: 0.9, lineHeight: 1.3 }}>
                            {labelLine}
                          </div>
                        )}
                      </a>
                    );
                  })()}
                  <div
                    style={{
                      fontSize: '0.63rem',
                      color: isMine ? 'rgba(255,255,255,0.78)' : '#94A3B8',
                      textAlign: 'right',
                      marginTop: '0.2rem',
                      lineHeight: 1,
                    }}
                  >
                    {formatTime(msg.createdAt)} {isMine ? '✓✓' : ''}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Error Notice */}
      {error && (
        <div
          style={{
            padding: '0.45rem 0.9rem',
            backgroundColor: '#FEF2F2',
            borderTop: '1px solid #FECACA',
            color: '#B91C1C',
            fontSize: '0.78rem',
            fontWeight: 600,
          }}
        >
          {error}
        </div>
      )}

      {/* Interactive Map Picker Modal */}
      {!readOnly && showLocationPicker && (
        <ChatLocationPicker
          onClose={() => setShowLocationPicker(false)}
          onSend={handleConfirmLocationFromMap}
        />
      )}

      {/* Modern Pill Composer (Hidden in readOnly mode) */}
      {!readOnly && (
        <form
          onSubmit={handleSend}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.55rem',
            padding: '0.65rem 0.85rem',
            borderTop: '1px solid #E2E8F0',
            backgroundColor: '#FFFFFF',
          }}
        >
          <button
            type="button"
            onClick={handleShareLocation}
            disabled={sending}
            title="Pick & share location on map"
            aria-label="Share location"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '40px',
              height: '40px',
              borderRadius: '50%',
              border: '1px solid #CBD5E1',
              backgroundColor: '#F8FAFC',
              color: '#0F766E',
              cursor: sending ? 'not-allowed' : 'pointer',
              flexShrink: 0,
            }}
          >
            <MapPin size={17} />
          </button>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value.slice(0, CHAT_MAX_MESSAGE_LENGTH))}
            onKeyDown={handleKeyDown}
            placeholder="Write a message..."
            maxLength={CHAT_MAX_MESSAGE_LENGTH}
            rows={1}
            style={{
              flex: 1,
              resize: 'none',
              border: '1.5px solid #CBD5E1',
              borderRadius: '999px',
              padding: '0.62rem 1.05rem',
              fontSize: '0.9rem',
              lineHeight: 1.35,
              outline: 'none',
              fontFamily: 'inherit',
              color: '#0F172A',
              backgroundColor: '#F8FAFC',
              height: '42px',
              boxSizing: 'border-box',
              overflow: 'hidden',
            }}
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            aria-label="Send message"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '42px',
              height: '42px',
              borderRadius: '50%',
              border: 'none',
              backgroundColor: sending || !input.trim() ? '#CBD5E1' : '#0F766E',
              color: '#FFFFFF',
              cursor: sending || !input.trim() ? 'not-allowed' : 'pointer',
              flexShrink: 0,
              boxShadow: sending || !input.trim() ? 'none' : '0 3px 10px rgba(15, 118, 110, 0.32)',
              transition: 'all 0.15s ease',
            }}
          >
            {sending ? <Loader2 size={17} className="animate-spin" /> : <Send size={17} />}
          </button>
        </form>
      )}
    </div>
  );
}
