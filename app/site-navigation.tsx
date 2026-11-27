"use client";

import { useEffect, useState, type ReactNode } from "react";
import Header from "./header";
import { ProfessionalLinks } from "./professional-links";
import type { Locale, Messages } from "./i18n/messages";

import { sectionIds, type SectionId } from "./sections";

export function SiteNavigation({ locale, copy, children }: { locale: Locale; copy: Messages; children: ReactNode }) {
  const [active, setActive] = useState<SectionId>("home");

  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.find((entry) => entry.isIntersecting);
      if (visible) setActive(visible.target.id as SectionId);
    }, {
      rootMargin: "-49% 0px -50% 0px",
    });
    for (const id of sectionIds) {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    }
    return () => observer.disconnect();
  }, []);

  return (
    <main className="site-shell" data-section={active}>
      <Header locale={locale} copy={copy} active={active} />
      <ol className="page-markers" aria-label={copy.pagePosition}>
        {copy.navigation.map((label, index) => {
          const id = sectionIds[index];
          const current = id === active;
          return (
            <li key={label}>
              {id ? (
                <a href={`#${id}`} aria-label={label} tabIndex={0} aria-current={current ? "step" : undefined}>
                  <span className="diamond" aria-hidden="true" />
                  {current && <span aria-hidden="true">{index + 1}</span>}
                </a>
              ) : <span className="diamond" aria-hidden="true" />}
            </li>
          );
        })}
      </ol>
      <ProfessionalLinks copy={copy} />
      {children}
      <footer className="hero-footer"><small>{copy.concept}</small></footer>
      <span className="share" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="m8 11 8-5M8 13l8 5" /><circle cx="5.5" cy="12" r="2.5" /><circle cx="18.5" cy="4.5" r="2.5" /><circle cx="18.5" cy="19.5" r="2.5" /></svg>
      </span>
    </main>
  );
}

