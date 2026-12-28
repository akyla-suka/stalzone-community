import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../api/src/generated/prisma/client.js';

import type { StalzoneLotsResponse } from './stalzone-client.js';

export class AuctionRepository {
  private readonly prisma: PrismaClient;

  constructor(connectionString: string) {
    const adapter = new PrismaPg({ connectionString });

    this.prisma = new PrismaClient({ adapter });
  }

  async connect() {
    await this.prisma.$connect();
    console.log('AuctionRepository connected');
  }

  async disconnect() {
    await this.prisma.$disconnect();
  }

  async getNextTask() {
    return this.prisma.collectorState.findFirst({
      where: {
        nextPollAt: {
          lte: new Date(),
        },
      },
      orderBy: [
        { priority: 'desc' },
        { nextPollAt: 'asc' },
      ],
    });
  }

  async getPreviousSnapshot(region: string, itemId: string) {
    return this.prisma.auctionPoll.findFirst({
      where: {
        region: region.toUpperCase(),
        itemId,
      },
      orderBy: {
        fetchedAt: 'desc',
      },
      include: {
        lots: true,
      },
    });
  }

  async saveSnapshot(
    region: string,
    itemId: string,
    data: StalzoneLotsResponse,
  ) {
    const poll = await this.prisma.auctionPoll.create({
      data: {
        region: region.toUpperCase(),
        itemId,
        total: BigInt(data.total),
        fetchedLots: data.fetchedLots,
        pagesFetched: data.pagesFetched,
        isComplete: data.isComplete,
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
      fetchedLots: poll.fetchedLots,
      pagesFetched: poll.pagesFetched,
      isComplete: poll.isComplete,
      lotsSaved: data.lots.length,
    };
  }

  async markSuccess(id: string, intervalMinutes: number) {
    const now = new Date();

    const nextPollAt = new Date(
      now.getTime() + intervalMinutes * 60 * 1000,
    );

    return this.prisma.collectorState.update({
      where: { id },
      data: {
        lastPolledAt: now,
        lastSuccessAt: now,
        consecutiveErrors: 0,
        lastError: null,
        nextPollAt,
      },
    });
  }

  async markFailure(id: string, error: unknown) {
    const task = await this.prisma.collectorState.findUniqueOrThrow({
      where: { id },
    });

    const errors = task.consecutiveErrors + 1;

    const delayMinutes = Math.min(
      5 * Math.pow(2, errors - 1),
      360,
    );

    const nextPollAt = new Date(
      Date.now() + delayMinutes * 60 * 1000,
    );

    return this.prisma.collectorState.update({
      where: { id },
      data: {
        lastPolledAt: new Date(),
        consecutiveErrors: errors,
        lastError:
          error instanceof Error
            ? error.message.slice(0, 1000)
            : String(error).slice(0, 1000),
        nextPollAt,
      },
    });
  }
}