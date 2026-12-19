import SEO from '../components/SEO'
import HeroCarousel from '../components/HeroCarousel'
import HomeShopByUse from '../components/home/HomeShopByUse'
import HomeHouses from '../components/home/HomeHouses'
import HomeNewArrivals from '../components/home/HomeNewArrivals'
import HomeHowItWorks from '../components/home/HomeHowItWorks'
import HomeDesigners from '../components/home/HomeDesigners'
import HomeVisit from '../components/home/HomeVisit'

// The hero holds the page's only H1. Each section below has one H2, cards use H3.
// Everything is visible on first paint: no scroll observers, no hidden start states.
export default function Home() {
  return (
    <div>
      <SEO route="/" />
      <HeroCarousel />
      <HomeShopByUse />
      <HomeHouses />
      <HomeNewArrivals />
      <HomeHowItWorks />
      <HomeDesigners />
      <HomeVisit />
    </div>
  )
}
