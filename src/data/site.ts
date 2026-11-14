export const SITE_URL = "https://iknigencev.github.io";
export const PERSON_ID = `${SITE_URL}/#person`;
export const AUTHOR = "Иван Книженцев";
export const POSITIONING = "Senior Backend · Ruby & Go";
export const BOOK_TAGLINE = "Senior backend-разработчик · финтех и высоконагруженные сервисы · Челябинск";
export const HOME_TITLE = "Иван Книженцев — Senior Backend, Ruby и Go";
export const HOME_DESCRIPTION =
  "Senior backend-разработчик на Ruby и Go: финтех, высоконагруженные сервисы, техлидство. Настраиваю AI-агентов, учусь на психолога-консультанта, пишу заметки.";

export type EntryMeta = { title: string; description: string };

export const ENTRY_META: Record<"home" | "razrabotka" | "proekty" | "psihologiya" | "zametki" | "obo-mne", EntryMeta> = {
  home: { title: HOME_TITLE, description: HOME_DESCRIPTION },
  razrabotka: {
    title: "Разработка — Иван Книженцев, backend на Ruby и Go",
    description:
      "Backend на Ruby и Go для финтеха и высоконагруженных сервисов: платежи, очереди, скоринг. Настраиваю AI-агентов под разработчика. Беру проекты и консультации.",
  },
  proekty: {
    title: "Проекты — Иван Книженцев",
    description:
      "Заначка, сервис, который я строю сам, и маркетплейс цифровых товаров, где я сделал платёжный контур. О задачах, стеке и моей роли в каждом проекте.",
  },
  psihologiya: {
    title: "Психология — Иван Книженцев",
    description:
      "Учусь на психолога-консультанта. Приглашаю на бесплатную встречу-знакомство: как она проходит, о чём говорим и чего не обещаю. Это не терапия и не диагностика.",
  },
  zametki: {
    title: "Заметки — Иван Книженцев",
    description:
      "Короткие главы о backend-разработке на Ruby и Go, AI-агентах и психологии, а ещё о том, как удержать в голове то, что сохранили «на потом». Новые — по RSS.",
  },
  "obo-mne": {
    title: "Обо мне и контакты — Иван Книженцев",
    description:
      "Иван Книженцев, backend-разработчик на Ruby и Go из Челябинска. Путь и опыт, Telegram, email и GitHub, форма для связи по проекту или знакомству.",
  },
};

export const PSYCHOLOGY_PROGRAM_URL = "";
