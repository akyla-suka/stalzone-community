import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

const REGIONS = ['RU', 'EU', 'NA', 'SEA', 'NEA'];

@Injectable()
export class CollectorService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  // Регистрация всех предметов во всех регионах
  async initializeQueue() {
    const items = await this.prisma.gameItem.findMany({
      where: {
        catalogLocale: 'ru',
        isActive: true,
      },
      select: {
        externalId: true,
      },
    });

    let created = 0;

    for (const region of REGIONS) {
      for (let i = 0; i < items.length; i += 100) {
        const batch = items.slice(i, i + 100);

        const result = await this.prisma.collectorState.createMany({
          data: batch.map((item) => ({
            region,
            itemId: item.externalId,
          })),
          skipDuplicates: true,
        });

        created += result.count;
      }
    }

    return {
      regions: REGIONS.length,
      catalogItems: items.length,
      created,
      totalCombinations: items.length * REGIONS.length,
    };
  }

  // Получение статистики очереди
  async getQueueStats() {
    const [total, pending, errors] = await Promise.all([
      this.prisma.collectorState.count(),

      this.prisma.collectorState.count({
        where: {
          nextPollAt: {
            lte: new Date(),
          },
        },
      }),

      this.prisma.collectorState.count({
        where: {
          consecutiveErrors: {
            gt: 0,
          },
        },
      }),
    ]);

    return {
      total,
      pending,
      errors,
    };
  }
}