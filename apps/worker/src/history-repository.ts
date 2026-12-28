
import { createHash } from 'node:crypto';
import { Prisma, PrismaClient } from '../../api/src/generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';

import type {
  AuctionHistoryResponse,
  AuctionSaleRecord,
} from './history-client.js';

export class HistoryRepository {
  private readonly prisma: PrismaClient;

  constructor(connectionString: string) {
    const adapter = new PrismaPg({ connectionString });
    this.prisma = new PrismaClient({ adapter });
  }

  async connect() {
    await this.prisma.$connect();
    console.log('HistoryRepository connected');
  }

  async disconnect() {
    await this.prisma.$disconnect();
  }

  async getNextTask() {
    return this.prisma.auctionHistoryState.findFirst({
      where: {
        nextFetchAt: { lte: new Date() },
      },
      orderBy: [
        { priority: 'desc' },
        { nextFetchAt: 'asc' },
      ],
    });
  }

  private fingerprint(sale: AuctionSaleRecord): string {
    const normalized = JSON.stringify({
      amount: sale.amount,
      price: sale.price,
      time: new Date(sale.time).toISOString(),
      additional: sale.additional,
    });

    return createHash('sha256')
      .update(normalized)
      .digest('hex');
  }

  async saveHistory(
    region: string,
    itemId: string,
    data: AuctionHistoryResponse,
  ) {
    const normalizedRegion = region.toUpperCase();

    return this.prisma.$transaction(async (tx) => {
      const poll = await tx.auctionHistoryPoll.create({
        data: {
          region: normalizedRegion,
          itemId,
          total: BigInt(data.total),
          receivedCount: data.prices.length,
          requestedLimit: data.requestedLimit,
          cacheStatus: data.cacheStatus,
          cacheAge: data.cacheAge,
          responseHash: data.responseHash,
        },
      });

      const occurrences = new Map<string, number>();
      let savedCount = 0;

      for (const sale of data.prices) {
        const fingerprint = this.fingerprint(sale);

        const occurrence = occurrences.get(fingerprint) ?? 0;
        occurrences.set(fingerprint, occurrence + 1);

        const uniqueKey = {
          region_itemId_fingerprint_occurrence: {
            region: normalizedRegion,
            itemId,
            fingerprint,
            occurrence,
          },
        };

        await tx.auctionSale.upsert({
          where: uniqueKey,
          create: {
            region: normalizedRegion,
            itemId,
            fingerprint,
            occurrence,
            amount: sale.amount,
            price: BigInt(sale.price),
            saleTime: new Date(sale.time),
            additional: sale.additional as Prisma.InputJsonValue,
            firstSeenPollId: poll.id,
            lastSeenPollId: poll.id,
          },
          update: {
            lastSeenAt: new Date(),
            lastSeenPollId: poll.id,
          },
        });

        savedCount++;
      }

      await tx.auctionHistoryPoll.update({
        where: { id: poll.id },
        data: { savedCount },
      });

      return {
        pollId: poll.id,
        total: data.total,
        received: data.prices.length,
        saved: savedCount,
        responseHash: data.responseHash,
        cacheStatus: data.cacheStatus,
        cacheAge: data.cacheAge,
      };
    });
  }

  async markSuccess(id: string, intervalMinutes: number) {
    const now = new Date();

    return this.prisma.auctionHistoryState.update({
      where: { id },
      data: {
        lastFetchedAt: now,
        lastSuccessAt: now,
        consecutiveErrors: 0,
        lastError: null,
        nextFetchAt: new Date(
          now.getTime() + intervalMinutes * 60 * 1000,
        ),
      },
    });
  }

  async markFailure(id: string, error: unknown) {
    const task = await this.prisma.auctionHistoryState.findUniqueOrThrow({
      where: { id },
    });

    const errors = task.consecutiveErrors + 1;

    const delayMinutes = Math.min(
      15 * Math.pow(2, errors - 1),
      720,
    );

    return this.prisma.auctionHistoryState.update({
      where: { id },
      data: {
        lastFetchedAt: new Date(),
        consecutiveErrors: errors,
        lastError:
          error instanceof Error
            ? error.message.slice(0, 1000)
            : String(error).slice(0, 1000),
        nextFetchAt: new Date(
          Date.now() + delayMinutes * 60 * 1000,
        ),
      },
    });
  }

  async getStats() {
    const [states, sales, polls] = await Promise.all([
      this.prisma.auctionHistoryState.count(),
      this.prisma.auctionSale.count({
        where: { region: 'RU' },
      }),
      this.prisma.auctionHistoryPoll.count({
        where: { region: 'RU' },
      }),
    ]);

    return {
      queuedItems: states,
      savedSales: sales,
      historyRequests: polls,
    };
  }
}
