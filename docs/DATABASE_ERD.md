# STALZONE Community — ER-диаграмма базы данных

## 1. ER-диаграмма

Диаграмма отражает известные Prisma-модели PostgreSQL.

```mermaid
erDiagram
    AUCTION_POLLS ||--o{ AUCTION_LOT_SNAPSHOTS : contains

    GAME_ITEMS {
        string id PK
        string externalId
        string catalogLocale
        string name
        string nameRu
        string nameEn
        string category
        string iconUrl
        string description
        json metadata
        boolean isActive
        datetime importedAt
        datetime updatedAt
    }

    COLLECTOR_STATES {
        string id PK
        string region
        string itemId
        int priority
        datetime nextPollAt
        datetime lastPolledAt
        datetime lastSuccessAt
        datetime lastChangedAt
        int consecutiveErrors
        string lastError
        datetime createdAt
        datetime updatedAt
    }

    AUCTION_POLLS {
        string id PK
        string region
        string itemId
        datetime fetchedAt
        bigint total
        int fetchedLots
        boolean isComplete
        int pagesFetched
    }

    AUCTION_LOT_SNAPSHOTS {
        string id PK
        string pollId FK
        string itemId
        int amount
        bigint startPrice
        bigint currentPrice
        bigint buyoutPrice
        datetime startTime
        datetime endTime
        json additional
    }
```

## 2. Физические связи

| Родитель | Дочерняя таблица | Кардинальность | FK |
|---|---|---|---|
| `auction_polls` | `auction_lot_snapshots` | 1 : 0..N | `pollId` → `auction_polls.id` |

При удалении родительского опроса связанные строки лотов удаляются каскадно (`onDelete: Cascade`).

## 3. Логические связи без внешнего ключа

Поля `itemId` в следующих таблицах обозначают внешний ID предмета, но в известной Prisma-схеме не имеют FK на `game_items.externalId`:

- `collector_states.itemId`;
- `auction_polls.itemId`;
- `auction_lot_snapshots.itemId`.

Региональные таблицы также содержат `region`, так как один предмет может наблюдаться на нескольких рынках.

`game_items.catalogLocale` — локаль каталога, а не регион аукциона.

## 4. Уникальность и индексы

### `game_items`
- PK: `id`
- UNIQUE: `(catalogLocale, externalId)`
- INDEX: `name`
- INDEX: `nameRu`
- INDEX: `category`
- INDEX: `isActive`

### `collector_states`
- PK: `id`
- UNIQUE: `(region, itemId)`
- INDEX: `(nextPollAt, priority)`
- INDEX: `priority`

### `auction_polls`
- PK: `id`
- INDEX: `(region, itemId, fetchedAt)`

### `auction_lot_snapshots`
- PK: `id`
- FK: `pollId` → `auction_polls.id`, cascade delete
- INDEX: `pollId`
- INDEX: `(itemId, buyoutPrice)`
- INDEX: `startTime`

## 5. Назначение таблиц

- **`game_items`** — справочник предметов EXBO с локализованными названиями, категорией, URL иконки и исходными метаданными.
- **`collector_states`** — очередь планирования опросов. Одна запись соответствует сочетанию региона и внешнего ID предмета.
- **`auction_polls`** — заголовок одного опроса рынка: регион, предмет, время, total, число полученных лотов и страниц, признак полноты.
- **`auction_lot_snapshots`** — активные лоты, полученные в рамках конкретного опроса.

## 6. Упрощённая логическая модель

```text
Каталог предметов
    game_items
    (catalogLocale, externalId)

Очередь сбора
    collector_states
    (region, itemId)
            |
            | Worker выбирает задание
            v
Опрос рынка
    auction_polls
    (region, itemId, fetchedAt)
            |
            | 1 : N
            v
Снимки активных лотов
    auction_lot_snapshots
    (pollId, itemId, amount, prices, ...)
```

Связь каталога с рыночными таблицами сейчас логическая, по внешнему ID предмета, а не физическая через FK.

## 7. История продаж

В известной схеме нет отдельной таблицы завершённых продаж. История, доступная через EXBO history endpoint, не должна автоматически считаться сохранённой в `auction_lot_snapshots`: последняя предназначена для активных лотов.

Если будет добавлено собственное долговременное хранение продаж, его следует спроектировать отдельно после подтверждения контракта источника, уникального ID записи и семантики цены.
