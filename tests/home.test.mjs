import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import test from "node:test";

process.env.PLAYWRIGHT_BROWSERS_PATH ??= resolve(".playwright-browsers");
const { chromium, firefox, webkit } = await import("playwright-core");
const base = process.env.TEST_URL ?? "http://127.0.0.1:3000";
const viewports = [
  [320, 568], [360, 800], [375, 667], [390, 844], [425, 896], [430, 932], [768, 1024],
  [1024, 768], [1280, 800], [1366, 768], [1440, 900], [1920, 1080], [2560, 1440], [844, 390],
];
const labels = {
  en: {
    menu: "Menu", open: "Open menu", close: "Close menu", language: "Language",
    home: "Home", footer: "Unofficial fan-made concept.", portfolio: "Personal portfolio",
    story: "Explore the Story", discover: "Discover more", paris: "A Journey to Paris",
    rise: "The Rise of Grindelwald", restart: "Back to the beginning", chapters: "Story chapters",
    nav: ["Home", "Explore the Story", "Fantasy World", "About Us", "Keep Me Updated"],
  },
  fr: {
    menu: "Menu", open: "Ouvrir le menu", close: "Fermer le menu", language: "Langue",
    home: "Accueil", footer: "Concept non officiel créé par un fan.", portfolio: "Portfolio personnel",
    story: "Explorez l’histoire", discover: "En savoir plus", paris: "Un voyage à Paris",
    rise: "L’ascension de Grindelwald", restart: "Revenir au début", chapters: "Chapitres du récit",
    nav: ["Accueil", "Explorer l’intrigue", "Univers fantastique", "À propos", "Rester informé"],
  },
};
const expectedUrls = [
  "https://www.linkedin.com/in/stella-petrescu-630209269/",
  "https://github.com/Stellouche",
  "https://stella-petrescu-portfolio.vercel.app/",
];
const worldTitles = {
  en: ["Gellert Grindelwald", "Niffler", "Grindelwald's Wand", "Incendio"],
  fr: ["Gellert Grindelwald", "Niffleur", "Baguette de Grindelwald", "Incendio"],
};

function monitor(page) {
  const errors = [];
  const images = new Set();
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" || /hydration|did not match/i.test(message.text())) errors.push(message.text());
  });
  page.on("response", (response) => {
    const url = new URL(response.url());
    if (url.origin !== new URL(base).origin) return;
    if (response.status() >= 400) errors.push(response.status() + " " + url.pathname);
    const asset = url.pathname === "/_next/image" ? url.searchParams.get("url") : url.pathname;
    if (response.ok() && (asset?.startsWith("/images/") || /\/newt-scene\.[\da-f]+\.webp$/.test(asset ?? ""))) images.add(asset);
  });
  return { errors, images };
}

async function assertFocus(locator) {
  assert.equal(await locator.evaluate((element) => document.activeElement === element), true);
}

