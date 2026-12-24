
import { TrackingLocation } from '../types';

// Ordered from West to East (-11 to +14) following Christmas as midnight arrives
// Santa follows the midnight line as it moves westward around Earth
export const TRACKING_STATIONS: TrackingLocation[] = [
  { name: 'MIDWAY', offset: -11, region: 'PACIFIC', coordinates: [28.2072, -177.3735] },
  { name: 'HONOLULU', offset: -10, region: 'PACIFIC', coordinates: [21.3069, -157.8583] },
  { name: 'ANCHORAGE', offset: -9, region: 'N. AMERICA', coordinates: [61.2181, -149.9003] },
  { name: 'LOS ANGELES', offset: -8, region: 'N. AMERICA', coordinates: [34.0522, -118.2437] },
  { name: 'DENVER', offset: -7, region: 'N. AMERICA', coordinates: [39.7392, -104.9903] },
  { name: 'CHICAGO', offset: -6, region: 'N. AMERICA', coordinates: [41.8781, -87.6298] },
  { name: 'NEW YORK', offset: -5, region: 'N. AMERICA', coordinates: [40.7128, -74.0060] },
  { name: 'CARACAS', offset: -4, region: 'S. AMERICA', coordinates: [10.4806, -66.9036] },
  { name: 'RIO DE JANEIRO', offset: -3, region: 'S. AMERICA', coordinates: [-22.9068, -43.1729] },
  { name: 'CAPE VERDE', offset: -1, region: 'ATLANTIC', coordinates: [14.9330, -23.5133] },
  { name: 'LONDON', offset: 0, region: 'EUROPE', coordinates: [51.5074, -0.1278] },
  { name: 'PARIS', offset: 1, region: 'EUROPE', coordinates: [48.8566, 2.3522] },
  { name: 'CAIRO', offset: 2, region: 'AFRICA', coordinates: [30.0444, 31.2357] },
  { name: 'MOSCOW', offset: 3, region: 'RUSSIA', coordinates: [55.7558, 37.6173] },
  { name: 'NAIROBI', offset: 3, region: 'AFRICA', coordinates: [-1.2864, 36.8172] },
  { name: 'DUBAI', offset: 4, region: 'MIDDLE EAST', coordinates: [25.2048, 55.2708] },
  { name: 'TEHRAN', offset: 3.5, region: 'MIDDLE EAST', coordinates: [35.6892, 51.3890] },
  { name: 'MUMBAI', offset: 5.5, region: 'ASIA', coordinates: [19.0760, 72.8777] },
  { name: 'NEW DELHI', offset: 5.5, region: 'ASIA', coordinates: [28.6139, 77.2090] },
  { name: 'DHAKA', offset: 6, region: 'ASIA', coordinates: [23.8103, 90.4125] },
  // First of the UTC+7 cities, so Santa reaches Vietnam right at midnight
  { name: 'HANOI', offset: 7, region: 'ASIA', coordinates: [21.0278, 105.8342] },
  { name: 'BANGKOK', offset: 7, region: 'ASIA', coordinates: [13.7563, 100.5018] },
  { name: 'JAKARTA', offset: 7, region: 'ASIA', coordinates: [-6.2088, 106.8456] },
  { name: 'BEIJING', offset: 8, region: 'ASIA', coordinates: [39.9042, 116.4074] },
  { name: 'TOKYO', offset: 9, region: 'ASIA', coordinates: [35.6762, 139.6503] },
  { name: 'GUAM', offset: 10, region: 'PACIFIC', coordinates: [13.4443, 144.7937] },
  { name: 'SYDNEY', offset: 11, region: 'AUSTRALIA', coordinates: [-33.8688, 151.2093] },
  { name: 'KAMCHATKA', offset: 12, region: 'RUSSIA', coordinates: [56.1327, 159.5314] },
  { name: 'AUCKLAND', offset: 13, region: 'NEW ZEALAND', coordinates: [-36.8509, 174.7645] },
  { name: 'KIRITIMATI', offset: 14, region: 'PACIFIC', coordinates: [1.8709, -157.4014] },
];

