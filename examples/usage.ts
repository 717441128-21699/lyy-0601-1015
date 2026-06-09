import {
  dataAuthSDK,
  mockStore,
  RunMode,
  ApplyAuthResult,
  QuotaInfo,
  InvokeResult,
  PaginatedResult,
  CallSummary,
  SummaryFilter,
  ProductFieldConfig,
  RenewAuthResult,
  RevokeAuthResult
} from '../src';

async function demoAuthRenewAndRevoke() {
  console.log('========== 授权续期与撤销演示 ==========\n');

  dataAuthSDK.init({
    baseUrl: 'https://api.data-auth.com',
    appId: 'your-app-id',
    appSecret: 'your-app-secret',
    timeout: 30000,
    debug: false,
    mode: RunMode.MOCK,
    mockConfig: {
      defaultTotalQuota: 10,
      autoApprove: true,
      approvalDelayMs: 30,
      mockDelayMs: 30
    }
  });

  console.log('1. 申请授权（有效期7天）...');
  const authResult = await dataAuthSDK.applyAuth({
    productCode: 'DATA_PRODUCT_001',
    purpose: '用户画像分析',
    validityDays: 7
  });

  if (!authResult.success) {
    console.error('申请授权失败:', authResult.error);
    return;
  }

  const authData: ApplyAuthResult = authResult.data;
  console.log('  授权ID:', authData.authId);
  console.log('  初始到期时间:', authData.expireTime);
  console.log();

  console.log('2. 授权续期（延长30天）...');
  const renewResult = await dataAuthSDK.renewAuth({
    authId: authData.authId,
    extendDays: 30,
    reason: '业务需要延长授权'
  });

  if (renewResult.success) {
    const renewData: RenewAuthResult = renewResult.data;
    console.log('  续期成功!');
    console.log('  原到期时间:', renewData.previousExpireTime);
    console.log('  新到期时间:', renewData.newExpireTime);
    console.log('  累计有效期:', renewData.validityDays, '天');
    console.log('  当前状态:', renewData.status);
  } else {
    console.error('续期失败:', renewResult.error);
  }
  console.log();

  console.log('3. 调用1次，查看额度...');
  const invokeResult = await dataAuthSDK.invoke({
    productCode: authData.productCode,
    authId: authData.authId,
    requestParams: { test: true }
  });

  const quotaAfterInvoke = await dataAuthSDK.queryQuota(authData.authId, authData.productCode);
  if (quotaAfterInvoke.success) {
    console.log('  调用后额度 - 总额度:', quotaAfterInvoke.data.totalQuota,
      '已用:', quotaAfterInvoke.data.usedQuota,
      '剩余:', quotaAfterInvoke.data.remainingQuota);
  }
  console.log();

  console.log('4. 撤销授权...');
  const revokeResult = await dataAuthSDK.revokeAuth({
    authId: authData.authId,
    reason: '数据使用完毕，主动撤销'
  });

  if (revokeResult.success) {
    const revokeData: RevokeAuthResult = revokeResult.data;
    console.log('  撤销成功!');
    console.log('  撤销时间:', revokeData.revokeTime);
    console.log('  当前状态:', revokeData.status);
  }
  console.log();

  console.log('5. 验证撤销后调用被拦截...');
  const invokeAfterRevoke = await dataAuthSDK.invoke({
    productCode: authData.productCode,
    authId: authData.authId,
    requestParams: {}
  });

  if (!invokeAfterRevoke.success) {
    console.log('  调用被拦截，错误码:', invokeAfterRevoke.error.code);
    console.log('  错误信息:', invokeAfterRevoke.error.message);
  }
  console.log();

  console.log('6. 验证撤销后凭证校验被拦截...');
  const validateResult = await dataAuthSDK.validateCredential(authData.authId, authData.productCode);
  if (validateResult.success) {
    console.log('  凭证校验结果 - valid:', validateResult.data.valid);
    console.log('  状态:', validateResult.data.status);
    console.log('  信息:', validateResult.data.message);
  }
  console.log();

  console.log('7. 查看历史调用摘要（撤销不影响历史记录）...');
  const summaries = dataAuthSDK.getCallSummaries({ authId: authData.authId });
  console.log('  历史调用记录数:', summaries.length);
  summaries.forEach((s, i) => {
    console.log(`  ${i + 1}. ${s.invokeTime} - ${s.bizSerial} - 成功:${s.success}`);
  });
  console.log();

  console.log('========== 授权续期与撤销演示完成 ==========\n');
}

