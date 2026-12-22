export default function BrandLogo({ className = "", id, ...rest }) {
  return (
    <span
      id={id}
      {...rest}
      className={`inline-flex select-none items-baseline gap-1 font-serif text-2xl font-semibold leading-none tracking-tight text-charcoal ${className}`}
    >
      <span>Slice</span>
      <span className="-mx-0.5 font-serif font-normal italic text-terracotta" aria-hidden="true">
        &amp;
      </span>
      <span>Craft</span>
    </span>
  );
}
