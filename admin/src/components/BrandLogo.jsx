import logo from '../assets/logo-armada.png'

// The Armada logo of the website (Company-Profile-Armada src/assets/images/brand/logo-armada.png,
// 535 × 128), with a "CMS" tag so the admin is not mistaken for the public site.
export function BrandLogo() {
  return (
    <>
      <img src={logo} width={535} height={128} alt="Armada" className="brand-logo" />
      <span className="brand-tag">CMS</span>
    </>
  )
}
