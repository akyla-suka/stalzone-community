
import Link from 'next/link';
import SiteHeader from '../components/site-header';

const API_URL =
  process.env.API_URL ?? 'http://localhost:3001';

const PAGE_SIZE = 30;

type CatalogItem = {
  id: string;
  externalId: string;
  name: string | null;
  nameRu: string | null;
  nameEn: string | null;
  category: string | null;
  iconUrl: string | null;
};

type CatalogResponse = {
  items: CatalogItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

async function getCatalog(
  search: string,
  category: string,
  page: number,
): Promise<CatalogResponse | null> {
  try {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(PAGE_SIZE),
    });

    if (search) params.set('search', search);
    if (category) params.set('category', category);

    const response = await fetch(
      `${API_URL}/api/v1/stalzone/catalog?${params.toString()}`,
      { cache: 'no-store' },
    );

    if (!response.ok) return null;

    return response.json();
  } catch (error) {
    console.error('Catalog loading error:', error);
    return null;
  }
}

async function getCategories(): Promise<string[]> {
  try {
    const response = await fetch(
      `${API_URL}/api/v1/stalzone/catalog/categories`,
      { cache: 'no-store' },
    );

    if (!response.ok) return [];

    return response.json();
  } catch (error) {
    console.error('Category loading error:', error);
    return [];
  }
}

function makeUrl(
  search: string,
  category: string,
  page: number,
) {
  const params = new URLSearchParams();

  if (search) params.set('search', search);
  if (category) params.set('category', category);
  if (page > 1) params.set('page', String(page));

  const query = params.toString();

  return `/catalog${query ? `?${query}` : ''}`;
}

function formatCategory(category: string | null) {
  if (!category) return 'Без категории';

  return category
    .split('/')
    .map((part) => part.replaceAll('_', ' '))
    .join(' / ');
}

export default async function CatalogPage({
  searchParams,
}: {
  searchParams: Promise<{
    search?: string;
    category?: string;
    page?: string;
  }>;
}) {
  const params = await searchParams;

  const search = (params.search ?? '').trim().slice(0, 100);
  const category = params.category ?? '';

  const parsedPage = Number(params.page ?? 1);
  const page =
    Number.isInteger(parsedPage) && parsedPage > 0
      ? parsedPage
      : 1;

  const [catalog, categories] = await Promise.all([
    getCatalog(search, category, page),
    getCategories(),
  ]);

  const pagination = catalog?.pagination;
  const totalPages = pagination?.totalPages ?? 0;
  const currentPage = pagination?.page ?? page;

  return (
    <main className="dashboard">
      <SiteHeader />

      <div className="dashboard-content">
        <section className="page-intro">
          <div>
            <div className="eyebrow">STALZONE DATABASE</div>
            <h1>Каталог предметов</h1>
            <p>
              Все предметы STALZONE с оригинальными изображениями
              и информацией из базы EXBO.
            </p>
          </div>

          <div className="region-badge">
            {pagination?.total ?? '—'} предметов
          </div>
        </section>

        <section className="panel catalog-toolbar">
          <form action="/catalog" method="GET" className="catalog-filters">
            <input
              type="search"
              name="search"
              defaultValue={search}
              placeholder="Название предмета или ID..."
              className="catalog-search"
              maxLength={100}
            />

            <select
              name="category"
              defaultValue={category}
              className="catalog-select"
            >
              <option value="">Все категории</option>
              {categories.map((item) => (
                <option key={item} value={item}>
                  {formatCategory(item)}
                </option>
              ))}
            </select>

            <button type="submit" className="catalog-submit">
              Найти
            </button>

            {(search || category) && (
              <Link href="/catalog" className="catalog-reset">
                Сбросить
              </Link>
            )}
          </form>

          <div className="catalog-results">
            {pagination
              ? `Найдено предметов: ${pagination.total.toLocaleString('ru-RU')}`
              : 'Не удалось загрузить каталог'}
          </div>
        </section>

        {!catalog ? (
          <section className="panel catalog-empty">
            <h2>Каталог временно недоступен</h2>
            <p>Проверь, что backend API запущен.</p>
          </section>
        ) : catalog.items.length === 0 ? (
          <section className="panel catalog-empty">
            <h2>Ничего не найдено</h2>
            <p>Попробуй изменить запрос или выбрать другую категорию.</p>
            <Link href="/catalog" className="catalog-submit">
              Показать все предметы
            </Link>
          </section>
        ) : (
          <>
            <section className="catalog-grid">
              {catalog.items.map((item) => (
                <Link
                  key={item.id}
                  href={`/item/${encodeURIComponent(item.externalId)}`}
                  className="catalog-card"
                >
                  <div className="catalog-card-image">
                    {item.iconUrl ? (
                      <img
                        src={item.iconUrl}
                        alt={item.nameRu ?? item.externalId}
                        loading="lazy"
                      />
                    ) : (
                      <span>?</span>
                    )}
                  </div>

                  <div className="catalog-card-info">
                    <div className="catalog-card-name">
                      {item.nameRu ?? item.name ?? item.externalId}
                    </div>

                    <div className="catalog-card-category">
                      {formatCategory(item.category)}
                    </div>

                    <div className="catalog-card-id">
                      ID: {item.externalId}
                    </div>
                  </div>
                </Link>
              ))}
            </section>

            {totalPages > 1 && (
              <nav className="pagination">
                {currentPage > 1 ? (
                  <Link
                    href={makeUrl(search, category, currentPage - 1)}
                    className="page-button"
                  >
                    ← Назад
                  </Link>
                ) : (
                  <span className="page-button disabled">← Назад</span>
                )}

                <span className="page-indicator">
                  Страница {currentPage} из {totalPages}
                </span>

                {currentPage < totalPages ? (
                  <Link
                    href={makeUrl(search, category, currentPage + 1)}
                    className="page-button"
                  >
                    Далее →
                  </Link>
                ) : (
                  <span className="page-button disabled">Далее →</span>
                )}
              </nav>
            )}
          </>
        )}
      </div>
    </main>
  );
}
