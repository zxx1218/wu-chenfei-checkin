import { useState, useEffect } from 'react';
import { doiApi } from '@/lib/api';

export interface DoiRecord {
  id: string;
  date: string;
  time: string;
  durationMinutes: number;
  position?: string;
  passionScore?: number;
  notes?: string;
  doiRating?: '超赞' | '还行' | '一般' | '不太行';
  createdAt?: string;
  partnerOverallScore?: number;
  partnerPassionScore?: number;
  partnerDurationFeedback?: string;
  partnerPositionFeedback?: string;
  partnerComment?: string;
  partnerReviewer?: string;
  partnerReviewedAt?: string;
  scene?: string;
  locationName?: string;
  latitude?: number;
  longitude?: number;
  femaleOrgasm?: boolean;
  oralSex?: boolean;
  oralExplosion?: boolean;
  ejaculationMethod?: string;
  videoUrls?: string[];
  videoFiles?: File[];
}

export interface NewDoiRecord {
  date: string;
  time: string;
  durationMinutes: number;
  position?: string;
  passionScore?: number;
  notes?: string;
  doiRating?: '超赞' | '还行' | '一般' | '不太行';
  scene?: string;
  locationName?: string;
  latitude?: number;
  longitude?: number;
  femaleOrgasm?: boolean;
  oralSex?: boolean;
  oralExplosion?: boolean;
  ejaculationMethod?: string;
  videoFiles?: File[];
}

export interface PartnerReview {
  partnerOverallScore?: number;
  partnerPassionScore?: number;
  partnerDurationFeedback?: string;
  partnerPositionFeedback?: string;
  partnerComment?: string;
  partnerReviewer?: string;
  doiRating?: DoiRecord['doiRating'];
}

// MySQL 布尔字段返回 0/1，统一转为真正的 boolean，避免 0 被 JSX 直接渲染
function toBooleanOrUndefined(value: unknown): boolean | undefined {
  if (value === null || value === undefined) return undefined;
  if (typeof value === 'string') {
    return value === '1' || value.toLowerCase() === 'true';
  }
  return Boolean(value);
}

function toOptionalNumber(value: unknown): number | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  const num = Number(value);
  return Number.isFinite(num) ? num : undefined;
}

function parseVideoUrls(value: unknown, fallback?: string | null): string[] {
  const filterValid = (list: unknown[]) =>
    list.filter((item): item is string => typeof item === 'string' && item.length > 0);

  if (Array.isArray(value)) {
    const urls = filterValid(value);
    if (urls.length > 0) return urls;
  } else if (typeof value === 'string' && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) {
        const urls = filterValid(parsed);
        if (urls.length > 0) return urls;
      }
    } catch {
      if (value.startsWith('http')) return [value];
    }
  }
  return fallback ? [fallback] : [];
}

function mapRecord(r: any): DoiRecord {
  const videoUrls = parseVideoUrls(r.video_urls, r.video_url);
  return {
    id: r.id,
    date: r.date,
    time: r.time,
    durationMinutes: r.duration_minutes ?? 0,
    position: r.position || undefined,
    passionScore: r.passion_score ?? undefined,
    notes: r.notes || undefined,
    doiRating: r.doi_rating || undefined,
    createdAt: r.created_at,
    partnerOverallScore: r.partner_overall_score ?? undefined,
    partnerPassionScore: r.partner_passion_score ?? undefined,
    partnerDurationFeedback: r.partner_duration_feedback || undefined,
    partnerPositionFeedback: r.partner_position_feedback || undefined,
    partnerComment: r.partner_comment || undefined,
    partnerReviewer: r.partner_reviewer || undefined,
    partnerReviewedAt: r.partner_reviewed_at || undefined,
    scene: r.scene || undefined,
    locationName: r.location_name || undefined,
    latitude: toOptionalNumber(r.location_lat),
    longitude: toOptionalNumber(r.location_lng),
    femaleOrgasm: toBooleanOrUndefined(r.female_orgasm),
    oralSex: toBooleanOrUndefined(r.oral_sex),
    oralExplosion: toBooleanOrUndefined(r.oral_explosion),
    ejaculationMethod: r.ejaculation_method || undefined,
    videoUrls: videoUrls.length > 0 ? videoUrls : undefined,
  };
}

function toApiFields(data: Partial<DoiRecord> | NewDoiRecord) {
  const videoUrls = 'videoUrls' in data ? data.videoUrls : undefined;
  return {
    date: data.date,
    time: data.time,
    duration_minutes: data.durationMinutes,
    position: data.position || null,
    passion_score: data.passionScore ?? null,
    notes: data.notes || null,
    doi_rating: data.doiRating || null,
    scene: data.scene || null,
    location_name: data.locationName || null,
    location_lat: data.latitude ?? null,
    location_lng: data.longitude ?? null,
    female_orgasm: data.femaleOrgasm ?? null,
    oral_sex: data.oralSex ?? null,
    oral_explosion: data.oralExplosion ?? null,
    ejaculation_method: data.ejaculationMethod || null,
    // 编辑时显式传递保留的已有视频列表（空数组表示全部移除）
    video_urls: videoUrls !== undefined ? JSON.stringify(videoUrls) : undefined,
    videoFiles: data.videoFiles,
  };
}

export function useDoiRecords() {
  const [records, setRecords] = useState<DoiRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchRecords = async () => {
    try {
      const data = await doiApi.getAll();
      if (data?.data && Array.isArray(data.data)) {
        setRecords(data.data.map(mapRecord));
      }
    } catch (error) {
      console.error('Error fetching doi records:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecords();
  }, []);

  const addRecord = async (r: NewDoiRecord, onProgress?: (progress: number) => void) => {
    try {
      await doiApi.create(toApiFields(r), onProgress);
      await fetchRecords();
      return true;
    } catch (error) {
      console.error('Error adding doi record:', error);
      return false;
    }
  };

  const deleteRecord = async (id: string) => {
    try {
      await doiApi.delete(id);
      setRecords((prev) => prev.filter((r) => r.id !== id));
      return true;
    } catch (error) {
      console.error('Error deleting doi record:', error);
      return false;
    }
  };

  const updateRecord = async (id: string, updatedData: Partial<DoiRecord>, onProgress?: (progress: number) => void) => {
    try {
      await doiApi.update(id, toApiFields(updatedData), onProgress);
      await fetchRecords();
      return true;
    } catch (error) {
      console.error('Error updating doi record:', error);
      return false;
    }
  };

  const saveReview = async (id: string, review: PartnerReview) => {
    try {
      await doiApi.update(id, {
        partner_overall_score: review.partnerOverallScore ?? null,
        partner_passion_score: review.partnerPassionScore ?? null,
        partner_duration_feedback: review.partnerDurationFeedback || null,
        partner_position_feedback: review.partnerPositionFeedback || null,
        partner_comment: review.partnerComment || null,
        partner_reviewer: review.partnerReviewer || null,
        partner_reviewed_at: new Date().toISOString(),
        doi_rating: review.doiRating ?? null,
      });
      await fetchRecords();
      return true;
    } catch (error) {
      console.error('Error saving partner review:', error);
      return false;
    }
  };

  return { records, loading, addRecord, deleteRecord, saveReview, updateRecord, refresh: fetchRecords };
}
