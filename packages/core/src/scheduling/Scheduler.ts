import { FlowForgeEventEmitter } from '../events/EventEmitter.js';
import { CronParser } from './CronParser.js';

export interface IScheduledJob {
  id: string;
  workflowId: string;
  schedule: string;
  timezone: string;
  enabled: boolean;
  lastRun?: Date;
  nextRun: Date;
  data?: Record<string, unknown>;
}

export interface ISchedulerConfig {
  checkInterval?: number;
  maxConcurrentJobs?: number;
}

export class Scheduler extends FlowForgeEventEmitter {
  private jobs: Map<string, IScheduledJob> = new Map();
  private cronParser: CronParser;
  private checkInterval: number;
  private maxConcurrentJobs: number;
  private runningJobs: Set<string> = new Set();
  private intervalId?: NodeJS.Timeout;
  private isRunning = false;

  constructor(config: ISchedulerConfig = {}) {
    super();
    this.cronParser = new CronParser();
    this.checkInterval = config.checkInterval || 1000;
    this.maxConcurrentJobs = config.maxConcurrentJobs || 10;
  }

  start(): void {
    if (this.isRunning) return;

    this.isRunning = true;
    this.intervalId = setInterval(() => {
      this.checkJobs();
    }, this.checkInterval);

    this.emit('scheduler:started', { timestamp: new Date() });
  }

  stop(): void {
    if (!this.isRunning) return;

    this.isRunning = false;
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = undefined;
    }

    this.emit('scheduler:stopped', { timestamp: new Date() });
  }

  addJob(job: Omit<IScheduledJob, 'nextRun'>): IScheduledJob {
    const nextRun = this.cronParser.getNextDate(job.schedule, job.timezone);
    const fullJob: IScheduledJob = {
      ...job,
      nextRun,
    };

    this.jobs.set(job.id, fullJob);
    this.emit('job:added', { jobId: job.id, nextRun });

    return fullJob;
  }

  removeJob(jobId: string): boolean {
    const existed = this.jobs.has(jobId);
    this.jobs.delete(jobId);
    this.runningJobs.delete(jobId);

    if (existed) {
      this.emit('job:removed', { jobId });
    }

    return existed;
  }

  updateJob(jobId: string, updates: Partial<IScheduledJob>): IScheduledJob | null {
    const job = this.jobs.get(jobId);
    if (!job) return null;

    const updatedJob: IScheduledJob = {
      ...job,
      ...updates,
    };

    // Recalculate next run if schedule changed
    if (updates.schedule || updates.timezone) {
      updatedJob.nextRun = this.cronParser.getNextDate(
        updatedJob.schedule,
        updatedJob.timezone
      );
    }

    this.jobs.set(jobId, updatedJob);
    this.emit('job:updated', { jobId, job: updatedJob });

    return updatedJob;
  }

  enableJob(jobId: string): boolean {
    const job = this.jobs.get(jobId);
    if (!job) return false;

    job.enabled = true;
    job.nextRun = this.cronParser.getNextDate(job.schedule, job.timezone);
    this.emit('job:enabled', { jobId });

    return true;
  }

  disableJob(jobId: string): boolean {
    const job = this.jobs.get(jobId);
    if (!job) return false;

    job.enabled = false;
    this.emit('job:disabled', { jobId });

    return true;
  }

  getJob(jobId: string): IScheduledJob | undefined {
    return this.jobs.get(jobId);
  }

  getAllJobs(): IScheduledJob[] {
    return Array.from(this.jobs.values());
  }

  getRunningJobs(): string[] {
    return Array.from(this.runningJobs);
  }

  private checkJobs(): void {
    if (!this.isRunning) return;

    const now = new Date();

    for (const [jobId, job] of this.jobs) {
      if (!job.enabled) continue;
      if (this.runningJobs.has(jobId)) continue;
      if (this.runningJobs.size >= this.maxConcurrentJobs) break;

      if (job.nextRun <= now) {
        this.executeJob(job);
      }
    }
  }

  private async executeJob(job: IScheduledJob): Promise<void> {
    this.runningJobs.add(job.id);
    job.lastRun = new Date();

    this.emit('job:started', {
      jobId: job.id,
      workflowId: job.workflowId,
      timestamp: job.lastRun,
    });

    try {
      // Emit event for external handling (workflow engine will handle execution)
      this.emit('job:execute', {
        jobId: job.id,
        workflowId: job.workflowId,
        data: job.data,
      });

      // Calculate next run
      job.nextRun = this.cronParser.getNextDate(job.schedule, job.timezone);

      this.emit('job:completed', {
        jobId: job.id,
        workflowId: job.workflowId,
        nextRun: job.nextRun,
      });
    } catch (error) {
      const err = error as Error;
      this.emit('job:error', {
        jobId: job.id,
        workflowId: job.workflowId,
        error: err.message,
      });
    } finally {
      this.runningJobs.delete(job.id);
    }
  }

  triggerJobNow(jobId: string): boolean {
    const job = this.jobs.get(jobId);
    if (!job) return false;

    this.executeJob(job);
    return true;
  }
}