async function checkComposition(page, locale, mobile) {
  const copy = labels[locale];
  assert.equal(await page.locator("html").getAttribute("lang"), locale);
  assert.equal(await page.locator("html").getAttribute("data-deeptranslate-injected"), null);
  assert.equal(await page.locator(".hero-footer").innerText(), copy.footer);
  assert.deepEqual(await page.locator(".desktop-navigation li").allTextContents(), copy.nav);
  assert.equal(await page.getByRole("heading", { name: "Fantastic Beasts: The Crimes of Grindelwald" }).count(), 1);

  const state = await page.evaluate((mobile) => {
    const inside = ({ width, height, left, right, top, bottom }) =>
      width > 0 && height > 0 && left >= 0 && right <= innerWidth && top >= 0 && bottom <= innerHeight;
    const rect = (selector) => document.querySelector(selector).getBoundingClientRect();
    const title = rect(".film-title");
    const profiles = [...document.querySelectorAll(".professional-links .diamond")].map((item) => item.getBoundingClientRect());
    const nav = rect(".desktop-navigation");
    const language = rect(".language-trigger");
    const menu = rect(".menu-trigger");
    const wordmark = rect(".wordmark");
    return {
      horizontalFit: document.documentElement.scrollWidth === innerWidth,
      imagesLoaded: [...document.querySelectorAll("#home img")].every((image) => image.complete && image.naturalWidth > 0),
      footerVisible: [".hero-footer", ".chevron", ".professional-links"].every((selector) => inside(rect(selector))),
      titleVisible: inside(title),
      centered: Math.abs(title.x + title.width / 2 - innerWidth / 2) < 1,
      color: getComputedStyle(document.body).backgroundColor,
      animations: document.getAnimations().length,
      profilesAligned: profiles.every((item) => mobile ? item.top === profiles[0].top : item.left === profiles[0].left),
      mastheadFits: mobile ? inside(language) && inside(menu) && wordmark.right < language.left && language.right < menu.left : wordmark.right < nav.left && nav.right < language.left,
      shareMatchesLayout: (getComputedStyle(document.querySelector(".share")).display === "none") === mobile,
    };
  }, mobile);
  assert.deepEqual(state, {
    horizontalFit: true, imagesLoaded: true, footerVisible: true, titleVisible: true,
    centered: true, color: "rgb(16, 14, 26)", animations: 0, profilesAligned: true, mastheadFits: true, shareMatchesLayout: true,
  });
}

async function checkNavigation(page, locale, mobile, width) {
  const copy = labels[locale];
  if (!mobile) {
    await page.keyboard.press("Tab");
    await assertFocus(page.locator(".desktop-navigation").getByRole("link", { name: copy.home }));
    return;
  }

  const trigger = page.getByRole("button", { name: copy.open });
  const box = await trigger.boundingBox();
  assert.ok(box.width >= 44 && box.height >= 44);
  await page.keyboard.press("Tab");
  await assertFocus(page.getByRole("button", { name: copy.language }));
  await page.keyboard.press("Tab");
  await assertFocus(trigger);
  await page.keyboard.press("Enter");
  const menu = page.getByRole("dialog", { name: copy.menu });
  const close = menu.getByRole("button", { name: copy.close });
  await close.waitFor();
  assert.equal(await menu.evaluate((panel) => getComputedStyle(panel).animationName), "none");
  await assertFocus(close);
  assert.deepEqual(await page.locator("#mobile-menu .navigation-label").allTextContents(), copy.nav);
  assert.deepEqual(await page.locator("#mobile-menu .navigation-number").allTextContents(), ["01", "02", "03", "04", "05"]);
  await page.keyboard.press("Tab");
  await assertFocus(menu.getByRole("link", { name: copy.home }));
  await page.keyboard.press("Tab");
  await assertFocus(menu.getByRole("link", { name: copy.nav[1] }));
  assert.equal(await menu.getByRole("button", { name: copy.language }).count(), 0);
  assert.equal(await page.locator("html").evaluate((root) => getComputedStyle(root).overflow), "hidden");
  await page.keyboard.press("Escape");
  await menu.waitFor({ state: "hidden" });
  await page.waitForFunction((name) => document.activeElement?.getAttribute("aria-label") === name, copy.open);

  await trigger.click();
  await page.mouse.click(2, 2);
  await menu.waitFor({ state: "hidden" });
  await page.waitForFunction((name) => document.activeElement?.getAttribute("aria-label") === name, copy.open);
  assert.notEqual(await page.locator("html").evaluate((root) => getComputedStyle(root).overflow), "hidden");
  await trigger.click();
  await close.click();
  await menu.waitFor({ state: "hidden" });
  await trigger.click();
  await menu.getByRole("link", { name: copy.home }).click();
  await menu.waitFor({ state: "hidden" });
  assert.equal(new URL(page.url()).pathname, "/");
  if (width === 390) {
    await trigger.click();
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.keyboard.press("Escape");
    await menu.waitFor({ state: "hidden" });
    await page.waitForFunction(() => document.activeElement?.getAttribute("aria-current") === "page");
    await page.setViewportSize({ width, height: 844 });
  }
}

