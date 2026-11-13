# iknigencev.github.io

Личный сайт Ивана Книженцева на Astro.

- `npm run dev` — локальный сервер.
- `npm test` — модульные тесты.
- `npm run test:build` — сборка и тесты по готовому сайту.
- `SHOW_DRAFTS=1 npm run dev` — показать черновики заметок.

Заметки лежат в `src/content/notes/*.md`. Новая заметка — новый Markdown-файл с frontmatter: `title`, `description`, `date`, `rubric` (`razrabotka`, `ai`, `psihologiya`, `znaniya`), `draft`.

Сайт публикуется GitHub Actions при push в `main`.
