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