async function changeLanguage(page, from, to) {
  const picker = page.getByRole("button", { name: labels[from].language });
  const group = page.getByRole("group", { name: labels[from].language });
  const names = { en: "English", fr: "Français" };
  const active = group.getByRole("button", { name: names[from], pressed: true });
  const next = group.getByRole("button", { name: names[to], pressed: false });
  assert.equal(await picker.getAttribute("aria-expanded"), "false");
  await picker.focus();
  await page.keyboard.press("Enter");
  await active.waitFor();
  await assertFocus(active);
  assert.equal(await group.evaluate((panel) => getComputedStyle(panel).transitionDuration), "0s");
  const bounds = await group.boundingBox();
  assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= page.viewportSize().width);
  await page.keyboard.press("Escape");
  await group.waitFor({ state: "hidden" });
  await assertFocus(picker);

  await picker.click();
  await active.waitFor();
  await page.mouse.click(2, 2);
  await group.waitFor({ state: "hidden" });
  await picker.click();
  await active.waitFor();
  await page.keyboard.press("ArrowDown");
  await assertFocus(next);
  await page.keyboard.press("Enter");
  await page.waitForFunction((locale) => document.documentElement.lang === locale, to);
  const updated = page.getByRole("button", { name: labels[to].language });
  assert.equal(await updated.getAttribute("aria-expanded"), "false");
  assert.equal((await updated.textContent()).trim(), to.toUpperCase());
  await assertFocus(updated);
}

async function checkProfiles(page, context, locale, openTabs) {
  const names = ["LinkedIn", "GitHub", labels[locale].portfolio];
  const entries = page.locator(".professional-links li");
  assert.equal(await entries.count(), 3);

  for (const [index, name] of names.entries()) {
    const entry = entries.nth(index);
    const target = entry.getByRole("link", { name, exact: true });
    const tooltip = entry.locator(".profile-tooltip");
    const diamond = entry.locator(".diamond");
    const url = expectedUrls[index];
    assert.equal(await target.getAttribute("href"), url);
    assert.equal(await target.getAttribute("target"), "_blank");
    assert.equal(await target.getAttribute("rel"), "noopener noreferrer");
    if (openTabs) {
      const intercept = (route) => route.fulfill({ body: "Destination verified by Playwright" });
      await context.route(url, intercept);
      try {
        const [tab] = await Promise.all([context.waitForEvent("page"), target.click()]);
        await tab.waitForLoadState("domcontentloaded");
        assert.equal(tab.url(), url);
        assert.equal(await tab.evaluate(() => window.opener), null);
        await tab.close();
      } finally {
        await context.unroute(url, intercept);
      }
    }

    await target.hover();
    await tooltip.waitFor();
    assert.equal(await tooltip.innerText(), name);
    assert.deepEqual(await diamond.evaluate((element) => {
      const style = getComputedStyle(element);
      return [style.backgroundColor, style.color, style.transitionDuration];
    }), ["rgb(221, 210, 176)", "rgb(16, 14, 26)", "0s"]);
    await page.mouse.move(4, 4);
    await tooltip.waitFor({ state: "hidden" });
    const box = await target.boundingBox();
    assert.ok(box.width >= 44 && box.height >= 44);
  }

  const beforeProfiles = page.locator(".menu-trigger:visible, .page-markers a:visible");
  await beforeProfiles.last().focus();
  for (const [index, name] of names.entries()) {
    await page.keyboard.press("Tab");
    const entry = entries.nth(index);
    await assertFocus(entry.getByRole("link", { name, exact: true }));
    await entry.locator(".profile-tooltip").waitFor();
    assert.equal(await entry.locator(".diamond").evaluate((element) => getComputedStyle(element).outlineStyle), "solid");
  }
}

