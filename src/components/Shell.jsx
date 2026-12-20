import Backdrop from './Backdrop.jsx'
import SiteHeader from './SiteHeader.jsx'

export default function Shell({ children }) {
  return (
    <div className="shell">
      <Backdrop />
      <SiteHeader />
      <main className="main">{children}</main>
    </div>
  )
}
