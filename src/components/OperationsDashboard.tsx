'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  MessageSquare,
  Users,
  GraduationCap,
  Settings,
  LogOut,
  RefreshCw,
  Search,
  Phone,
  ExternalLink,
  Trash2,
  CheckCircle2,
  ShieldCheck,
  XCircle,
  Clock,
  Menu,
  X,
  Save,
} from 'lucide-react';
import { getSessionWithExpiry, clearSession, SESSION_KEYS } from '@/lib/session';
import ChatBox from '@/components/ChatBox';
import { DEFAULT_SUPPORT_PHONE } from '@/lib/constants';

export type AdminTab = 'OVERVIEW' | 'LIVE_CHATS' | 'TUTORS' | 'PARENTS' | 'SETTINGS';

interface ChatRoomItem {
  id: string;
  approxDistanceKm: number | null;
  parentLocality: string | null;
  messageCount: number;
  parentUnreadCount: number;
  tutorUnreadCount: number;
  lastMessageText: string | null;
  lastMessageAt: string;
  parent?: { id: string; name: string; phone?: string | null; email?: string | null };
  tutor?: {
    id: string;
    userId?: string;
    subjects?: string | string[] | null;
    serviceAreas?: string | string[] | null;
    user?: { id?: string; name?: string; phone?: string | null; email?: string | null };
  };
}

interface TutorItem {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  status: string;
  isVerified: boolean;
  isAvailable?: boolean;
  highestDegree?: string;
  experienceYears?: number;
  teachingMode?: string;
  subjects?: string[];
  serviceAreas?: string[];
  formattedAddress?: string;
  createdAt?: string;
}

interface ParentItem {
  id: string;
  name: string;
  email: string;
  phone: string;
  createdAt: string;
  emailVerified: boolean;
}

interface PlatformConfigData {
  baseVerificationFee: number;
  isOfferActive: boolean;
  offerDiscountPercent: number;
  offerTitle: string;
  offerSubtext: string;
  officeAddress: string;
  helplinePhones: string;
  supportEmail: string;
  mapProvider: string;
}

function cleanPhone(phone?: string | null): string {
  return (phone || '').replace(/\D/g, '').slice(-10);
}

function formatDate(iso?: string): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '—';
  }
}

