# Ticket 014: Website Setup (Nextra)

## Summary

Initialise the Nextra documentation website in `/website` directory.

## Tasks

- [ ] Create `website/` directory
- [ ] Initialise `package.json` with Nextra dependencies
- [ ] Create `next.config.mjs` with static export configuration
- [ ] Create `tsconfig.json` for TypeScript
- [ ] Create basic `theme.config.tsx`
- [ ] Create `pages/` directory structure
- [ ] Set up symlinks to `/docs` content
- [ ] Verify `npm run dev` works
- [ ] Verify `npm run build` produces static export

## Dependencies

```json
{
  "dependencies": {
    "next": "^14.0.0",
    "nextra": "^2.13.0",
    "nextra-theme-docs": "^2.13.0",
    "react": "^18.2.0",
    "react-dom": "^18.2.0"
  },
  "devDependencies": {
    "@types/node": "^20.0.0",
    "@types/react": "^18.2.0",
    "typescript": "^5.0.0"
  }
}
```

## Configuration

**next.config.mjs**:
```javascript
import nextra from 'nextra'

const withNextra = nextra({
  theme: 'nextra-theme-docs',
  themeConfig: './theme.config.tsx',
  staticImage: true,
  defaultShowCopyCode: true
})

export default withNextra({
  output: 'export',
  images: { unoptimized: true }
})
```

## Directory Structure After Completion

```
website/
├── package.json
├── next.config.mjs
├── tsconfig.json
├── theme.config.tsx
├── pages/
│   ├── _meta.json
│   ├── index.mdx
│   └── services -> ../../docs (symlink)
└── public/
    └── (static assets if any)
```

## Files to Create

- `website/package.json`
- `website/next.config.mjs`
- `website/tsconfig.json`
- `website/theme.config.tsx`
- `website/pages/_meta.json`
- `website/pages/index.mdx`

## Estimate

**2 hours**

## Dependencies on Other Tickets

None - but requires `/docs` directory to exist (already present).

## Acceptance Criteria

- `npm install` succeeds in `/website`
- `npm run dev` starts development server
- `npm run build` produces `/website/out` with static HTML
- Documentation pages render correctly
- Symlinked `/docs` content is accessible
