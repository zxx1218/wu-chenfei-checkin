const { promisePool } = require('../config/db');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

async function migrate() {
  console.log('开始迁移：为推送配置表添加 push_sound 字段...');

  try {
    const [cols1] = await promisePool.query(
      "SHOW COLUMNS FROM income_push_config LIKE 'push_sound'"
    );
    if (cols1.length === 0) {
      await promisePool.query(
        "ALTER TABLE income_push_config ADD COLUMN push_sound VARCHAR(50) DEFAULT 'cash_register' COMMENT '推送铃声' AFTER push_message"
      );
      console.log('income_push_config.push_sound 添加成功');
    } else {
      console.log('income_push_config.push_sound 已存在');
    }

    const [cols2] = await promisePool.query(
      "SHOW COLUMNS FROM weather_push_subscription LIKE 'push_sound'"
    );
    if (cols2.length === 0) {
      await promisePool.query(
        "ALTER TABLE weather_push_subscription ADD COLUMN push_sound VARCHAR(50) DEFAULT 'bell' COMMENT '推送铃声' AFTER message_template"
      );
      console.log('weather_push_subscription.push_sound 添加成功');
    } else {
      console.log('weather_push_subscription.push_sound 已存在');
    }

    console.log('迁移完成');
  } catch (error) {
    console.error('迁移失败:', error.message);
    throw error;
  }
}

if (require.main === module) {
  migrate()
    .then(() => process.exit(0))
    .catch((err) => { console.error(err); process.exit(1); });
}

module.exports = migrate;
