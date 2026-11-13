export type ChapterId = "razrabotka" | "ai" | "zanachka" | "psihologiya" | "zametki" | "kontakty" | "obo-mne";

export type Chapter = { id: ChapterId; n: number; title: string; href: string; promise: string };

export const chapters: Chapter[] = [
  {
    id: "razrabotka",
    n: 1,
    title: "Разработка",
    href: "/razrabotka/",
    promise: "Backend на Ruby и Go: финтех, нагрузка, техлидство. Что сделано и как позвать в проект.",
  },
  {
    id: "ai",
    n: 2,
    title: "AI-инженерия",
    href: "/ai/",
    promise: "Агенты, которые разбирают задачу, пишут код с тестами и проверяют его до ревью.",
  },
  {
    id: "zanachka",
    n: 3,
    title: "Заначка",
    href: "/zanachka/",
    promise: "Сохранили ссылку на потом? Через неделю придёт вопрос по ней. Проект в разработке.",
  },
  {
    id: "psihologiya",
    n: 4,
    title: "Психология",
    href: "/psihologiya/",
    promise: "Учусь на психолога-консультанта и приглашаю на бесплатную встречу-знакомство.",
  },
  {
    id: "zametki",
    n: 5,
    title: "Заметки",
    href: "/zametki/",
    promise: "Короткие главы о коде, агентах и о том, как люди принимают решения.",
  },
];
