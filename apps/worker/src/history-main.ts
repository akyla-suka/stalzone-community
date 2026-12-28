
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';

import { HistoryRepository } from './history-repository.js';
import { HistoryClient } from './history-client.js';
import { HistoryCollector } from './history-collector.js';

dotenv.config({
  path: fileURLToPath(new URL('../.env', import.meta.url)),
});

async function main() {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error('DATABASE_URL is not configured');
  }

  const repository = new HistoryRepository(connectionString);
  const client = new HistoryClient();

  const collector = new HistoryCollector(
    repository,
    client,
  );

  try {
    await repository.connect();

    console.log('STALZONE History Collector started');
    console.log('Region: RU');
    console.log('Request limit: 100');
    console.log('Minimum request interval: 6 seconds');

    while (true) {
      const result = await collector.processOne();

      if (!result) {
        console.log('No history tasks ready. Waiting 30 seconds.');
        await new Promise((resolve) =>
          setTimeout(resolve, 30000),
        );
      }
    }
  } finally {
    await repository.disconnect();
  }
}

main().catch((error: unknown) => {
  console.error('History collector stopped:', error);
  process.exitCode = 1;
});
