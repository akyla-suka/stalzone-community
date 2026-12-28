export interface StalzoneLot {
  itemId: string;
  amount: number;
  startPrice: number;
  currentPrice?: number;
  buyoutPrice: number;
  startTime: string;
  endTime: string;
  additional: Record<string, unknown>;
}

export interface StalzoneLotsResponse {
  total: number;
  lots: StalzoneLot[];
  fetchedLots: number;
  pagesFetched: number;
  isComplete: boolean;
}

export class StalzoneClient {
  private readonly apiUrl =
    process.env.STALZONE_API_URL ?? 'https://eapi.stalzone.com';

  private readonly minRequestIntervalMs = 6000;
  private readonly maxAttempts = 3;

  private lastRequestAt = 0;

  private async waitForRateLimit(): Promise<void> {
    const elapsed = Date.now() - this.lastRequestAt;

    const waitTime = Math.max(
      0,
      this.minRequestIntervalMs - elapsed,
    );

    if (waitTime > 0) {
      console.log(
        `Rate limit: waiting ${Math.ceil(waitTime / 1000)} seconds`,
      );

      await new Promise((resolve) =>
        setTimeout(resolve, waitTime),
      );
    }

    this.lastRequestAt = Date.now();
  }

  private async sleep(ms: number): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, ms));
  }

  private getHeaders(): HeadersInit {
    const clientId = process.env.STALZONE_CLIENT_ID;
    const clientSecret = process.env.STALZONE_CLIENT_SECRET;

    if (!clientId || !clientSecret) {
      throw new Error(
        'STALZONE API credentials are not configured',
      );
    }

    return {
      'Client-Id': clientId,
      'Client-Secret': clientSecret,
      Accept: 'application/json',
    };
  }

  private getRetryDelay(
    attempt: number,
    retryAfter: string | null,
  ): number {
    if (retryAfter) {
      const seconds = Number(retryAfter);

      if (Number.isFinite(seconds) && seconds >= 0) {
        return seconds * 1000;
      }

      const retryDate = Date.parse(retryAfter);

      if (Number.isFinite(retryDate)) {
        return Math.max(0, retryDate - Date.now());
      }
    }

    return Math.min(5000 * 2 ** (attempt - 1), 60000);
  }

  private async getActiveLotsPage(
    region: string,
    itemId: string,
    limit: number,
    offset: number,
    order: 'asc' | 'desc',
  ): Promise<StalzoneLotsResponse> {
    const url = new URL(
      `${this.apiUrl}/${encodeURIComponent(region)}/auction/${encodeURIComponent(itemId)}/lots`,
    );

    url.searchParams.set('limit', String(limit));
    url.searchParams.set('offset', String(offset));
    url.searchParams.set('order', order);

    for (
      let attempt = 1;
      attempt <= this.maxAttempts;
      attempt++
    ) {
      await this.waitForRateLimit();

      try {
        const response = await fetch(url, {
          method: 'GET',
          headers: this.getHeaders(),
          signal: AbortSignal.timeout(15000),
        });

        if (response.ok) {
          return (await response.json()) as StalzoneLotsResponse;
        }

        const retryableStatuses = [
          429,
          500,
          502,
          503,
          504,
        ];

        if (!retryableStatuses.includes(response.status)) {
          throw new Error(
            `EXBO API error: HTTP ${response.status}`,
          );
        }

        if (attempt === this.maxAttempts) {
          throw new Error(
            `EXBO API error: HTTP ${response.status}. Maximum attempts reached.`,
          );
        }

        const delay = this.getRetryDelay(
          attempt,
          response.headers.get('Retry-After'),
        );

        console.warn(
          `EXBO API returned HTTP ${response.status}. Attempt ${attempt}/${this.maxAttempts}. Retrying in ${Math.ceil(delay / 1000)} seconds.`,
        );

        await this.sleep(delay);
      } catch (error) {
        if (
          error instanceof Error &&
          error.message.includes('EXBO API error')
        ) {
          throw error;
        }

        if (attempt === this.maxAttempts) {
          throw error;
        }

        const delay = this.getRetryDelay(attempt, null);

        console.warn(
          `EXBO request failed. Attempt ${attempt}/${this.maxAttempts}. Retrying in ${Math.ceil(delay / 1000)} seconds.`,
          error,
        );

        await this.sleep(delay);
      }
    }

    throw new Error('EXBO API request failed');
  }

  async getActiveLots(
    region: string,
    itemId: string,
    limit = 20,
    offset = 0,
    order: 'asc' | 'desc' = 'desc',
  ): Promise<StalzoneLotsResponse> {
    const response = await this.getActiveLotsPage(
      region,
      itemId,
      limit,
      offset,
      order,
    );

    return {
      ...response,
      fetchedLots: response.lots.length,
      pagesFetched: 1,
      isComplete: response.lots.length >= response.total,
    };
  }

  async getAllActiveLots(
    region: string,
    itemId: string,
    pageSize = 100,
    maxPages = 5,
    order: 'asc' | 'desc' = 'desc',
  ): Promise<StalzoneLotsResponse> {
    const firstPage = await this.getActiveLotsPage(
      region,
      itemId,
      pageSize,
      0,
      order,
    );

    const lots = [...firstPage.lots];

    const pagesAvailable = Math.ceil(
      firstPage.total / pageSize,
    );

    const pagesToLoad = Math.min(
      pagesAvailable,
      maxPages,
    );

    let pagesFetched = 1;

    for (let page = 1; page < pagesToLoad; page++) {
      const response = await this.getActiveLotsPage(
        region,
        itemId,
        pageSize,
        page * pageSize,
        order,
      );

      lots.push(...response.lots);
      pagesFetched++;
    }

    return {
      total: firstPage.total,
      lots,
      fetchedLots: lots.length,
      pagesFetched,
      isComplete: lots.length >= firstPage.total,
    };
  }
}