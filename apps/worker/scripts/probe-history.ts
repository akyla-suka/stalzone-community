import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

dotenv.config({
  path: fileURLToPath(new URL('../.env', import.meta.url)),
});

const API_URL =
  process.env.STALZONE_API_URL ??
  'https://eapi.stalzone.com';

const CLIENT_ID = process.env.STALZONE_CLIENT_ID;
const CLIENT_SECRET = process.env.STALZONE_CLIENT_SECRET;

if (!CLIENT_ID || !CLIENT_SECRET) {
  throw new Error('STALZONE API credentials are missing');
}

const headers: HeadersInit = {
  'Client-Id': CLIENT_ID,
  'Client-Secret': CLIENT_SECRET,
  Accept: 'application/json',
};

interface SaleRecord {
  amount: number;
  price: number;
  time: string;
  additional: Record<string, unknown>;
}

interface HistoryResponse {
  total: number;
  prices: SaleRecord[];
}

interface ProbeResult {
  offset: number;
  hash: string;
  total: number;
  count: number;
  sales: SaleRecord[];
  cacheStatus: string | null;
  cacheAge: string | null;
}

const sleep = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, ms));

async function probeHistory(
  offset: number,
): Promise<ProbeResult> {
  const url = new URL(
    `${API_URL}/RU/auction/qvv4/history`,
  );

  url.searchParams.set('limit', '5');
  url.searchParams.set('offset', String(offset));

  // Уникальный параметр для диагностики CDN-кэша.
  url.searchParams.set(
    '_probe',
    `${offset}-${Date.now()}-${Math.random()}`,
  );

  console.log(`\nRequesting history: offset=${offset}`);

  const response = await fetch(url, {
    method: 'GET',
    headers,
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  });

  const cacheStatus =
    response.headers.get('cf-cache-status');

  const cacheAge =
    response.headers.get('age');

  console.log('HTTP status:', response.status);
  console.log('Cache status:', cacheStatus);
  console.log('Cache age:', cacheAge);

  if (!response.ok) {
    throw new Error(
      `EXBO API returned HTTP ${response.status}`,
    );
  }

  const data = await response.json() as HistoryResponse;

  const prices = Array.isArray(data.prices)
    ? data.prices
    : [];

  const hash = createHash('sha256')
    .update(JSON.stringify(prices))
    .digest('hex');

  console.log('Response fields:', Object.keys(data));
  console.log('Total records:', data.total);
  console.log('Received records:', prices.length);
  console.log('Page hash:', hash);

  if (prices.length > 0) {
    console.log('Sale fields:', Object.keys(prices[0]));

    console.log(
      'Sample sales:',
      prices.slice(0, 3).map((sale) => ({
        amount: sale.amount,
        price: sale.price,
        time: sale.time,
        additional: sale.additional,
      })),
    );
  }

  return {
    offset,
    hash,
    total: data.total,
    count: prices.length,
    sales: prices,
    cacheStatus,
    cacheAge,
  };
}

function comparePages(
  first: ProbeResult,
  second: ProbeResult,
): void {
  const firstHash = first.hash;
  const secondHash = second.hash;

  console.log('\n========== PAGE COMPARISON ==========');

  console.log('First offset:', first.offset);
  console.log('Second offset:', second.offset);

  console.log(
    'Identical hashes:',
    firstHash === secondHash,
  );

  const firstRecords = new Set(
    first.sales.map((sale) => JSON.stringify(sale)),
  );

  const secondRecords = new Set(
    second.sales.map((sale) => JSON.stringify(sale)),
  );

  const duplicates = second.sales.filter((sale) =>
    firstRecords.has(JSON.stringify(sale)),
  );

  console.log(
    'Duplicate records between pages:',
    duplicates.length,
  );

  console.log(
    'Unique records across pages:',
    new Set([
      ...first.sales.map((sale) => JSON.stringify(sale)),
      ...second.sales.map((sale) => JSON.stringify(sale)),
    ]).size,
  );
}

async function main() {
  console.log('STALZONE History API diagnostic');
  console.log('Region: RU');
  console.log('Item: qvv4');

  const firstPage = await probeHistory(0);

  await sleep(10000);

  const secondPage = await probeHistory(5);

  await sleep(10000);

  const thirdPage = await probeHistory(10);

  comparePages(firstPage, secondPage);
  comparePages(secondPage, thirdPage);

  console.log('\n========== FINAL RESULT ==========');

  console.log(
    'Total history records:',
    firstPage.total,
  );

  console.log(
    'All three pages identical:',
    firstPage.hash === secondPage.hash &&
      secondPage.hash === thirdPage.hash,
  );

  console.log('\nDiagnostic completed.');
}

main().catch((error: unknown) => {
  console.error('History probe failed:', error);
  process.exitCode = 1;
});