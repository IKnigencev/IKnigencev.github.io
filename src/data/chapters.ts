export type ChapterId = "razrabotka" | "proekty" | "psihologiya" | "zametki" | "kontakty" | "obo-mne";

export type Chapter = { id: ChapterId; n: number; title: string; href: string; promise: string };

export const chapters: Chapter[] = [
  {
    id: "razrabotka",
    n: 1,
    title: "Разработка",
    href: "/razrabotka/",
    promise: "Backend на Ruby и Go и AI-агенты для разработчиков. Что сделано и как позвать в проект.",
  },
  {
    id: "proekty",
    n: 2,
    title: "Проекты",
    href: "/proekty/",
    promise: "Заначка, которую строю сам, и маркетплейс цифровых товаров, где сделал платёжный контур.",
  },
  {
    id: "psihologiya",
    n: 3,
    title: "Психология",
    href: "/psihologiya/",
    promise: "Учусь на психолога-консультанта и приглашаю на бесплатную встречу-знакомство.",
  },
  {
    id: "zametki",
    n: 4,
    title: "Заметки",
    href: "/zametki/",
    promise: "Короткие главы о коде, агентах и о том, как люди принимают решения.",
  },
];
