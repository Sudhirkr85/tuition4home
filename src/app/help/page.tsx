'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import {
  HelpCircle,
  Users,
  GraduationCap,
  MessageCircle,
  Wallet,
  AlertTriangle,
  ChevronRight,
  ArrowLeft,
  CheckCircle2,
  Phone,
  Send,
  Loader2,
} from 'lucide-react';

interface HelpTopic {
  id: string;
  label: string;
  desc: string;
  icon: React.ReactNode;
  color: string;
  bg: string;
  answerTitle: string;
  answerPoints: string[];
  actionHref?: string;
  actionLabel?: string;
}

const HELP_TOPICS: HelpTopic[] = [
  {
    id: 'PARENT_FIND_TUTOR',
    label: 'I am a Parent — Need a Tutor',
    desc: 'How to find & chat with nearby verified tutors',
    icon: <Users size={20} />,
    color: '#0F6E56',
    bg: '#ECFDF5',
    answerTitle: 'Chat directly with verified tutors near you',
    answerPoints: [
      'Open Tutors Directory and pick your Gurgaon sector or allow GPS.',
      'Tutors are automatically sorted nearest-first with approx distance.',
      'Tap "Chat Now" on any tutor card to discuss timings, fees, and subjects directly.',
    ],
    actionHref: '/tutors',
    actionLabel: 'Find & Chat Tutors',
  },
  {
    id: 'TUTOR_HOW_TO_REGISTER',
    label: 'How to Register as a Tutor',
    desc: 'Complete step-by-step guide to apply & start getting parents',
    icon: <GraduationCap size={20} />,
    color: '#0F6E56',
    bg: '#ECFDF5',
    answerTitle: 'Step-by-Step Tutor Registration Guide',
    answerPoints: [
      'Step 1 — Sign Up & Basic Profile: Open Tutor Portal, tap "Continue with Google" (or Email OTP & password), then enter your details, degree, subjects & boards.',
      'Step 2 — Location & Rates: Use GPS or drag the map pin to set your home location, travel radius (KM), and expected hourly rates.',
      'Step 3 — Photo, Video & KYC: Upload a clear profile photo, optional 60s intro video, and Govt ID (Aadhaar/PAN/DL).',
      'Step 4 — Agree & Submit: Accept the terms and submit. Once approved by SSSAM Academy, nearby parents see your profile and can chat directly with you.',
    ],
    actionHref: '/tutor/register',
    actionLabel: 'Apply as Tutor Now',
  },
  {
    id: 'TUTOR_VERIFICATION',
    label: 'Tutor Verification / Login Help',
    desc: 'Profile approval status, DRAFT redirect, or KYC re-upload',
    icon: <GraduationCap size={20} />,
    color: '#2563EB',
    bg: '#EFF6FF',
    answerTitle: 'How Tutor Verification Works',
    answerPoints: [
      'If logging in opens the onboarding wizard, your profile is still in DRAFT — finish & submit all steps.',
      'If a KYC document is rejected, re-upload a clear, un-cropped copy inside Dashboard → More → KYC & Security.',
      'Once approved (ACTIVE VERIFIED), your profile goes live in search results.',
    ],
    actionHref: '/tutor/profile',
    actionLabel: 'Open Tutor Dashboard',
  },
  {
    id: 'CHAT_LOCATION',
    label: 'Chat or Location Issue',
    desc: 'Messages not loading, notifications, or GPS pin problem',
    icon: <MessageCircle size={20} />,
    color: '#7C3AED',
    bg: '#F5F3FF',
    answerTitle: 'Quick Fixes for Chat & Location',
    answerPoints: [
      'Refresh the page if a new message does not appear immediately.',
      'Allow browser Notification permission to receive instant push alerts.',
      'Inside chat, tap the 📍 Pin button to drag and confirm your exact location on the map.',
    ],
  },
  {
    id: 'FEES_POLICY',
    label: 'Fees & Payment Policy',
    desc: 'Tutor commission, monthly tuition fee, and transparency',
    icon: <Wallet size={20} />,
    color: '#D97706',
    bg: '#FFFBEB',
    answerTitle: 'Simple & Transparent Fee Policy',
    answerPoints: [
      'Parents pay zero platform browsing fee — discuss monthly fees directly with the tutor.',
      'For tutors, first tuition terms are clearly shown inside the logged-in Tutor Dashboard.',
      'Always keep communication clear inside the app chat for support backup.',
    ],
  },
  {
    id: 'REPORT_OTHER',
    label: 'Report a Problem / Other',
    desc: 'Report an issue with a user, profile, or anything else',
    icon: <AlertTriangle size={20} />,
    color: '#DC2626',
    bg: '#FEF2F2',
    answerTitle: 'Tell us what went wrong',
    answerPoints: [
      'Please share the user name, mobile number (if any), and a short description below.',
      'Our SSSAM Academy support team reviews every report promptly.',
    ],
  },
];

