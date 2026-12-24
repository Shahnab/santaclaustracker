import React, { useState, useEffect, useMemo, useRef } from 'react';
import GlobeMap from './components/GlobeMap';
import FlightLine from './components/FlightLine';
import Itinerary from './components/Itinerary';
import SantaCam from './components/SantaCam';
import VisitorCounter from './components/VisitorCounter';
import { IntelLogEntry } from './types';
import { COUNTRY_COUNT, getSantaLocation, generateIntelMessage } from './services/trackingService';
import { formatClock, formatCountdown, formatDay, formatNumber, formatOffset, formatPlace, countryOf, isLongName } from './services/format';

const SPEED_OF_SOUND_KMH = 1225;
const HOUR = 3600000;

const Stat = ({ label, value, unit }: { label: string, value: string, unit?: string }) => (
  <div className="stat">
    <dt>{label}</dt>
    <dd>{value}{unit && <small>{unit}</small>}</dd>
  </div>
);

const Header = ({ now, isLive }: { now: Date, isLive: boolean }) => (
  <header className="header">
    <h1 className="wordmark">Santa<span />Tracker</h1>
    <p className={`status ${isLive ? 'is-live' : ''}`}>{isLive ? 'Live' : 'Offline'}</p>
    <dl className="clocks">
      <dt>UTC</dt>
      <dd>{formatDay(now.getTime())} · {formatClock(now.getTime(), true)}</dd>
    </dl>
  </header>
);

const App: React.FC = () => {
  const [now, setNow] = useState(() => new Date());
  const [logs, setLogs] = useState<IntelLogEntry[]>([]);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const santa = useMemo(() => getSantaLocation(now), [now]);
  const { isLive, phase, location, stops, nextIndex, openedCount, closedCount } = santa;
  // The log interval reads live values without restarting every second
  const latest = useRef(santa);
  latest.current = santa;

  useEffect(() => {
    if (!isLive) {
      setLogs([]);
      return;
    }
    const push = (id: string, message: string) => setLogs(prev => [
      { id, message, timestamp: formatClock(Date.now(), true) },
      ...prev.filter(log => log.id !== id && log.message !== message)
    ].slice(0, 4));

    const arrived = latest.current.stops[nextIndex - 1];
    if (arrived.kind === 'depart') {
      push(`arrival-${nextIndex}`, 'SANTA SPOTTED LEAVING THE NORTH POLE');
    } else if (arrived.kind === 'open' || arrived.kind === 'close') {
      const verb = arrived.kind === 'open' ? 'BEGUN' : 'ENDED';
      push(`arrival-${nextIndex}`, `CHRISTMAS HAS ${verb} IN ${formatPlace(arrived.location)}`);
    }
    const loop = setInterval(() => {
      const { location, phase, speedKmh, giftsDelivered } = latest.current;
      push(`${Date.now()}`, generateIntelMessage(location.name, location.region, speedKmh / SPEED_OF_SOUND_KMH, giftsDelivered, phase === 'close'));
    }, 6000);
    return () => clearInterval(loop);
  }, [isLive, nextIndex]);

  if (!isLive) {
    const returns = `${formatDay(santa.startsAt)} ${new Date(santa.startsAt).getUTCFullYear()}, ${formatClock(santa.startsAt)} UTC`;
    return (
      <div className="app is-off">
        <Header now={now} isLive={false} />
        <main className="idle">
          <div className="globe">
            <GlobeMap isLive={false} />
          </div>
          <h2>Santa is at the North Pole</h2>
          <p>Tracking begins {returns}</p>
        </main>
        <footer className="signature">Classified // Shahnab</footer>
        <VisitorCounter />
      </div>
    );
  }

  const target = stops[nextIndex];
  const previous = stops[nextIndex - 1];
  const countdown = formatCountdown(target.time - now.getTime());
  const localClock = (time: number) => formatClock(time + location.offset * HOUR);

  const milestone = previous.kind === 'depart'
    ? 'Santa has taken off from the North Pole'
    : phase === 'home'
      ? 'Christmas has ended in every city'
      : previous.kind === 'open' && phase === 'close'
        ? 'Christmas has begun in every city'
        : `Christmas has ${previous.kind === 'close' ? 'ended' : 'begun'} in ${formatPlace(previous.location)}`;

  return (
    <div className={`app phase-${phase}`}>
      <Header now={now} isLive />

      <main className="stage">
        <section className="headline">
          <p className="milestone">{milestone}</p>
          <p className="eyebrow">
            {phase === 'open' ? 'Santa is bringing Christmas to' : phase === 'close' ? 'Santa is closing Christmas in' : 'Santa is flying home to'}
          </p>
          <h2 aria-live="polite" className={isLongName(location.name) ? 'long' : ''}>{location.name}</h2>
          {countryOf(location) && <p className="country">{countryOf(location)}</p>}
          <p className="subline">
            <strong>{countdown}</strong>
            {phase === 'home' ? (
              <span>25 December ends everywhere at {formatClock(target.time)} UTC</span>
            ) : (
              <>
                <span>{phase === 'open' ? 'Arrives' : 'Farewell'} {localClock(target.time)} there · {formatOffset(location.offset)}</span>
                <span>{localClock(now.getTime())} there now</span>
              </>
            )}
          </p>
        </section>

        <div className="globe">
          <GlobeMap
            isLive
            path={[...santa.visitedLocations, santa.coordinates]}
            openedCount={openedCount}
            closedCount={closedCount}
            destination={location}
            closing={phase !== 'open'}
          />
          <p className="legend">
            <span className="key-open">Christmas begins</span>
            <span className="key-close">Christmas ends</span>
            <span className="key-midnight">Midnight now</span>
          </p>
        </div>

        <dl className="stats">
          <Stat label="Gifts delivered" value={formatNumber(santa.giftsDelivered)} />
          <Stat label="Christmas begun" value={`${santa.countriesBegun} / ${COUNTRY_COUNT}`} unit="countries" />
          <Stat label="Christmas ended" value={`${santa.countriesEnded} / ${COUNTRY_COUNT}`} unit="countries" />
          <Stat label="Distance flown" value={formatNumber(santa.distanceKm)} unit="km" />
          <Stat label="Speed" value={formatNumber(santa.speedKmh)} unit="km/h" />
        </dl>
      </main>

      <FlightLine stops={stops} nextIndex={nextIndex} legProgress={santa.legProgress} />

      <aside className="aside">
        <SantaCam position={santa.coordinates} />

        <section className="dispatch">
          <h3>Dispatch <span>UTC</span></h3>
          <ol>
            {logs.map(log => (
              <li key={log.id} className={log.id.startsWith('arrival') ? 'milestone-log' : ''}>
                <time>{log.timestamp}</time>
                <span>{log.message}</span>
              </li>
            ))}
          </ol>
        </section>

        <Itinerary stops={stops} nextIndex={nextIndex} />

        <footer className="signature">Classified // Shahnab</footer>
      </aside>

      <VisitorCounter />
    </div>
  );
};

export default App;
