import { AuctionRepository } from './auction-repository.js';
import { StalzoneClient } from './stalzone-client.js';

const INTERVALS = {
  veryHigh: 5,
  high: 15,
  medium: 60,
  low: 240,
  veryLow: 720,
} as const;

export class Collector {
  constructor(
    private readonly repository: AuctionRepository,
    private readonly client: StalzoneClient,
  ) {}

  private calculateActivity(
    previousLots: Array<{
      itemId: string;
      amount: number;
      buyoutPrice: bigint;
    }>,
    currentLots: Array<{
      itemId: string;
      amount: number;
      buyoutPrice: number;
    }>,
  ): number {
    const previous = new Map(
      previousLots.map((lot) => [
        lot.itemId,
        `${lot.amount}:${lot.buyoutPrice.toString()}`,
      ]),
    );

    const current = new Map(
      currentLots.map((lot) => [
        lot.itemId,
        `${lot.amount}:${lot.buyoutPrice}`,
      ]),
    );

    let changes = 0;

    for (const [id, value] of current) {
      if (previous.get(id) !== value) {
        changes++;
      }
    }

    for (const id of previous.keys()) {
      if (!current.has(id)) {
        changes++;
      }
    }

    return changes;
  }

  private getPollingInterval(
    changes: number,
    totalLots: number,
  ): number {
    if (changes >= 10) {
      return INTERVALS.veryHigh;
    }

    if (changes >= 5) {
      return INTERVALS.high;
    }

    if (changes >= 2) {
      return INTERVALS.medium;
    }

    if (totalLots > 0) {
      return INTERVALS.low;
    }

    return INTERVALS.veryLow;
  }

  async processOne() {
    const task = await this.repository.getNextTask();

    if (!task) {
      console.log('No tasks are ready');
      return null;
    }

    console.log(`Processing ${task.region}/${task.itemId}`);

    try {
      const previousSnapshot =
        await this.repository.getPreviousSnapshot(
          task.region,
          task.itemId,
        );

      const data = await this.client.getAllActiveLots(
        task.region,
        task.itemId,
        100,
        5,
      );

      const canCompare =
        previousSnapshot !== null &&
        previousSnapshot.isComplete &&
        data.isComplete;

      let changes = 0;
      let interval: number;

      if (canCompare) {
        changes = this.calculateActivity(
          previousSnapshot.lots,
          data.lots,
        );

        interval = this.getPollingInterval(
          changes,
          data.total,
        );
      } else {
        interval = INTERVALS.medium;
      }

      const snapshot = await this.repository.saveSnapshot(
        task.region,
        task.itemId,
        data,
      );

      await this.repository.markSuccess(
        task.id,
        interval,
      );

      console.log('Snapshot saved:', snapshot);
      console.log('Fetched lots:', data.fetchedLots);
      console.log('Total lots:', data.total);
      console.log('Pages fetched:', data.pagesFetched);
      console.log('Snapshot complete:', data.isComplete);
      console.log('Market changes:', changes);
      console.log('Can compare snapshots:', canCompare);
      console.log('Next polling interval:', interval, 'minutes');

      return snapshot;
    } catch (error) {
      await this.repository.markFailure(task.id, error);

      console.error(
        `Task failed: ${task.region}/${task.itemId}`,
        error,
      );

      return null;
    }
  }
}