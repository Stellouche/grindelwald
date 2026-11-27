import Image from "next/image";
import { getLocale } from "./i18n/locale";
import { messages } from "./i18n/messages";
import { SiteNavigation } from "./site-navigation";
import { StoryChapters } from "./story-chapters";
import { SectionChevron } from "./section-chevron";
import { FantasyCarousel } from "./fantasy-carousel";
import newtScene from "../public/images/newt-scene.webp";

const portraits = [
  { name: "tina", width: 480, height: 704 },
  { name: "newt", width: 691, height: 404 },
  { name: "dumbledore", width: 421, height: 690 },
  { name: "grindelwald", width: 625, height: 660 },
];

function Atmosphere() {
  return <div className="atmosphere" aria-hidden="true"><span className="mist" /><span className="embers" /></div>;
}

export default async function Home() {
  const locale = await getLocale();
  const copy = messages[locale];
  return (
    <SiteNavigation locale={locale} copy={copy}>
      <section id="home" tabIndex={-1} aria-labelledby="film-title" className="hero relative isolate overflow-hidden">
        <div className="diagonal" aria-hidden="true" />
        <div className="portraits lightning-layer" aria-hidden="true">
          {portraits.map(({ name, width, height }) => (
            <div key={name} className={`portrait ${name}`}>
              <Image src={`/images/${name}.webp`} alt="" width={width} height={height} unoptimized loading="eager" />
            </div>
          ))}
        </div>
        <Atmosphere />
        <h1 id="film-title" className="film-title">
          <Image src="/images/film.webp" alt="Fantastic Beasts: The Crimes of Grindelwald" width={1900} height={521} sizes="(max-height: 500px) 63vw, (max-width: 850px) 91vw, 64vw" fetchPriority="high" loading="eager" />
        </h1>
        <SectionChevron destination={{ href: "#story", label: copy.story.chapters[0].title }} />
      </section>
      <section id="story" tabIndex={-1} aria-labelledby="story-title" className="hero story relative isolate overflow-hidden">
        <div className="diagonal" aria-hidden="true" />
        <div className="portraits lightning-layer" aria-hidden="true" />
        <StoryChapters copy={copy.story} />
        <Image className="story-scene" src={newtScene} alt={copy.story.illustration}
          unoptimized loading="lazy" fetchPriority="low" />
        <Atmosphere />
        <SectionChevron destination={{ href: "#fantasy-world", label: copy.world.label }} />
      </section>
      <section id="fantasy-world" tabIndex={-1} aria-label={copy.world.label} className="hero world relative isolate overflow-hidden">
        <div className="diagonal" aria-hidden="true" />
        <div className="portraits lightning-layer" aria-hidden="true" />
        <Atmosphere />
        <FantasyCarousel copy={copy.world} />
        <SectionChevron />
      </section>
    </SiteNavigation>
  );
}
