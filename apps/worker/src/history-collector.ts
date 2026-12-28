
import { HistoryRepository } from './history-repository.js';
import { HistoryClient } from './history-client.js';

const HISTORY_INTERVAL_MINUTES = 360;
const HISTORY_LIMIT = 100;

export class HistoryCollector {
  constructor(
    private readonly repository: HistoryRepository,
    private readonly client: HistoryClient,
  ) {}

  async processOne() {
    const task = await this.repository.getNextTask();

    if (!task) {
      return null;
    }

    console.log(
      `Collecting sales history: ${task.region}/${task.itemId}`,
    );

    try {
      const data = await this.client.getHistory(
        task.region,
        task.itemId,
        HISTORY_LIMIT,
      );

      const result = await this.repository.saveHistory(
        task.region,
        task.itemId,
        data,
      );

      await this.repository.markSuccess(
        task.id,
        HISTORY_INTERVAL_MINUTES,
      );

      console.log('History saved:', result);

      if (data.prices.length < HISTORY_LIMIT) {
        console.log(
          'API returned fewer records than requested.',
        );
      }

      return result;
    } catch (error) {
      await this.repository.markFailure(task.id, error);

      console.error(
        `History task failed: ${task.region}/${task.itemId}`,
        error,
      );

      return null;
    }
  }

  async getStats() {
    return this.repository.getStats();
  }
}
