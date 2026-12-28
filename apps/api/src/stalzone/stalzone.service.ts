import {
  Injectable,
  BadGatewayException,
  InternalServerErrorException,
} from '@nestjs/common';

interface StalzoneRegion {
  id: string;
  name: string;
}

export type StalzoneRegionsResponse = StalzoneRegion[];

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
}

@Injectable()
export class StalzoneService {
  private readonly apiUrl =
    process.env.STALZONE_API_URL ?? 'https://eapi.stalzone.com';

  private getHeaders(): HeadersInit {
    const clientId = process.env.STALZONE_CLIENT_ID;
    const clientSecret = process.env.STALZONE_CLIENT_SECRET;

    if (!clientId || !clientSecret) {
      throw new InternalServerErrorException(
        'STALZONE API credentials are not configured',
      );
    }

    return {
      'Client-Id': clientId,
      'Client-Secret': clientSecret,
      Accept: 'application/json',
    };
  }

  async getRegions(): Promise<StalzoneRegionsResponse> {
    try {
      const response = await fetch(`${this.apiUrl}/regions`, {
        method: 'GET',
        headers: this.getHeaders(),
      });

      if (!response.ok) {
        throw new Error(
          `Stalzone API returned HTTP ${response.status}`,
        );
      }

      return (await response.json()) as StalzoneRegionsResponse;
    } catch (error) {
      if (error instanceof InternalServerErrorException) {
        throw error;
      }

      console.error('Stalzone regions request failed:', error);

      throw new BadGatewayException(
        'Не удалось получить список регионов Stalzone API',
      );
    }
  }

  async getActiveLots(
    region: string,
    item: string,
    limit = 20,
    offset = 0,
    order: 'asc' | 'desc' = 'desc',
  ): Promise<StalzoneLotsResponse> {
    try {
      const url = new URL(
        `${this.apiUrl}/${encodeURIComponent(region)}/auction/${encodeURIComponent(item)}/lots`,
      );

      url.searchParams.set('limit', String(limit));
      url.searchParams.set('offset', String(offset));
      url.searchParams.set('order', order);

      const response = await fetch(url, {
        method: 'GET',
        headers: this.getHeaders(),
      });

      if (!response.ok) {
        throw new Error(
          `Stalzone API returned HTTP ${response.status}`,
        );
      }

      return (await response.json()) as StalzoneLotsResponse;
    } catch (error) {
      if (error instanceof InternalServerErrorException) {
        throw error;
      }

      console.error('Stalzone auction request failed:', error);

      throw new BadGatewayException(
        'Не удалось получить активные лоты Stalzone API',
      );
    }
  }
}