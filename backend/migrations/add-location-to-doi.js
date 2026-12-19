const path = require('path');
// 独立运行迁移脚本时先加载根目录 .env
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const { promisePool } = require('../config/db');

const COLUMNS = [
  { name: 'location_name', definition: 'VARCHAR(255) NULL DEFAULT NULL AFTER scene' },
  { name: 'location_lat', definition: 'DECIMAL(10, 7) NULL DEFAULT NULL AFTER location_name' },
  { name: 'location_lng', definition: 'DECIMAL(10, 7) NULL DEFAULT NULL AFTER location_lat' },
];

async function addLocationToDoi() {
  try {
    console.log('开始为doi_records表添加定位字段...');

    const [columns] = await promisePool.query(`
      SELECT COLUMN_NAME
      FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'doi_records'
    `);
    const existing = new Set(columns.map((c) => c.COLUMN_NAME));

    for (const column of COLUMNS) {
      if (existing.has(column.name)) {
        console.log(`${column.name}字段已存在`);
        continue;
      }
      await promisePool.query(`ALTER TABLE doi_records ADD COLUMN ${column.name} ${column.definition}`);
      existing.add(column.name);
      console.log(`成功添加${column.name}字段到doi_records表`);
    }
  } catch (error) {
    console.error('添加定位字段失败:', error);
    throw error;
  }
}

if (require.main === module) {
  addLocationToDoi()
    .then(() => {
      console.log('迁移完成');
      process.exit(0);
    })
    .catch((error) => {
      console.error('迁移失败:', error);
      process.exit(1);
    });
}

module.exports = { addLocationToDoi };
