import React, { useEffect, useState } from 'react';
import { formatNumber } from '../services/format';

const COUNTER_URL = 'https://abacus.jasoncameron.dev';
const COUNTER_KEY = 'shahnab-santaclaustracker/visitors';
const COUNTED_FLAG = 'santa-visitor-counted';

// Each browser is counted once, and only on the published site
const loadCount = async (): Promise<number> => {
  const isNew = window.location.hostname === 'shahnab.github.io' && !localStorage.getItem(COUNTED_FLAG);
  const response = await fetch(`${COUNTER_URL}/${isNew ? 'hit' : 'get'}/${COUNTER_KEY}`);
  if (!response.ok) throw new Error(`Counter returned ${response.status}`);
  const { value } = await response.json();
  if (isNew) localStorage.setItem(COUNTED_FLAG, '1');
  return value;
};

// Shared so the count is requested once, even when the layout switches and remounts the counter
let request: Promise<number> | undefined;

const VisitorCounter = () => {
  const [count, setCount] = useState<number>();

  useEffect(() => {
    request ??= loadCount();
    // The counter stays hidden if the service is unreachable or blocked
    request.then(setCount, () => {});
  }, []);

  if (count === undefined) return null;

  return (
    <p className="visitors">
      <span>Visitors</span>
      <strong>{formatNumber(count)}</strong>
    </p>
  );
};

export default VisitorCounter;
