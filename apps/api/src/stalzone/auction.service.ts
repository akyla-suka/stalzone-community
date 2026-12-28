
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { StalzoneLotsResponse } from './stalzone.service.js';

@Injectable()
export class AuctionService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async saveAuctionSnapshot(
    region: string,
    itemId: string,
    data: StalzoneLotsResponse,
  ) {
    const poll = await this.prisma.auctionPoll.create({
      data: {
        region: region.toUpperCase(),
        itemId,
        total: BigInt(data.total),
        lots: {
          create: data.lots.map((lot) => ({
            itemId: lot.itemId,
            amount: lot.amount,
            startPrice: BigInt(lot.startPrice),
            currentPrice:
              lot.currentPrice !== undefined
                ? BigInt(lot.currentPrice)
                : null,
            buyoutPrice: BigInt(lot.buyoutPrice),
            startTime: new Date(lot.startTime),
            endTime: new Date(lot.endTime),
            additional: lot.additional as object,
          })),
        },
      },
    });

    return {
      id: poll.id,
      region: poll.region,
      itemId: poll.itemId,
      fetchedAt: poll.fetchedAt,
      total: poll.total.toString(),
      lotsSaved: data.lots.length,
    };
  }

  async getSalesHistory(
    region: string,
    itemId: string,
    limit = 500,
    from?: string,
    to?: string,
  ) {
    const normalizedRegion = region.toUpperCase();

    const safeLimit = Math.min(
      Math.max(limit, 1),
      5000,
    );

    const fromDate = from ? new Date(from) : undefined;
    const toDate = to ? new Date(to) : undefined;

    if (fromDate && !Number.isFinite(fromDate.getTime())) {
      throw new Error('Invalid from date');
    }

    if (toDate && !Number.isFinite(toDate.getTime())) {
      throw new Error('Invalid to date');
    }

    if (fromDate && toDate && fromDate > toDate) {
      throw new Error('"from" date must be earlier than "to" date');
    }

    const where = {
      region: normalizedRegion,
      itemId,
      ...(fromDate || toDate
        ? {
            saleTime: {
              ...(fromDate ? { gte: fromDate } : {}),
              ...(toDate ? { lte: toDate } : {}),
            },
          }
        : {}),
    };

    const [sales, totalCount, aggregates] = await Promise.all([
      this.prisma.auctionSale.findMany({
        where,
        orderBy: [
          { saleTime: 'asc' },
          { id: 'asc' },
        ],
        take: safeLimit,
        select: {
          id: true,
          amount: true,
          price: true,
          saleTime: true,
          additional: true,
        },
      }),

      this.prisma.auctionSale.count({ where }),

      this.prisma.auctionSale.aggregate({
        where,
        _avg: {
          price: true,
        },
        _min: {
          price: true,
          saleTime: true,
        },
        _max: {
          price: true,
          saleTime: true,
        },
        _sum: {
          amount: true,
        },
      }),
    ]);

    const prices = sales.map((sale) => sale.price);

    const sortedPrices = [...prices].sort(
      (a, b) => (a < b ? -1 : a > b ? 1 : 0),
    );

    let medianPrice: bigint | null = null;

    if (sortedPrices.length > 0) {
      const middle = Math.floor(sortedPrices.length / 2);

      medianPrice =
        sortedPrices.length % 2 === 0
          ? (
              sortedPrices[middle - 1] +
              sortedPrices[middle]
            ) / 2n
          : sortedPrices[middle];
    }

    return {
      region: normalizedRegion,
      itemId,

      summary: {
        totalSalesInDatabase: totalCount,
        returnedSales: sales.length,
        hasMore: totalCount > sales.length,
        totalAmount: aggregates._sum.amount ?? 0,
        averagePrice:
          aggregates._avg.price?.toString() ?? null,
        medianPrice: medianPrice?.toString() ?? null,
        minPrice:
          aggregates._min.price?.toString() ?? null,
        maxPrice:
          aggregates._max.price?.toString() ?? null,
        firstSale:
          aggregates._min.saleTime,
        lastSale:
          aggregates._max.saleTime,
      },

      chart: sales.map((sale) => ({
        time: sale.saleTime,
        price: sale.price.toString(),
        amount: sale.amount,
      })),

      sales: sales.map((sale) => ({
        id: sale.id,
        time: sale.saleTime,
        price: sale.price.toString(),
        amount: sale.amount,
        additional: sale.additional,
      })),
    };
  }
}
