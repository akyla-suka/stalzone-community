
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../api/src/generated/prisma/client.js';

dotenv.config({
  path: fileURLToPath(new URL('../.env', import.meta.url)),
});

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL is not configured');
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

async function main() {
  await prisma.$connect();

  const items = await prisma.gameItem.findMany({
    where: {
      catalogLocale: 'ru',
      isActive: true,
    },
    select: {
      externalId: true,
    },
  });

  console.log('Catalog items:', items.length);

  const existingStates = await prisma.auctionHistoryState.count({
    where: { region: 'RU' },
  });

  console.log('Existing RU history tasks:', existingStates);

  let created = 0;

  for (const item of items) {
    const activeTask = await prisma.collectorState.findUnique({
      where: {
        region_itemId: {
          region: 'RU',
          itemId: item.externalId,
        },
      },
      select: {
        priority: true,
      },
    });

    const result = await prisma.auctionHistoryState.upsert({
      where: {
        region_itemId: {
          region: 'RU',
          itemId: item.externalId,
        },
      },
      create: {
        region: 'RU',
        itemId: item.externalId,
        priority: activeTask?.priority ?? 0,
      },
      update: {},
    });

    if (result.createdAt.getTime() > Date.now() - 5000) {
      created++;
    }
  }

  console.log('Queue initialization completed.');
  console.log('New tasks:', created);

  const total = await prisma.auctionHistoryState.count({
    where: { region: 'RU' },
  });

  console.log('Total RU history tasks:', total);
}

main()
  .catch((error) => {
    console.error('Queue initialization failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
