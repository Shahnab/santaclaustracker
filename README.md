# Santa Tracker

**One night. A world of time zones. One very busy sleigh.**

Follow Santa from the North Pole as Christmas moves around the world. The
tracker turns a familiar holiday tradition into a playful, globe-first
experience, with a continuous route, city-by-city updates and a glimpse of
the sleigh in flight.

[Explore the tracker](https://shahnab.github.io/santaclaustracker/)

## The journey

![Live Santa Tracker view showing Santa travelling towards Rio de Janeiro on the globe](docs/images/live-tracking.png)

*Live tracking view, shown at a simulated Christmas time.*

Santa's journey begins when 25 December first arrives at UTC+14. He travels
west through 204 cities covering all 195 countries (193 UN members, Vatican
City and Palestine) as Christmas begins, makes a second farewell round as the
day ends, and returns to the North Pole. His position moves continuously along
the globe between stops.

The tracker is live from **24 December, 10:00 UTC** until **26 December,
12:00 UTC**: the window during which it is Christmas somewhere in the world.
The schedule uses each city's time-zone offset rather than the viewer's time
zone. Stops are scheduled for the journey, so not every visit falls exactly
at local midnight.

When Santa is not travelling, the tracker goes offline and the globe points
back to the North Pole.

![Offline tracker showing Santa at the North Pole](docs/images/north-pole.png)

*Standby view outside the tracking window.*

This is a fictional simulation, not a real radar feed. Locations, dispatches,
delivery counts and sleigh footage are presented for fun.

## Visitor counter

The bottom-left counter uses the free [Abacus](https://abacus.jasoncameron.dev)
counting API. It counts each browser once, only on the published site, and is
hidden if the service cannot be reached. Abacus removes a counter that has not
been accessed for six months.

## Run locally

Use Node.js 22 to match the deployment workflow.

```bash
npm ci
npm run dev
```

Open the local address printed by Vite. To create a production build:

```bash
npm run build
npm run preview
```

Built with React, TypeScript, Vite and Three.js.

## Deployment

The site is deployed to [GitHub Pages](https://shahnab.github.io/santaclaustracker/)
by the **Deploy to GitHub Pages** workflow. In **Settings > Pages**, set
**Build and deployment > Source** to **GitHub Actions**. Pushes to `main`
deploy automatically; the workflow can also be run from the Actions tab.

The Vite base path in `vite.config.ts` must match the repository name.
