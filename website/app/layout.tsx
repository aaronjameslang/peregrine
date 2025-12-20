import { Footer, Layout, Navbar } from 'nextra-theme-docs'
import { Head } from 'nextra/components'
import { getPageMap } from 'nextra/page-map'
import 'nextra-theme-docs/style.css'

export const metadata = {
  title: {
    default: 'Peregrine',
    template: '%s - Peregrine'
  },
  description: 'AWS perimeter security and EDoS protection documentation',
  openGraph: {
    title: 'Peregrine - AWS EDoS Protection'
  },
  icons: {
    icon: [
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' }
    ]
  }
}

const navbar = (
  <Navbar
    logo={<span style={{ fontWeight: 700 }}>Peregrine</span>}
    projectLink="https://github.com/aaronjameslang/peregrine"
  />
)

const footer = (
  <Footer>
    {new Date().getFullYear()} Peregrine - AWS EDoS Protection
  </Footer>
)

export default async function RootLayout({
  children
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" dir="ltr" suppressHydrationWarning>
      <Head />
      <body>
        <Layout
          navbar={navbar}
          footer={footer}
          editLink="Edit this page on GitHub"
          docsRepositoryBase="https://github.com/aaronjameslang/peregrine/tree/main/website/content"
          sidebar={{ defaultMenuCollapseLevel: 1, toggleButton: true }}
          toc={{ backToTop: true }}
          pageMap={await getPageMap()}
        >
          {children}
        </Layout>
      </body>
    </html>
  )
}
