
# STALZONE Community

Экономическая и аналитическая платформа для STALZONE. Проект предназначен для изучения внутриигрового рынка, просмотра предметов, анализа аукциона, истории цен и автоматического сбора рыночных данных.

## Содержание

- [Возможности проекта](#возможности-проекта)
- [Технологический стек](#технологический-стек)
- [Структура проекта](#структура-проекта)
- [Требования](#требования)
- [Установка и запуск](#установка-и-запуск)
- [База данных](#база-данных)
- [Резервное копирование базы данных](#резервное-копирование-базы-данных)
- [Перенос проекта на другой компьютер](#перенос-проекта-на-другой-компьютер)
- [Восстановление базы данных](#восстановление-базы-данных)
- [Переменные окружения](#переменные-окружения)
- [EXBO API](#exbo-api)
- [Безопасность](#безопасность)

---

## Возможности проекта

- Каталог игровых предметов STALZONE.
- Поиск предметов по названию и идентификатору.
- Фильтрация предметов по категориям.
- Просмотр информации о предметах.
- Получение данных аукциона.
- Сохранение снимков активных лотов.
- Получение и отображение истории продаж.
- Автоматизированный сбор рыночных данных через Worker.
- Подготовка инфраструктуры для дальнейшей аналитики рынка.

## Технологический стек

| Компонент | Технология |
|---|---|
| Frontend | Next.js, React, TypeScript |
| Backend | NestJS, Node.js, TypeScript |
| Database | PostgreSQL |
| ORM | Prisma |
| Database driver | Prisma PostgreSQL Adapter |
| Worker | Node.js, TypeScript |
| Infrastructure | Docker, Docker Compose |
| Package manager | pnpm |

## Структура проекта

```text
stalzone-community/
│
├── apps/
│   ├── api/                 # Backend на NestJS
│   │   ├── prisma/          # Prisma schema и migrations
│   │   ├── scripts/         # Скрипты импорта и обслуживания
│   │   └── src/             # Исходный код API
│   │
│   ├── web/                 # Frontend на Next.js
│   │   └── app/             # Страницы и компоненты
│   │
│   └── worker/              # Сборщик рыночных данных
│       └── src/             # Логика сбора данных
│
├── docker-compose.yml       # Конфигурация PostgreSQL
├── pnpm-workspace.yaml      # Конфигурация монорепозитория
├── pnpm-lock.yaml           # Зафиксированные версии зависимостей
├── package.json             # Корневые команды и зависимости
├── README.md
└── .gitignore
```

## Требования

Для разработки и запуска проекта необходимы:

- Windows 10/11 или другая совместимая ОС.
- Node.js.
- pnpm.
- Git.
- Docker Desktop.
- Доступ к GitHub.
- Доступ к EXBO API для получения рыночных данных.

## Установка и запуск

### 1. Клонирование проекта

```powershell
git clone https://github.com/akyla-suka/stalzone-community.git
cd stalzone-community
```

### 2. Установка зависимостей

```powershell
pnpm install
```

### 3. Запуск PostgreSQL

PostgreSQL запускается в Docker-контейнере.

```powershell
docker compose up -d postgres
```

Проверить состояние контейнера:

```powershell
docker ps
```

Текущая конфигурация:

| Параметр | Значение |
|---|---|
| Контейнер | stalzone-postgres |
| Образ | postgres:17-alpine |
| База данных | stalzone_dev |
| Пользователь | stalzone |
| Порт компьютера | 5433 |
| Порт контейнера | 5432 |

### 4. Настройка переменных окружения

Создай локальные файлы `.env` на основе `.env.example`, если они присутствуют в проекте.

Необходимо настроить параметры подключения к PostgreSQL и EXBO API.

Файлы окружения:

```text
apps/api/.env
apps/worker/.env
```

Не добавляй настоящие секреты в Git.

### 5. Генерация Prisma Client

Перейди в каталог API:

```powershell
cd apps/api
```

Выполни:

```powershell
pnpm exec prisma generate --config prisma7.config.ts
```

Вернись в корень проекта:

```powershell
cd ../..
```

### 6. Запуск приложений

Для локальной разработки используются три отдельных процесса.

**Backend — NestJS**

```powershell
cd apps/api
pnpm start:dev
```

API:

```text
http://localhost:3001
```

Префикс API:

```text
/api/v1
```

**Frontend — Next.js**

```powershell
cd apps/web
pnpm dev
```

Web:

```text
http://localhost:3000
```

**Worker**

```powershell
cd apps/worker
pnpm dev
```

Worker отвечает за сбор рыночных данных.

PostgreSQL должен быть запущен в Docker до старта API и Worker.

---

## База данных

В проекте используется PostgreSQL 17.

Основные сущности базы данных:

| Таблица | Назначение |
|---|---|
| `game_items` | Каталог игровых предметов |
| `auction_polls` | История опросов аукциона |
| `auction_lot_snapshots` | Сохранённые снимки лотов |
| `collector_states` | Состояние и расписание сборщика |

Структура базы данных описана в:

```text
apps/api/prisma/schema.prisma
```

История миграций находится в:

```text
apps/api/prisma/migrations/
```

Миграции сохраняют структуру базы данных, но не содержимое таблиц.

Для переноса существующих данных необходимо дополнительно создать резервную копию PostgreSQL.

## Резервное копирование базы данных

Для сохранения всей базы PostgreSQL используется `pg_dump`.

Перед созданием резервной копии убедись, что Docker-контейнер запущен.

Из корневой папки проекта выполни:

```powershell
docker exec stalzone-postgres pg_dump -U stalzone -d stalzone_dev -Fc -f /tmp/stalzone_backup.dump
```

Скопируй архив из контейнера на компьютер:

```powershell
docker cp stalzone-postgres:/tmp/stalzone_backup.dump .\stalzone_backup.dump
```

В корне проекта появится файл:

```text
stalzone_backup.dump
```

Он содержит резервную копию базы данных, включая её структуру и записи.

**Важно:**

- Храни резервные копии отдельно от GitHub.
- Не удаляй старые резервные копии, пока не проверена новая.
- Не добавляй `.dump` в Git.
- Перед восстановлением на существующую базу обязательно сохрани её текущее состояние.

## Перенос проекта на другой компьютер

Для полного переноса проекта необходимо сохранить три вещи:

1. Исходный код — GitHub.
2. Базу данных — резервная копия `.dump`.
3. Настройки подключения и API — локальные `.env`.

### Шаг 1. Получение исходного кода

На новом компьютере установи Git, Node.js, pnpm и Docker Desktop.

Затем выполни:

```powershell
git clone https://github.com/akyla-suka/stalzone-community.git
cd stalzone-community
```

Установи зависимости:

```powershell
pnpm install
```

### Шаг 2. Запуск PostgreSQL

```powershell
docker compose up -d postgres
```

Дождись готовности контейнера.

### Шаг 3. Перенос резервной копии

Скопируй файл `stalzone_backup.dump` в корневую папку проекта на новом компьютере.

Затем перенеси архив в контейнер:

```powershell
docker cp .\stalzone_backup.dump stalzone-postgres:/tmp/stalzone_backup.dump
```

### Шаг 4. Восстановление базы данных

Выполни:

```powershell
docker exec stalzone-postgres pg_restore -U stalzone -d stalzone_dev --clean --if-exists /tmp/stalzone_backup.dump
```

**Внимание:** параметры `--clean --if-exists` удаляют существующие объекты перед восстановлением. Используй эту команду только для пустой базы или когда содержимое целевой базы разрешено заменить.

### Шаг 5. Настройка окружения

Создай файлы:

```text
apps/api/.env
apps/worker/.env
```

Заполни их актуальными настройками нового компьютера.

Не копируй секреты в GitHub и не публикуй их.

### Шаг 6. Генерация Prisma Client

```powershell
cd apps/api
pnpm exec prisma generate --config prisma7.config.ts
cd ../..
```

После этого можно запускать API, Web и Worker.

---

## Переменные окружения

Для работы проекта используются локальные переменные окружения.

Примерный перечень:

| Переменная | Назначение |
|---|---|
| `DATABASE_URL` | Строка подключения к PostgreSQL |
| `PORT` | Порт API |
| `STALZONE_CLIENT_ID` | Идентификатор приложения EXBO |
| `STALZONE_CLIENT_SECRET` | Секрет приложения EXBO |
| `STALZONE_API_URL` | Адрес EXBO API |

Фактические значения необходимо брать из локальной конфигурации проекта и настроек приложения EXBO.

Никогда не публикуй реальные значения секретов.

## EXBO API

Официальная документация:

https://eapi.stalzone.com/

Демонстрационное API:

https://dapi.stalzone.com/

Для доступа к производственному API используется зарегистрированное приложение EXBO.

Данные авторизации передаются через заголовки:

```text
Client-Id
Client-Secret
Accept: application/json
```

Не публикуй Client Secret в исходном коде, README, GitHub Issues или публичных сообщениях.

## Безопасность

- Не коммить `.env`.
- Не коммить резервные копии базы данных.
- Не публиковать Client Secret и другие токены.
- Не удалять Docker volume без необходимости.
- Не использовать `docker compose down -v`, если требуется сохранить данные PostgreSQL.
- Перед восстановлением базы создавать дополнительную резервную копию.
- Не запускать массовый сбор данных без контроля нагрузки и ограничений EXBO API.

## Полезные команды Docker

Запустить PostgreSQL:

```powershell
docker compose up -d postgres
```

Остановить PostgreSQL:

```powershell
docker compose stop postgres
```

Посмотреть контейнеры:

```powershell
docker ps
```

Посмотреть логи PostgreSQL:

```powershell
docker logs stalzone-postgres
```

Перезапустить PostgreSQL:

```powershell
docker compose restart postgres
```

**Важно:** `docker compose down -v` удаляет Docker volumes и может привести к потере данных базы.

---

## Статус проекта

STALZONE Community находится в активной разработке.

Архитектура и документация будут обновляться по мере реализации новых функций.
