
import { TrackingLocation } from '../types';
import { TRACKING_STATIONS } from './stations';

const NORTH_POLE_COORDS: [number, number] = [90, 0];
const NORTH_POLE: TrackingLocation = { name: 'NORTH POLE', country: '', region: 'ARCTIC', offset: 0, coordinates: NORTH_POLE_COORDS };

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

const countCountries = (stations: TrackingLocation[]) => new Set(stations.map(s => s.country)).size;
export const COUNTRY_COUNT = countCountries(STATIONS_EAST_TO_WEST);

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

  // The easternmost cities end their day before the first round is over, so those follow just after it:
  // 20 minutes to fly back to the first one, then a minute apart
  const lastOpening = openings[openings.length - 1].time;
  const closings: ItineraryStop[] = openings.map((opening, i) => ({
    ...opening,
    time: Math.max(opening.time + 24 * HOUR, lastOpening + (20 + i) * MINUTE),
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
  const openedCount = Math.min(passed, CITY_COUNT);
  const closedCount = Math.max(0, Math.min(passed - CITY_COUNT, CITY_COUNT));

  return {
    stops,
    isLive,
    nextIndex, // Index into stops; 0 while the tracker is off
    legProgress,
    phase: isLive ? stops[nextIndex].kind : 'off' as const,
    location,
    coordinates,
    visitedLocations: stops.slice(0, nextIndex).map(stop => stop.location.coordinates),
    openedCount,
    closedCount,
    // A country has begun at its first city and ended once all of its cities have
    countriesBegun: countCountries(STATIONS_EAST_TO_WEST.slice(0, openedCount)),
    countriesEnded: COUNTRY_COUNT - countCountries(STATIONS_EAST_TO_WEST.slice(closedCount)),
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
