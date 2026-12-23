const express = require('express');
const router = express.Router();
const DoiRecord = require('../models/DoiRecord');
const { uploadVideoFields, extractVideoUrls, deleteVideoFromMinio } = require('../middlewares/videoUpload');
const loggerHelper = require('../utils/loggerHelper');

const mergeVideoUrls = (...lists) => {
  const result = [];
  lists.flat().forEach((url) => {
    if (typeof url === 'string' && url && !result.includes(url)) {
      result.push(url);
    }
  });
  return result;
};

const MAX_IMAGES = 9;
const MAX_IMAGE_DATA_URL_LENGTH = 8 * 1024 * 1024;
const MAX_TOTAL_IMAGES_LENGTH = 40 * 1024 * 1024;

const validateImagesInput = (raw) => {
  if (raw === undefined) {
    return { provided: false, images: [] };
  }
  const images = DoiRecord.parseImages(raw);
  if (images.length > MAX_IMAGES) {
    return { error: `最多上传 ${MAX_IMAGES} 张图片` };
  }
  if (images.some((img) => img.length > MAX_IMAGE_DATA_URL_LENGTH)) {
    return { error: '单张图片过大，请压缩后重试' };
  }
  const totalLength = images.reduce((sum, img) => sum + img.length, 0);
  if (totalLength > MAX_TOTAL_IMAGES_LENGTH) {
    return { error: '图片总大小超出限制，请减少图片数量' };
  }
  return { provided: true, images };
};

const summarizeImagesForLog = (images) =>
  images && images.length > 0 ? `[${images.length} images]` : images;

// 获取所有DOI记录
router.get('/', async (req, res) => {
  const startTime = Date.now();
  try {
    const records = await DoiRecord.findAll();
    
    loggerHelper.logDatabaseOperation(
      'READ',
      'doi_records',
      { query: 'findAll' },
      { success: true, count: records.length },
      startTime
    );
    
    res.json({ data: records });
  } catch (error) {
    loggerHelper.logError('获取DOI记录失败', error);
    res.status(500).json({ error: '获取DOI记录失败' });
  }
});

// 根据日期获取DOI记录（必须在 /:id 之前，否则 "date" 会被当作 id 匹配）
router.get('/date/:date', async (req, res) => {
  const startTime = Date.now();
  try {
    const records = await DoiRecord.findByDate(req.params.date);

    loggerHelper.logDatabaseOperation(
      'FIND',
      'doi_records',
      { date: req.params.date },
      { success: true, count: records.length },
      startTime
    );

    res.json({ data: records });
  } catch (error) {
    loggerHelper.logError(`根据日期 ${req.params.date} 获取DOI记录失败`, error);
    res.status(500).json({ error: '根据日期获取DOI记录失败' });
  }
});

// 根据ID获取单个DOI记录
router.get('/:id', async (req, res) => {
  const startTime = Date.now();
  try {
    const record = await DoiRecord.findById(req.params.id);
    if (!record) {
      loggerHelper.logBusinessProcess(
        'DoiRecord',
        '查询记录未找到',
        { id: req.params.id },
        'warn'
      );
      return res.status(404).json({ error: '记录未找到' });
    }
    
    loggerHelper.logDatabaseOperation(
      'READ',
      'doi_records',
      { id: req.params.id },
      { success: true, data: record },
      startTime
    );
    
    res.json({ data: record });
  } catch (error) {
    loggerHelper.logError(`获取DOI记录 ${req.params.id} 失败`, error);
    res.status(500).json({ error: '获取DOI记录失败' });
  }
});

// 创建新的DOI记录（支持多视频上传）
router.post('/', uploadVideoFields, extractVideoUrls, async (req, res) => {
  const startTime = Date.now();
  try {
    const requestedUrls = DoiRecord.parseVideoUrls(req.body.video_urls);
    const legacyUrls = req.body.video_url ? [req.body.video_url] : [];
    const videoUrls = mergeVideoUrls(requestedUrls, legacyUrls, req.uploadedVideoUrls || []);

    const imagesResult = validateImagesInput(req.body.images);
    if (imagesResult.error) {
      loggerHelper.logBusinessProcess('DoiRecord', '创建请求图片校验失败', { error: imagesResult.error }, 'warn');
      await Promise.all((req.uploadedVideoUrls || []).map((url) => deleteVideoFromMinio(url)));
      return res.status(400).json({ error: imagesResult.error });
    }

    // 将上传的视频URL与图片列表合并到请求体中
    const recordData = {
      ...req.body,
      images: imagesResult.images,
      video_urls: videoUrls,
      video_url: videoUrls[0] || null
    };
    
    loggerHelper.logBusinessProcess(
      'DoiRecord',
      '接收创建请求（含视频上传）',
      { 
        date: recordData.date,
        videoCount: videoUrls.length,
        imageCount: imagesResult.images.length,
        rating: recordData.rating
      }
    );
    
    const record = await DoiRecord.create(recordData);
    
    loggerHelper.logDatabaseOperation(
      'CREATE',
      'doi_records',
      { ...recordData, images: summarizeImagesForLog(imagesResult.images) },
      { success: true, id: record.id, data: record },
      startTime
    );
    
    res.status(201).json({ data: record });
  } catch (error) {
    await Promise.all((req.uploadedVideoUrls || []).map((url) => deleteVideoFromMinio(url)));
    loggerHelper.logError('创建DOI记录失败', error, [
      '验证请求参数是否完整（date、time等必填字段）',
      '检查数据库约束是否满足',
      '确认MinIO存储服务是否正常'
    ]);
    res.status(500).json({ error: '创建DOI记录失败' });
  }
});

