import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { TestApiClient } from '../client/apiClient';
import {
  DEMO_ACCOUNTS,
  generateTestLogo,
  randomBatchNo,
  randomSku,
} from '../helpers/testData';

describe('Integration Test: Manufacturer Cascade Delete, Circulation Guard & Tracing (F10–F11)', () => {
  const anonClient = new TestApiClient();
  const mfrClient = new TestApiClient();
  const retClient = new TestApiClient();
  const consumerClient = new TestApiClient();

  let retailerId = '';
  let logoBuf: Buffer;
  let createdProductId: string | null = null;

  beforeAll(async () => {
    const [mfrLogin, retLogin, conLogin, logo] = await Promise.all([
      mfrClient.post('/auth/login', {
        email: DEMO_ACCOUNTS.manufacturer.email,
        password: DEMO_ACCOUNTS.manufacturer.password,
      }),
      retClient.post('/auth/login', {
        email: DEMO_ACCOUNTS.retailer.email,
        password: DEMO_ACCOUNTS.retailer.password,
      }),
      consumerClient.post('/auth/login', {
        email: DEMO_ACCOUNTS.consumer.email,
        password: DEMO_ACCOUNTS.consumer.password,
      }),
      generateTestLogo(),
    ]);

    mfrClient.setToken(mfrLogin.data.data?.tokens?.access_token);
    retClient.setToken(retLogin.data.data?.tokens?.access_token);
    retailerId = retLogin.data.data?.user?.user_id;
    consumerClient.setToken(conLogin.data.data?.tokens?.access_token);
    logoBuf = logo;
  });

  afterAll(async () => {
    if (createdProductId) {
      await mfrClient.delete(`/manufacturer/products/${createdProductId}?force=true`).catch(() => {});
    }
  });

  it('propagates X-Request-Id header and includes error.request_id on 401/403', async () => {
    const res = await anonClient.delete('/manufacturer/products/00000000-0000-4000-8000-000000000000');
    expect(res.status).toBe(401);
    const headerReqId = res.headers['x-request-id'];
    expect(typeof headerReqId).toBe('string');
    expect(headerReqId.length).toBeGreaterThan(8);
    expect((res.data.error as { request_id?: string })?.request_id).toBe(headerReqId);
  });

  it('blocks CONSUMER and RETAILER from manufacturer DELETE endpoints (403 FORBIDDEN)', async () => {
    const dummyId = '00000000-0000-4000-8000-000000000000';
    for (const client of [consumerClient, retClient]) {
      const pRes = await client.delete(`/manufacturer/products/${dummyId}`);
      expect(pRes.status).toBe(403);
      expect(pRes.data.error?.code).toBe('FORBIDDEN');

      const bRes = await client.delete(`/manufacturer/batches/${dummyId}`);
      expect(bRes.status).toBe(403);
      expect(bRes.data.error?.code).toBe('FORBIDDEN');

      const tRes = await client.delete(`/manufacturer/twins/${dummyId}`);
      expect(tRes.status).toBe(403);
      expect(tRes.data.error?.code).toBe('FORBIDDEN');
    }
  });

  it('enforces circulation guard (409 RESOURCE_IN_CIRCULATION) and cleans up everything on ?force=true', async () => {
    // 1. Create temp product + update once (product_audit) + 2 batches + 2 twins
    const prodRes = await mfrClient.post('/manufacturer/products', {
      sku: randomSku(),
      name: 'F11 Integration Cascade Test Watch',
      brand: 'Aurelia',
      category: 'WATCH',
      mrp: 15000,
      currency: 'INR',
    });
    expect(prodRes.status).toBe(201);
    const productId = prodRes.data.data.product.product_id as string;
    createdProductId = productId;

    const patchRes = await mfrClient.patch(`/manufacturer/products/${productId}`, { mrp: 15500 });
    expect(patchRes.status).toBe(200);

    const b1Res = await mfrClient.post('/manufacturer/batches', {
      product_id: productId,
      batch_no: randomBatchNo(),
      planned_quantity: 5,
      manufactured_on: '2026-12-10',
      factory_location: 'Test Facility',
    });
    expect(b1Res.status).toBe(201);
    const batch1Id = b1Res.data.data.batch.batch_id as string;

    const b2Res = await mfrClient.post('/manufacturer/batches', {
      product_id: productId,
      batch_no: randomBatchNo(),
      planned_quantity: 5,
      manufactured_on: '2026-12-10',
      factory_location: 'Test Facility',
    });
    expect(b2Res.status).toBe(201);
    const batch2Id = b2Res.data.data.batch.batch_id as string;

    const mint1 = await mfrClient.postMultipart(
      '/manufacturer/twins',
      { product_id: productId, batch_id: batch1Id, quantity: 1 },
      { logo: { buffer: logoBuf, filename: 'logo.png', contentType: 'image/png' } },
    );
    expect(mint1.status).toBe(201);
    const twin1Id = mint1.data.data.twins[0].twin_id as string;

    const mint2 = await mfrClient.postMultipart(
      '/manufacturer/twins',
      { product_id: productId, batch_id: batch2Id, quantity: 1 },
      { logo: { buffer: logoBuf, filename: 'logo.png', contentType: 'image/png' } },
    );
    expect(mint2.status).toBe(201);
    const twin2Id = mint2.data.data.twins[0].twin_id as string;

    // 2. Twin 1: QA_PASSED -> still allowed without ?force=true
    const qa1 = await mfrClient.post(`/manufacturer/twins/${twin1Id}/events`, {
      event_type: 'QA_PASSED',
      notes: 'Factory QC pass',
    });
    expect(qa1.status).toBe(201);

    const delTwin1 = await mfrClient.delete(`/manufacturer/twins/${twin1Id}`);
    expect(delTwin1.status).toBe(200);
    expect(delTwin1.data.data.deleted).toBe(true);
    expect((await mfrClient.get(`/manufacturer/twins/${twin1Id}`)).status).toBe(404);

    // 3. Twin 2: QA_PASSED -> DISPATCHED_TO_RETAIL (IN_TRANSIT) -> blocked without ?force=true
    await mfrClient.post(`/manufacturer/twins/${twin2Id}/events`, { event_type: 'QA_PASSED' });
    const disp2 = await mfrClient.post(`/manufacturer/twins/${twin2Id}/events`, {
      event_type: 'DISPATCHED_TO_RETAIL',
      metadata: { retailer_id: retailerId },
    });
    expect(disp2.status).toBe(201);

    const blockedTwin = await mfrClient.delete(`/manufacturer/twins/${twin2Id}`);
    expect(blockedTwin.status).toBe(409);
    expect(blockedTwin.data.error?.code).toBe('RESOURCE_IN_CIRCULATION');
    expect(blockedTwin.data.error?.details?.circulated_count).toBe(1);

    const blockedBatch = await mfrClient.delete(`/manufacturer/batches/${batch2Id}`);
    expect(blockedBatch.status).toBe(409);
    expect(blockedBatch.data.error?.code).toBe('RESOURCE_IN_CIRCULATION');

    const blockedProd = await mfrClient.delete(`/manufacturer/products/${productId}`);
    expect(blockedProd.status).toBe(409);
    expect(blockedProd.data.error?.code).toBe('RESOURCE_IN_CIRCULATION');

    // 4. Force purge batch 2 deletes twin 2 cleanly
    const forceBatch2 = await mfrClient.delete(`/manufacturer/batches/${batch2Id}?force=true`);
    expect(forceBatch2.status).toBe(200);
    expect(forceBatch2.data.data.deleted).toBe(true);
    expect(forceBatch2.data.data.deleted_twins).toBe(1);
    expect((await mfrClient.get(`/manufacturer/twins/${twin2Id}`)).status).toBe(404);

    // 5. Delete remaining product + batch 1
    const delProd = await mfrClient.delete(`/manufacturer/products/${productId}`);
    expect(delProd.status).toBe(200);
    expect(delProd.data.data.deleted).toBe(true);
    expect(delProd.data.data.deleted_batches).toBe(1);
    expect((await mfrClient.get(`/manufacturer/products/${productId}`)).status).toBe(404);
    createdProductId = null;
  });
});
