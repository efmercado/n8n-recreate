import type { INodeType, INodeExecutionData } from '@flowforge/shared';
import { BaseNode } from '../BaseNode.js';
import type { ContextManager } from '../../engine/ContextManager.js';

export class ScheduleTrigger extends BaseNode {
  description: INodeType = {
    name: 'ScheduleTrigger',
    displayName: 'Schedule Trigger',
    description: 'Starts the workflow based on a schedule',
    icon: 'clock',
    group: ['trigger'],
    version: 1,
    defaults: {
      name: 'Schedule Trigger',
      color: '#ff9800',
    },
    inputs: [],
    outputs: [{ type: 'main', displayName: 'Output' }],
    properties: [
      {
        name: 'rule',
        displayName: 'Trigger Rule',
        type: 'options',
        default: 'interval',
        options: [
          { name: 'Interval', value: 'interval' },
          { name: 'Cron Expression', value: 'cron' },
        ],
      },
      {
        name: 'interval',
        displayName: 'Interval',
        type: 'number',
        default: 60,
        description: 'Interval in seconds',
        displayOptions: {
          show: { rule: ['interval'] },
        },
      },
      {
        name: 'cronExpression',
        displayName: 'Cron Expression',
        type: 'string',
        default: '0 * * * *',
        description: 'Cron expression (e.g., "0 * * * *" for every hour)',
        displayOptions: {
          show: { rule: ['cron'] },
        },
      },
      {
        name: 'timezone',
        displayName: 'Timezone',
        type: 'string',
        default: 'UTC',
        description: 'Timezone for schedule evaluation',
      },
    ],
    polling: true,
    trigger: true,
  };

  async execute(
    inputs: INodeExecutionData[][],
    parameters: Record<string, unknown>,
    context: ContextManager
  ): Promise<INodeExecutionData[][]> {
    const globalContext = context.getGlobalContext();
    const rule = this.getParameter<string>(parameters, 'rule', 'interval');
    const timezone = this.getParameter<string>(parameters, 'timezone', 'UTC');

    return this.wrapOutput([
      this.createExecutionData({
        timestamp: new Date().toISOString(),
        executionId: globalContext.execution.id,
        workflowId: globalContext.workflow.id,
        triggerType: 'schedule',
        scheduleRule: rule,
        timezone,
        cronExpression: parameters.cronExpression,
        interval: parameters.interval,
      }),
    ]);
  }
}