// 更新DOI记录（支持多视频上传，自动清理被移除的视频）
router.put('/:id', uploadVideoFields, extractVideoUrls, async (req, res) => {
  const startTime = Date.now();
  try {
    const existing = await DoiRecord.findById(req.params.id);
    if (!existing) {
      loggerHelper.logBusinessProcess('DoiRecord', '更新记录未找到', { id: req.params.id }, 'warn');
      return res.status(404).json({ error: '记录未找到' });
    }

    const existingUrls = existing.video_urls || [];
    const hasVideoUrlsField = req.body.video_urls !== undefined;
    // 仅允许保留原有视频URL，新视频只能来自本次上传
    const requestedUrls = hasVideoUrlsField
      ? DoiRecord.parseVideoUrls(req.body.video_urls).filter((url) => existingUrls.includes(url))
      : existingUrls;
    const videoUrls = mergeVideoUrls(requestedUrls, req.uploadedVideoUrls || []);
    const removedUrls = existingUrls.filter((url) => !videoUrls.includes(url));

    const imagesResult = validateImagesInput(req.body.images);
    if (imagesResult.error) {
      loggerHelper.logBusinessProcess('DoiRecord', '更新请求图片校验失败', { id: req.params.id, error: imagesResult.error }, 'warn');
      await Promise.all((req.uploadedVideoUrls || []).map((url) => deleteVideoFromMinio(url)));
      return res.status(400).json({ error: imagesResult.error });
    }

    const updateData = {
      ...req.body,
      video_urls: videoUrls,
      video_url: videoUrls[0] || null,
    };
    if (imagesResult.provided) {
      updateData.images = imagesResult.images;
    } else {
      delete updateData.images;
    }

    loggerHelper.logBusinessProcess('DoiRecord', '接收更新请求', {
      id: req.params.id,
      fields: Object.keys(updateData),
      newVideoCount: (req.uploadedVideoUrls || []).length,
      removedVideoCount: removedUrls.length,
      imageCount: imagesResult.provided ? imagesResult.images.length : undefined,
    });

    const record = await DoiRecord.update(req.params.id, updateData);

    // 更新成功后删除被移除的视频
    await Promise.all(removedUrls.map((url) => deleteVideoFromMinio(url)));

    loggerHelper.logDatabaseOperation(
      'UPDATE',
      'doi_records',
      { id: req.params.id, ...updateData, images: imagesResult.provided ? summarizeImagesForLog(imagesResult.images) : undefined },
      { success: true, data: record },
      startTime
    );
    res.json({ data: record });
  } catch (error) {
    await Promise.all((req.uploadedVideoUrls || []).map((url) => deleteVideoFromMinio(url)));
    loggerHelper.logError(`更新DOI记录 ${req.params.id} 失败`, error);
    res.status(500).json({ error: '更新DOI记录失败' });
  }
});

// 删除DOI记录（同时清理MinIO中的视频文件）
router.delete('/:id', async (req, res) => {
  const startTime = Date.now();
  try {
    loggerHelper.logBusinessProcess('DoiRecord', '接收删除请求', { id: req.params.id });

    // 先查询记录，获取视频URL以便清理
    const existing = await DoiRecord.findById(req.params.id);
    if (!existing) {
      loggerHelper.logBusinessProcess('DoiRecord', '删除记录未找到', { id: req.params.id }, 'warn');
      return res.status(404).json({ error: '记录未找到' });
    }

    const success = await DoiRecord.delete(req.params.id);
    if (!success) {
      return res.status(500).json({ error: '删除失败' });
    }

    // 删除关联的MinIO视频文件（可能有多条）
    const videoUrls = existing.video_urls || [];
    await Promise.all(videoUrls.map((url) => deleteVideoFromMinio(url)));

    loggerHelper.logDatabaseOperation('DELETE', 'doi_records', { id: req.params.id }, { success: true }, startTime);
    res.json({ message: '记录删除成功' });
  } catch (error) {
    loggerHelper.logError(`删除DOI记录 ${req.params.id} 失败`, error);
    res.status(500).json({ error: '删除DOI记录失败' });
  }
});

module.exports = router;