async function checkStory(page, locale, mobile, screenshot) {
  const copy = labels[locale];
  const shell = page.locator(".site-shell");
  const story = page.locator("#story");
  const masthead = page.locator(".desktop-navigation");
  const markers = page.locator(".page-markers");
  const waitFor = (id) => page.waitForFunction((section) => document.querySelector(".site-shell").dataset.section === section, id);
  const trigger = page.getByRole("button", { name: copy.open });
  const menu = page.locator("#mobile-menu");
  const next = page.locator("#home .chevron");
  await next.focus();
  await page.keyboard.press("Enter");
  await waitFor("story");
  assert.equal(new URL(page.url()).hash, "#story");
  assert.equal(await story.getByRole("heading", { name: copy.story }).count(), 1);
  const paragraphs = story.locator('.story-chapter[aria-hidden="false"] p');
  assert.match(await paragraphs.first().innerText(), /1927/);
  assert.match(await paragraphs.last().innerText(), locale === "en" ? /Newt Scamander/ : /Norbert Dragonneau/);
  const chevron = story.locator(".chevron");
  assert.equal(await chevron.getAttribute("href"), "#fantasy-world");
  assert.equal(await chevron.evaluate((node) => node.tabIndex), 0);
  const scene = story.locator("img");
  await scene.evaluate((image) => image.decode());
  assert.equal(await scene.evaluate((image) => image.naturalWidth), 1250);
  assert.match(await scene.getAttribute("src"), /\/_next\/static\/media\/newt-scene\.[\da-f]+\.webp$/);
  const layout = await story.evaluate((section) => {
    const copy = section.querySelector(".story-copy").getBoundingClientRect();
    const scene = section.querySelector("img").getBoundingClientRect();
    return {
      overflows: document.documentElement.scrollWidth > innerWidth,
      separated: copy.right <= scene.left + scene.width * .08 || copy.bottom <= scene.top + 1,
    };
  });
  assert.deepEqual(layout, { overflows: false, separated: true });
  const chevronLayout = await chevron.evaluate((node) => {
    const rect = node.getBoundingClientRect();
    const home = document.querySelector("#home .chevron");
    const homeRect = home.getBoundingClientRect();
    const section = node.closest("section").getBoundingClientRect();
    const scene = document.querySelector(".story-scene");
    const overlaps = (element) => {
      const bounds = element.getBoundingClientRect();
      return rect.right > bounds.left && rect.left < bounds.right && rect.bottom > bounds.top && rect.top < bounds.bottom;
    };
    const style = getComputedStyle(node);
    return {
      centered: Math.abs((rect.left + rect.right) / 2 - section.width / 2 - section.left) < 1,
      sharedAppearance: rect.width === homeRect.width && Math.abs(rect.height - homeRect.height) < .05
        && style.color === getComputedStyle(home).color,
      inset: Math.abs(section.bottom - rect.bottom - parseFloat(style.bottom)) < 1,
      clearOfControls: !overlaps(document.querySelector(".story-button")) && !overlaps(document.querySelector(".professional-links")),
      clearOfArtwork: !overlaps(scene) || getComputedStyle(scene).maskImage.startsWith("radial-gradient("),
      motion: style.animationName,
    };
  });
  assert.deepEqual(chevronLayout, {
    centered: true, sharedAppearance: true, inset: true,
    clearOfControls: true, clearOfArtwork: true, motion: "none",
  });
  if (screenshot) {
    await page.evaluate(() => document.activeElement?.blur());
    await page.screenshot({ path: `artifacts/story-${screenshot}-${locale}.png` });
    if (screenshot === "mobile") {
      await story.screenshot({ path: `artifacts/story-mobile-complet-${locale}.png` });
    }
    if (locale === "en") {
      await story.screenshot({ path: `artifacts/story-chevron-${screenshot}.png` });
    }
  }

  const progress = story.getByRole("group", { name: copy.chapters });
  const copyBounds = await story.locator(".story-copy").boundingBox();
  const sceneBounds = await scene.boundingBox();
  const more = story.locator(".story-button");
  async function checkChapter(number, title) {
    assert.equal(await story.locator("#story-title").innerText(), title);
    assert.equal(await progress.locator('[aria-current="step"]').getAttribute("aria-label"), title);
    assert.equal(await paragraphs.count(), 2);
    const rail = await progress.evaluate((element) => {
      const style = getComputedStyle(element, "::after");
      return { offset: Math.round(new DOMMatrixReadOnly(style.transform).m42), height: Math.round(element.clientHeight / 3), duration: style.transitionDuration };
    });
    assert.ok(Math.abs(rail.offset - rail.height * (number - 1)) <= 2);
    assert.equal(rail.duration, "0s");
    const copyHeight = (await story.locator(".story-copy").boundingBox()).height;
    assert.ok(Math.abs(copyHeight - copyBounds.height) < .05);
    const art = await scene.boundingBox();
    const artPosition = art.y + (await page.evaluate(() => scrollY));
    assert.ok(Math.abs(artPosition - (sceneBounds.y + initialScroll)) < .05);
    const button = await more.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      const text = element.querySelector("span");
      const shape = element.querySelector(".story-button-fill");
      return {
        width: Math.round(rect.width), height: Math.round(rect.height),
        fits: text.scrollWidth <= text.clientWidth && text.scrollHeight <= text.clientHeight,
        motion: getComputedStyle(shape).transitionDuration,
      };
    });
    assert.deepEqual(button, { width: 208, height: 44, fits: true, motion: "0s" });
    assert.equal(await more.innerText(), number === 3 ? copy.restart : copy.discover);
  }
  const initialScroll = await page.evaluate(() => scrollY);
  await checkChapter(1, copy.story);
  await more.focus();
  await page.keyboard.press("Enter");
  await checkChapter(2, copy.paris);
  if (screenshot === "desktop" && locale === "en") await page.screenshot({ path: "artifacts/story-desktop-chapter-2.png" });
  await page.keyboard.press("Enter");
  await checkChapter(3, copy.rise);
  if (screenshot === "mobile" && locale === "fr") {
    await page.evaluate(() => document.activeElement?.blur());
    await page.mouse.move(5, 5);
    await more.screenshot({ path: "artifacts/story-button-mobile.png" });
    await more.focus();
  }
  if (screenshot === "desktop" && locale === "en") await page.screenshot({ path: "artifacts/story-desktop-chapter-3.png" });
  await page.keyboard.press("Enter");
  await checkChapter(1, copy.story);
  const third = progress.getByRole("button", { name: copy.rise });
  await third.focus();
  await page.keyboard.press("Enter");
  await assertFocus(third);
  await checkChapter(3, copy.rise);
  await progress.getByRole("button", { name: copy.story }).click();
  await checkChapter(1, copy.story);

  if (mobile) {
    await trigger.click();
    assert.equal(await menu.locator('a[href="#story"]').getAttribute("aria-current"), "page");
    await menu.getByRole("link", { name: copy.home }).click();
    await menu.waitFor({ state: "hidden" });
    await waitFor("home");
    await trigger.click();
    await menu.getByRole("link", { name: copy.nav[1] }).click();
    await menu.waitFor({ state: "hidden" });
  } else {
    assert.equal(await masthead.locator('a[href="#story"]').getAttribute("aria-current"), "page");
    assert.equal(await markers.locator('a[href="#story"]').innerText(), "2");
    await markers.locator('a[href="#home"]').click();
    await waitFor("home");
    assert.equal(await masthead.locator('a[href="#home"]').getAttribute("aria-current"), "page");
    await masthead.locator('a[href="#story"]').click();
  }
  await waitFor("story");
  await chevron.focus();
  await page.keyboard.press("Enter");
  await waitFor("fantasy-world");
  await checkWorld(page, locale, mobile, screenshot);
  await page.mouse.move(5, page.viewportSize().height / 2);
  await page.mouse.wheel(0, -page.viewportSize().height * 9);
  await waitFor("home");
  assert.equal(await shell.getAttribute("data-section"), "home");
  // Restore the initial URL after checking scroll-driven state while the story hash remains in place.
  await page.goto(base, { waitUntil: "networkidle" });
}

