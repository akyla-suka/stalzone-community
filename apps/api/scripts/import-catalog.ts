import 'dotenv/config';

import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

interface CatalogEntry {
  data: string;
  icon: string;
  name?: {
    lines?: {
      ru?: string;
      en?: string;
    };
  };
  color?: string;
  status?: {
    state?: string;
  };
}

const CATALOG_URL =
  'https://raw.githubusercontent.com/EXBO-Studio/stalzone-database/main/ru/listing.json';

const RAW_BASE_URL =
  'https://raw.githubusercontent.com/EXBO-Studio/stalzone-database/main/ru';

async function main() {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error('DATABASE_URL is not configured');
  }

  const adapter = new PrismaPg({ connectionString });
  const prisma = new PrismaClient({ adapter });

  try {
    console.log('Downloading EXBO catalog...');

    const response = await fetch(CATALOG_URL);

    if (!response.ok) {
      throw new Error(`Catalog request failed: HTTP ${response.status}`);
    }

    const catalog = (await response.json()) as CatalogEntry[];

    console.log(`Found ${catalog.length} catalog entries.`);

    let imported = 0;

    for (let i = 0; i < catalog.length; i += 25) {
      const batch = catalog.slice(i, i + 25);

      await Promise.all(
        batch.map(async (entry) => {
          const filename = entry.data.split('/').pop();

          if (!filename?.endsWith('.json')) {
            return;
          }

          const externalId = filename.replace(/\.json$/i, '');

          const category = entry.data
            .replace(/^\/items\//, '')
            .replace(/\/[^/]+\.json$/, '');

          const nameRu = entry.name?.lines?.ru ?? null;
          const nameEn = entry.name?.lines?.en ?? null;

          await prisma.gameItem.upsert({
            where: {
              catalogLocale_externalId: {
                catalogLocale: 'ru',
                externalId,
              },
            },
            create: {
              externalId,
              catalogLocale: 'ru',
              name: nameRu ?? nameEn,
              nameRu,
              nameEn,
              category,
              iconUrl: entry.icon
                ? `${RAW_BASE_URL}${entry.icon}`
                : null,
              metadata: {
                dataPath: entry.data,
                color: entry.color ?? null,
                status: entry.status ?? null,
              },
              isActive: true,
            },
            update: {
              name: nameRu ?? nameEn,
              nameRu,
              nameEn,
              category,
              iconUrl: entry.icon
                ? `${RAW_BASE_URL}${entry.icon}`
                : null,
              metadata: {
                dataPath: entry.data,
                color: entry.color ?? null,
                status: entry.status ?? null,
              },
              isActive: true,
            },
          });

          imported++;
        }),
      );

      console.log(
        `Imported ${Math.min(i + batch.length, catalog.length)} / ${catalog.length}`,
      );
    }

    console.log(`Catalog import completed. Processed: ${imported}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error('Catalog import failed:', error);
  process.exitCode = 1;
});