const NORTH_POLE_COORDS: [number, number] = [90, 0];
const NORTH_POLE: TrackingLocation = { name: 'NORTH POLE', region: 'ARCTIC', offset: 0, coordinates: NORTH_POLE_COORDS };

const HOUR = 60 * 60 * 1000;
const MINUTE = 60 * 1000;
const EARTH_RADIUS_KM = 6371;
const TOTAL_GIFTS = 4_650_000_000;

export interface ItineraryStop {
  location: TrackingLocation;
  time: number; // UTC epoch ms at which Santa arrives
  kind: 'depart' | 'open' | 'close' | 'home'; // open/close: Christmas begins/ends in that city
}

// Sorted East to West (highest offset first), the order in which midnight reaches them
export const STATIONS_EAST_TO_WEST = [...TRACKING_STATIONS].sort((a, b) => b.offset - a.offset);
export const CITY_COUNT = STATIONS_EAST_TO_WEST.length;

// The tracker is live only while it is 25 December somewhere on Earth: from 00:00 at UTC+14
// until the day ends at UTC-12. Santa leaves the North Pole as it starts, brings Christmas to each
// city as its 25 December begins, returns as that day ends, then flies home.
// Everything is UTC-based, never the viewer's date.
const buildItinerary = (year: number): ItineraryStop[] => {
  const midnightAt = (offset: number) => Date.UTC(year, 11, 25) - offset * HOUR;
  const takeoff = midnightAt(14);

  const openings: ItineraryStop[] = STATIONS_EAST_TO_WEST.map(station => {
    // Cities sharing a timezone are spread over the gap before the next timezone's midnight
    const sameZone = STATIONS_EAST_TO_WEST.filter(s => s.offset === station.offset);
    const next = STATIONS_EAST_TO_WEST.find(s => s.offset < station.offset);
    const gap = next ? midnightAt(next.offset) - midnightAt(station.offset) : HOUR;
    return {
      location: station,
      time: midnightAt(station.offset) + gap * sameZone.indexOf(station) / sameZone.length,
      kind: 'open'
    };
  });

  // The first city is reached after the flight from the North Pole
  openings[0].time += 30 * MINUTE;

  // The easternmost cities end their day before the first round is over, so those follow just after it
  const lastOpening = openings[openings.length - 1].time;
  const closings: ItineraryStop[] = openings.map((opening, i) => ({
    ...opening,
    time: Math.max(opening.time + 24 * HOUR, lastOpening + (i + 1) * 20 * MINUTE),
    kind: 'close'
  }));

  return [
    { location: NORTH_POLE, time: takeoff, kind: 'depart' },
    ...openings,
    ...closings,
    { location: { ...NORTH_POLE, region: 'HOMEBOUND' }, time: Date.UTC(year, 11, 26, 12), kind: 'home' }
  ];
};

const toUnitVector = ([lat, lon]: [number, number]) => {
  const rad = Math.PI / 180;
  return [
    Math.cos(lat * rad) * Math.cos(lon * rad),
    Math.cos(lat * rad) * Math.sin(lon * rad),
    Math.sin(lat * rad)
  ];
};

const angleBetween = (from: [number, number], to: [number, number]) => {
  const a = toUnitVector(from);
  const b = toUnitVector(to);
  return Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
};

const interpolateGreatCircle = (from: [number, number], to: [number, number], progress: number): [number, number] => {
  const angle = angleBetween(from, to);
  if (angle < 1e-6) return to;

  const a = toUnitVector(from);
  const b = toUnitVector(to);
  const wa = Math.sin((1 - progress) * angle) / Math.sin(angle);
  const wb = Math.sin(progress * angle) / Math.sin(angle);
  const [x, y, z] = a.map((value, i) => value * wa + b[i] * wb);
  return [Math.atan2(z, Math.hypot(x, y)) * 180 / Math.PI, Math.atan2(y, x) * 180 / Math.PI];
};

// The mission under way, or the next one once this year's has landed
const getMissionStops = (now: Date): ItineraryStop[] => {
  const stops = buildItinerary(now.getUTCFullYear());
  return now.getTime() < stops[stops.length - 1].time ? stops : buildItinerary(now.getUTCFullYear() + 1);
};

