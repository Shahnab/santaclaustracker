import { TrackingLocation } from '../types';

const pad = (value: number) => value.toString().padStart(2, '0');

// The country to show beside a city, blank when they share a name (Singapore, Monaco)
export const countryOf = ({ name, country }: TrackingLocation) => country.toUpperCase() === name ? '' : country;

export const formatPlace = (location: TrackingLocation) =>
  [location.name, countryOf(location).toUpperCase()].filter(Boolean).join(', ');

// Names that would overflow the headline at full size
export const isLongName = (name: string) => name.length > 16 || name.split(' ').some(word => word.length > 8);

// Always UTC by default, so what is shown never depends on the viewer's timezone
export const formatClock = (time: number, withSeconds = false) =>
  new Date(time).toISOString().slice(11, withSeconds ? 19 : 16);

export const formatDay = (time: number) =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(time);

export const formatOffset = (offset: number) => {
  const minutes = Math.abs(offset % 1) * 60;
  return `UTC${offset < 0 ? '−' : '+'}${Math.floor(Math.abs(offset))}${minutes ? `:${pad(minutes)}` : ''}`;
};

export const formatCountdown = (ms: number) => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor(total / 60) % 60)}:${pad(total % 60)}`;
};

export const formatNumber = (value: number) => Math.round(value).toLocaleString('en-US');

export const formatCoordinates = ([lat, lon]: [number, number]) =>
  `${Math.abs(lat).toFixed(1)}°${lat >= 0 ? 'N' : 'S'} ${Math.abs(lon).toFixed(1)}°${lon >= 0 ? 'E' : 'W'}`;