async function checkWorld(page, locale, mobile, screenshot) {
  const world = page.locator("#fantasy-world");
  const carousel = world.locator(".world-carousel");
  const indicators = world.locator(".world-indicators button");
  const caption = world.locator(".world-captions");
  const link = page.locator(".desktop-navigation a[aria-current]");
  assert.equal(await indicators.count(), 4);
  assert.equal(await world.locator(".chevron").getAttribute("aria-hidden"), "true");
  assert.equal(new URL(page.url()).hash, "#fantasy-world");
  if (!mobile) {
    assert.equal(await link.getAttribute("href"), "#fantasy-world");
    assert.equal(await page.locator(".page-markers a[aria-current]").innerText(), "3");
  }
  const originalHeight = (await caption.boundingBox()).height;
  async function selected(index) {
    assert.equal(await world.locator('.world-caption[aria-hidden="false"] h2').innerText(), worldTitles[locale][index]);
    assert.equal(await indicators.nth(index).getAttribute("aria-current"), "true");
    assert.equal(await world.locator(".world-slide:visible").count(), 3);
    assert.ok(Math.abs((await caption.boundingBox()).height - originalHeight) < .05);
    assert.equal(await world.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    const art = world.locator('.world-slide[data-slot="0"] img');
    if (await art.count()) assert.ok(await art.evaluate(async (image) => { await image.decode(); return image.naturalWidth > 0; }));
    else assert.equal(await world.locator('.world-slide[data-slot="0"] .incendio').count(), 1);
  }
  await selected(1);
  if (screenshot === "mobile") {
    await world.screenshot({ path: `artifacts/fantasy-mobile-${locale}.png` });
  }
  await world.locator('.world-slide[data-slot="-1"]').click();
  await selected(0);
  await carousel.focus();
  await page.keyboard.press("ArrowLeft");
  await selected(3);
  await page.keyboard.press("ArrowRight");
  await selected(0);
  await world.locator('.world-slide[data-slot="1"]').click();
  await selected(1);
  for (const [index, name] of ["characters", "creatures", "wands", "spells"].entries()) {
    await indicators.nth(index).click();
    await selected(index);
    if (screenshot === "desktop" && locale === "en") {
      await page.mouse.move(5, 5);
      await world.screenshot({ path: `artifacts/fantasy-${name}.png` });
    }
  }
  assert.equal(await world.locator(".incendio-glow").evaluate((node) => getComputedStyle(node).animationName), "none");
}

await mkdir("artifacts", { recursive: true });

for (const engine of [chromium, firefox, webkit]) {
  test(engine.name(), async (t) => {
    const browser = await engine.launch({ timeout: 15000 });
    t.after(() => browser.close());
    for (const [width, height] of viewports) {
      await t.test(width + "x" + height + " EN/FR", async () => {
        const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce" });
        try {
          const page = await context.newPage();
          page.setDefaultTimeout(7000);
          const { errors, images } = monitor(page);
          assert.equal((await page.goto(base, { waitUntil: "networkidle" })).status(), 200);
          const mobile = await page.getByRole("button", { name: labels.en.open }).isVisible();
          for (const locale of ["en", "fr"]) {
            if (locale === "fr") {
              await changeLanguage(page, "en", "fr");
              const response = await page.reload({ waitUntil: "networkidle" });
              assert.match(await response.text(), /<html lang="fr">/);
            }
            await checkComposition(page, locale, mobile);
            assert.ok(images.has("/images/lightning.webp"));
            await checkNavigation(page, locale, mobile, width);

            const representative = engine === chromium && (width === 1440 || width === 390);
            if (representative) {
              const name = width === 1440 ? "desktop" : "mobile";
              await page.mouse.move(4, 4);
              await page.evaluate(() => document.activeElement?.blur());
              await page.screenshot({ path: "artifacts/" + name + "-" + locale + ".png" });
            }
            await checkProfiles(page, context, locale, representative);
            await checkStory(page, locale, mobile, representative ? (width === 1440 ? "desktop" : "mobile") : null);
            assert.ok([...images].some((asset) => /\/newt-scene\.[\da-f]+\.webp$/.test(asset)));
            assert.ok(!images.has("/images/newt-scene.webp"));
            assert.equal(images.size, 9);
          }

          await changeLanguage(page, "fr", "en");
          const response = await page.reload({ waitUntil: "networkidle" });
          assert.match(await response.text(), /<html lang="en">/);
          assert.deepEqual(errors, []);
        } finally {
          await context.close();
        }
      });
    }
    await t.test("Story deep link and language persistence", async () => {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
      try {
        const page = await context.newPage();
        const { errors } = monitor(page);
        await page.goto(new URL("#story", base).href, { waitUntil: "networkidle" });
        await page.locator('.site-shell[data-section="story"]').waitFor();
        await page.getByRole("button", { name: labels.en.discover }).click();
        await changeLanguage(page, "en", "fr");
        assert.equal(new URL(page.url()).hash, "#story");
        assert.equal(await page.locator("#story-title").innerText(), labels.fr.paris);
        await page.reload({ waitUntil: "networkidle" });
        await page.locator('.site-shell[data-section="story"]').waitFor();
        assert.equal(await page.locator("html").getAttribute("lang"), "fr");
        assert.equal(await page.locator(".desktop-navigation a[aria-current]").getAttribute("href"), "#story");
        await page.goto(new URL("#fantasy-world", base).href, { waitUntil: "networkidle" });
        await page.locator('.site-shell[data-section="fantasy-world"]').waitFor();
        await page.locator(".world-indicators button").nth(2).click();
        await changeLanguage(page, "fr", "en");
        assert.equal(await page.locator('.world-caption[aria-hidden="false"] h2').innerText(), worldTitles.en[2]);
        assert.equal(await page.locator(".desktop-navigation a[aria-current]").getAttribute("href"), "#fantasy-world");
        assert.deepEqual(errors, []);
      } finally {
        await context.close();
      }
    });
  });
}


test("Transitions and desktop language focus", async () => {
  const browser = await chromium.launch({ timeout: 15000 });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });
    await page.goto(base, { waitUntil: "networkidle" });
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await assertFocus(page.locator('.desktop-navigation a[href="#fantasy-world"]'));
    await page.keyboard.press("Tab");
    await assertFocus(page.getByRole("button", { name: "Language" }));
    assert.equal(await page.locator(".language-trigger .diamond").evaluate((element) => getComputedStyle(element).outlineStyle), "solid");
    for (const entry of await page.locator(".professional-links li").all()) {
      const diamond = entry.locator(".diamond");
      assert.equal(await diamond.evaluate((element) => getComputedStyle(element).backgroundColor), "rgba(0, 0, 0, 0)");
      assert.match(await diamond.evaluate((element) => getComputedStyle(element).transitionDuration), /0\.23s/);
      await entry.hover();
      await page.waitForFunction((element) => getComputedStyle(element).backgroundColor === "rgb(221, 210, 176)", await diamond.elementHandle());
      await page.mouse.move(4, 4);
      await entry.locator(".profile-tooltip").waitFor({ state: "hidden" });
    }
    await page.goto(new URL("#story", base).href, { waitUntil: "networkidle" });
    await page.locator('.site-shell[data-section="story"]').waitFor();
    for (const selector of ["#home .chevron", "#story .chevron"]) {
      const motion = await page.locator(selector).evaluate((node) => {
        const style = getComputedStyle(node);
        return [style.animationName, style.animationDuration];
      });
      assert.deepEqual(motion, ["bob", "2.8s"]);
    }
    const storyButton = page.getByRole("button", { name: "Discover more" });
    const button = await storyButton.elementHandle();
    const waitForColors = (fill, stroke) => page.waitForFunction(({ button, fill, stroke }) =>
      getComputedStyle(button.querySelector(".story-button-fill")).fill === fill &&
      getComputedStyle(button.querySelector(".story-button-outline")).stroke === stroke, { button, fill, stroke });
    await waitForColors("rgb(217, 204, 169)", "rgb(172, 154, 118)");
    await storyButton.screenshot({ path: "artifacts/story-button-desktop.png", animations: "disabled" });
    await storyButton.hover();
    await waitForColors("rgb(233, 220, 185)", "rgb(212, 194, 155)");
    await page.mouse.down();
    await waitForColors("rgb(203, 189, 153)", "rgb(188, 170, 132)");
    await page.mouse.move(4, 4);
    await page.mouse.up();
    await storyButton.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await assertFocus(storyButton);
    assert.equal(await storyButton.evaluate((element) => getComputedStyle(element).outlineStyle), "solid");
  } finally {
    await browser.close();
  }
});


