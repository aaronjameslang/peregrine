# Ticket 016: Website Theme Configuration

## Summary

Configure Nextra theme with branding, colours, and custom components.

## Tasks

- [ ] Configure logo and project name
- [ ] Set up colour scheme (primary hue)
- [ ] Configure header with GitHub link
- [ ] Configure footer
- [ ] Set up SEO metadata
- [ ] Configure table of contents behaviour
- [ ] Add favicon
- [ ] Configure dark/light mode defaults
- [ ] Optional: Add custom CSS for code blocks

## Theme Configuration

**theme.config.tsx**:
```typescript
import React from 'react'
import { DocsThemeConfig } from 'nextra-theme-docs'

const config: DocsThemeConfig = {
  logo: (
    <>
      <svg width="24" height="24" viewBox="0 0 24 24">
        {/* Peregrinee falcon icon */}
      </svg>
      <span style={{ marginLeft: '.4em', fontWeight: 700 }}>
        Peregrine
      </span>
    </>
  ),

  project: {
    link: 'https://github.com/user/peregrine'
  },

  docsRepositoryBase: 'https://github.com/user/peregrine/tree/main/docs',

  footer: {
    text: (
      <span>
        {new Date().getFullYear()} © Peregrine - AWS EDoS Protection
      </span>
    )
  },

  head: (
    <>
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <meta name="description" content="AWS perimeter security and EDoS protection documentation" />
      <meta name="og:title" content="Peregrine - AWS EDoS Protection" />
      <link rel="icon" href="/favicon.ico" />
    </>
  ),

  useNextSeoProps() {
    return {
      titleTemplate: '%s – Peregrine'
    }
  },

  primaryHue: {
    dark: 200,   // Blue in dark mode
    light: 210   // Slightly different in light mode
  },

  sidebar: {
    defaultMenuCollapseLevel: 1,
    toggleButton: true,
    autoCollapse: true
  },

  toc: {
    float: true,
    backToTop: true
  },

  feedback: {
    content: null  // Disable feedback button
  },

  editLink: {
    text: 'Edit this page on GitHub'
  },

  navigation: {
    prev: true,
    next: true
  },

  darkMode: true,

  nextThemes: {
    defaultTheme: 'system'
  }
}

export default config
```

## Custom Styles (Optional)

**styles/globals.css**:
```css
/* Custom code block styling */
.nextra-code-block pre {
  background: var(--shiki-color-background) !important;
}

/* Severity badges */
.severity-critical { color: #dc2626; font-weight: 600; }
.severity-high { color: #ea580c; font-weight: 600; }
.severity-medium { color: #ca8a04; }
.severity-low { color: #16a34a; }
.severity-info { color: #2563eb; }
```

## Files to Create/Modify

- `website/theme.config.tsx`
- `website/public/favicon.ico`
- `website/styles/globals.css` (optional)

## Estimate

**1 hour**

## Dependencies on Other Tickets

- **014-website-setup** - Nextra must be initialised

## Acceptance Criteria

- Logo displays correctly
- Colour scheme is consistent
- Dark/light mode toggle works
- SEO metadata is set
- GitHub link works
- Edit on GitHub link points to correct repo