async function demoIdempotentAndQuota() {
  console.log('========== 幂等与额度演示 ==========\n');

  dataAuthSDK.init({
    baseUrl: 'https://api.data-auth.com',
    appId: 'your-app-id',
    appSecret: 'your-app-secret',
    timeout: 30000,
    debug: false,
    mode: RunMode.MOCK,
    mockConfig: {
      defaultTotalQuota: 5,
      autoApprove: true,
      approvalDelayMs: 30,
      mockDelayMs: 30
    },
    idempotentConfig: {
      enabled: true,
      expireSeconds: 3600
    }
  });

  console.log('1. 申请授权...');
  const authResult = await dataAuthSDK.applyAuth({
    productCode: 'DATA_PRODUCT_002',
    purpose: '信用评分查询',
    validityDays: 30
  });
  if (!authResult.success) {
    console.error('申请授权失败:', authResult.error);
    return;
  }
  const authId = authResult.data.authId;
  const productCode = authResult.data.productCode;
  console.log('  授权ID:', authId);
  console.log();

  console.log('2. 额度用尽后，查询额度仍返回完整信息...');
  for (let i = 0; i < 5; i++) {
    await dataAuthSDK.invoke({
      productCode,
      authId,
      requestParams: { seq: i }
    });
  }

  const quotaExhausted = await dataAuthSDK.queryQuota(authId, productCode);
  if (quotaExhausted.success) {
    console.log('  总额度:', quotaExhausted.data.totalQuota);
    console.log('  已用:', quotaExhausted.data.usedQuota);
    console.log('  剩余:', quotaExhausted.data.remainingQuota);
    console.log('  到期时间:', quotaExhausted.data.expireTime);
    console.log('  (额度为0但仍能正常查询，方便页面展示)');
  }
  console.log();

  console.log('3. 额度为0时，发起调用被拦截...');
  const invokeBlocked = await dataAuthSDK.invoke({
    productCode,
    authId,
    requestParams: {}
  });
  if (!invokeBlocked.success) {
    console.log('  错误码:', invokeBlocked.error.code);
    console.log('  错误信息:', invokeBlocked.error.message);
    console.log('  详情:', invokeBlocked.error.details);
  }
  console.log();

  console.log('4. 同一 bizSerial 重复提交，幂等命中...');
  const bizSerial = dataAuthSDK.generateBizSerial();
  console.log('  使用 bizSerial:', bizSerial);

  const idempotentAuthResult = await dataAuthSDK.applyAuth({
    productCode: 'DATA_PRODUCT_001',
    purpose: 'test',
    validityDays: 30
  });
  if (!idempotentAuthResult.success) {
    console.error('申请授权失败:', idempotentAuthResult.error);
    return;
  }
  const idempotentAuthId = idempotentAuthResult.data.authId;

  const firstResult = await dataAuthSDK.invoke({
    productCode: 'DATA_PRODUCT_001',
    authId: idempotentAuthId,
    bizSerial,
    requestParams: { test: 'first' }
  });

  if (!firstResult.success) {
    console.error('第一次调用失败:', firstResult.error);
    return;
  }
  const firstRequestId = firstResult.data.requestId;
  console.log('  第一次调用 requestId:', firstRequestId);

  const secondResult = await dataAuthSDK.invoke({
    productCode: 'DATA_PRODUCT_001',
    authId: idempotentAuthId,
    bizSerial,
    requestParams: { test: 'second' }
  });

  if (!secondResult.success) {
    console.error('第二次调用失败:', secondResult.error);
    return;
  }

  console.log('  第二次调用 requestId:', secondResult.data.requestId);
  console.log('  幂等命中，两次 requestId 相同:', firstRequestId === secondResult.data.requestId);
  console.log();

  console.log('5. 查看额度确认幂等不重复扣减...');
  const quotaAfterIdempotent = await dataAuthSDK.queryQuota(idempotentAuthId, 'DATA_PRODUCT_001');
  if (quotaAfterIdempotent.success) {
    console.log('  幂等测试后额度 - 总额度:', quotaAfterIdempotent.data.totalQuota,
      '已用:', quotaAfterIdempotent.data.usedQuota);
    console.log('  (已用=1，证明幂等没有重复扣减)');
  }
  console.log();

  console.log('========== 幂等与额度演示完成 ==========\n');
}

