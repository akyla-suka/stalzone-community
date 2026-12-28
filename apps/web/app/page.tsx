
import MarketChart from './market-chart';
import SiteHeader from './components/site-header';

const API_URL =
  process.env.API_URL ?? 'http://localhost:3001';

type ApiHealth = {
  status: string;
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

type CatalogItem = {
  externalId: string;
  name: string | null;
  nameRu: string | null;
  nameEn: string | null;
  category: string | null;
  iconUrl: string | null;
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

export default async function Home() {
  const [api, item, history] = await Promise.all([
    apiFetch<ApiHealth>('/api/v1/health'),
    apiFetch<CatalogItem>('/api/v1/stalzone/catalog/m27j'),
    apiFetch<HistoryData>(
      '/api/v1/stalzone/RU/auction/m27j/history?limit=5000',
    ),
  ]);

  return (
    <main className="dashboard">
      <SiteHeader />

      <div className="dashboard-content">
        <section className="page-intro">
          <div>
            <div className="eyebrow">STALZONE MARKET / ANALYTICS</div>
            <h1>Аналитика рынка</h1>
            <p>
              История сделок, динамика цен и активность рынка STALZONE.
            </p>
          </div>

          <div className="region-badge">
            <span className="region-dot" />
            RU REGION
          </div>
        </section>

        {item && (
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
              <div className="eyebrow">MARKET ITEM</div>
              <h2>{item.nameRu ?? item.name ?? item.externalId}</h2>
              <p>
                {item.nameEn ?? ''}
                {' · '}
                ID: {item.externalId}
                {' · '}
                Категория: {item.category ?? '—'}
              </p>
            </div>
          </section>
        )}

        <MarketChart data={history} />

        <footer className="dashboard-footer">
          <span>STALZONE Community</span>
          <span>
            {api ? `Backend: ${api.status}` : 'Backend недоступен'}
          </span>
          <span>Market Analytics Platform</span>
        </footer>
      </div>
    </main>
  );
}
