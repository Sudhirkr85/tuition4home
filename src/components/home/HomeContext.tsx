'use client';

import React, { createContext, useContext, useState } from 'react';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { MockTutor } from '@/lib/data';
import { PromoVideoData } from '@/components/PromoVideoModal';

const VideoModal = dynamic(() => import('@/components/VideoModal'), { ssr: false });
const PromoVideoModal = dynamic(() => import('@/components/PromoVideoModal'), { ssr: false });
const StickyMobileBar = dynamic(() => import('@/components/StickyMobileBar'), { ssr: false });

interface HomeContextType {
  openBooking: (tutor?: MockTutor, prefill?: { grade?: string; mode?: string }) => void;
  openVideo: (tutor: MockTutor) => void;
  openPromoVideo: (video: PromoVideoData) => void;
}

const HomeContext = createContext<HomeContextType | null>(null);

export function useHomeContext() {
  const ctx = useContext(HomeContext);
  if (!ctx) {
    throw new Error('useHomeContext must be used within HomeClientProvider');
  }
  return ctx;
}

export function HomeClientProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [activeVideoTutor, setActiveVideoTutor] = useState<MockTutor | null>(null);
  const [activePromoVideo, setActivePromoVideo] = useState<PromoVideoData | null>(null);

  // Direct chat workflow: route users straight to tutor profile or directory
  const openBooking = (tutor?: MockTutor) => {
    if (tutor?.id) {
      router.push(`/tutors/${encodeURIComponent(tutor.id)}`);
    } else {
      router.push('/tutors');
    }
  };

  const openVideo = (tutor: MockTutor) => {
    setActiveVideoTutor(tutor);
  };

  const openPromoVideo = (video: PromoVideoData) => {
    setActivePromoVideo(video);
  };

  return (
    <HomeContext.Provider value={{ openBooking, openVideo, openPromoVideo }}>
      {children}

      {activeVideoTutor && (
        <VideoModal
          tutor={activeVideoTutor}
          onClose={() => setActiveVideoTutor(null)}
          onSelectTutor={(t) => {
            setActiveVideoTutor(null);
            openBooking(t);
          }}
        />
      )}

      {activePromoVideo && (
        <PromoVideoModal
          video={activePromoVideo}
          onClose={() => setActivePromoVideo(null)}
          onOpenBooking={() => {
            setActivePromoVideo(null);
            router.push('/tutors');
          }}
        />
      )}

      <StickyMobileBar onOpenBooking={() => router.push('/tutors')} />
    </HomeContext.Provider>
  );
}