export function OperationsDashboard() {
  const router = useRouter();
  const [adminUser, setAdminUser] = useState<{ name: string; email: string } | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [activeTab, setActiveTab] = useState<AdminTab>('OVERVIEW');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [chats, setChats] = useState<ChatRoomItem[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [tutors, setTutors] = useState<TutorItem[]>([]);
  const [parents, setParents] = useState<ParentItem[]>([]);
  const [config, setConfig] = useState<PlatformConfigData>({
    baseVerificationFee: 999,
    isOfferActive: true,
    offerDiscountPercent: 100,
    offerTitle: 'Academic Session Special Drive',
    offerSubtext: '100% Verification Fee Waiver',
    officeAddress: 'M24 Ground Floor, Old DLF Colony, Sector 14, Gurugram, Haryana 122001',
    helplinePhones: DEFAULT_SUPPORT_PHONE,
    supportEmail: 'info@sssamacademy.com',
    mapProvider: 'GOOGLE_MAPS',
  });

  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [tutorFilter, setTutorFilter] = useState<string>('ALL');
  const [tutorSearch, setTutorSearch] = useState('');
  const [parentSearch, setParentSearch] = useState('');
  const [chatSearch, setChatSearch] = useState('');
  const [savingConfig, setSavingConfig] = useState(false);

  const showToast = (text: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    const saved = getSessionWithExpiry<any>(SESSION_KEYS.ADMIN);
    if (!saved) {
      router.replace('/admin/login');
      return;
    }
    setAdminUser({ name: saved.name || 'Admin', email: saved.email || '' });
    setCheckingAuth(false);
  }, [router]);

  const fetchChats = useCallback(async () => {
    try {
      const res = await fetch('/api/chat/rooms', { cache: 'no-store' });
      if (res.status === 401) {
        clearSession(SESSION_KEYS.ADMIN);
        router.replace('/admin/login');
        return;
      }
      const data = await res.json();
      if (data.success && Array.isArray(data.rooms)) {
        setChats(data.rooms);
      }
    } catch {}
  }, [router]);

  const fetchTutors = useCallback(async () => {
    try {
      const res = await fetch('/api/tutors/list?includeAll=true', { cache: 'no-store' });
      const data = await res.json();
      if (Array.isArray(data.tutors)) {
        setTutors(data.tutors);
      }
    } catch {}
  }, []);

  const fetchParents = useCallback(async () => {
    try {
      const res = await fetch('/api/parents/list', { cache: 'no-store' });
      const data = await res.json();
      if (data.success && Array.isArray(data.parents)) {
        setParents(data.parents);
      }
    } catch {}
  }, []);

  const fetchConfig = useCallback(async () => {
    try {
      const res = await fetch('/api/config/global', { cache: 'no-store' });
      const data = await res.json();
      if (data.success && data.config) {
        setConfig((prev) => ({ ...prev, ...data.config }));
      }
    } catch {}
  }, []);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    await Promise.all([fetchChats(), fetchTutors(), fetchParents(), fetchConfig()]);
    setLoading(false);
  }, [fetchChats, fetchTutors, fetchParents, fetchConfig]);

  useEffect(() => {
    if (!checkingAuth && adminUser) {
      refreshAll();
    }
  }, [checkingAuth, adminUser, refreshAll]);

  const handleLogout = async () => {
    clearSession(SESSION_KEYS.ADMIN);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {}
    router.replace('/admin/login');
  };

  const handleDeleteRoom = async (roomId: string) => {
    if (!confirm('Delete this chat room and all its messages?')) return;
    try {
      const res = await fetch(`/api/chat/rooms/${roomId}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        setChats((prev) => prev.filter((r) => r.id !== roomId));
        if (selectedRoomId === roomId) setSelectedRoomId(null);
        showToast('Chat room deleted.');
      } else {
        showToast(data.error || 'Could not delete chat.', 'err');
      }
    } catch {
      showToast('Network error deleting chat.', 'err');
    }
  };

  const handleUpdateTutorStatus = async (tutorId: string, status: string, isVerified: boolean) => {
    try {
      const res = await fetch(`/api/admin/tutors/${tutorId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, isVerified }),
      });
      const data = await res.json();
      if (data.success) {
        setTutors((prev) =>
          prev.map((t) => (t.id === tutorId ? { ...t, status, isVerified } : t))
        );
        showToast(`Tutor status updated to ${status.replace('_', ' ')}.`);
      } else {
        showToast(data.error || 'Failed to update tutor.', 'err');
      }
    } catch {
      showToast('Network error updating tutor.', 'err');
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      const res = await fetch('/api/config/global', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      const data = await res.json();
      if (data.success) {
        showToast('Settings saved successfully.');
      } else {
        showToast(data.error || 'Failed to save settings.', 'err');
      }
    } catch {
      showToast('Network error saving settings.', 'err');
    } finally {
      setSavingConfig(false);
    }
  };

  const verifiedCount = useMemo(() => tutors.filter((t) => t.status === 'ACTIVE_VERIFIED').length, [tutors]);
  const pendingCount = useMemo(
    () => tutors.filter((t) => t.status === 'PENDING_INTERVIEW' || t.status === 'INTERVIEW_SCHEDULED').length,
    [tutors]
  );

  const filteredChats = useMemo(() => {
    const q = chatSearch.trim().toLowerCase();
    if (!q) return chats;
    return chats.filter(
      (r) =>
        (r.parent?.name || '').toLowerCase().includes(q) ||
        (r.tutor?.user?.name || '').toLowerCase().includes(q) ||
        (r.parentLocality || '').toLowerCase().includes(q)
    );
  }, [chats, chatSearch]);

  const filteredTutors = useMemo(() => {
    const q = tutorSearch.trim().toLowerCase();
    return tutors.filter((t) => {
      if (tutorFilter !== 'ALL' && t.status !== tutorFilter) return false;
      if (!q) return true;
      return (
        (t.name || '').toLowerCase().includes(q) ||
        (t.email || '').toLowerCase().includes(q) ||
        (t.phone || '').toLowerCase().includes(q) ||
        (t.formattedAddress || '').toLowerCase().includes(q)
      );
    });
  }, [tutors, tutorFilter, tutorSearch]);

  const filteredParents = useMemo(() => {
    const q = parentSearch.trim().toLowerCase();
    if (!q) return parents;
    return parents.filter(
      (p) =>
        (p.name || '').toLowerCase().includes(q) ||
        (p.email || '').toLowerCase().includes(q) ||
        (p.phone || '').toLowerCase().includes(q)
    );
  }, [parents, parentSearch]);

  if (checkingAuth) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#475569' }}>
        Loading Admin Portal...
      </div>
    );
  }

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ReactNode; badge?: string | number }> = [
    { id: 'OVERVIEW', label: 'Overview', icon: <LayoutDashboard size={17} /> },
    { id: 'LIVE_CHATS', label: 'Live Chats', icon: <MessageSquare size={17} />, badge: chats.length },
    { id: 'TUTORS', label: 'Tutors', icon: <GraduationCap size={17} />, badge: tutors.length },
    { id: 'PARENTS', label: 'Parents', icon: <Users size={17} />, badge: parents.length },
    { id: 'SETTINGS', label: 'Settings', icon: <Settings size={17} /> },
  ];

  const switchTab = (tab: AdminTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <div className="admin-shell" style={{ minHeight: '100vh', backgroundColor: '#F8FAFC', display: 'flex', fontFamily: 'inherit', position: 'relative' }}>
      <style jsx>{`
        .admin-sidebar {
          width: 250px;
          min-width: 250px;
          background-color: #FFFFFF;
          border-right: 1px solid #E2E8F0;
          display: flex;
          flex-direction: column;
          padding: 1.25rem 1rem;
          position: sticky;
          top: 0;
          height: 100vh;
          box-sizing: border-box;
          z-index: 60;
          overflow-y: auto;
        }
        .admin-mobile-only {
          display: none;
        }
        .admin-backdrop {
          display: none;
        }
        @media (max-width: 900px) {
          .admin-sidebar {
            position: fixed;
            left: 0;
            top: 0;
            bottom: 0;
            height: 100dvh;
            max-width: 82vw;
            width: 268px;
            min-width: 0;
            transform: translateX(-105%);
            transition: transform 0.25s cubic-bezier(0.4, 0, 0.2, 1);
            box-shadow: 0 20px 50px rgba(15, 23, 42, 0.25);
          }
          .admin-sidebar.open {
            transform: translateX(0);
          }
          .admin-mobile-only {
            display: inline-flex;
          }
          .admin-backdrop {
            display: block;
            position: fixed;
            inset: 0;
            background-color: rgba(15, 23, 42, 0.5);
            backdrop-filter: blur(2px);
            z-index: 50;
          }
        }
      `}</style>

      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="admin-backdrop"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close sidebar overlay"
        />
      )}

      {/* Clean Single Admin Sidebar */}
      <aside className={`admin-sidebar${mobileMenuOpen ? ' open' : ''}`}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.2rem 0.6rem', borderRadius: '999px', backgroundColor: '#ECFDF5', color: '#0F6E56', fontSize: '0.68rem', fontWeight: 800, marginBottom: '0.35rem' }}>
              <ShieldCheck size={12} /> ADMIN PORTAL
            </div>
            <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: '#0F172A' }}>TuitionForHome</h2>
            <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: '#64748B' }}>SSSAM Academy</p>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="admin-mobile-only"
            aria-label="Close menu"
            style={{
              alignItems: 'center',
              justifyContent: 'center',
              width: '34px',
              height: '34px',
              background: '#F1F5F9',
              border: '1px solid #CBD5E1',
              borderRadius: '8px',
              cursor: 'pointer',
              color: '#0F172A',
              flexShrink: 0,
            }}
          >
            <X size={18} />
          </button>
        </div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', flex: 1 }}>
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => switchTab(item.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  width: '100%',
                  padding: '0.7rem 0.85rem',
                  borderRadius: '10px',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '0.88rem',
                  fontWeight: 700,
                  backgroundColor: active ? '#0F6E56' : 'transparent',
                  color: active ? '#FFFFFF' : '#334155',
                  textAlign: 'left',
                  transition: 'all 0.15s ease',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                  {item.icon}
                  {item.label}
                </span>
                {item.badge !== undefined && (
                  <span
                    style={{
                      fontSize: '0.7rem',
                      fontWeight: 800,
                      padding: '1px 7px',
                      borderRadius: '999px',
                      backgroundColor: active ? 'rgba(255,255,255,0.22)' : '#F1F5F9',
                      color: active ? '#FFFFFF' : '#475569',
                    }}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: '0.9rem', marginTop: '0.75rem' }}>
          <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#0F172A' }}>{adminUser?.name}</div>
          <div style={{ fontSize: '0.73rem', color: '#64748B', marginBottom: '0.65rem' }}>{adminUser?.email}</div>
          <button
            type="button"
            onClick={handleLogout}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem',
              padding: '0.55rem',
              borderRadius: '8px',
              border: '1px solid #FECACA',
              backgroundColor: '#FEF2F2',
              color: '#B91C1C',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <LogOut size={14} /> Log Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main style={{ flex: 1, minWidth: 0, padding: '1.5rem clamp(1rem, 3vw, 2rem)' }}>
        {/* Header Bar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="admin-mobile-only"
              aria-label="Toggle menu"
              style={{
                alignItems: 'center',
                justifyContent: 'center',
                padding: '0.5rem',
                borderRadius: '8px',
                border: '1px solid #CBD5E1',
                backgroundColor: '#FFFFFF',
                color: '#0F172A',
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
            <div>
              <h1 style={{ margin: 0, fontSize: '1.45rem', fontWeight: 800, color: '#0F172A' }}>
                {activeTab === 'OVERVIEW' && 'Admin Overview'}
                {activeTab === 'LIVE_CHATS' && 'Live Parent ↔ Tutor Chats'}
                {activeTab === 'TUTORS' && 'Tutors Management'}
                {activeTab === 'PARENTS' && 'Parents Directory'}
                {activeTab === 'SETTINGS' && 'Platform Settings'}
              </h1>
              <p style={{ margin: '2px 0 0', fontSize: '0.83rem', color: '#64748B' }}>
                {activeTab === 'OVERVIEW' && 'Direct chat platform summary — no middleman calling desks.'}
                {activeTab === 'LIVE_CHATS' && 'Read-only view of all conversations with direct Call & WhatsApp support links.'}
                {activeTab === 'TUTORS' && 'Verify, suspend, and inspect tutor profiles & locations.'}
                {activeTab === 'PARENTS' && 'View registered parents and contact numbers.'}
                {activeTab === 'SETTINGS' && 'Update official support helpline, address, and verification drive settings.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={refreshAll}
            disabled={loading}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.5rem 0.9rem',
              borderRadius: '8px',
              border: '1px solid #CBD5E1',
              backgroundColor: '#FFFFFF',
              color: '#0F172A',
              fontSize: '0.82rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <RefreshCw size={14} /> {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>

        {toast && (
          <div
            style={{
              marginBottom: '1rem',
              padding: '0.75rem 1rem',
              borderRadius: '10px',
              fontSize: '0.85rem',
              fontWeight: 700,
              backgroundColor: toast.type === 'ok' ? '#ECFDF5' : '#FEF2F2',
              color: toast.type === 'ok' ? '#065F46' : '#991B1B',
              border: `1px solid ${toast.type === 'ok' ? '#A7F3D0' : '#FECACA'}`,
            }}
          >
            {toast.text}
          </div>
        )}

        {/* TAB: OVERVIEW */}
        {activeTab === 'OVERVIEW' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '1rem' }}>
              {[
                { label: 'Live Chats', value: chats.length, sub: 'Direct Parent ↔ Tutor rooms', color: '#0F6E56', tab: 'LIVE_CHATS' as AdminTab },
                { label: 'Verified Tutors', value: verifiedCount, sub: `${tutors.length} total tutors`, color: '#2563EB', tab: 'TUTORS' as AdminTab },
                { label: 'Pending Review', value: pendingCount, sub: 'Awaiting approval', color: '#D97706', tab: 'TUTORS' as AdminTab },
                { label: 'Registered Parents', value: parents.length, sub: 'With verified email login', color: '#7C3AED', tab: 'PARENTS' as AdminTab },
              ].map((card) => (
                <button
                  key={card.label}
                  type="button"
                  onClick={() => switchTab(card.tab)}
                  style={{
                    textAlign: 'left',
                    padding: '1.25rem',
                    borderRadius: '14px',
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E2E8F0',
                    cursor: 'pointer',
                    boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
                  }}
                >
                  <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    {card.label}
                  </div>
                  <div style={{ fontSize: '2.1rem', fontWeight: 800, color: card.color, margin: '0.35rem 0' }}>{card.value}</div>
                  <div style={{ fontSize: '0.78rem', color: '#64748B' }}>{card.sub}</div>
                </button>
              ))}
            </div>

            <div style={{ backgroundColor: '#FFFFFF', borderRadius: '14px', border: '1px solid #E2E8F0', padding: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: '#0F172A' }}>Recent Direct Chats</h3>
                <button
                  type="button"
                  onClick={() => switchTab('LIVE_CHATS')}
                  style={{ background: 'none', border: 'none', color: '#0F6E56', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer' }}
                >
                  View All →
                </button>
              </div>
              {chats.length === 0 ? (
                <p style={{ margin: 0, fontSize: '0.86rem', color: '#64748B' }}>No active chats yet.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {chats.slice(0, 5).map((r) => (
                    <div
                      key={r.id}
                      onClick={() => {
                        setSelectedRoomId(r.id);
                        switchTab('LIVE_CHATS');
                      }}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '0.7rem 0.9rem',
                        borderRadius: '10px',
                        border: '1px solid #E2E8F0',
                        cursor: 'pointer',
                        backgroundColor: '#F8FAFC',
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#0F172A' }}>
                          {r.parent?.name || 'Parent'} ↔ {r.tutor?.user?.name || 'Tutor'}
                        </div>
                        <div style={{ fontSize: '0.76rem', color: '#64748B' }}>
                          {r.lastMessageText || 'No messages yet'}
                        </div>
                      </div>
                      <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#0F6E56' }}>{r.messageCount} msgs</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB: LIVE CHATS */}
        {activeTab === 'LIVE_CHATS' && (
          <div style={{ display: 'grid', gridTemplateColumns: selectedRoomId ? 'minmax(260px, 340px) 1fr' : '1fr', gap: '1rem', alignItems: 'start' }}>
            <div style={{ backgroundColor: '#FFFFFF', borderRadius: '14px', border: '1px solid #E2E8F0', overflow: 'hidden' }}>
              <div style={{ padding: '0.85rem', borderBottom: '1px solid #E2E8F0' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.45rem 0.7rem', borderRadius: '8px', border: '1px solid #CBD5E1', backgroundColor: '#F8FAFC' }}>
                  <Search size={14} color="#64748B" />
                  <input
                    value={chatSearch}
                    onChange={(e) => setChatSearch(e.target.value)}
                    placeholder="Search parent, tutor, area..."
                    style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: '0.82rem', width: '100%' }}
                  />
                </div>
              </div>
              {filteredChats.length === 0 ? (
                <div style={{ padding: '2rem 1rem', textAlign: 'center', fontSize: '0.86rem', color: '#64748B' }}>
                  All Direct Chats ({chats.length}) — no chats match.
                </div>
              ) : (
                <div style={{ maxHeight: '620px', overflowY: 'auto' }}>
                  {filteredChats.map((r) => {
                    const selected = selectedRoomId === r.id;
                    return (
                      <div
                        key={r.id}
                        onClick={() => setSelectedRoomId(r.id)}
                        style={{
                          padding: '0.85rem 1rem',
                          borderBottom: '1px solid #F1F5F9',
                          cursor: 'pointer',
                          backgroundColor: selected ? '#ECFDF5' : '#FFFFFF',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                          <span style={{ fontSize: '0.86rem', fontWeight: 700, color: '#0F172A' }}>
                            {r.parent?.name || 'Parent'} ↔ {r.tutor?.user?.name || 'Tutor'}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteRoom(r.id);
                            }}
                            title="Delete Chat"
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#DC2626', padding: '2px' }}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                        <div style={{ fontSize: '0.76rem', color: '#64748B', marginTop: '0.2rem' }}>
                          {r.approxDistanceKm != null ? `~${r.approxDistanceKm.toFixed(1)} km` : 'Distance N/A'}
                          {r.parentLocality ? ` • ${r.parentLocality}` : ''} • {r.messageCount} msgs
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#475569', marginTop: '0.25rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {r.lastMessageText || 'No messages yet'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {selectedRoomId && (
              <div style={{ backgroundColor: '#FFFFFF', borderRadius: '14px', border: '1px solid #E2E8F0', overflow: 'hidden', minHeight: '520px' }}>
                <ChatBox roomId={selectedRoomId} currentRole="SUPER_ADMIN" readOnly />
              </div>
            )}
          </div>
        )}

        {/* TAB: TUTORS */}
        {activeTab === 'TUTORS' && (
          <div style={{ backgroundColor: '#FFFFFF', borderRadius: '14px', border: '1px solid #E2E8F0', overflow: 'hidden' }}>
            <div style={{ padding: '1rem', borderBottom: '1px solid #E2E8F0', display: 'flex', flexWrap: 'wrap', gap: '0.75rem', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.45rem 0.75rem', borderRadius: '8px', border: '1px solid #CBD5E1', backgroundColor: '#F8FAFC', minWidth: '240px', flex: '1 1 240px', maxWidth: '380px' }}>
                <Search size={15} color="#64748B" />
                <input
                  value={tutorSearch}
                  onChange={(e) => setTutorSearch(e.target.value)}
                  placeholder="Search tutor name, email, phone, area..."
                  style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: '0.84rem', width: '100%' }}
                />
              </div>
              <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                {['ALL', 'ACTIVE_VERIFIED', 'PENDING_INTERVIEW', 'SUSPENDED'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setTutorFilter(st)}
                    style={{
                      padding: '0.38rem 0.75rem',
                      borderRadius: '999px',
                      border: '1px solid',
                      borderColor: tutorFilter === st ? '#0F6E56' : '#CBD5E1',
                      backgroundColor: tutorFilter === st ? '#0F6E56' : '#FFFFFF',
                      color: tutorFilter === st ? '#FFFFFF' : '#334155',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {st === 'ALL' ? 'All' : st === 'ACTIVE_VERIFIED' ? 'Verified' : st === 'PENDING_INTERVIEW' ? 'Pending' : 'Suspended'}
                  </button>
                ))}
              </div>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                <thead>
                  <tr style={{ backgroundColor: '#F8FAFC', textAlign: 'left', color: '#475569', fontSize: '0.75rem', textTransform: 'uppercase' }}>
                    <th style={{ padding: '0.75rem 1rem' }}>Tutor</th>
                    <th style={{ padding: '0.75rem 1rem' }}>Location</th>
                    <th style={{ padding: '0.75rem 1rem' }}>Status</th>
                    <th style={{ padding: '0.75rem 1rem' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTutors.map((t) => {
                    const p = cleanPhone(t.phone);
                    return (
                      <tr key={t.id} style={{ borderTop: '1px solid #F1F5F9' }}>
                        <td style={{ padding: '0.8rem 1rem' }}>
                          <div style={{ fontWeight: 700, color: '#0F172A' }}>{t.name}</div>
                          <div style={{ fontSize: '0.75rem', color: '#64748B' }}>{t.highestDegree || 'Educator'} • {t.phone || t.email || '—'}</div>
                        </td>
                        <td style={{ padding: '0.8rem 1rem', color: '#475569', fontSize: '0.8rem' }}>
                          {t.formattedAddress || (Array.isArray(t.serviceAreas) ? t.serviceAreas.slice(0, 2).join(', ') : '—')}
                        </td>
                        <td style={{ padding: '0.8rem 1rem' }}>
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.25rem',
                              padding: '0.2rem 0.55rem',
                              borderRadius: '999px',
                              fontSize: '0.72rem',
                              fontWeight: 800,
                              backgroundColor: t.status === 'ACTIVE_VERIFIED' ? '#ECFDF5' : t.status === 'SUSPENDED' ? '#FEF2F2' : '#FFFBEB',
                              color: t.status === 'ACTIVE_VERIFIED' ? '#065F46' : t.status === 'SUSPENDED' ? '#991B1B' : '#92400E',
                            }}
                          >
                            {t.status === 'ACTIVE_VERIFIED' ? <CheckCircle2 size={12} /> : t.status === 'SUSPENDED' ? <XCircle size={12} /> : <Clock size={12} />}
                            {(t.status || 'PENDING_INTERVIEW').replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td style={{ padding: '0.8rem 1rem' }}>
                          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
                            <Link
                              href={`/admin/tutors/${t.id}`}
                              style={{ padding: '0.32rem 0.6rem', borderRadius: '6px', border: '1px solid #CBD5E1', color: '#0F172A', textDecoration: 'none', fontSize: '0.74rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                            >
                              KYC / Edit <ExternalLink size={11} />
                            </Link>
                            {t.status !== 'ACTIVE_VERIFIED' && (
                              <button
                                type="button"
                                onClick={() => handleUpdateTutorStatus(t.id, 'ACTIVE_VERIFIED', true)}
                                style={{ padding: '0.32rem 0.6rem', borderRadius: '6px', border: 'none', backgroundColor: '#0F6E56', color: '#FFFFFF', fontSize: '0.74rem', fontWeight: 700, cursor: 'pointer' }}
                              >
                                Approve
                              </button>
                            )}
                            {t.status === 'ACTIVE_VERIFIED' && (
                              <button
                                type="button"
                                onClick={() => handleUpdateTutorStatus(t.id, 'SUSPENDED', false)}
                                style={{ padding: '0.32rem 0.6rem', borderRadius: '6px', border: '1px solid #FECACA', backgroundColor: '#FEF2F2', color: '#991B1B', fontSize: '0.74rem', fontWeight: 700, cursor: 'pointer' }}
                              >
                                Suspend
                              </button>
                            )}
                            {p && (
                              <a
                                href={`tel:+91${p}`}
                                style={{ padding: '0.32rem 0.5rem', borderRadius: '6px', border: '1px solid #CBD5E1', color: '#0F6E56', display: 'inline-flex', alignItems: 'center' }}
                                title="Call Tutor"
                              >
                                <Phone size={12} />
                              </a>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredTutors.length === 0 && (
                    <tr>
                      <td colSpan={4} style={{ padding: '2rem', textAlign: 'center', color: '#64748B' }}>No tutors found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB: PARENTS */}
        {activeTab === 'PARENTS' && (
          <div style={{ backgroundColor: '#FFFFFF', borderRadius: '14px', border: '1px solid #E2E8F0', overflow: 'hidden' }}>
            <div style={{ padding: '1rem', borderBottom: '1px solid #E2E8F0' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.45rem 0.75rem', borderRadius: '8px', border: '1px solid #CBD5E1', backgroundColor: '#F8FAFC', maxWidth: '380px' }}>
                <Search size={15} color="#64748B" />
                <input
                  value={parentSearch}
                  onChange={(e) => setParentSearch(e.target.value)}
                  placeholder="Search parent name, email, phone..."
                  style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: '0.84rem', width: '100%' }}
                />
              </div>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                <thead>
                  <tr style={{ backgroundColor: '#F8FAFC', textAlign: 'left', color: '#475569', fontSize: '0.75rem', textTransform: 'uppercase' }}>
                    <th style={{ padding: '0.75rem 1rem' }}>Parent</th>
                    <th style={{ padding: '0.75rem 1rem' }}>Phone</th>
                    <th style={{ padding: '0.75rem 1rem' }}>Joined</th>
                    <th style={{ padding: '0.75rem 1rem' }}>Contact</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredParents.map((p) => {
                    const num = cleanPhone(p.phone);
                    return (
                      <tr key={p.id} style={{ borderTop: '1px solid #F1F5F9' }}>
                        <td style={{ padding: '0.8rem 1rem' }}>
                          <div style={{ fontWeight: 700, color: '#0F172A' }}>{p.name}</div>
                          <div style={{ fontSize: '0.75rem', color: '#64748B' }}>{p.email}</div>
                        </td>
                        <td style={{ padding: '0.8rem 1rem', color: '#334155', fontWeight: 600 }}>{p.phone}</td>
                        <td style={{ padding: '0.8rem 1rem', color: '#64748B' }}>{formatDate(p.createdAt)}</td>
                        <td style={{ padding: '0.8rem 1rem' }}>
                          {num ? (
                            <div style={{ display: 'flex', gap: '0.4rem' }}>
                              <a href={`tel:+91${num}`} style={{ padding: '0.32rem 0.6rem', borderRadius: '6px', border: '1px solid #CBD5E1', color: '#0F6E56', textDecoration: 'none', fontSize: '0.74rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                                <Phone size={12} /> Call
                              </a>
                              <a href={`https://wa.me/91${num}`} target="_blank" rel="noopener noreferrer" style={{ padding: '0.32rem 0.6rem', borderRadius: '6px', backgroundColor: '#25D366', color: '#FFFFFF', textDecoration: 'none', fontSize: '0.74rem', fontWeight: 700 }}>
                                WhatsApp
                              </a>
                            </div>
                          ) : (
                            <span style={{ fontSize: '0.75rem', color: '#94A3B8' }}>No phone</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {filteredParents.length === 0 && (
                    <tr>
                      <td colSpan={4} style={{ padding: '2rem', textAlign: 'center', color: '#64748B' }}>No parents registered yet.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB: SETTINGS */}
        {activeTab === 'SETTINGS' && (
          <form onSubmit={handleSaveConfig} style={{ backgroundColor: '#FFFFFF', borderRadius: '14px', border: '1px solid #E2E8F0', padding: '1.5rem', maxWidth: '640px', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>Official Support Helpline</label>
              <input
                value={config.helplinePhones}
                onChange={(e) => setConfig({ ...config, helplinePhones: e.target.value })}
                style={{ width: '100%', padding: '0.6rem 0.8rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.88rem', boxSizing: 'border-box' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>Support Email</label>
              <input
                value={config.supportEmail}
                onChange={(e) => setConfig({ ...config, supportEmail: e.target.value })}
                style={{ width: '100%', padding: '0.6rem 0.8rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.88rem', boxSizing: 'border-box' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>Office Address</label>
              <input
                value={config.officeAddress}
                onChange={(e) => setConfig({ ...config, officeAddress: e.target.value })}
                style={{ width: '100%', padding: '0.6rem 0.8rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.88rem', boxSizing: 'border-box' }}
              />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>Base Verification Fee (₹)</label>
                <input
                  type="number"
                  value={config.baseVerificationFee}
                  onChange={(e) => setConfig({ ...config, baseVerificationFee: Number(e.target.value) })}
                  style={{ width: '100%', padding: '0.6rem 0.8rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.88rem', boxSizing: 'border-box' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>Discount (%)</label>
                <input
                  type="number"
                  value={config.offerDiscountPercent}
                  onChange={(e) => setConfig({ ...config, offerDiscountPercent: Number(e.target.value) })}
                  style={{ width: '100%', padding: '0.6rem 0.8rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.88rem', boxSizing: 'border-box' }}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={savingConfig}
              style={{
                alignSelf: 'flex-start',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.65rem 1.25rem',
                borderRadius: '10px',
                border: 'none',
                backgroundColor: '#0F6E56',
                color: '#FFFFFF',
                fontWeight: 700,
                fontSize: '0.88rem',
                cursor: 'pointer',
              }}
            >
              <Save size={15} /> {savingConfig ? 'Saving...' : 'Save Settings'}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}

export default OperationsDashboard;
