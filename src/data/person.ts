import { contacts } from "./contacts";
import { AUTHOR, PERSON_ID, SITE_URL } from "./site";

const SITE_ID = `${SITE_URL}/#site`;
const PROFILE_ID = `${SITE_URL}/#profile`;

const person = {
  "@type": "Person",
  "@id": PERSON_ID,
  name: AUTHOR,
  jobTitle: "Senior Backend Developer",
  image: `${SITE_URL}/og.png`,
  address: { "@type": "PostalAddress", addressLocality: "Челябинск", addressCountry: "RU" },
  alumniOf: { "@type": "CollegeOrUniversity", name: "УрФУ" },
  knowsAbout: ["Ruby", "Ruby on Rails", "Go", "PostgreSQL", "Kafka", "ClickHouse", "Redis"],
  sameAs: [contacts.github, contacts.telegramUrl],
};

export const personJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebSite", "@id": SITE_ID, url: `${SITE_URL}/`, name: AUTHOR, inLanguage: "ru" },
    {
      "@type": "ProfilePage",
      "@id": PROFILE_ID,
      url: `${SITE_URL}/`,
      isPartOf: { "@id": SITE_ID },
      mainEntity: { "@id": PERSON_ID },
    },
    person,
  ],
};

export function chapterJsonLd(path: string, chapterTitle: string, description: string) {
  const url = `${SITE_URL}${path}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#page`,
        url,
        name: chapterTitle,
        description,
        inLanguage: "ru",
        isPartOf: { "@id": SITE_ID },
        about: { "@id": PERSON_ID },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: AUTHOR, item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: chapterTitle, item: url },
        ],
      },
    ],
  };
}
