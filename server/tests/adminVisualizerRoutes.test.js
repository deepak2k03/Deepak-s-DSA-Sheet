const { describe, it } = require('node:test');
const assert = require('node:assert');
const Visualizer = require('../models/Visualizer');
const VisualizerCategory = require('../models/VisualizerCategory');
const AuditLog = require('../models/AuditLog');
const { parsePreviewPreset } = require('../utils/visualizerPresets');

describe('admin visualizer update and status routes', () => {
  const adminRouter = require('../routes/admin');

  const mockRes = () => {
    const res = {
      statusCode: 200,
      body: null,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(data) {
        this.body = data;
        return this;
      },
    };
    return res;
  };

  const findRoute = (path, method) =>
    adminRouter.stack.find(
      (layer) => layer.route && layer.route.path === path && layer.route.methods[method]
    );

  it('mounts multer upload middleware before handler on PUT /visualizers/:id', () => {
    const route = findRoute('/visualizers/:id', 'put');
    assert.ok(route, 'PUT /visualizers/:id route must exist');
    assert.strictEqual(
      route.route.stack.length,
      2,
      'PUT /visualizers/:id should include multer middleware and route handler'
    );
  });

  it('updates visualizer status and time complexity fields on PUT /visualizers/:id', async () => {
    const route = findRoute('/visualizers/:id', 'put');
    const handler = route.route.stack[route.route.stack.length - 1].handle;

    const originalFindById = Visualizer.findById;
    const originalCatFindOne = VisualizerCategory.findOne;
    const originalAuditCreate = AuditLog.create;

    let savedCalled = false;
    const fakeDoc = {
      _id: 'vis-123',
      slug: 'bubble-sort',
      name: 'Bubble Sort',
      type: 'algorithm',
      category: 'Sorting',
      status: 'unavailable',
      timeComplexity: { best: 'O(n)', average: 'O(n^2)', worst: 'O(n^2)' },
      tags: [],
      keyConcepts: [],
      isDeleted: false,
      save: async () => {
        savedCalled = true;
      },
      toObject() {
        return { ...this };
      },
    };

    Visualizer.findById = async () => fakeDoc;
    VisualizerCategory.findOne = async () => ({ _id: 'cat-1', name: 'Sorting' });
    AuditLog.create = async () => ({});

    try {
      const req = {
        params: { id: 'vis-123' },
        currentUser: { _id: 'admin-1', username: 'admin', email: 'admin@example.com' },
        headers: {},
        body: {
          name: 'Bubble Sort Updated',
          category: 'Sorting',
          status: 'available',
          timeBest: 'O(n)',
          timeAverage: 'O(n²)',
          timeWorst: 'O(n²)',
          tags: 'sorting,array',
          keyConcepts: 'Adjacent swaps\nEarly exit',
        },
      };
      const res = mockRes();
      await handler(req, res);

      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(savedCalled, true);
      assert.strictEqual(res.body.status, 'available');
      assert.strictEqual(res.body.name, 'Bubble Sort Updated');
      assert.strictEqual(res.body.timeComplexity.average, 'O(n²)');
      assert.deepStrictEqual(res.body.tags, ['sorting', 'array']);
      assert.deepStrictEqual(res.body.keyConcepts, ['Adjacent swaps', 'Early exit']);
    } finally {
      Visualizer.findById = originalFindById;
      VisualizerCategory.findOne = originalCatFindOne;
      AuditLog.create = originalAuditCreate;
    }
  });

  it('handles missing req.body safely on PUT /visualizers/:id without crashing', async () => {
    const route = findRoute('/visualizers/:id', 'put');
    const handler = route.route.stack[route.route.stack.length - 1].handle;

    const originalFindById = Visualizer.findById;
    Visualizer.findById = async () => null;

    try {
      const req = { params: { id: 'vis-missing' }, body: undefined };
      const res = mockRes();
      await handler(req, res);

      assert.strictEqual(res.statusCode, 404);
      assert.strictEqual(res.body.msg, 'Visualizer not found');
    } finally {
      Visualizer.findById = originalFindById;
    }
  });

  it('rejects invalid or missing body cleanly on PATCH /visualizers/:id/status', async () => {
    const route = findRoute('/visualizers/:id/status', 'patch');
    assert.ok(route, 'PATCH /visualizers/:id/status route must exist');
    const handler = route.route.stack[route.route.stack.length - 1].handle;

    const req = { params: { id: 'vis-123' }, body: undefined };
    const res = mockRes();
    await handler(req, res);

    assert.strictEqual(res.statusCode, 400);
    assert.strictEqual(res.body.msg, 'Status must be available or unavailable');
  });

  it('toggles visualizer status to available on PATCH /visualizers/:id/status', async () => {
    const route = findRoute('/visualizers/:id/status', 'patch');
    const handler = route.route.stack[route.route.stack.length - 1].handle;

    const originalFindByIdAndUpdate = Visualizer.findByIdAndUpdate;
    const originalAuditCreate = AuditLog.create;

    const updatedDoc = {
      _id: 'vis-123',
      slug: 'bubble-sort',
      status: 'available',
      isDeleted: false,
      toObject() {
        return { ...this };
      },
    };

    Visualizer.findByIdAndUpdate = async () => updatedDoc;
    AuditLog.create = async () => ({});

    try {
      const req = {
        params: { id: 'vis-123' },
        currentUser: { _id: 'admin-1', username: 'admin', email: 'admin@example.com' },
        headers: {},
        body: { status: 'available' },
      };
      const res = mockRes();
      await handler(req, res);

      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(res.body.status, 'available');
      assert.strictEqual(res.body.id, 'vis-123');
    } finally {
      Visualizer.findByIdAndUpdate = originalFindByIdAndUpdate;
      AuditLog.create = originalAuditCreate;
    }
  });

  it('validates previewPreset helper and saves or rejects presets on PUT /visualizers/:id', async () => {
    assert.deepStrictEqual(parsePreviewPreset(undefined), { provided: false, valid: true, value: undefined });
    assert.deepStrictEqual(parsePreviewPreset('auto'), { provided: true, valid: true, value: '' });
    assert.deepStrictEqual(parsePreviewPreset('  QUEUE '), { provided: true, valid: true, value: 'queue' });
    assert.strictEqual(parsePreviewPreset('invalid-preset-name').valid, false);

    const route = findRoute('/visualizers/:id', 'put');
    const handler = route.route.stack[route.route.stack.length - 1].handle;

    const originalFindById = Visualizer.findById;
    const originalAuditCreate = AuditLog.create;

    const fakeDoc = {
      _id: 'vis-999',
      slug: 'priority-queue',
      name: 'Priority Queue',
      type: 'data-structure',
      category: 'Heaps',
      previewPreset: '',
      status: 'available',
      tags: [],
      keyConcepts: [],
      isDeleted: false,
      save: async () => {},
      toObject() {
        return { ...this };
      },
    };

    Visualizer.findById = async () => fakeDoc;
    AuditLog.create = async () => ({});

    try {
      const badRes = mockRes();
      await handler(
        { params: { id: 'vis-999' }, currentUser: { _id: 'admin-1' }, headers: {}, body: { previewPreset: 'evil-xss' } },
        badRes
      );
      assert.strictEqual(badRes.statusCode, 400);
      assert.strictEqual(badRes.body.msg, 'Invalid preview preset');

      const goodRes = mockRes();
      await handler(
        { params: { id: 'vis-999' }, currentUser: { _id: 'admin-1' }, headers: {}, body: { previewPreset: 'tree' } },
        goodRes
      );
      assert.strictEqual(goodRes.statusCode, 200);
      assert.strictEqual(goodRes.body.previewPreset, 'tree');

      const clearRes = mockRes();
      await handler(
        { params: { id: 'vis-999' }, currentUser: { _id: 'admin-1' }, headers: {}, body: { previewPreset: 'auto' } },
        clearRes
      );
      assert.strictEqual(clearRes.statusCode, 200);
      assert.strictEqual(clearRes.body.previewPreset, '');
    } finally {
      Visualizer.findById = originalFindById;
      AuditLog.create = originalAuditCreate;
    }
  });
});
