const { promisePool } = require('../config/db');
const { v4: uuidv4 } = require('uuid');

class PushHistory {
  static async findAll() {
    const [rows] = await promisePool.query(
      'SELECT * FROM push_history ORDER BY created_at DESC'
    );
    return rows;
  }

  static async findById(id) {
    const [rows] = await promisePool.query(
      'SELECT * FROM push_history WHERE id = ?',
      [id]
    );
    return rows[0];
  }

  static async create(data) {
    const id = uuidv4();
    const {
      title, body, target, device_key, sound,
      status = 'success', push_type = 'manual', reply_to_id = null
    } = data;

    const [result] = await promisePool.query(
      `INSERT INTO push_history (id, title, body, target, device_key, sound, status, push_type, reply_to_id) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, title, body, target, device_key, sound, status, push_type, reply_to_id]
    );

    return { id, ...data };
  }

  static async delete(id) {
    const [result] = await promisePool.query(
      'DELETE FROM push_history WHERE id = ?',
      [id]
    );
    return result.affectedRows > 0;
  }

  static async findByDate(date) {
    const [rows] = await promisePool.query(
      'SELECT * FROM push_history WHERE DATE(created_at) = DATE(?)',
      [date]
    );
    return rows;
  }

  static async findRecent(limit = 50) {
    const [rows] = await promisePool.query(
      'SELECT * FROM push_history ORDER BY created_at DESC LIMIT ?',
      [limit]
    );
    return rows;
  }

  static async findByType(pushType, limit = 100) {
    const [rows] = await promisePool.query(
      'SELECT * FROM push_history WHERE push_type = ? ORDER BY created_at DESC LIMIT ?',
      [pushType, limit]
    );
    return rows;
  }

  static async findPaginated({ page = 1, pageSize = 20, pushTypes = [] } = {}) {
    const offset = (page - 1) * pageSize;
    const types = Array.isArray(pushTypes) ? pushTypes.filter(Boolean) : [];
    const where = types.length > 0
      ? ` WHERE push_type IN (${types.map(() => '?').join(', ')})`
      : '';

    const countSql = `SELECT COUNT(*) as total FROM push_history${where}`;
    const dataSql = `SELECT * FROM push_history${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`;

    const [[{ total }]] = await promisePool.query(countSql, types);
    const [rows] = await promisePool.query(dataSql, [...types, pageSize, offset]);

    const successSql = `SELECT COUNT(*) as c FROM push_history WHERE status = ?${
      types.length > 0 ? ` AND push_type IN (${types.map(() => '?').join(', ')})` : ''
    }`;
    const [[{ c: successCount }]] = await promisePool.query(successSql, ['success', ...types]);

    return { data: rows, total, page, pageSize, successCount };
  }
}

module.exports = PushHistory;
