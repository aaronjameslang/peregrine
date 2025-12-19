# Ticket 017: Website Deployment Configuration

## Summary

Configure static export and deployment options for the documentation website.

## Tasks

- [ ] Verify static export works correctly
- [ ] Configure `basePath` if deploying to subdirectory
- [ ] Add GitHub Actions workflow for deployment
- [ ] Configure for GitHub Pages / Vercel / Netlify (choose one)
- [ ] Add `.nojekyll` file for GitHub Pages
- [ ] Test production build locally
- [ ] Document deployment process in README

## Static Export Verification

```bash
cd website
npm run build
npx serve out
# Verify all pages work at http://localhost:3000
```

## GitHub Actions Workflow

**.github/workflows/deploy-docs.yml**:
```yaml
name: Deploy Documentation

on:
  push:
    branches: [main]
    paths:
      - 'docs/**'
      - 'website/**'
  workflow_dispatch:

jobs:
  build-and-deploy:
    runs-on: ubuntu-latest

    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
          cache-dependency-path: website/package-lock.json

      - name: Install dependencies
        working-directory: website
        run: npm ci

      - name: Build
        working-directory: website
        run: npm run build

      - name: Deploy to GitHub Pages
        uses: peaceiris/actions-gh-pages@v3
        with:
          github_token: ${{ secrets.GITHUB_TOKEN }}
          publish_dir: ./website/out
```

## Deployment Options

### Option A: GitHub Pages

```javascript
// next.config.mjs
export default withNextra({
  output: 'export',
  images: { unoptimized: true },
  basePath: '/peregrine',  // If deploying to github.io/peregrine
  assetPrefix: '/peregrine/'
})
```

### Option B: Vercel

```json
// vercel.json
{
  "buildCommand": "cd website && npm run build",
  "outputDirectory": "website/out",
  "installCommand": "cd website && npm install"
}
```

### Option C: Netlify

```toml
# netlify.toml
[build]
  base = "website"
  command = "npm run build"
  publish = "out"
```

## Files to Create

- `.github/workflows/deploy-docs.yml`
- `website/out/.nojekyll` (generated, but ensure it's included)
- `website/README.md` (deployment instructions)

## NPM Scripts

```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint",
    "serve": "npx serve out"
  }
}
```

## Estimate

**1 hour**

## Dependencies on Other Tickets

- **014-website-setup** - Website must be initialised
- **015-website-navigation** - Navigation should be complete
- **016-website-theme** - Theme should be configured

## Acceptance Criteria

- `npm run build` produces complete static site in `/out`
- All internal links work in static export
- GitHub Actions workflow deploys successfully
- Deployed site is accessible at configured URL
- Images and assets load correctly
- Dark/light mode works on deployed site
