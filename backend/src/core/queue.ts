import { Queue, Worker, Job } from 'bullmq';
import IORedis from 'ioredis';
import { env } from '../config/env';

type JobHandler = (payload: Record<string, unknown>) => Promise<void>;

class BackgroundQueueManager {
  private connection: IORedis | null = null;
  private queue: Queue | null = null;
  private worker: Worker | null = null;
  private handlers = new Map<string, JobHandler>();

  registerHandler(jobName: string, handler: JobHandler): void {
    this.handlers.set(jobName, handler);
  }

  async init(): Promise<void> {
    if (!env.REDIS_URL) return;
    try {
      this.connection = new IORedis(env.REDIS_URL, {
        maxRetriesPerRequest: null,
        lazyConnect: true,
        connectTimeout: 1500,
      });
      await this.connection.connect();
      this.queue = new Queue('dataintel-jobs', { connection: this.connection });
      this.worker = new Worker(
        'dataintel-jobs',
        async (job: Job) => {
          const handler = this.handlers.get(job.name);
          if (handler) await handler(job.data as Record<string, unknown>);
        },
        { connection: this.connection }
      );
    } catch {
      // Graceful local/test fallback when Redis is not running
      this.connection = null;
      this.queue = null;
      this.worker = null;
    }
  }

  async enqueue(jobName: string, payload: Record<string, unknown>): Promise<void> {
    if (this.queue) {
      await this.queue.add(jobName, payload);
      return;
    }
    const handler = this.handlers.get(jobName);
    if (handler) {
      await handler(payload);
    }
  }

  async close(): Promise<void> {
    await this.worker?.close();
    await this.queue?.close();
    await this.connection?.quit();
  }
}

export const jobQueue = new BackgroundQueueManager();
