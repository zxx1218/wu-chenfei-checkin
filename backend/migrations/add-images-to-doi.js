const path = require('path');
// 独立运行迁移脚本时先加载根目录 .env
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const { promisePool } = require('../config/db');

async function addImagesToDoi() {
  try {
    console.log('开始为doi_records表添加images字段...');

    const [columns] = await promisePool.query(`
      SELECT COLUMN_NAME
      FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'doi_records'
    `);
    const existing = new Set(columns.map((c) => c.COLUMN_NAME));

    if (existing.has('images')) {
      console.log('images字段已存在');
    } else {
      await promisePool.query(
        "ALTER TABLE doi_records ADD COLUMN images LONGTEXT NULL DEFAULT NULL COMMENT 'DOI图片列表(JSON数组,每项为base64 data URL)' AFTER video_urls"
      );
      console.log('成功添加images字段到doi_records表');
    }
  } catch (error) {
    console.error('添加图片字段失败:', error);
    throw error;
  }
}

if (require.main === module) {
  addImagesToDoi()
    .then(() => {
      console.log('迁移完成');
      process.exit(0);
    })
    .catch((error) => {
      console.error('迁移失败:', error);
      process.exit(1);
    });
}

module.exports = { addImagesToDoi };
