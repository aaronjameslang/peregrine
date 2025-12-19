import React from 'react'
import { DocsThemeConfig } from 'nextra-theme-docs'

const config: DocsThemeConfig = {
  logo: <span style={{ fontWeight: 700 }}>Peregrine</span>,

  project: {
    link: "https://github.com/aaronjameslang/peregrine",
  },

  docsRepositoryBase:
    "https://github.com/aaronjameslang/peregrine/tree/main/website/pages",

  footer: {
    text: (
      <span>{new Date().getFullYear()} Peregrine - AWS EDoS Protection</span>
    ),
  },

  head: (
    <>
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <meta
        name="description"
        content="AWS perimeter security and EDoS protection documentation"
      />
      <meta name="og:title" content="Peregrine - AWS EDoS Protection" />
    </>
  ),

  useNextSeoProps() {
    return {
      titleTemplate: "%s - Peregrine",
    };
  },

  primaryHue: 140,

  sidebar: {
    defaultMenuCollapseLevel: 1,
    toggleButton: true,
  },

  toc: {
    float: true,
    backToTop: true,
  },

  feedback: {
    content: null,
  },

  editLink: {
    text: "Edit this page on GitHub",
  },

  navigation: {
    prev: true,
    next: true,
  },

  darkMode: true,

  nextThemes: {
    defaultTheme: "system",
  },
};

export default config
