export default function ScheduleCron() {
  const cron = require('node-cron');

  cron.schedule('0 7 * * *', async () => {
    console.log('🕗 每天 7:00 AM - 开始抓取 AI 资讯...');
    // 注意: 浏览器端无法直接执行 node-cron
    // 在生产环境应使用 Vercel Cron 或独立服务
    console.log('⚠️ 定时任务需要在服务端运行');
  });
}
