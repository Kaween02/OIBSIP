export default function AuthShell({
  eyebrow,
  title,
  description,
  children,
  footer,
}) {
  return (
    <section className="bg-cream">
      <div className="container-editorial flex justify-center py-16 sm:py-20">
        <div className="w-full max-w-md rounded-lg border border-warmBorder bg-white p-6 shadow-sm sm:p-8">
          {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
          <h1 className="mt-3 font-serif text-3xl font-semibold leading-tight text-charcoal sm:text-4xl">
            {title}
          </h1>
          {description ? (
            <p className="mt-3 text-sm leading-relaxed text-charcoal/65">
              {description}
            </p>
          ) : null}
          <div className="mt-6">{children}</div>
          {footer ? (
            <div className="mt-6 border-t border-warmBorder pt-5 text-sm text-charcoal/65">
              {footer}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
