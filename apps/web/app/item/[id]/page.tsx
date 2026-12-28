
import Link from 'next/link';
import MarketChart from '../../market-chart';
import SiteHeader from '../../components/site-header';

const API_URL =
  process.env.API_URL ?? 'http://localhost:3001';

type CatalogItem = {
  id: string;
  externalId: string;
  name: string | null;
  nameRu: string | null;
  nameEn: string | null;
  category: string | null;
  iconUrl: string | null;
  description: string | null;
};

type HistoryData = {
  region: string;
  itemId: string;
  summary: {
    totalSalesInDatabase: number;
    returnedSales: number;
    hasMore: boolean;
    totalAmount: number;
    averagePrice: string | null;
    medianPrice: string | null;
    minPrice: string | null;
    maxPrice: string | null;
    firstSale: string | null;
    lastSale: string | null;
  };
  chart: {
    time: string;
    price: string;
    amount: number;
  }[];
  sales: {
    id: string;
    time: string;
    price: string;
    amount: number;
    additional: unknown;
  }[];
};

async function apiFetch<T>(path: string): Promise<T | null> {
  try {
    const response = await fetch(`${API_URL}${path}`, {
      cache: 'no-store',
    });

    if (!response.ok) return null;

    return response.json();
  } catch (error) {
    console.error('API error:', error);
    return null;
  }
}

export default async function ItemPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const itemId = id.trim();

  const [item, history] = await Promise.all([
    apiFetch<CatalogItem>(
      `/api/v1/stalzone/catalog/${encodeURIComponent(itemId)}`,
    ),
    apiFetch<HistoryData>(
      `/api/v1/stalzone/RU/auction/${encodeURIComponent(itemId)}/history?limit=5000`,
    ),
  ]);

  if (!item) {
    return (
      <main className="dashboard">
        <SiteHeader />
        <div className="dashboard-content">
          <section className="panel catalog-empty">
            <h1>Предмет не найден</h1>
            <p>Проверь ID предмета или вернись в каталог.</p>
            <Link href="/catalog" className="catalog-submit">
              Открыть каталог
            </Link>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="dashboard">
      <SiteHeader />

      <div className="dashboard-content">
        <div className="item-breadcrumb">
          <Link href="/catalog">Каталог</Link>
          <span>/</span>
          <span>{item.nameRu ?? item.name ?? item.externalId}</span>
        </div>

        <section className="page-intro">
          <div>
            <div className="eyebrow">ITEM MARKET ANALYTICS</div>
            <h1>{item.nameRu ?? item.name ?? item.externalId}</h1>
            <p>
              {item.nameEn && item.nameEn !== item.nameRu
                ? `${item.nameEn} · `
                : ''}
              ID: {item.externalId}
            </p>
          </div>

          <div className="region-badge">RU REGION</div>
        </section>

        <section className="panel item-heading">
          <div className="item-image-container">
            {item.iconUrl ? (
              <img
                className="item-image"
                src={item.iconUrl}
                alt={item.nameRu ?? item.externalId}
                width={96}
                height={96}
              />
            ) : (
              <div className="item-image-placeholder">?</div>
            )}
          </div>

          <div className="item-information">
            <div className="eyebrow">ITEM INFORMATION</div>
            <h2>{item.nameRu ?? item.name ?? item.externalId}</h2>
            <p>
              Категория: {item.category ?? '—'}
              {' · '}
              ID: {item.externalId}
            </p>
          </div>
        </section>

        <MarketChart data={history} />
      </div>
    </main>
  );
}
