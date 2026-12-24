import React from 'react';
import { formatCoordinates } from '../services/format';

// A one-second gallop cut from santa1.mp4 and redrawn in red on white
const VIDEO_URL = './video/sleigh.mp4';

// A small extra beside the globe, only shown while Santa is being tracked
const SantaCam = ({ position }: { position: [number, number] }) => (
  <figure className="cam">
    <video src={VIDEO_URL} autoPlay loop muted playsInline aria-label="Santa's sleigh in flight" />
    <figcaption>
      <span>Santa spotted</span>
      <span>{formatCoordinates(position)}</span>
    </figcaption>
  </figure>
);

export default SantaCam;
