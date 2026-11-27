"use client";

import { useRef, useState } from "react";
import { LanguageSelector } from "./i18n/language-selector";
import type { Locale, Messages } from "./i18n/messages";
import { sectionIds, type SectionId } from "./sections";

function Navigation({ copy, active, close }: { copy: Messages; active: SectionId; close?: (destination: SectionId) => void }) {
  return (
    <nav aria-label={copy.mainNavigation}>
      <ul className="navigation">
        {copy.navigation.map((label, index) => {
          const destination = sectionIds[index];
          const content = (
            <>
              {close && <span className="navigation-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>}
              <span className="navigation-label">{label}</span>
            </>
          );
          return (
            <li key={label}>
              {destination ? (
                <a href={`#${destination}`} tabIndex={0} aria-current={active === destination ? "page" : undefined}
                  onClick={close ? (event) => { event.preventDefault(); close(destination); } : undefined}>{content}</a>
              ) : <span aria-disabled="true">{content}</span>}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export default function Header({ locale, copy, active }: { locale: Locale; copy: Messages; active: SectionId }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const desktopNavigation = useRef<HTMLDivElement>(null);
  const destination = useRef<SectionId | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  function open() {
    dialog.current?.showModal();
    setMenuOpen(true);
  }

  async function close() {
    const panel = dialog.current;
    if (!panel?.open || panel.hasAttribute("data-closing")) return;
    panel.setAttribute("data-closing", "");
    const animations = panel.getAnimations();
    if (animations.length) await Promise.allSettled(animations.map((animation) => animation.finished));
    panel.close();
    panel.removeAttribute("data-closing");
  }

  return (
    <header className="masthead">
      <div className="wordmark" role="img" aria-label="Wizarding World">
        <span className="wordmark-rays" aria-hidden="true" />
        <span aria-hidden="true">Wizarding<br />World</span>
      </div>
      <div className="desktop-navigation" ref={desktopNavigation}><Navigation copy={copy} active={active} /></div>
      <div className="masthead-actions">
        <LanguageSelector locale={locale} label={copy.language} />
        <button ref={trigger} className="menu-trigger" type="button" aria-label={copy.openMenu} aria-haspopup="dialog"
          aria-controls="mobile-menu" aria-expanded={menuOpen} onClick={open}>
          <span className="diamond"><span className="hamburger" /></span>
        </button>
      </div>
      <dialog id="mobile-menu" className="menu-dialog" aria-labelledby="mobile-menu-title" ref={dialog}
        onCancel={(event) => { event.preventDefault(); void close(); }}
        onClick={(event) => { if (event.target === event.currentTarget) void close(); }}
        onClose={() => {
          setMenuOpen(false);
          if (destination.current) {
            const id = destination.current;
            destination.current = null;
            if (id !== "home" || window.scrollY > 0) {
              window.location.hash = id;
              const section = document.getElementById(id);
              section?.scrollIntoView();
              section?.focus({ preventScroll: true });
              return;
            }
          }
          const returnTarget = trigger.current?.getClientRects().length ? trigger.current : desktopNavigation.current?.querySelector<HTMLAnchorElement>('[aria-current="page"]');
          returnTarget?.focus();
        }}>
        <div className="menu-surface">
          <div className="menu-heading">
            <h2 id="mobile-menu-title">{copy.menu}</h2>
            <button type="button" className="menu-close" aria-label={copy.closeMenu} onClick={close} autoFocus>
              <span className="diamond" aria-hidden="true"><span>×</span></span>
            </button>
          </div>
          <Navigation copy={copy} active={active} close={(id) => { destination.current = id; void close(); }} />
        </div>
      </dialog>
    </header>
  );
}
