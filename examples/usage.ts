import {
  dataAuthSDK,
  mockStore,
  RunMode,
  ApplyAuthResult,
  QuotaInfo,
  InvokeResult,
  PaginatedResult,
  CallSummary,
  SummaryFilter
} from '../src';

async function demoMockMode() {
  console.log('========== Mock 模式演示 ==========\n');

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
      approvalDelayMs: 50,
      mockDelayMs: 50
    }
  });

  console.log('当前运行模式:', dataAuthSDK.getMode());
  console.log();

  console.log('1. 申请授权...');
  const authResult = await dataAuthSDK.applyAuth({
    productCode: 'DATA_PRODUCT_001',
    purpose: '用户风险评估分析',
    validityDays: 30
  });

  if (!authResult.success) {
    console.error('申请授权失败:', authResult.error);
    return;
  }

  const authData: ApplyAuthResult = authResult.data;
  console.log('授权申请结果:');
  console.log('  - 授权ID:', authData.authId);
  console.log('  - 审批状态:', authData.status);
  console.log('  - 有效期至:', authData.expireTime);
  console.log();

  console.log('2. 查询初始额度...');
  const quota1 = await dataAuthSDK.queryQuota(authData.authId, authData.productCode);
  if (quota1.success) {
    console.log('  总额度:', quota1.data.totalQuota,
      '已使用:', quota1.data.usedQuota,
      '剩余:', quota1.data.remainingQuota);
  }
  console.log();

  console.log('3. 连续调用3次，观察额度变化...');
  const requestIds: string[] = [];
  for (let i = 0; i < 3; i++) {
    const result = await dataAuthSDK.invoke({
      productCode: authData.productCode,
      authId: authData.authId,
      requestParams: { page: i + 1 }
    });
    if (result.success) {
      requestIds.push(result.data.requestId);
      const quota = await dataAuthSDK.queryQuota(authData.authId, authData.productCode);
      if (quota.success) {
        console.log(`  第${i + 1}次调用后 - 剩余额度: ${quota.data.remainingQuota}`);
      }
    }
  }
  console.log();

  console.log('4. 验证额度用尽时拦截...');
  for (let i = 0; i < 3; i++) {
    const result = await dataAuthSDK.invoke({
      productCode: authData.productCode,
      authId: authData.authId,
      requestParams: {}
    });
    if (!result.success) {
      console.log(`  第${4 + i}次调用被拦截: ${result.error.message}`);
      break;
    }
  }
  console.log();

  console.log('5. 按 requestId 分页读取同一份结果...');
  if (requestIds.length > 0) {
    const reqId = requestIds[0];
    console.log('  使用 requestId:', reqId);

    const page1 = await dataAuthSDK.readResult({ requestId: reqId, page: 1, pageSize: 50 });
    if (page1.success) {
      console.log(`  第1页: ${page1.data.list.length} 条, 总条数: ${page1.data.total}, 总页数: ${page1.data.totalPages}`);
      console.log(`  第1页首条ID: ${page1.data.list[0]?.id}`);
    }

    const page2 = await dataAuthSDK.readResult({ requestId: reqId, page: 2, pageSize: 50 });
    if (page2.success) {
      console.log(`  第2页: ${page2.data.list.length} 条`);
      console.log(`  第2页首条ID: ${page2.data.list[0]?.id} (与第1页不同，证明是同一份数据)`);
    }

    const page4 = await dataAuthSDK.readResult({ requestId: reqId, page: 4, pageSize: 50 });
    if (page4.success) {
      console.log(`  第4页(越界): ${page4.data.list.length} 条, 总页数: ${page4.data.totalPages}`);
      console.log(`  页码越界时返回空列表，但分页信息正确`);
    }
  }
  console.log();

  console.log('6. 调用摘要筛选和导出...');
  const filter: SummaryFilter = {
    productCode: 'DATA_PRODUCT_001',
    success: true,
    limit: 3
  };

  const filtered = dataAuthSDK.filterSummaries(filter);
  console.log('  总调用次数:', filtered.total);
  console.log('  筛选后数量:', filtered.filtered);
  console.log('  本次返回:', filtered.summaries.length);

  const exportResult = dataAuthSDK.exportSummaries({});
  console.log('  导出摘要总数:', exportResult.total);
  console.log('  导出时间:', exportResult.exportedAt);
  console.log();

  console.log('7. 查看 Mock 存储中的数据...');
  const authRecords = mockStore.getAllAuthRecords();
  const resultRecords = mockStore.getAllResultRecords();
  console.log('  授权记录数:', authRecords.length);
  console.log('  结果记录数:', resultRecords.length);
  authRecords.forEach(r => {
    console.log(`  授权 ${r.authId}: 已用 ${r.usedQuota}/${r.totalQuota}, 状态 ${r.status}`);
  });
  console.log();

  console.log('========== Mock 模式演示完成 ==========\n');
}

async function demoRealMode() {
  console.log('========== Real 模式说明 ==========\n');
  console.log('切换到真实接口模式:');
  console.log('  dataAuthSDK.setMode(RunMode.REAL);');
  console.log('  或在 init 时配置 mode: RunMode.REAL');
  console.log();
  console.log('真实模式特点:');
  console.log('  - 所有请求走配置的 baseUrl');
  console.log('  - 自动添加签名头: X-App-Id, X-App-Secret');
  console.log('  - 支持超时配置，超时返回 TIMEOUT_ERROR');
  console.log('  - 网络异常返回 NETWORK_ERROR');
  console.log('  - HTTP 状态码异常返回 HTTP_ERROR');
  console.log('  - 统一错误格式，包含 requestId 和 bizSerial');
  console.log();
  console.log('错误码说明:');
  console.log('  1001 - 参数无效');
  console.log('  1002 - 授权过期');
  console.log('  1003 - 额度不足');
  console.log('  1004 - 凭证无效');
  console.log('  2001 - 接口错误');
  console.log('  2002 - 网络错误');
  console.log('  2003 - 请求超时');
  console.log('  2004 - HTTP 状态异常');
  console.log();
  console.log('========== Real 模式说明完成 ==========\n');
}

async function main() {
  console.log('\n=== 数据要素授权调用 SDK 完整演示 ===\n');

  await demoMockMode();
  await demoRealMode();

  console.log('=== 演示完成 ===');
}

main().catch(console.error);
