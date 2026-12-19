const path = require('path');
// 独立运行迁移脚本时先加载根目录 .env
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const { promisePool } = require('../config/db');

async function addMultiVideoToDoi() {
  try {
    console.log('开始为doi_records表添加多视频支持...');

    const [columns] = await promisePool.query(`
      SELECT COLUMN_NAME
      FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'doi_records'
      AND COLUMN_NAME = 'video_urls'
    `);

    if (columns.length === 0) {
      await promisePool.query(`
        ALTER TABLE doi_records
        ADD COLUMN video_urls TEXT NULL DEFAULT NULL AFTER video_url
      `);
      console.log('成功添加video_urls字段到doi_records表');
    } else {
      console.log('video_urls字段已存在');
    }

    // 将旧数据中的单个 video_url 回填为数组，保证新旧数据统一
    const [result] = await promisePool.query(`
      UPDATE doi_records
      SET video_urls = JSON_ARRAY(video_url)
      WHERE video_url IS NOT NULL
        AND video_url <> ''
        AND (video_urls IS NULL OR video_urls = '')
    `);
    if (result.affectedRows > 0) {
      console.log(`已回填 ${result.affectedRows} 条旧视频记录到video_urls`);
    }
  } catch (error) {
    console.error('添加多视频字段失败:', error);
    throw error;
  }
}

if (require.main === module) {
  addMultiVideoToDoi()
    .then(() => {
      console.log('迁移完成');
      process.exit(0);
    })
    .catch((error) => {
      console.error('迁移失败:', error);
      process.exit(1);
    });
}

module.exports = { addMultiVideoToDoi };
