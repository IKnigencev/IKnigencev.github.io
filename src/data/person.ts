import { contacts } from "./contacts";
import { AUTHOR, PERSON_ID, SITE_URL } from "./site";

export const personJsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  "@id": PERSON_ID,
  name: AUTHOR,
  jobTitle: "Senior Backend Developer",
  url: `${SITE_URL}/`,
  image: `${SITE_URL}/og.png`,
  address: { "@type": "PostalAddress", addressLocality: "Челябинск", addressCountry: "RU" },
  knowsAbout: ["Ruby", "Ruby on Rails", "Go", "PostgreSQL", "Kafka", "ClickHouse", "Redis"],
  sameAs: [contacts.github, contacts.telegramUrl],
};
