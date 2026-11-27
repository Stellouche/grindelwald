import type { Messages } from "./i18n/messages";

const destinations = {
  linkedin: "https://www.linkedin.com/in/stella-petrescu-630209269/",
  github: "https://github.com/Stellouche",
  portfolio: "https://stella-petrescu-portfolio.vercel.app/",
} as const;

const icons = {
  linkedin: <path fill="currentColor" d="M4 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM2.3 8.5h3.4V21H2.3zm6 0h3.3v1.7a4.3 4.3 0 0 1 3.8-2c3.5 0 4.6 2 4.6 5.1V21h-3.4v-7.1c0-1.7-.3-2.8-2.1-2.8-1.9 0-2.8 1.2-2.8 3V21H8.3z" />,
  github: <path fill="currentColor" d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.86c-2.78.6-3.37-1.18-3.37-1.18-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.89 1.53 2.34 1.09 2.91.83.09-.65.35-1.09.64-1.34-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.02a9.6 9.6 0 0 1 5.01 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.37.2 2.39.1 2.64.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.68-4.57 4.93.36.31.68.92.68 1.85v2.76c0 .27.18.58.69.48A10 10 0 0 0 12 2Z" />,
  portfolio: <path d="M3 7h18v13H3zm5 0V4h8v3M3 12l9 2 9-2m-9 0v4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />,
};

export function ProfessionalLinks({ copy }: { copy: Messages }) {
  const profiles = [
    { key: "linkedin", label: "LinkedIn" },
    { key: "github", label: "GitHub" },
    { key: "portfolio", label: copy.portfolio },
  ] as const;

  return (
    <ul className="professional-links" aria-label={copy.professionalLinks}>
      {profiles.map(({ key, label }) => {
        const icon = <span className="diamond"><span><svg viewBox="0 0 24 24" aria-hidden="true">{icons[key]}</svg></span></span>;
        return (
          <li key={key} data-profile={key}>
            <a className="profile-target" href={destinations[key]} target="_blank" rel="noopener noreferrer" aria-label={label} tabIndex={0}>{icon}</a>
            <span className="profile-tooltip" aria-hidden="true">{label}</span>
          </li>
        );
      })}
    </ul>
  );
}


