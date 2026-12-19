export const formatCoordinates = (latitude: number, longitude: number) =>
  `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;

export const formatLocationLabel = (
  locationName?: string | null,
  latitude?: number | null,
  longitude?: number | null,
): string | null => {
  const name = typeof locationName === 'string' ? locationName.trim() : '';
  if (name) return name;
  if (
    typeof latitude === 'number' &&
    typeof longitude === 'number' &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude)
  ) {
    return formatCoordinates(latitude, longitude);
  }
  return null;
};

export interface LocationPreset {
  locationName: string;
  latitude: number;
  longitude: number;
}

export const SCENE_LOCATION_PRESETS: Record<string, LocationPreset> = {
  '小菲家': {
    locationName: '浙江省 · 湖州市 · 德清县',
    latitude: 30.5349,
    longitude: 119.9677,
  },
  'zxx家卧室': {
    locationName: '浙江省 · 湖州市',
    latitude: 30.8672,
    longitude: 120.1024,
  },
};

export const getScenePresetLocation = (scene?: string | null): LocationPreset | null =>
  scene ? SCENE_LOCATION_PRESETS[scene] ?? null : null;
