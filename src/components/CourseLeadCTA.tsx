'use client';

import React from 'react';
import Link from 'next/link';
import { Phone, MessageCircle, MessageSquare, Sparkles, ShieldCheck, ArrowRight, Star } from 'lucide-react';
import { DEFAULT_SUPPORT_PHONE } from '@/lib/constants';

interface CourseLeadCTAProps {
  topicLabel: string;
  locationLabel: string;
  modifierBadge?: string;
  ctaText?: string;
  price?: string;
}

export default function CourseLeadCTA({
  topicLabel,
  locationLabel,
  modifierBadge,
  ctaText = 'Chat with Verified Tutors',
  price = '₹600 - ₹1,200/hr',
}: CourseLeadCTAProps) {
  const supportTel = DEFAULT_SUPPORT_PHONE.replace(/[^\d+]/g, '');
  const whatsappMessage = encodeURIComponent(
    `Hello SSSAM Academy! I need help finding a verified home/online tutor for ${topicLabel} in ${locationLabel}.`
  );

  return (
    <div
      style={{
        background: 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)',
        borderRadius: '24px',
        padding: '2.25rem',
        color: '#FFFFFF',
        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2), 0 10px 10px -5px rgba(0, 0, 0, 0.1)',
        border: '1px solid rgba(255, 255, 255, 0.1)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
        <span
          style={{
            backgroundColor: 'rgba(15, 118, 110, 0.25)',
            color: '#5EEAD4',
            padding: '0.35rem 0.85rem',
            borderRadius: '9999px',
            fontSize: '0.82rem',
            fontWeight: 700,
            border: '1px solid rgba(94, 234, 212, 0.35)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
          }}
        >
          <Sparkles size={14} />
          {modifierBadge || 'Direct Parent ↔ Tutor Chat'}
        </span>
        <span
          style={{
            backgroundColor: 'rgba(16, 185, 129, 0.2)',
            color: '#34D399',
            padding: '0.35rem 0.85rem',
            borderRadius: '9999px',
            fontSize: '0.82rem',
            fontWeight: 700,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
          }}
        >
          <Star size={14} fill="#34D399" />
          No Middleman
        </span>
      </div>

      <h3 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.75rem', lineHeight: 1.3 }}>
        Find a Verified {topicLabel} Tutor in {locationLabel}
      </h3>
      <p style={{ color: '#CBD5E1', fontSize: '0.94rem', lineHeight: 1.6, marginBottom: '1.5rem' }}>
        Browse verified tutors nearest to your locality and chat directly to discuss class timings, board syllabus, and fees ({price}).
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <Link
          href="/tutors"
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.5rem',
            backgroundColor: '#0F766E',
            color: '#FFFFFF',
            padding: '0.9rem 1.25rem',
            borderRadius: '14px',
            fontWeight: 800,
            fontSize: '0.96rem',
            textDecoration: 'none',
            boxShadow: '0 4px 14px rgba(15, 118, 110, 0.35)',
          }}
        >
          <MessageSquare size={18} />
          <span>{ctaText}</span>
          <ArrowRight size={17} />
        </Link>

        <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
          <a
            href={`tel:${supportTel}`}
            style={{
              flex: '1 1 140px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem',
              backgroundColor: 'rgba(255,255,255,0.08)',
              border: '1px solid rgba(255,255,255,0.18)',
              color: '#F8FAFC',
              padding: '0.7rem 0.9rem',
              borderRadius: '12px',
              fontWeight: 700,
              fontSize: '0.84rem',
              textDecoration: 'none',
            }}
          >
            <Phone size={15} />
            <span>Support Helpline</span>
          </a>
          <a
            href="tel:+919217031899"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              flex: '1 1 140px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem',
              backgroundColor: 'rgba(34, 197, 94, 0.16)',
              border: '1px solid rgba(34, 197, 94, 0.35)',
              color: '#86EFAC',
              padding: '0.7rem 0.9rem',
              borderRadius: '12px',
              fontWeight: 700,
              fontSize: '0.84rem',
              textDecoration: 'none',
            }}
          >
            <MessageCircle size={15} />
            <span>Call Support</span>
          </a>
        </div>
      </div>

      <div
        style={{
          marginTop: '1.25rem',
          paddingTop: '1rem',
          borderTop: '1px solid rgba(255,255,255,0.1)',
          display: 'flex',
          alignItems: 'center',
          gap: '0.45rem',
          fontSize: '0.78rem',
          color: '#94A3B8',
        }}
      >
        <ShieldCheck size={14} color="#34D399" />
        <span>ID &amp; degree audited tutors • Official SSSAM Academy support available</span>
      </div>
    </div>
  );
}
