import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';

import { AuctionRepository } from './auction-repository.js';
import { StalzoneClient } from './stalzone-client.js';
import { Collector } from './collector.js';

dotenv.config({
  path: fileURLToPath(new URL('../.env', import.meta.url)),
});

async function main() {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error('DATABASE_URL is not configured');
  }

  const repository = new AuctionRepository(connectionString);
  const client = new StalzoneClient();

  const collector = new Collector(
    repository,
    client,
  );

  try {
    await repository.connect();

    console.log('STALZONE Worker started');
    console.log('Processing one collector task...');

    const result = await collector.processOne();

    if (result) {
      console.log('Task completed successfully');
      console.log(result);
    } else {
      console.log('No task completed');
    }
  } finally {
    await repository.disconnect();
    console.log('Worker stopped');
  }
}

main().catch((error: unknown) => {
  console.error('Worker failed:', error);
  process.exitCode = 1;
});