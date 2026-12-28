
import { createHash } from 'node:crypto';

const API_URL =
  process.env.STALZONE_API_URL ??
  'https://eapi.stalzone.com';

export interface AuctionSaleRecord {
  amount: number;
  price: number;
  time: string;
  additional: Record<string, unknown>;
}

export interface AuctionHistoryResponse {
  total: number;
  prices: AuctionSaleRecord[];
  responseHash: string;
  cacheStatus: string | null;
  cacheAge: number | null;
  requestedLimit: number;
}

export class HistoryClient {
  private lastRequestAt = 0;

  private readonly minRequestIntervalMs = 6000;
  private readonly maxAttempts = 3;

  private getHeaders(): HeadersInit {
    const clientId = process.env.STALZONE_CLIENT_ID;
    const clientSecret = process.env.STALZONE_CLIENT_SECRET;

    if (!clientId || !clientSecret) {
      throw new Error(
        'STALZONE API credentials are missing. Check apps/worker/.env',
      );
    }

    return {
      'Client-Id': clientId,
      'Client-Secret': clientSecret,
      Accept: 'application/json',
      'Cache-Control': 'no-cache',
    };
  }

  private async waitForRateLimit(): Promise<void> {
    const elapsed = Date.now() - this.lastRequestAt;
    const wait = this.minRequestIntervalMs - elapsed;

    if (wait > 0) {
      await new Promise((resolve) => setTimeout(resolve, wait));
    }

    this.lastRequestAt = Date.now();
  }

  async getHistory(
    region: string,
    itemId: string,
    limit = 100,
  ): Promise<AuctionHistoryResponse> {
    if (!Number.isInteger(limit) || limit < 1 || limit > 200) {
      throw new Error('History limit must be between 1 and 200');
    }

    const url = new URL(
      `${API_URL}/${region.toUpperCase()}/auction/${encodeURIComponent(itemId)}/history`,
    );

    url.searchParams.set('limit', String(limit));
    url.searchParams.set('offset', '0');

    const headers = this.getHeaders();

    let lastError: unknown;

    for (let attempt = 1; attempt <= this.maxAttempts; attempt++) {
      await this.waitForRateLimit();

      try {
        const response = await fetch(url, {
          method: 'GET',
          headers,
          signal: AbortSignal.timeout(20000),
        });

        if (!response.ok) {
          const retryable = [
            429,
            500,
            502,
            503,
            504,
          ].includes(response.status);

          if (!retryable || attempt === this.maxAttempts) {
            throw new Error(
              `EXBO history API returned HTTP ${response.status}`,
            );
          }

          const retryAfter = Number(
            response.headers.get('retry-after'),
          );

          const delay =
            Number.isFinite(retryAfter) && retryAfter > 0
              ? retryAfter * 1000
              : attempt * 15000;

          await new Promise((resolve) => setTimeout(resolve, delay));
          continue;
        }

        const raw = await response.json() as {
          total?: unknown;
          prices?: unknown;
        };

        if (
          typeof raw.total !== 'number' ||
          !Number.isSafeInteger(raw.total) ||
          !Array.isArray(raw.prices)
        ) {
          throw new Error(
            'Unexpected EXBO history response format',
          );
        }

        const prices = raw.prices.map((entry): AuctionSaleRecord => {
          if (
            typeof entry !== 'object' ||
            entry === null ||
            Array.isArray(entry)
          ) {
            throw new Error('Invalid sale record');
          }

          const sale = entry as Record<string, unknown>;

          if (
            !Number.isSafeInteger(sale.amount) ||
            !Number.isSafeInteger(sale.price) ||
            typeof sale.time !== 'string' ||
            !Number.isFinite(Date.parse(sale.time))
          ) {
            throw new Error('Invalid sale record fields');
          }

          return {
            amount: sale.amount as number,
            price: sale.price as number,
            time: sale.time,
            additional:
              typeof sale.additional === 'object' &&
              sale.additional !== null &&
              !Array.isArray(sale.additional)
                ? sale.additional as Record<string, unknown>
                : {},
          };
        });

        const responseHash = createHash('sha256')
          .update(JSON.stringify(prices))
          .digest('hex');

        const ageHeader = response.headers.get('age');
        const parsedAge =
          ageHeader === null ? null : Number(ageHeader);

        return {
          total: raw.total,
          prices,
          responseHash,
          cacheStatus: response.headers.get('cf-cache-status'),
          cacheAge:
            parsedAge !== null && Number.isFinite(parsedAge)
              ? parsedAge
              : null,
          requestedLimit: limit,
        };
      } catch (error) {
        lastError = error;

        if (attempt === this.maxAttempts) {
          break;
        }

        await new Promise((resolve) =>
          setTimeout(resolve, attempt * 10000),
        );
      }
    }

    throw lastError instanceof Error
      ? lastError
      : new Error('History request failed');
  }
}
