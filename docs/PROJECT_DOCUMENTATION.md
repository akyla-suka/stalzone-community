# STALZONE Community — документация проекта

> Рабочая документация по известной текущей реализации. Перед публикацией сверьте её с актуальными файлами репозитория.

## 1. Назначение

STALZONE Community — community-платформа и аналитическая система для STALZONE. Основные направления:

- каталог игровых предметов;
- получение данных аукциона через EXBO API;
- сохранение снимков активных лотов;
- история рыночных наблюдений;
- backend API для frontend и Worker;
- пользовательский каталог и аналитика предметов.

Важно различать активные лоты и завершённые продажи. Исчезновение лота из активного аукциона само по себе не доказывает факт продажи.

## 2. Технологии

| Компонент | Технология | Назначение |
|---|---|---|
| Frontend | Next.js, React, TypeScript | Пользовательский интерфейс |
| Backend | NestJS, TypeScript | HTTP API и бизнес-логика |
| ORM | Prisma 7 | Доступ к PostgreSQL |
| База данных | PostgreSQL 17 | Каталог, очередь и снимки аукциона |
| DB adapter | `@prisma/adapter-pg`, `pg` | Подключение Prisma к PostgreSQL |
| Worker | Node.js, TypeScript, `tsx` | Фоновый сбор данных |
| Инфраструктура | Docker Compose | Локальный PostgreSQL |
| Внешний источник | EXBO API | Данные игры и аукциона |

## 3. Структура монорепозитория

```text
stalzone-community/
├── apps/
│   ├── web/                  # Next.js frontend
│   │   └── app/
│   ├── api/                  # NestJS backend
│   │   ├── prisma/
│   │   │   ├── schema.prisma
│   │   │   └── migrations/
│   │   └── src/
│   └── worker/               # Фоновый сборщик
│       ├── scripts/
│       └── src/
├── docker-compose.yml
├── pnpm-workspace.yaml
└── package.json
```

## 4. Архитектура

### Frontend (`apps/web`)
- Отображает каталог, карточки предметов и аналитику.
- Получает данные через backend API.
- Не должен обращаться к EXBO API с секретным Client Secret из браузера.
- Серверный адрес API задаётся через `API_URL`; локальный fallback в известном frontend-коде — `http://localhost:3001`.

### Backend (`apps/api`)
- NestJS-приложение с глобальным prefix `/api/v1`.
- Предоставляет каталог, категории, регионы, активные лоты, историю и управление очередью.
- Использует Prisma 7 с PostgreSQL adapter.

### Worker (`apps/worker`)
- Выбирает задания из `collector_states`.
- Запрашивает активные лоты через EXBO API.
- Сохраняет опрос в `auction_polls`, а полученные лоты — в `auction_lot_snapshots`.
- Сравнивает полные последовательные снимки и назначает следующий интервал опроса.
- Известная текущая версия запускает одну задачу за один запуск процесса. Для нескольких Worker необходим атомарный claim/lease механизм.

### PostgreSQL
Хранит импортированный каталог, очередь сбора, опросы и связанные с ними снимки активных лотов.

## 5. Потоки данных

### Импорт каталога
1. Данные каталога EXBO импортируются скриптом.
2. Записи сохраняются в `game_items`.
3. Уникальность предмета определяется парой `(catalogLocale, externalId)`.
4. В известном импорте было загружено 2415 записей для locale `ru`.
5. `catalogLocale = 'ru'` обозначает локаль каталога, а не рыночный регион.

### Сбор активного аукциона
1. В `collector_states` создаются задания для сочетаний регион/предмет.
2. Worker выбирает задание, у которого наступил `nextPollAt`.
3. Worker запрашивает страницы активных лотов.
4. Заголовок опроса записывается в `auction_polls`.
5. Строки полученных лотов записываются в `auction_lot_snapshots`.
6. При успехе обновляется время следующего опроса; при ошибке увеличиваются счётчик ошибок и задержка повторной попытки.

### Ограничения известного сборщика
- Известная реализация ограничивает один снимок пятью страницами по 100 лотов (до 500).
- Полнота зависит от `total` и логики клиента; рынок может измениться во время пагинации.
- `getNextTask()` использует `findFirst`, без атомарного claim/lease. Это не защищает от одновременного выбора одной задачи несколькими Worker.
- Ограничитель частоты запросов находится в памяти одного экземпляра Worker и не координирует несколько экземпляров.
- Пропавший активный лот нельзя автоматически считать проданным.

## 6. Регионы и идентификаторы

| Код | Регион |
|---|---|
| `RU` | Russia |
| `EU` | Europe |
| `NA` | North America |
| `SEA` | Southeast Asia |
| `NEA` | Northeast Asia |

`externalId` — идентификатор предмета, например `m27j`. `region` — рынок. `catalogLocale = 'ru'` — локаль каталога, не регион рынка.

## 7. Backend API

Локальный base URL: `http://localhost:3001/api/v1`.

| Метод | Путь | Назначение |
|---|---|---|
| GET | `/health` | Проверка API |
| GET | `/stalzone/regions` | Список регионов |
| GET | `/stalzone/catalog` | Список предметов |
| GET | `/stalzone/catalog/categories` | Категории каталога |
| GET | `/stalzone/catalog/:externalId` | Предмет по ID |
| GET | `/stalzone/:region/auction/:item/lots` | Активные лоты |
| GET | `/stalzone/:region/auction/:item/history` | История продаж из сервиса истории |
| POST | `/stalzone/:region/auction/:item/sync` | Запрос и сохранение снимка |
| POST | `/stalzone/collector/initialize` | Инициализация очереди |
| GET | `/stalzone/collector/stats` | Статистика очереди |

### Параметры каталога

