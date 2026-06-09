import {
  dataAuthSDK,
  ApplyAuthResult,
  QuotaInfo,
  InvokeResult,
  PaginatedResult,
  CallSummary
} from '../src';

async function main() {
  console.log('=== 数据要素授权调用 SDK 使用示例 ===\n');

  dataAuthSDK.init({
    baseUrl: 'https://api.data-auth.com',
    appId: 'your-app-id',
    appSecret: 'your-app-secret',
    timeout: 30000,
    debug: true
  });

  console.log('1. SDK 初始化完成\n');

  console.log('2. 申请授权...');
  const authResult = await dataAuthSDK.applyAuth({
    productCode: 'DATA_PRODUCT_001',
    purpose: '用户风险评估分析',
    validityDays: 30,
    extra: {
      businessLine: 'credit',
      department: 'risk'
    }
  });

  if (!authResult.success) {
    console.error('申请授权失败:', authResult.error);
    return;
  }

  const authData: ApplyAuthResult = authResult.data;
  console.log('授权申请结果:');
  console.log('  - 授权ID:', authData.authId);
  console.log('  - 产品编号:', authData.productCode);
  console.log('  - 审批状态:', authData.status);
  console.log('  - 授权有效期至:', authData.expireTime);
  console.log('  - 消息:', authData.message);
  console.log();

  console.log('3. 查询额度...');
  const quotaResult = await dataAuthSDK.queryQuota(authData.authId, authData.productCode);
  if (!quotaResult.success) {
    console.error('查询额度失败:', quotaResult.error);
    return;
  }

  const quotaData: QuotaInfo = quotaResult.data;
  console.log('额度信息:');
  console.log('  - 总额度:', quotaData.totalQuota);
  console.log('  - 已使用:', quotaData.usedQuota);
  console.log('  - 剩余额度:', quotaData.remainingQuota);
  console.log('  - 过期时间:', quotaData.expireTime);
  console.log();

  console.log('4. 校验凭证...');
  const validResult = await dataAuthSDK.validateCredential(authData.authId, authData.productCode);
  if (!validResult.success) {
    console.error('校验凭证失败:', validResult.error);
    return;
  }

  console.log('凭证校验结果:');
  console.log('  - 是否有效:', validResult.data.valid);
  console.log('  - 状态:', validResult.data.status);
  console.log('  - 消息:', validResult.data.message);
  console.log();

  console.log('5. 发起调用...');
  const bizSerial = dataAuthSDK.generateBizSerial();
  console.log('生成业务流水号:', bizSerial);

  const invokeResult = await dataAuthSDK.invoke({
    productCode: authData.productCode,
    authId: authData.authId,
    bizSerial,
    requestParams: {
      queryType: 'batch',
      conditions: {
        region: 'beijing',
        minAge: 18,
        maxAge: 60
      }
    }
  });

  if (!invokeResult.success) {
    console.error('发起调用失败:', invokeResult.error);
    return;
  }

  const invokeData: InvokeResult = invokeResult.data;
  console.log('调用结果:');
  console.log('  - 请求ID:', invokeData.requestId);
  console.log('  - 业务流水号:', invokeData.bizSerial);
  console.log('  - 返回数据条数:', invokeData.data.total);
  console.log();

  console.log('脱敏字段说明:');
  invokeData.maskedFields.forEach(field => {
    console.log(`  - ${field.fieldName}: ${field.description} (${field.maskRule})`);
  });
  console.log();

  console.log('6. 分页读取结果...');
  const page1Result = await dataAuthSDK.readResult({
    requestId: invokeData.requestId,
    page: 1,
    pageSize: 10
  });

  if (!page1Result.success) {
    console.error('读取结果失败:', page1Result.error);
    return;
  }

  const page1Data: PaginatedResult = page1Result.data;
  console.log('第1页结果:');
  console.log('  - 当前页:', page1Data.page);
  console.log('  - 每页条数:', page1Data.pageSize);
  console.log('  - 总条数:', page1Data.total);
  console.log('  - 总页数:', page1Data.totalPages);
  console.log('  - 当前页数据:');
  page1Data.list.slice(0, 3).forEach((item: any, index: number) => {
    console.log(`    ${index + 1}. ID: ${item.id}, 姓名: ${item.name}, 手机: ${item.phone}`);
  });
  console.log('  ... 共', page1Data.list.length, '条数据');
  console.log();

  console.log('7. 查看调用摘要记录...');
  const summaries: CallSummary[] = dataAuthSDK.getCallSummaries();
  console.log('共记录', summaries.length, '次调用:');
  summaries.forEach((summary, index) => {
    console.log(`  ${index + 1}. [${summary.invokeTime}] ${summary.bizSerial}`);
    console.log(`     产品: ${summary.productCode || '-'}, 成功: ${summary.success}, 耗时: ${summary.costTime}ms`);
  });
  console.log();

  console.log('=== SDK 使用演示完成 ===');
}

main().catch(console.error);
