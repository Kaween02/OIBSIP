export default function AuthCardLayout({
  eyebrow,
  title,
  subtitle,
  children,
  footer,
}) {
  return (
    <section className="bg-cream border-y border-warmBorder py-14 sm:py-20 px-4">
      <div className="max-w-md w-full mx-auto bg-white border border-warmBorder rounded-sm p-7 sm:p-9 shadow-sm">
        {eyebrow ? (
          <p className="text-[11px] tracking-[0.22em] font-medium uppercase text-terracotta">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="mt-2 font-serif text-3xl leading-tight text-charcoal">
          {title}
        </h1>
        {subtitle ? (
          <p className="mt-2 text-sm leading-relaxed text-charcoal/60">
            {subtitle}
          </p>
        ) : null}

        <div className="mt-6">{children}</div>

        {footer ? (
          <div className="border-t border-warmBorder pt-5 mt-6 text-center text-sm text-charcoal/70">
            {footer}
          </div>
        ) : null}
      </div>
    </section>
  );
}
