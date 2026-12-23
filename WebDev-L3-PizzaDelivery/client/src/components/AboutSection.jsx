import { ChefHat, Leaf, Wheat } from "lucide-react";

const CRAFT_CARDS = [
  {
    icon: Wheat,
    title: "Artisan Crusts",
    text: "48-hour fermented dough across 5 distinct base options, from crisp thin crust to deep-dish pan.",
  },
  {
    icon: Leaf,
    title: "Fresh Toppings",
    text: "Daily-sourced vegetables, classic and vegan cheeses, and signature house sauces.",
  },
  {
    icon: ChefHat,
    title: "Custom Pizza Builder",
    text: "Design your exact pizza step-by-step in 4 choices with live ingredient availability.",
  },
];

export default function AboutSection() {
  return (
    <section
      id="about"
      className="bg-cream py-20 lg:py-24 border-y border-warmBorder scroll-mt-20"
    >
      <div id="story" className="scroll-mt-20" />
      <div className="container-editorial">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-[11px] tracking-[0.22em] uppercase text-terracotta font-medium">
            ABOUT OUR CRAFT
          </p>
          <h2 className="mt-3 font-serif text-3xl font-bold text-charcoal sm:text-4xl">
            Wood-Fired Tradition, Crafted by Hand
          </h2>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-charcoal/70">
            At Slice &amp; Craft, pizza making is an art. We use 48-hour
            slow-fermented dough, house-simmered San Marzano tomato sauces, and
            fresh local ingredients, baked at 800&deg;F in authentic stone ovens.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-3">
          {CRAFT_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="bg-white border border-warmBorder rounded-sm p-7 text-left shadow-sm"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-cream text-terracotta">
                  <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-serif text-lg text-charcoal">
                  {card.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-charcoal/65">
                  {card.text}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
