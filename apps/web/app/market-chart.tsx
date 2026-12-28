
'use client';

import { useMemo, useState } from 'react';

type Sale = {
  id: string;
  time: string;
  price: string;
  amount: number;
  additional: unknown;
};

type ChartPoint = {
  time: string;
  price: string;
  amount: number;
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
  chart: ChartPoint[];
  sales: Sale[];
};

type Props = {
  data: HistoryData | null;
};

type Period = '24h' | '7d' | '30d' | 'all';

const PERIODS: { value: Period; label: string }[] = [
  { value: '24h', label: '24 часа' },
  { value: '7d', label: '7 дней' },
  { value: '30d', label: '30 дней' },
  { value: 'all', label: 'Всё время' },
];

function formatPrice(value: string | number | null) {
  if (value === null) return '—';

  return new Intl.NumberFormat('ru-RU', {
    maximumFractionDigits: 0,
  }).format(Number(value));
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

function getPeriodStart(period: Period) {
  if (period === 'all') return null;

  const now = Date.now();

  const durations: Record<Exclude<Period, 'all'>, number> = {
    '24h': 24 * 60 * 60 * 1000,
    '7d': 7 * 24 * 60 * 60 * 1000,
    '30d': 30 * 24 * 60 * 60 * 1000,
  };

  return now - durations[period];
}

function StatCard({
  label,
  value,
  description,
}: {
  label: string;
  value: string;
  description?: string;
}) {
  return (
    <div className="stat-card">
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {description && (
        <div className="stat-description">{description}</div>
      )}
    </div>
  );
}

export default function MarketChart({ data }: Props) {
  const [period, setPeriod] = useState<Period>('all');
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const filteredSales = useMemo(() => {
    if (!data) return [];

    const start = getPeriodStart(period);

    return data.chart.filter((point) => {
      if (!start) return true;

      return new Date(point.time).getTime() >= start;
    });
  }, [data, period]);

  const chartGeometry = useMemo(() => {
    if (filteredSales.length === 0) return null;

    const width = 1000;
    const height = 340;
    const paddingX = 25;
    const paddingY = 25;

    const values = filteredSales.map((point) =>
      Number(point.price),
    );

    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min || 1;

    const points = filteredSales.map((point, index) => {
      const x =
        filteredSales.length === 1
          ? width / 2
          : paddingX +
            (index / (filteredSales.length - 1)) *
              (width - paddingX * 2);

      const y =
        height -
        paddingY -
        ((Number(point.price) - min) / range) *
          (height - paddingY * 2);

      return { x, y };
    });

    const line = points
      .map((point, index) =>
        `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`,
      )
      .join(' ');

    const area = [
      line,
      `L ${points[points.length - 1].x} ${height}`,
      `L ${points[0].x} ${height}`,
      'Z',
    ].join(' ');

    return {
      width,
      height,
      points,
      line,
      area,
      min,
      max,
    };
  }, [filteredSales]);

  if (!data) {
    return (
      <section className="panel empty-panel">
        <div className="empty-icon">!</div>
        <h2>Не удалось загрузить историю</h2>
        <p>
          Проверь подключение backend API и наличие записей
          в базе данных.
        </p>
      </section>
    );
  }

  const activePoint =
    hoveredIndex !== null
      ? filteredSales[hoveredIndex]
      : null;

  const latestSales = [...data.sales]
    .sort(
      (a, b) =>
        new Date(b.time).getTime() -
        new Date(a.time).getTime(),
    )
    .slice(0, 20);

  return (
    <>
      <section className="stats-grid">
        <StatCard
          label="Средняя цена"
          value={formatPrice(data.summary.averagePrice)}
          description="За одну сделку"
        />
        <StatCard
          label="Медианная цена"
          value={formatPrice(data.summary.medianPrice)}
          description="Центральное значение"
        />
        <StatCard
          label="Минимальная цена"
          value={formatPrice(data.summary.minPrice)}
        />
        <StatCard
          label="Максимальная цена"
          value={formatPrice(data.summary.maxPrice)}
        />
      </section>

      <section className="panel chart-panel">
        <div className="panel-heading">
          <div>
            <div className="eyebrow">MARKET ANALYTICS</div>
            <h2>История цен</h2>
            <p>
              Изменение стоимости завершённых сделок
            </p>
          </div>

          <div className="chart-total">
            <span>Записей в базе</span>
            <strong>
              {data.summary.totalSalesInDatabase.toLocaleString('ru-RU')}
            </strong>
          </div>
        </div>

        <div className="period-selector">
          {PERIODS.map((item) => (
            <button
              key={item.value}
              type="button"
              className={
                period === item.value ? 'period-button active' : 'period-button'
              }
              onClick={() => {
                setPeriod(item.value);
                setHoveredIndex(null);
              }}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="chart-legend">
          <span className="legend-dot" />
          Цена сделки
          <span className="legend-note">
            {filteredSales.length} точек
          </span>
        </div>

        {chartGeometry ? (
          <div className="chart-wrapper">
            <div className="chart-tooltip">
              {activePoint ? (
                <>
                  <strong>
                    {formatPrice(activePoint.price)}
                  </strong>
                  <span>{formatDate(activePoint.time)}</span>
                  <span>Количество: {activePoint.amount}</span>
                </>
              ) : (
                <>
                  <strong>
                    {formatPrice(chartGeometry.max)}
                  </strong>
                  <span>Максимальная цена периода</span>
                </>
              )}
            </div>

            <svg
              className="market-svg"
              viewBox={`0 0 ${chartGeometry.width} ${chartGeometry.height}`}
              preserveAspectRatio="none"
              role="img"
              aria-label="График цен завершённых сделок"
              onMouseLeave={() => setHoveredIndex(null)}
            >
              {[0, 1, 2, 3].map((line) => {
                const y = 25 + line * 96;

                return (
                  <line
                    key={line}
                    x1="25"
                    y1={y}
                    x2="975"
                    y2={y}
                    className="chart-grid-line"
                  />
                );
              })}

              <defs>
                <linearGradient
                  id="market-area"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop
                    offset="0%"
                    stopColor="#8b75ff"
                    stopOpacity="0.28"
                  />
                  <stop
                    offset="100%"
                    stopColor="#8b75ff"
                    stopOpacity="0"
                  />
                </linearGradient>
              </defs>

              <path
                d={chartGeometry.area}
                fill="url(#market-area)"
              />

              <path
                d={chartGeometry.line}
                className="chart-line"
              />

              {chartGeometry.points.map((point, index) => (
                <circle
                  key={index}
                  cx={point.x}
                  cy={point.y}
                  r={hoveredIndex === index ? 8 : 4}
                  className="chart-point"
                  onMouseEnter={() => setHoveredIndex(index)}
                  onClick={() => setHoveredIndex(index)}
                />
              ))}
            </svg>

            <div className="chart-axis">
              <span>
                {filteredSales[0]
                  ? formatDate(filteredSales[0].time)
                  : ''}
              </span>
              <span>
                {filteredSales.length > 1
                  ? formatDate(
                      filteredSales[filteredSales.length - 1].time,
                    )
                  : ''}
              </span>
            </div>

            <div className="chart-range">
              <span>
                Мин. {formatPrice(chartGeometry.min)}
              </span>
              <span>
                Макс. {formatPrice(chartGeometry.max)}
              </span>
            </div>
          </div>
        ) : (
          <div className="empty-chart">
            За выбранный период продаж не найдено.
          </div>
        )}
      </section>

      <section className="stats-grid secondary-stats">
        <StatCard
          label="Продано единиц"
          value={formatPrice(data.summary.totalAmount)}
        />
        <StatCard
          label="Получено сделок"
          value={String(data.summary.returnedSales)}
        />
        <StatCard
          label="Всего в базе"
          value={String(data.summary.totalSalesInDatabase)}
        />
        <StatCard
          label="Дополнительные записи"
          value={data.summary.hasMore ? 'Есть' : 'Нет'}
        />
      </section>

      <section className="panel sales-panel">
        <div className="panel-heading">
          <div>
            <div className="eyebrow">TRANSACTION LOG</div>
            <h2>Последние сделки</h2>
            <p>История завершённых продаж предмета</p>
          </div>

          <span className="table-count">
            {latestSales.length} записей
          </span>
        </div>

        <div className="table-scroll">
          <table className="sales-table">
            <thead>
              <tr>
                <th>Время</th>
                <th>Количество</th>
                <th>Цена сделки</th>
                <th>Цена за единицу</th>
              </tr>
            </thead>

            <tbody>
              {latestSales.map((sale) => (
                <tr key={sale.id}>
                  <td>{formatDate(sale.time)}</td>
                  <td>{sale.amount}</td>
                  <td className="price-cell">
                    {formatPrice(sale.price)}
                  </td>
                  <td>
                    {formatPrice(
                      Math.round(Number(sale.price) / sale.amount),
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
