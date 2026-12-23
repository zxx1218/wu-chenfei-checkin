const { promisePool } = require('../config/db');
const { v4: uuidv4 } = require('uuid');
const loggerHelper = require('../utils/loggerHelper');

// 解析视频URL列表，兼容数组、JSON字符串与单个URL
const parseVideoUrls = (value) => {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value.filter((item) => typeof item === 'string' && item.length > 0);
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.filter((item) => typeof item === 'string' && item.length > 0);
      }
      if (typeof parsed === 'string' && parsed) return [parsed];
      return [];
    } catch {
      return [trimmed];
    }
  }
  return [];
};

const normalizeVideoUrls = (videoUrls, fallbackVideoUrl) => {
  const urls = parseVideoUrls(videoUrls);
  if (urls.length > 0) return urls;
  return fallbackVideoUrl ? [fallbackVideoUrl] : [];
};

const toNullableNumber = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
};

const normalizeLocationName = (value) => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed || null;
};

const isImageDataUrl = (value) =>
  typeof value === 'string' && /^data:image\/[a-zA-Z0-9.+-]+;base64,/.test(value);

// 解析图片列表（JSON数组字符串或数组，每项为base64 data URL）
const parseImages = (value) => {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value.filter(isImageDataUrl);
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.filter(isImageDataUrl);
      }
      if (isImageDataUrl(parsed)) return [parsed];
      return [];
    } catch {
      return isImageDataUrl(trimmed) ? [trimmed] : [];
    }
  }
  return [];
};

const normalizeRow = (row) => {
  if (!row) return row;
  const videoUrls = normalizeVideoUrls(row.video_urls, row.video_url);
  return {
    ...row,
    video_urls: videoUrls,
    video_url: videoUrls[0] || null,
    images: parseImages(row.images),
    location_name: row.location_name || null,
    location_lat: toNullableNumber(row.location_lat),
    location_lng: toNullableNumber(row.location_lng),
  };
};

// 辅助函数：将各种值转换为布尔值
const convertToBoolean = (value) => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') return value.toLowerCase() === 'true';
  if (typeof value === 'number') return value === 1;
  return Boolean(value);
};

// 辅助函数：将布尔值转换为数据库存储格式（0或1）
const booleanToDatabaseValue = (value) => {
  if (value === null || value === undefined) return null;
  return convertToBoolean(value) ? 1 : 0;
};

// 辅助函数：将日期对象或ISO字符串转换为MySQL DATETIME格式 (YYYY-MM-DD HH:MM:SS)
const formatDateForMySQL = (dateValue) => {
  if (!dateValue) return null;
  const date = new Date(dateValue);
  if (isNaN(date.getTime())) {
    loggerHelper.logBusinessProcess('DoiRecord', '无效的日期值', { dateValue }, 'warn');
    return null;
  }
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
};

class DoiRecord {
  static async findAll() {
    const [rows] = await promisePool.query(
      'SELECT * FROM doi_records ORDER BY created_at DESC'
    );
    return rows.map(normalizeRow);
  }

  static async findById(id) {
    const [rows] = await promisePool.query(
      'SELECT * FROM doi_records WHERE id = ?',
      [id]
    );
    return normalizeRow(rows[0]);
  }

  static async create(data) {
    const id = uuidv4();
    const {
      date, time, duration_minutes, position, passion_score, notes,
      oral_sex, female_orgasm, oral_explosion, ejaculation_method, scene,
      location_name, location_lat, location_lng,
      partner_overall_score, partner_passion_score, partner_duration_feedback,
      partner_position_feedback, partner_comment, partner_reviewer, doi_rating
    } = data;

    const locationName = normalizeLocationName(location_name);
    const locationLat = toNullableNumber(location_lat);
    const locationLng = toNullableNumber(location_lng);
    const videoUrls = normalizeVideoUrls(data.video_urls, data.video_url);
    const videoUrl = videoUrls[0] || null;
    const videoUrlsJson = videoUrls.length > 0 ? JSON.stringify(videoUrls) : null;
    const images = parseImages(data.images);
    const imagesJson = images.length > 0 ? JSON.stringify(images) : null;

    const [result] = await promisePool.query(
      `INSERT INTO doi_records (
        id, date, time, duration_minutes, position, passion_score, notes,
        oral_sex, female_orgasm, oral_explosion, ejaculation_method, scene,
        location_name, location_lat, location_lng,
        partner_overall_score, partner_passion_score, partner_duration_feedback,
        partner_position_feedback, partner_comment, partner_reviewer, video_url, video_urls, images, doi_rating
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id, date, time, duration_minutes, position, passion_score, notes,
        booleanToDatabaseValue(oral_sex),
        booleanToDatabaseValue(female_orgasm),
        booleanToDatabaseValue(oral_explosion),
        ejaculation_method, scene,
        locationName, locationLat, locationLng,
        partner_overall_score, partner_passion_score, partner_duration_feedback,
        partner_position_feedback, partner_comment, partner_reviewer,
        videoUrl, videoUrlsJson, imagesJson, doi_rating || null
      ]
    );

    return {
      id,
      ...data,
      images,
      location_name: locationName,
      location_lat: locationLat,
      location_lng: locationLng,
      video_url: videoUrl,
      video_urls: videoUrls,
    };
  }

  static async update(id, data) {
    const fields = [];
    const values = [];

    const normalizedData = { ...data };
    if (normalizedData.video_urls !== undefined) {
      const videoUrls = parseVideoUrls(normalizedData.video_urls);
      normalizedData.video_urls = videoUrls.length > 0 ? JSON.stringify(videoUrls) : null;
      normalizedData.video_url = videoUrls[0] || null;
    }

    Object.keys(normalizedData).forEach(key => {
      if (normalizedData[key] !== undefined) {
        let value = normalizedData[key];
        
        // 对于布尔字段，进行相应的转换
        if (['oral_sex', 'female_orgasm', 'oral_explosion'].includes(key)) {
          value = booleanToDatabaseValue(value);
        }
        // 对于日期时间字段，进行格式化
        else if (['partner_reviewed_at', 'created_at', 'updated_at'].includes(key)) {
            value = formatDateForMySQL(value);
        }
        // 定位字段规范化
        else if (key === 'location_lat' || key === 'location_lng') {
          value = toNullableNumber(value);
        }
        else if (key === 'location_name') {
          value = normalizeLocationName(value);
        }
        // 图片列表序列化为 JSON 字符串（空数组置空）
        else if (key === 'images') {
          const images = parseImages(value);
          value = images.length > 0 ? JSON.stringify(images) : null;
        }
        
        fields.push(`${key} = ?`);
        values.push(value);
      }
    });

    if (fields.length === 0) {
      throw new Error('No fields to update');
    }

    values.push(id);

    const query = `UPDATE doi_records SET ${fields.join(', ')} WHERE id = ?`;
    await promisePool.query(query, values);

    return this.findById(id);
  }

  static async delete(id) {
    const [result] = await promisePool.query(
      'DELETE FROM doi_records WHERE id = ?',
      [id]
    );
    return result.affectedRows > 0;
  }

  static async findByDate(date) {
    const [rows] = await promisePool.query(
      'SELECT * FROM doi_records WHERE date = ?',
      [date]
    );
    return rows.map(normalizeRow);
  }
}

DoiRecord.parseVideoUrls = parseVideoUrls;
DoiRecord.normalizeVideoUrls = normalizeVideoUrls;
DoiRecord.parseImages = parseImages;

module.exports = DoiRecord;
