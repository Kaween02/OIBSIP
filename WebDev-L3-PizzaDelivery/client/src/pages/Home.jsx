import Hero from "../components/Hero.jsx";
import AboutSection from "../components/AboutSection.jsx";
import CatalogueSection from "../components/CatalogueSection.jsx";
import BuilderTeaserSection from "../components/BuilderTeaserSection.jsx";

export default function Home() {
  return (
    <>
      <Hero />
      <AboutSection />
      <CatalogueSection />
      <BuilderTeaserSection />
    </>
  );
}
