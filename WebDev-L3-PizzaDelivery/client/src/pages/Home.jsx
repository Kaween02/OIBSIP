import Hero from "../components/Hero.jsx";
import AboutSection from "../components/AboutSection.jsx";
import CatalogueSection from "../components/CatalogueSection.jsx";
import BuilderSection from "../components/BuilderSection.jsx";

export default function Home() {
  return (
    <>
      <Hero />
      <AboutSection />
      <CatalogueSection />
      <BuilderSection />
    </>
  );
}
