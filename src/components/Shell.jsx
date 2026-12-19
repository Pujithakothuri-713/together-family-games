import SiteHeader from './SiteHeader.jsx'

export default function Shell({ children }) {
  return (
    <div className="shell">
      <SiteHeader />
      <main className="main">{children}</main>
    </div>
  )
}