test("Open panels, touch targets and closing animations", async () => {
  const browser = await chromium.launch({ timeout: 15000 });
  try {
    const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await desktop.goto(base, { waitUntil: "networkidle" });
    await desktop.getByRole("button", { name: "Language" }).click();
    await desktop.screenshot({ path: "artifacts/language-desktop.png", animations: "disabled" });
    await desktop.close();

    const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await mobile.goto(base, { waitUntil: "networkidle" });
    const language = mobile.getByRole("button", { name: "Language" });
    const hamburger = mobile.getByRole("button", { name: "Open menu" });
    for (const button of [language, hamburger]) {
      const box = await button.boundingBox();
      assert.ok(box.width >= 44 && box.height >= 44);
    }
    await language.tap();
    const options = mobile.getByRole("group", { name: "Language" });
    await options.waitFor();
    assert.match(await options.evaluate((element) => getComputedStyle(element).transitionDuration), /0\.18s/);
    await mobile.screenshot({ path: "artifacts/language-mobile.png", animations: "disabled" });
    await options.locator('[lang="fr"]').tap();
    await mobile.waitForFunction(() => document.documentElement.lang === "fr");

    await mobile.getByRole("button", { name: "Ouvrir le menu" }).tap();
    const menu = mobile.getByRole("dialog", { name: "Menu" });
    await menu.waitFor();
    assert.equal(await menu.evaluate((element) => getComputedStyle(element).animationName), "menu-in");
    await mobile.screenshot({ path: "artifacts/menu-mobile.png", animations: "disabled" });
    await mobile.keyboard.press("Escape");
    await mobile.locator("dialog[data-closing]").waitFor();
    await menu.waitFor({ state: "hidden" });
    await assertFocus(mobile.getByRole("button", { name: "Ouvrir le menu" }));
  } finally {
    await browser.close();
  }
});



test("Fantasy carousel touch swipe", async () => {
  const browser = await chromium.launch({ timeout: 15000 });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    await page.goto(new URL("#fantasy-world", base).href, { waitUntil: "networkidle" });
    const world = page.locator("#fantasy-world");
    const stage = await world.locator(".world-stage").boundingBox();
    const touch = await page.context().newCDPSession(page);
    const y = Math.round(stage.y + stage.height / 2);
    async function swipe(from, to) {
      await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: from, y }] });
      for (let step = 1; step <= 4; step++) {
        await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: from + (to - from) * step / 4, y }] });
      }
      await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    }
    await swipe(285, 105);
    await world.getByRole("heading", { name: worldTitles.en[2] }).waitFor();
    await swipe(105, 285);
    await world.getByRole("heading", { name: worldTitles.en[1] }).waitFor();
  } finally {
    await browser.close();
  }
});