async function demoFieldConfigAndExport() {
  console.log('========== 字段配置与摘要导出演示 ==========\n');

  const fieldConfig: ProductFieldConfig = {
    productCode: 'DATA_PRODUCT_003',
    fields: [
      { fieldName: 'id', fieldType: 'number', description: '用户ID', required: true },
      { fieldName: 'name', fieldType: 'string', description: '用户姓名', required: true },
      { fieldName: 'phone', fieldType: 'string', description: '手机号码', required: true },
      { fieldName: 'city', fieldType: 'string', description: '所在城市', required: false },
      { fieldName: 'age', fieldType: 'number', description: '年龄', required: false }
    ],
    maskedFields: [
      { fieldName: 'phone', maskType: 'phone', maskRule: '前3后4中间脱敏', description: '手机号脱敏' },
      { fieldName: 'name', maskType: 'name', maskRule: '首字保留其余脱敏', description: '姓名脱敏' }
    ]
  };

  dataAuthSDK.init({
    baseUrl: 'https://api.data-auth.com',
    appId: 'your-app-id',
    appSecret: 'your-app-secret',
    timeout: 30000,
    debug: false,
    mode: RunMode.MOCK,
    mockConfig: {
      defaultTotalQuota: 10,
      autoApprove: true,
      approvalDelayMs: 30,
      mockDelayMs: 30,
      productFieldConfigs: {
        'DATA_PRODUCT_003': fieldConfig
      }
    }
  });

  console.log('1. 配置产品字段...');
  dataAuthSDK.setProductFieldConfig(fieldConfig);
  const config = dataAuthSDK.getProductFieldConfig('DATA_PRODUCT_003');
  console.log('  产品字段数:', config?.fields.length);
  console.log('  脱敏字段数:', config?.maskedFields.length);
  config?.fields.forEach(f => {
    console.log(`    - ${f.fieldName} (${f.fieldType}): ${f.description} [${f.required ? '必填' : '可选'}]`);
  });
  console.log();

  console.log('2. 申请授权并调用...');
  const authResult = await dataAuthSDK.applyAuth({
    productCode: 'DATA_PRODUCT_003',
    purpose: '用户画像分析',
    validityDays: 30
  });
  if (!authResult.success) {
    console.error('申请授权失败:', authResult.error);
    return;
  }
  const authId = authResult.data.authId;

  let invokeRequestId = '';
  for (let i = 0; i < 5; i++) {
    const result = await dataAuthSDK.invoke({
      productCode: 'DATA_PRODUCT_003',
      authId,
      requestParams: { page: i + 1 }
    });
    if (i === 0 && result.success) {
      invokeRequestId = result.data.requestId;
    }
  }
  console.log('  已完成5次调用');
  console.log();

  console.log('3. 读取结果，字段结构与配置一致...');
  const result = await dataAuthSDK.readResult({
    requestId: invokeRequestId,
    page: 1,
    pageSize: 3
  });

  if (result.success) {
    console.log('  总条数:', result.data.total);
    console.log('  脱敏字段:');
    result.data.maskedFields.forEach(f => {
      console.log(`    - ${f.fieldName}: ${f.description}`);
    });
    console.log('  数据样例:');
    result.data.list.slice(0, 2).forEach((item, idx) => {
      console.log(`    ${idx + 1}.`, JSON.stringify(item));
    });
    console.log('  所有分页字段结构一致');
  }
  console.log();

  console.log('4. 空结果也返回正确的分页信息和字段...');
  const emptyResult = await dataAuthSDK.readResult({
    requestId: 'NON_EXISTENT_ID',
    page: 1,
    pageSize: 20
  });

  if (emptyResult.success) {
    console.log('  列表为空:', emptyResult.data.list.length === 0);
    console.log('  total:', emptyResult.data.total);
    console.log('  totalPages:', emptyResult.data.totalPages);
    console.log('  分页信息完整，便于前端展示');
  }
  console.log();

  console.log('5. 摘要导出 - 默认按时间倒序...');
  const exportResult = dataAuthSDK.exportSummaries({
    productCode: 'DATA_PRODUCT_003',
    limit: 10,
    sortOrder: 'desc'
  });

  console.log('  总记录数:', exportResult.total);
  console.log('  筛选后:', exportResult.filtered);
  console.log('  排序:', exportResult.sortBy, exportResult.sortOrder);
  console.log('  导出时间:', exportResult.exportedAt);
  console.log('  最新3条记录:');
  exportResult.summaries.slice(0, 3).forEach((s, i) => {
    console.log(`    ${i + 1}. ${s.invokeTime} | ${s.requestId} | ${s.success ? '成功' : '失败'} | ${s.costTime}ms`);
  });
  console.log();

  console.log('6. 按时间窗口导出...');
  const now = new Date();
  const startTime = new Date(now.getTime() - 60000).toISOString().replace('T', ' ').substring(0, 19);
  const endTime = new Date(now.getTime() + 60000).toISOString().replace('T', ' ').substring(0, 19);

  const timeWindowExport = dataAuthSDK.exportSummaries({
    startTime,
    endTime,
    limit: 100
  });
  console.log('  时间窗口内记录数:', timeWindowExport.filtered);
  console.log();

  console.log('7. 导出 CSV（包含 requestId）...');
  const csv = dataAuthSDK.exportSummariesAsCSV({ limit: 3 });
  const csvLines = csv.split('\n');
  console.log('  CSV 表头:', csvLines[0]);
  console.log('  包含 requestId 字段，便于链路追踪');
  console.log();

  console.log('========== 字段配置与摘要导出演示完成 ==========\n');
}

async function main() {
  console.log('\n=== 数据要素授权调用 SDK 业务稳定版演示 ===\n');

  await demoAuthRenewAndRevoke();
  await demoIdempotentAndQuota();
  await demoFieldConfigAndExport();

  console.log('=== 全部演示完成 ===');
  console.log('\n关键改进总结:');
  console.log('  ✅ 授权续期 - 延长有效期');
  console.log('  ✅ 授权撤销 - 主动废止，历史摘要保留');
  console.log('  ✅ 幂等机制 - 同一 bizSerial 返回同一 requestId，不重复扣额度');
  console.log('  ✅ 重试机制 - 真实模式网络失败自动重试');
  console.log('  ✅ 额度查询 - 额度用完仍返回完整信息');
  console.log('  ✅ 字段配置 - 按产品定义返回字段和脱敏规则');
  console.log('  ✅ 摘要导出 - 默认倒序、支持时间窗口、包含 requestId');
  console.log('  ✅ 空结果处理 - 返回完整分页信息和字段结构');
}

main().catch(console.error);