export default function HelpPage() {
  const [selectedTopic, setSelectedTopic] = useState<HelpTopic | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedPhone, setSubmittedPhone] = useState<string | null>(null);

  const handleSelectTopic = (topic: HelpTopic) => {
    setSelectedTopic(topic);
    setShowForm(topic.id === 'REPORT_OTHER');
    setError('');
    setSubmittedPhone(null);
  };

  const handleReset = () => {
    setSelectedTopic(null);
    setShowForm(false);
    setError('');
    setSubmittedPhone(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    if (!name.trim() || cleanPhone.length < 10 || !message.trim()) {
      setError('Please enter your name, valid 10-digit mobile number, and problem details.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/help', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: selectedTopic?.label || 'General',
          name: name.trim(),
          phone: cleanPhone,
          message: message.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data?.error || 'Could not submit request. Please try again.');
        return;
      }
      setSubmittedPhone(data.supportPhone || '+91 92170 31899');
      setName('');
      setPhone('');
      setMessage('');
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: '#F8FAFC' }}>
      <Navbar />

      <main style={{ flex: 1, width: '100%', maxWidth: '720px', margin: '0 auto', padding: '2rem 1rem 4rem' }}>
        <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            padding: '0.3rem 0.75rem',
            borderRadius: '999px',
            backgroundColor: '#ECFDF5',
            color: '#0F6E56',
            fontSize: '0.75rem',
            fontWeight: 800,
            marginBottom: '0.65rem',
          }}>
            <HelpCircle size={14} /> HELP CENTER
          </div>
          <h1 style={{ margin: 0, fontSize: 'clamp(1.5rem, 4vw, 2rem)', fontWeight: 900, color: '#0F172A' }}>
            How can we help you?
          </h1>
          <p style={{ margin: '0.4rem 0 0', fontSize: '0.9rem', color: '#64748B' }}>
            Select your issue below for an instant answer or message our support team.
          </p>
        </div>

        {/* Step 1: Topic Selection Cards */}
        {!selectedTopic && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {HELP_TOPICS.map((topic) => (
              <button
                key={topic.id}
                type="button"
                onClick={() => handleSelectTopic(topic)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.9rem',
                  width: '100%',
                  textAlign: 'left',
                  padding: '1rem 1.15rem',
                  borderRadius: '16px',
                  backgroundColor: '#FFFFFF',
                  border: '1px solid #E2E8F0',
                  cursor: 'pointer',
                  boxShadow: '0 2px 6px rgba(15, 23, 42, 0.03)',
                  transition: 'all 0.15s ease',
                }}
              >
                <div style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '12px',
                  backgroundColor: topic.bg,
                  color: topic.color,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}>
                  {topic.icon}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '0.95rem', fontWeight: 800, color: '#0F172A' }}>
                    {topic.label}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: '#64748B', marginTop: '2px' }}>
                    {topic.desc}
                  </div>
                </div>
                <ChevronRight size={18} color="#94A3B8" style={{ flexShrink: 0 }} />
              </button>
            ))}
          </div>
        )}

        {/* Step 2: Instant Answer + Optional Support Form */}
        {selectedTopic && (
          <div style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '18px',
            border: '1px solid #E2E8F0',
            padding: '1.35rem',
            boxShadow: '0 4px 16px rgba(15, 23, 42, 0.05)',
          }}>
            <button
              type="button"
              onClick={handleReset}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                background: 'none',
                border: 'none',
                color: '#0F6E56',
                fontWeight: 700,
                fontSize: '0.82rem',
                cursor: 'pointer',
                padding: 0,
                marginBottom: '1rem',
              }}
            >
              <ArrowLeft size={15} /> All Help Topics
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', marginBottom: '1rem' }}>
              <div style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                backgroundColor: selectedTopic.bg,
                color: selectedTopic.color,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}>
                {selectedTopic.icon}
              </div>
              <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: '#0F172A' }}>
                {selectedTopic.answerTitle}
              </h2>
            </div>

            {/* Video Walkthrough for Tutor Registration & Parent Guide */}
            {(selectedTopic.id === 'TUTOR_HOW_TO_REGISTER' || selectedTopic.id === 'PARENT_FIND_TUTOR') && (
              <div
                style={{
                  marginBottom: '1.25rem',
                  borderRadius: '14px',
                  overflow: 'hidden',
                  border: '1.5px solid #BBF7D0',
                  backgroundColor: '#0F172A',
                  boxShadow: '0 6px 20px rgba(15, 110, 86, 0.12)',
                }}
              >
                <video
                  src={selectedTopic.id === 'TUTOR_HOW_TO_REGISTER' ? '/videos/tutor-guide.mp4' : '/videos/parent-guide.mp4'}
                  poster={selectedTopic.id === 'TUTOR_HOW_TO_REGISTER' ? '/videos/tutor-guide-poster.jpg' : '/videos/parent-guide-poster.jpg'}
                  controls
                  playsInline
                  preload="metadata"
                  style={{
                    width: '100%',
                    aspectRatio: '16 / 9',
                    display: 'block',
                    objectFit: 'cover',
                    backgroundColor: '#0F172A',
                  }}
                />
                <div
                  style={{
                    padding: '0.55rem 0.9rem',
                    backgroundColor: '#ECFDF5',
                    color: '#065F46',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.5rem',
                  }}
                >
                  <span>
                    {selectedTopic.id === 'TUTOR_HOW_TO_REGISTER'
                      ? '🎥 Watch: 4-Step Tutor Registration Guide (English)'
                      : '🎥 Watch: How Parents Find & Chat Tutors (English)'}
                  </span>
                </div>
              </div>
            )}

            <ul style={{ margin: '0 0 1.25rem', paddingLeft: '1.25rem', color: '#334155', fontSize: '0.9rem', lineHeight: 1.65 }}>
              {selectedTopic.answerPoints.map((pt, i) => (
                <li key={i}>{pt}</li>
              ))}
            </ul>

            {selectedTopic.actionHref && selectedTopic.actionLabel && !submittedPhone && (
              <Link
                href={selectedTopic.actionHref}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.6rem 1.1rem',
                  borderRadius: '10px',
                  backgroundColor: '#0F6E56',
                  color: '#FFFFFF',
                  fontSize: '0.86rem',
                  fontWeight: 700,
                  textDecoration: 'none',
                  marginBottom: '1.15rem',
                }}
              >
                <span>{selectedTopic.actionLabel}</span>
                <ChevronRight size={15} />
              </Link>
            )}

            {/* Submitted Confirmation — Helpline Revealed ONLY Here */}
            {submittedPhone ? (
              <div style={{
                backgroundColor: '#ECFDF5',
                border: '1px solid #A7F3D0',
                borderRadius: '14px',
                padding: '1.15rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.65rem',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', color: '#065F46', fontWeight: 800, fontSize: '0.95rem' }}>
                  <CheckCircle2 size={18} /> Request Sent to Support Team!
                </div>
                <p style={{ margin: 0, fontSize: '0.85rem', color: '#047857', lineHeight: 1.5 }}>
                  Humari team aapka message review karke jaldi contact karegi. Agar bahut urgent ho, toh direct call karein:
                </p>
                <a
                  href={`tel:${submittedPhone.replace(/[^\d+]/g, '')}`}
                  style={{
                    alignSelf: 'flex-start',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    padding: '0.55rem 1rem',
                    borderRadius: '999px',
                    backgroundColor: '#0F6E56',
                    color: '#FFFFFF',
                    fontWeight: 800,
                    fontSize: '0.88rem',
                    textDecoration: 'none',
                  }}
                >
                  <Phone size={15} /> Call {submittedPhone}
                </a>
              </div>
            ) : !showForm ? (
              <div style={{
                borderTop: '1px solid #E2E8F0',
                paddingTop: '1rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.75rem',
              }}>
                <span style={{ fontSize: '0.84rem', color: '#64748B', fontWeight: 600 }}>
                  Didn&apos;t solve your problem?
                </span>
                <button
                  type="button"
                  onClick={() => setShowForm(true)}
                  style={{
                    padding: '0.55rem 1rem',
                    borderRadius: '10px',
                    border: '1.5px solid #0F6E56',
                    backgroundColor: '#FFFFFF',
                    color: '#0F6E56',
                    fontSize: '0.84rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  Still need help?
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                style={{
                  borderTop: '1px solid #E2E8F0',
                  paddingTop: '1.1rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.85rem',
                }}
              >
                <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#0F172A' }}>
                  Explain your problem
                </div>

                {error && (
                  <div style={{ padding: '0.6rem 0.8rem', borderRadius: '8px', backgroundColor: '#FEF2F2', border: '1px solid #FECACA', color: '#B91C1C', fontSize: '0.8rem', fontWeight: 600 }}>
                    {error}
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem' }}>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your Full Name *"
                    style={{ padding: '0.65rem 0.85rem', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.88rem', outline: 'none' }}
                  />
                  <input
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="10-digit Mobile Number *"
                    style={{ padding: '0.65rem 0.85rem', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.88rem', outline: 'none' }}
                  />
                </div>

                <textarea
                  required
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value.slice(0, 1000))}
                  placeholder="Describe your issue clearly..."
                  style={{ padding: '0.65rem 0.85rem', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.88rem', outline: 'none', resize: 'vertical', fontFamily: 'inherit' }}
                />

                <button
                  type="submit"
                  disabled={submitting}
                  style={{
                    alignSelf: 'flex-start',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    padding: '0.65rem 1.25rem',
                    borderRadius: '10px',
                    border: 'none',
                    backgroundColor: '#0F6E56',
                    color: '#FFFFFF',
                    fontSize: '0.88rem',
                    fontWeight: 800,
                    cursor: submitting ? 'not-allowed' : 'pointer',
                  }}
                >
                  {submitting ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                  <span>{submitting ? 'Sending...' : 'Submit Help Request'}</span>
                </button>
              </form>
            )}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