export const getSantaLocation = (now: Date = new Date()) => {
  const time = now.getTime();
  const stops = getMissionStops(now);
  const nextIndex = stops.findIndex(stop => stop.time > time);
  const isLive = nextIndex > 0;
  const legsKm = stops.slice(1).map((stop, i) =>
    angleBetween(stops[i].location.coordinates, stop.location.coordinates) * EARTH_RADIUS_KM
  );

  let location = NORTH_POLE; // Where Santa is heading
  let coordinates = NORTH_POLE_COORDS; // Where Santa is right now
  let legProgress = 0;
  let speedKmh = 0;
  let distanceKm = 0;

  if (isLive) {
    const from = stops[nextIndex - 1];
    const to = stops[nextIndex];
    const legKm = legsKm[nextIndex - 1];
    location = to.location;
    legProgress = (time - from.time) / (to.time - from.time);
    coordinates = interpolateGreatCircle(from.location.coordinates, to.location.coordinates, legProgress);
    speedKmh = legKm / ((to.time - from.time) / HOUR);
    distanceKm = legsKm.slice(0, nextIndex - 1).reduce((sum, km) => sum + km, 0) + legKm * legProgress;
  }

  const firstDelivery = stops[1].time;
  const lastDelivery = stops[CITY_COUNT].time;
  const giftProgress = Math.max(0, Math.min(1, (time - firstDelivery) / (lastDelivery - firstDelivery)));
  const passed = isLive ? nextIndex - 1 : 0;

  return {
    stops,
    isLive,
    nextIndex, // Index into stops; 0 while the tracker is off
    legProgress,
    phase: isLive ? stops[nextIndex].kind : 'off' as const,
    location,
    coordinates,
    visitedLocations: stops.slice(0, nextIndex).map(stop => stop.location.coordinates),
    openedCount: Math.min(passed, CITY_COUNT),
    closedCount: Math.max(0, Math.min(passed - CITY_COUNT, CITY_COUNT)),
    speedKmh,
    distanceKm,
    giftsDelivered: Math.round(TOTAL_GIFTS * giftProgress),
    startsAt: stops[0].time
  };
};

// --- LOGIC DRIVEN INTEL ---

const REGION_LOGS: Record<string, string[]> = {
  'PACIFIC': ['PACIFIC COMMAND: RADAR CONTACT CONFIRMED', 'OCEANIC SENSORS DETECT SLEIGH WAKE', 'US NAVY FLEET REPORTS VISUAL', 'TROPICAL WEATHER SYSTEMS: CLEAR'],
  'NEW ZEALAND': ['KIWI SECTOR: AIRSPACE CLEAR', 'SOUTHERN CROSS VISUAL CONFIRMED', 'WELLINGTON CONTROL: GREETINGS'],
  'AUSTRALIA': ['RAAF INTERCEPTORS SCRAMBLED FOR ESCORT', 'OUTBACK SENSORS ONLINE', 'OPERATING IN SOUTHERN HEMISPHERE'],
  'ASIA': ['HIGH DENSITY POPULATION SECTOR', 'MANEUVERING AROUND SKYSCRAPERS', 'ORIENTAL AIR DEFENSE: FRIENDLY', 'SPEED INCREASED FOR DENSITY'],
  'RUSSIA': ['ENTERING RUSSIAN FEDERATION AIRSPACE', 'SIBERIAN THERMAL ANOMALY DETECTED', 'COSMODROME TRACKING ACTIVE'],
  'EUROPE': ['NATO EYES ONLY: TARGET TRACKING ACTIVE', 'ALPINE RADAR ECHOES', 'EU AIR TRAFFIC CONTROL: PRIORITY CLEARANCE'],
  'AFRICA': ['SAHARA THERMAL PLUME STABLE', 'EQUATORIAL CROSSING CONFIRMED', 'CONTINENTAL SCANS: GREEN'],
  'ATLANTIC': ['MID-ATLANTIC RIDGE SENSORS ACTIVE', 'CARRIER GROUP REPORTS FLYBY', 'METEOROLOGICAL DATA: HEADWINDS'],
  'N. AMERICA': ['NORAD MAIN SENSORS: 100% CONFIDENCE', 'EAST COAST DEFENSE GRID: GREEN', 'CANADIAN NORAD REGION: CONTACT', 'FIGHTER WING DEPLOYED AS HONOR GUARD'],
  'S. AMERICA': ['SOUTHERN CONE RADAR: ACTIVE', 'AMAZON BASIN THERMAL SCAN: CLEAR'],
  'MIDDLE EAST': ['DESERT SENSORS ONLINE', 'AIRSPACE CORRIDOR SECURED'],
  'HOMEBOUND': ['ALL DELIVERIES COMPLETE // RETURNING TO NORTH POLE', 'SLEIGH ON HOMEWARD HEADING', 'PAYLOAD BAY EMPTY // REINDEER CRUISING', 'HOME BASE PREPARING FOR ARRIVAL']
};

