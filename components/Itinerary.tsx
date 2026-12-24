import React, { useEffect, useRef } from 'react';
import { CITY_COUNT, ItineraryStop } from '../services/trackingService';
import { countryOf, formatClock, formatDay, formatOffset } from '../services/format';

const Itinerary = ({ stops, nextIndex }: { stops: ItineraryStop[], nextIndex: number }) => {
  const listRef = useRef<HTMLOListElement>(null);

  // Scrolls only the list, so the page itself never jumps on mobile
  useEffect(() => {
    const list = listRef.current;
    const row = list?.querySelector<HTMLLIElement>('.next');
    if (list && row) list.scrollTop = row.offsetTop - row.offsetHeight * 2;
  }, [nextIndex]);

  return (
    <section className="itinerary">
      <h3>Cities <span>Santa's visit, UTC</span></h3>
      <ol ref={listRef}>
        {stops.slice(1, CITY_COUNT + 1).map((opening, i) => {
          const openIndex = i + 1;
          const closeIndex = openIndex + CITY_COUNT;
          const opened = nextIndex > openIndex;
          const closed = nextIndex > closeIndex;
          const visit = opened ? stops[closeIndex] : opening;
          const state = closed ? 'closed' : opened ? 'open' : 'waiting';
          const next = nextIndex === openIndex || nextIndex === closeIndex ? 'next' : '';
          return (
            <li key={`${opening.location.name} ${opening.location.country}`} className={`${state} ${next}`}>
              <time>{formatClock(visit.time)}<small>{formatDay(visit.time)}</small></time>
              <span>
                {opening.location.name.toLowerCase()}
                <small>{[countryOf(opening.location), formatOffset(opening.location.offset)].filter(Boolean).join(' · ')}</small>
              </span>
              <em>{closed ? 'Ended' : opened ? 'Christmas' : 'Waiting'}</em>
            </li>
          );
        })}
      </ol>
    </section>
  );
};

export default Itinerary;
