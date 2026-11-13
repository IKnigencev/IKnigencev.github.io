export type CrisisLine = { name: string; phone: string; source: string };

export const crisisLines: CrisisLine[] = [
  { name: "Единый номер экстренных служб", phone: "112", source: "https://mchs.gov.ru/" },
  {
    name: "Телефон доверия МЧС России, психологическая помощь",
    phone: "+7 495 989-50-50",
    source: "https://psi.mchs.gov.ru/",
  },
  {
    name: "Детский телефон доверия, бесплатно по России",
    phone: "8-800-2000-122",
    source: "https://telefon-doveria.ru/",
  },
];
