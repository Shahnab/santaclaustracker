export interface IntelLogEntry {
  id: string;
  timestamp: string;
  message: string;
}

export interface TrackingLocation {
  name: string;
  offset: number; // UTC Offset
  region: string;
  coordinates: [number, number]; // Lat, Lon
}
