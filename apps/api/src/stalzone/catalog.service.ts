import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class CatalogService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async getItems(
    search?: string,
    category?: string,
    page = 1,
    limit = 30,
  ) {
    const where = {
      catalogLocale: 'ru',
      isActive: true,

      ...(category && {
        category,
      }),

      ...(search && {
        OR: [
          {
            nameRu: {
              contains: search,
              mode: 'insensitive' as const,
            },
          },
          {
            nameEn: {
              contains: search,
              mode: 'insensitive' as const,
            },
          },
          {
            externalId: {
              contains: search,
              mode: 'insensitive' as const,
            },
          },
        ],
      }),
    };

    const [items, total] = await Promise.all([
      this.prisma.gameItem.findMany({
        where,
        orderBy: {
          nameRu: 'asc',
        },
        skip: (page - 1) * limit,
        take: limit,
      }),

      this.prisma.gameItem.count({ where }),
    ]);

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getItem(externalId: string) {
    return this.prisma.gameItem.findUnique({
      where: {
        catalogLocale_externalId: {
          catalogLocale: 'ru',
          externalId,
        },
      },
    });
  }

  async getCategories() {
    const result = await this.prisma.gameItem.findMany({
      where: {
        catalogLocale: 'ru',
        isActive: true,
        category: {
          not: null,
        },
      },
      distinct: ['category'],
      select: {
        category: true,
      },
      orderBy: {
        category: 'asc',
      },
    });

    return result
      .map((item) => item.category)
      .filter((category): category is string => category !== null);
  }
}