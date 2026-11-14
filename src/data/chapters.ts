export type ChapterId = "razrabotka" | "proekty" | "psihologiya" | "zametki" | "kontakty" | "obo-mne";

export type Chapter = { id: ChapterId; n: number; title: string; href: string; promise: string };

export const chapters: Chapter[] = [
  {
    id: "razrabotka",
    n: 1,
    title: "Разработка",
    href: "/razrabotka/",
    promise: "Backend на Ruby и Go.",
  },
  {
    id: "proekty",
    n: 2,
    title: "Проекты",
    href: "/proekty/",
    promise: "Заначка и маркетплейс.",
  },
  {
    id: "psihologiya",
    n: 3,
    title: "Психология",
    href: "/psihologiya/",
    promise: "Бесплатная встреча-знакомство.",
  },
  {
    id: "zametki",
    n: 4,
    title: "Заметки",
    href: "/zametki/",
    promise: "Короткие главы о коде и решениях.",
  },
];
