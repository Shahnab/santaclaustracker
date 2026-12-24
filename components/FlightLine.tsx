import React from 'react';
import { CITY_COUNT, ItineraryStop } from '../services/trackingService';
import { formatOffset } from '../services/format';

const FlightLine = ({ stops, nextIndex, legProgress }: { stops: ItineraryStop[], nextIndex: number, legProgress: number }) => {
  // The line starts at the first city (index 1) and ends at home
  const span = stops.length - 2;
  const percent = (index: number) => Math.max(0, index - 1) / span * 100;
  const santa = percent(nextIndex - 1 + legProgress);
  const turn = percent(CITY_COUNT);

  return (
    <section className="flight" aria-label="Flight progress">
      <div className="flight-track">
        <div className="flight-open" style={{ width: `${Math.min(santa, turn)}%` }} />
        <div className="flight-close" style={{ left: `${turn}%`, width: `${Math.max(0, santa - turn)}%` }} />
        {stops.slice(1).map((stop, i) => stop.location.offset !== stops[i].location.offset && (
          // One tick per timezone; a tick for all 204 cities would merge into a solid bar
          <i key={i} className={i + 1 < nextIndex ? stop.kind : ''} style={{ left: `${percent(i + 1)}%` }} title={formatOffset(stop.location.offset)} />
        ))}
        <b style={{ left: `${santa}%` }} />
      </div>
      <div className="flight-ends">
        <span>Christmas begins</span>
        <span>Christmas ends</span>
        <span>Home</span>
      </div>
    </section>
  );
};

export default FlightLine;
