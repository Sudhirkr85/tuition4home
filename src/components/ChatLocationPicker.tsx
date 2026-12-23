'use client';

import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, X, Crosshair, Loader2, Send } from 'lucide-react';

interface ChatLocationPickerProps {
  onClose: () => void;
  onSend: (payload: { lat: number; lng: number; address: string }) => void;
}

export default function ChatLocationPicker({ onClose, onSend }: ChatLocationPickerProps) {
  const mapElRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: 28.4595,
    lng: 77.0266,
  });
  const [address, setAddress] = useState<string>('Fetching location...');
  const [locating, setLocating] = useState(false);

  const reverseLookup = async (lat: number, lng: number) => {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=17&addressdetails=1`,
        { headers: { 'Accept-Language': 'en' } }
      );
      if (!res.ok) throw new Error('reverse failed');
      const data = await res.json();
      if (data?.display_name) {
        const shortParts = data.display_name.split(',').slice(0, 4).join(',').trim();
        setAddress(shortParts);
        return;
      }
    } catch {
      // Fallback to raw coordinates if reverse lookup unavailable
    }
    setAddress(`${lat.toFixed(5)}, ${lng.toFixed(5)}`);
  };

  const movePin = (lat: number, lng: number, pan = false) => {
    setCoords({ lat, lng });
    if (markerRef.current) markerRef.current.setLatLng([lat, lng]);
    if (pan && mapRef.current) mapRef.current.setView([lat, lng], 16);
    setAddress('Finding address...');
    reverseLookup(lat, lng);
  };

  const handleUseGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        movePin(pos.coords.latitude, pos.coords.longitude, true);
        setLocating(false);
      },
      () => {
        setLocating(false);
        reverseLookup(coords.lat, coords.lng);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;

    const map = L.map(mapElRef.current, {
      center: [coords.lat, coords.lng],
      zoom: 14,
      attributionControl: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
    }).addTo(map);

    const pinIcon = L.divIcon({
      className: '',
      html: `<div style="width:28px;height:28px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#0F766E;border:3px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:50%;background:#fff;transform:rotate(45deg);"></div></div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 28],
    });

    const marker = L.marker([coords.lat, coords.lng], {
      icon: pinIcon,
      draggable: true,
    }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      movePin(pos.lat, pos.lng);
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      movePin(e.latlng.lat, e.latlng.lng);
    });

    mapRef.current = map;
    markerRef.current = marker;

    setTimeout(() => map.invalidateSize(), 120);
    handleUseGps();

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10000,
        backgroundColor: 'rgba(15, 23, 42, 0.55)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '420px',
          backgroundColor: '#FFFFFF',
          borderRadius: '18px',
          overflow: 'hidden',
          boxShadow: '0 20px 50px rgba(15, 23, 42, 0.3)',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0.8rem 1rem',
            borderBottom: '1px solid #E2E8F0',
          }}
        >
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontWeight: 800, color: '#0F172A', fontSize: '0.95rem' }}>
            <MapPin size={17} color="#0F766E" />
            <span>Select Location</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close map"
            style={{
              width: '30px',
              height: '30px',
              borderRadius: '50%',
              border: 'none',
              backgroundColor: '#F1F5F9',
              color: '#475569',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Interactive Map */}
        <div style={{ position: 'relative', height: '270px', width: '100%', backgroundColor: '#EEF2F6' }}>
          <div ref={mapElRef} style={{ height: '100%', width: '100%' }} />
          <button
            type="button"
            onClick={handleUseGps}
            disabled={locating}
            style={{
              position: 'absolute',
              right: '10px',
              bottom: '10px',
              zIndex: 500,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.3rem',
              padding: '0.45rem 0.7rem',
              borderRadius: '999px',
              border: '1px solid #CBD5E1',
              backgroundColor: '#FFFFFF',
              color: '#0F766E',
              fontSize: '0.75rem',
              fontWeight: 700,
              boxShadow: '0 2px 8px rgba(15,23,42,0.16)',
              cursor: 'pointer',
            }}
          >
            {locating ? <Loader2 size={13} className="animate-spin" /> : <Crosshair size={13} />}
            <span>My GPS</span>
          </button>
        </div>

        {/* Selected Address + Actions */}
        <div style={{ padding: '0.85rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
          <div
            style={{
              backgroundColor: '#F0FDFA',
              border: '1px solid #CCFBF1',
              borderRadius: '10px',
              padding: '0.55rem 0.75rem',
              fontSize: '0.8rem',
              color: '#0F172A',
              lineHeight: 1.35,
            }}
          >
            <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#0F766E', marginBottom: '2px' }}>
              Tap map or drag pin to adjust
            </div>
            <div style={{ fontWeight: 600 }}>{address}</div>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                flex: 1,
                padding: '0.6rem',
                borderRadius: '10px',
                border: '1px solid #CBD5E1',
                backgroundColor: '#FFFFFF',
                color: '#475569',
                fontWeight: 700,
                fontSize: '0.84rem',
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => onSend({ lat: coords.lat, lng: coords.lng, address })}
              style={{
                flex: 1.6,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.4rem',
                padding: '0.6rem',
                borderRadius: '10px',
                border: 'none',
                backgroundColor: '#0F766E',
                color: '#FFFFFF',
                fontWeight: 800,
                fontSize: '0.84rem',
                cursor: 'pointer',
              }}
            >
              <Send size={14} />
              <span>Send Location</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
