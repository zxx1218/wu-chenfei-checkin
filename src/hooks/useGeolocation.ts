import { useCallback, useEffect, useRef, useState } from 'react';
import { formatCoordinates } from '@/lib/location';

export type GeolocationStatus = 'idle' | 'locating' | 'success' | 'error' | 'unsupported';

export interface GeoPosition {
  latitude: number;
  longitude: number;
  locationName: string;
}

interface ReverseGeocodeResponse {
  principalSubdivision?: string;
  city?: string;
  locality?: string;
}

async function reverseGeocode(
  latitude: number,
  longitude: number,
  signal: AbortSignal,
): Promise<string | null> {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    localityLanguage: 'zh',
  });
  const response = await fetch(
    `https://api.bigdatacloud.net/data/reverse-geocode-client?${params.toString()}`,
    { signal },
  );
  if (!response.ok) return null;
  const data = (await response.json()) as ReverseGeocodeResponse;
  const parts = [data.principalSubdivision, data.city, data.locality]
    .map((part) => (typeof part === 'string' ? part.trim() : ''))
    .filter(Boolean);
  const unique = parts.filter((part, index) => parts.indexOf(part) === index);
  return unique.length > 0 ? unique.join(' · ') : null;
}

export function useGeolocation() {
  const [status, setStatus] = useState<GeolocationStatus>('idle');
  const [position, setPosition] = useState<GeoPosition | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const requestIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const cancelPending = useCallback(() => {
    requestIdRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
  }, []);

  const reset = useCallback(() => {
    cancelPending();
    setStatus('idle');
    setPosition(null);
    setErrorMessage(null);
  }, [cancelPending]);

  const locate = useCallback(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      cancelPending();
      setStatus('unsupported');
      setErrorMessage('当前浏览器不支持定位功能');
      return;
    }

    cancelPending();
    const requestId = requestIdRef.current;
    setStatus('locating');
    setErrorMessage(null);

    navigator.geolocation.getCurrentPosition(
      async (geo) => {
        if (requestIdRef.current !== requestId) return;
        const latitude = geo.coords.latitude;
        const longitude = geo.coords.longitude;
        setPosition({
          latitude,
          longitude,
          locationName: formatCoordinates(latitude, longitude),
        });
        setStatus('success');

        const controller = new AbortController();
        abortRef.current = controller;
        const timer = window.setTimeout(() => controller.abort(), 6000);
        try {
          const name = await reverseGeocode(latitude, longitude, controller.signal);
          if (requestIdRef.current !== requestId || !name) return;
          setPosition({ latitude, longitude, locationName: name });
        } catch {
          // 逆地理编码失败时保留坐标名称
        } finally {
          window.clearTimeout(timer);
          if (abortRef.current === controller) abortRef.current = null;
        }
      },
      (err) => {
        if (requestIdRef.current !== requestId) return;
        setStatus('error');
        if (err.code === 1) {
          setErrorMessage('定位权限被拒绝，请在浏览器设置中允许访问位置');
        } else if (err.code === 2) {
          setErrorMessage('暂时无法获取当前位置，请稍后重试');
        } else if (err.code === 3) {
          setErrorMessage('定位超时，请重试');
        } else {
          setErrorMessage('定位失败，请稍后重试');
        }
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 5 * 60 * 1000 },
    );
  }, [cancelPending]);

  useEffect(() => () => cancelPending(), [cancelPending]);

  return { status, position, errorMessage, locate, reset };
}