const ACTION_LOGS = [
    "TARGET LOCKED: %LOC%",
    "PREPARING DELIVERY SEQUENCE: %LOC%",
    "RADAR TRACK CONFIRMED, INBOUND TO %LOC%",
    "DESCENT PLAN FILED FOR %LOC%",
    "SLEIGH BELLS EXPECTED SOON OVER %LOC%",
    "LOCAL AUTHORITIES IN %LOC% NOTIFIED",
    "HEADING SET FOR %LOC%",
    "MAGIC DUST LEVELS: NOMINAL",
    "TIME DILATION FIELD: ACTIVE",
    "CHIMNEY MAPS LOADED: %LOC%"
];

const GENERIC_LOGS = [
    "RADAR CONTACT: CONFIRMED // ID: RED SLED",
    "THERMAL SIGNATURE STABLE // EGT NORMAL",
    "AIRSPACE CLEARED FOR TRANSIT",
    "GROUND SENSORS DETECT HIGH VELOCITY OBJECT",
    "COMM CHATTER: 'MERRY CHRISTMAS' DETECTED",
    "REINDEER PROPULSION SYSTEMS NOMINAL",
    "CLOAKING DEVICE: DISENGAGED FOR LANDING",
    "INTERCEPT SQUADRON RTB // TARGET FRIENDLY",
    "ATMOSPHERIC ENTRY DETECTED // SHIELDS HOLDING",
    "TRAJECTORY ALIGNMENT: OPTIMAL",
    "VISIBILITY: UNLIMITED // CEILING: 50,000 FT"
];

const CLOSING_LOGS = [
    "FAREWELL PASS OVER %LOC%",
    "LAST CAROLS HEARD IN %LOC%",
    "LIGHTS DIMMING ACROSS %LOC%",
    "SLEIGH BELLS FADING NEAR %LOC%",
    "WAVING GOODNIGHT TO %LOC%"
];

export const generateIntelMessage = (locationName: string, region: string, speed: number, delivered: number, closing: boolean): string => {
    if (region === 'HOMEBOUND') {
        const templates = REGION_LOGS['HOMEBOUND'];
        return templates[Math.floor(Math.random() * templates.length)];
    }

    if (closing) {
        return CLOSING_LOGS[Math.floor(Math.random() * CLOSING_LOGS.length)].replace('%LOC%', locationName);
    }

    const rand = Math.random();

    // 2. High Probability: Location Specific Action (40%)
    if (rand < 0.4) {
        const tmpl = ACTION_LOGS[Math.floor(Math.random() * ACTION_LOGS.length)];
        return tmpl.replace('%LOC%', locationName);
    }

    // 3. Medium Probability: Region Specific Chatter (30%)
    if (rand < 0.7 && REGION_LOGS[region]) {
        const regionLogs = REGION_LOGS[region];
        return regionLogs[Math.floor(Math.random() * regionLogs.length)];
    }

    // 4. Low Probability: Stats (15%)
    if (rand < 0.85) {
        if (Math.random() > 0.5) {
             return `CURRENT VELOCITY: MACH ${speed.toFixed(2)} // HULL INTEGRITY 100%`;
        } else {
             return `PAYLOAD UPDATE: ${(delivered / 1000000000).toFixed(3)}B UNITS CONFIRMED`;
        }
    }
    
    // 5. Fallback: Generic (15%)
    return GENERIC_LOGS[Math.floor(Math.random() * GENERIC_LOGS.length)];
}
