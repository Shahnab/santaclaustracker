# Santa Claus Tracker

## GitHub Pages deployment

In the repository's **Settings > Pages**, set **Build and deployment > Source**
to **GitHub Actions**. Pushes to `main` then build and deploy the site
automatically. You can also run **Deploy to GitHub Pages** manually from the
Actions tab.

The site is published at https://shahnab.github.io/santaclaustracker/. The
Vite base path in `vite.config.ts` must match the repository name.