`GET /stalzone/catalog` поддерживает:
- `search` — поиск по `nameRu`, `nameEn`, `externalId` через case-insensitive contains;
- `category` — точное совпадение категории;
- `page` — страница, по умолчанию 1;
- `limit` — размер страницы, по умолчанию 30.

Форма ответа:

```json
{
  "items": [],
  "pagination": {
    "page": 1,
    "limit": 30,
    "total": 2415,
    "totalPages": 81
  }
}
```

Числа иллюстративные: фактическое количество страниц зависит от limit и текущего числа записей.

## 8. Модель данных

Известная Prisma-схема содержит четыре основные модели:

- `game_items` — каталог предметов;
- `collector_states` — планирование сбора по региону и предмету;
- `auction_polls` — метаданные одного опроса;
- `auction_lot_snapshots` — активные лоты, полученные в рамках опроса.

Подробная ER-диаграмма — в `DATABASE_ERD.md`.

### `game_items`
Каталог EXBO. Поля включают `id`, `externalId`, `catalogLocale`, `name`, `nameRu`, `nameEn`, `category`, `iconUrl`, `description`, `metadata`, `isActive`, `importedAt`, `updatedAt`.

Уникальность: `(catalogLocale, externalId)`.

### `collector_states`
Состояние задания: `region`, `itemId`, `priority`, `nextPollAt`, `lastPolledAt`, `lastSuccessAt`, `lastChangedAt`, `consecutiveErrors`, `lastError`, timestamps.

Уникальность: `(region, itemId)`.

### `auction_polls`
Один опрос рынка: `region`, `itemId`, `fetchedAt`, `total`, `fetchedLots`, `isComplete`, `pagesFetched`.

### `auction_lot_snapshots`
Лоты одного опроса: `pollId`, `itemId`, `amount`, `startPrice`, `currentPrice`, `buyoutPrice`, `startTime`, `endTime`, `additional`.

Связь: один `auction_polls` содержит ноль или много `auction_lot_snapshots`. Удаление опроса каскадно удаляет его лоты.

В известной схеме `game_items` не имеет объявленной Prisma relation с рыночными таблицами. `itemId` в них логически соответствует внешнему ID предмета, но FK на `game_items` не задан.

## 9. Локальная разработка

### Требования
- Windows 11 или совместимая ОС;
- Node.js и pnpm;
- Docker Desktop;
- Git.

### PostgreSQL через Docker Compose

Из корня репозитория:

```powershell
docker compose up -d
docker ps
```

Известная конфигурация:
- контейнер `stalzone-postgres`;
- образ `postgres:17-alpine`;
- порт хоста `5433`, порт контейнера `5432`;
- база `stalzone_dev`;
- пользователь `stalzone`;
- Docker volume `postgres_data`.

Не использовать `docker compose down -v`, если не требуется намеренно удалить volume с данными.

### Переменные окружения

Секреты хранятся локально и не коммитятся:
- `DATABASE_URL`;
- `STALZONE_CLIENT_ID`;
- `STALZONE_CLIENT_SECRET`;
- `STALZONE_API_URL`;
- frontend использует `API_URL`.

Не помещать реальные секреты в документацию, Git или сообщения.

### Запуск (известные команды)

```powershell
# Backend, из apps/api
pnpm start:dev

# Frontend, из корня
pnpm --filter web dev

# Worker, из корня
pnpm --filter worker start
```

Адреса:
- Frontend: `http://localhost:3000`;
- Backend: `http://localhost:3001`;
- Health: `http://localhost:3001/api/v1/health`.

### Prisma

Из `apps/api`:

```powershell
pnpm exec prisma generate --config prisma7.config.ts
```

Перед миграциями проверять целевую базу и статус миграций. Не выполнять `prisma migrate reset` на базе с нужными данными.

## 10. Безопасность и эксплуатация

- Не передавать `STALZONE_CLIENT_SECRET` в браузер.
- Не коммитить `.env`.
- Обрабатывать 429 и временные 5xx с backoff и учитывать `Retry-After`.
- Сохранять осторожную частоту запросов, пока действующие квоты API не подтверждены.
- До запуска нескольких Worker реализовать атомарное получение задач (например, транзакция с блокировкой и `SKIP LOCKED` либо lease).
- Следить за ростом `auction_lot_snapshots`, индексами и политикой хранения.
- Не удалять Docker volume и не сбрасывать миграции без резервной копии.

## 11. Следующие технические задачи

1. Завершить динамические страницы предметов и каталог.
2. Уточнить сортировку, пагинацию и семантику EXBO history endpoint.
3. Реализовать корректное получение самых свежих записей истории.
4. Хранить подтверждённые завершённые продажи отдельно от снимков активных лотов.
5. Добавить дедупликацию лотов при наличии стабильного ID источника.
6. Сделать атомарный claim задач и lease для нескольких Worker.
7. Добавить непрерывный цикл Worker и graceful shutdown.
8. Добавить мониторинг ошибок, задержек, лимитов API и полноты снимков.
9. Определить retention policy и архивирование.
10. Добавить тесты API, Worker и репозитория.

## 12. Термины

| Термин | Значение |
|---|---|
| Item | Игровой предмет, идентифицируемый `externalId` |
| Catalog locale | Язык/локаль каталога, например `ru` |
| Region | Регион рынка, например `RU`, `EU` |
| Active lot | Лот, находящийся в активном аукционе |
| Poll | Один опрос рынка для предмета в регионе |
| Snapshot | Сохранённое состояние активных лотов на момент опроса |
| Collector state | Состояние задания планирования опросов |
| Sales history | Записи о завершённых продажах из отдельного источника |

---
Документ описывает известную реализацию и её ограничения; он не означает, что все перечисленные будущие задачи уже реализованы.
