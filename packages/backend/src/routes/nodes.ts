import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { globalNodeRegistry } from '@flowforge/core';

// Import and register all nodes
import {
  ManualTrigger,
  ScheduleTrigger,
  WebhookTrigger,
  HttpRequest,
  Code,
  SetNode,
  IfNode,
  SwitchNode,
  MergeNode,
  SplitInBatchesNode,
  FilterNode,
  SortNode,
  LimitNode,
  AggregateNode,
} from '@flowforge/core';

// Register all built-in nodes
globalNodeRegistry.registerMany([
  ManualTrigger,
  ScheduleTrigger,
  WebhookTrigger,
  HttpRequest,
  Code,
  SetNode,
  IfNode,
  SwitchNode,
  MergeNode,
  SplitInBatchesNode,
  FilterNode,
  SortNode,
  LimitNode,
  AggregateNode,
]);

const router = Router();

// List all available nodes
router.get('/', authenticate, async (req, res) => {
  const { group, search } = req.query;

  let nodes = globalNodeRegistry.getAllNodeDescriptions();

  if (group) {
    nodes = nodes.filter((n) => n.group.includes(group as any));
  }

  if (search) {
    const searchLower = (search as string).toLowerCase();
    nodes = nodes.filter(
      (n) =>
        n.displayName.toLowerCase().includes(searchLower) ||
        n.description.toLowerCase().includes(searchLower) ||
        n.name.toLowerCase().includes(searchLower)
    );
  }

  res.json({
    success: true,
    data: nodes.map((n) => ({
      name: n.name,
      displayName: n.displayName,
      description: n.description,
      icon: n.icon,
      group: n.group,
      version: n.version,
      defaults: n.defaults,
      inputs: n.inputs.length,
      outputs: n.outputs.length,
      trigger: n.trigger || false,
      polling: n.polling || false,
    })),
  });
});

// Get single node details
router.get('/:name', authenticate, async (req, res) => {
  const { name } = req.params;

  const node = globalNodeRegistry.getNodeDescription(name);

  if (!node) {
    return res.status(404).json({
      success: false,
      error: { message: 'Node type not found' },
    });
  }

  res.json({ success: true, data: node });
});

// Get nodes by group
router.get('/group/:group', authenticate, async (req, res) => {
  const { group } = req.params;

  const nodes = globalNodeRegistry.getNodesByGroup(group);

  res.json({
    success: true,
    data: nodes.map((n) => ({
      name: n.name,
      displayName: n.displayName,
      description: n.description,
      icon: n.icon,
      group: n.group,
      defaults: n.defaults,
    })),
  });
});

export { router as nodeRouter };
