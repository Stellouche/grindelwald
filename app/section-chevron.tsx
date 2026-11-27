type ChevronDestination = { href: string; label: string };

export function SectionChevron({ destination }: { destination?: ChevronDestination }) {
  if (!destination) return <span className="chevron" aria-hidden="true" />;

  return <a href={destination.href} tabIndex={0} className="chevron" aria-label={destination.label} />;
}
