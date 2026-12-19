import SEO from '../components/SEO'
import HeroCarousel from '../components/HeroCarousel'
import HomeMaterialLab from '../components/home/HomeMaterialLab'
import HomeAtelier from '../components/home/HomeAtelier'
import HomeHouses from '../components/home/HomeHouses'
import HomeContactTiles from '../components/home/HomeContactTiles'

// Arte-style layout below the hero: four calm blocks, plain and tinted in turn.
// The hero holds the page's only H1. Each block has one H2, cards use H3.
// Everything is visible on first paint: no scroll observers, no hidden start states.
export default function Home() {
  return (
    <div>
      <SEO route="/" />
      <HeroCarousel />
      <HomeMaterialLab />
      <HomeAtelier />
      <HomeHouses />
      <HomeContactTiles />
    </div>
  )
}
