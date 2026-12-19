import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001/api';

// Bark设备Key配置（从环境变量读取）
export const BARK_DEVICE_KEYS = {
  zxx: import.meta.env.VITE_BARK_KEY_ZXX || '',
  xiaofei: import.meta.env.VITE_BARK_KEY_XIAOFEI || ''
};

// 根据target获取对应的device_key
export const getDeviceKeyByTarget = (target: string): string => {
  if (target === 'zxx') {
    return BARK_DEVICE_KEYS.zxx;
  } else if (target === '小菲') {
    return BARK_DEVICE_KEYS.xiaofei;
  }
  return '';
};

// Bump Records API
export const bumpApi = {
  getAll: () => axios.get(`${API_BASE_URL}/bump-records`).then(res => res.data),
  getById: (id: string) => axios.get(`${API_BASE_URL}/bump-records/${id}`).then(res => res.data),
  create: (data: any) => axios.post(`${API_BASE_URL}/bump-records`, data).then(res => res.data),
  update: (id: string, data: any) => axios.put(`${API_BASE_URL}/bump-records/${id}`, data).then(res => res.data),
  delete: (id: string) => axios.delete(`${API_BASE_URL}/bump-records/${id}`).then(res => res.data),
  getByDate: (date: string) => axios.get(`${API_BASE_URL}/bump-records/date/${date}`).then(res => res.data),
};

function buildDoiFormData(data: any) {
  const formData = new FormData();
  Object.keys(data).forEach((key) => {
    if (key === 'videoFile' || key === 'videoFiles' || key === 'videoUrls') return;
    if (data[key] !== null && data[key] !== undefined) {
      formData.append(key, data[key]);
    }
  });
  const files: File[] = Array.isArray(data.videoFiles)
    ? data.videoFiles
    : data.videoFile
      ? [data.videoFile]
      : [];
  files.forEach((file) => {
    formData.append('videos', file, file.name);
  });
  return formData;
}

function progressHandler(onUploadProgress?: (progress: number) => void) {
  if (!onUploadProgress) return undefined;
  return (progressEvent: { loaded: number; total?: number }) => {
    onUploadProgress(Math.round((progressEvent.loaded * 100) / (progressEvent.total || 1)));
  };
}

// DOI Records API
export const doiApi = {
  getAll: () => axios.get(`${API_BASE_URL}/doi-records`).then(res => res.data),
  getById: (id: string) => axios.get(`${API_BASE_URL}/doi-records/${id}`).then(res => res.data),
  create: (data: any, onUploadProgress?: (progress: number) => void) =>
    axios.post(`${API_BASE_URL}/doi-records`, buildDoiFormData(data), {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: progressHandler(onUploadProgress),
    }).then(res => res.data),
  update: (id: string, data: any, onUploadProgress?: (progress: number) => void) =>
    axios.put(`${API_BASE_URL}/doi-records/${id}`, buildDoiFormData(data), {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: progressHandler(onUploadProgress),
    }).then(res => res.data),
  delete: (id: string) => axios.delete(`${API_BASE_URL}/doi-records/${id}`).then(res => res.data),
  getByDate: (date: string) => axios.get(`${API_BASE_URL}/doi-records/date/${date}`).then(res => res.data),
};

// Milktea Records API
export const milkteaApi = {
  getAll: () => axios.get(`${API_BASE_URL}/milktea-records`).then(res => res.data),
  getById: (id: string) => axios.get(`${API_BASE_URL}/milktea-records/${id}`).then(res => res.data),
  getImage: (id: string) => axios.get(`${API_BASE_URL}/milktea-records/${id}/image`).then(res => res.data),
  create: (data: any) => axios.post(`${API_BASE_URL}/milktea-records`, data).then(res => res.data),
  update: (id: string, data: any) => axios.put(`${API_BASE_URL}/milktea-records/${id}`, data).then(res => res.data),
  delete: (id: string) => axios.delete(`${API_BASE_URL}/milktea-records/${id}`).then(res => res.data),
  getByDate: (date: string) => axios.get(`${API_BASE_URL}/milktea-records/date/${date}`).then(res => res.data),
};

// User Settings API
export const userSettingsApi = {
  getAll: () => axios.get(`${API_BASE_URL}/user-settings`).then(res => res.data),
  getByKey: (key: string) => axios.get(`${API_BASE_URL}/user-settings/${encodeURIComponent(key)}`).then(res => res.data),
  set: (key: string, value: string | number) =>
    axios.put(`${API_BASE_URL}/user-settings/${encodeURIComponent(key)}`, { value }).then(res => res.data),
  delete: (key: string) => axios.delete(`${API_BASE_URL}/user-settings/${encodeURIComponent(key)}`).then(res => res.data),
};

// Push History API
export const pushHistoryApi = {
  getAll: (params?: { page?: number; page_size?: number; push_type?: string }) => {
    const qs = new URLSearchParams();
    if (params?.page) qs.set('page', String(params.page));
    if (params?.page_size) qs.set('page_size', String(params.page_size));
    if (params?.push_type) qs.set('push_type', params.push_type);
    const query = qs.toString();
    return axios.get(`${API_BASE_URL}/push-history${query ? `?${query}` : ''}`).then(res => res.data);
  },
  getRecent: (limit?: number) => axios.get(`${API_BASE_URL}/push-history/recent${limit ? `?limit=${limit}` : ''}`).then(res => res.data),
  getById: (id: string) => axios.get(`${API_BASE_URL}/push-history/${id}`).then(res => res.data),
  create: (data: any) => axios.post(`${API_BASE_URL}/push-history`, data).then(res => res.data),
  delete: (id: string) => axios.delete(`${API_BASE_URL}/push-history/${id}`).then(res => res.data),
  getByDate: (date: string) => axios.get(`${API_BASE_URL}/push-history/date/${date}`).then(res => res.data),
  getByType: (pushType: string, limit?: number) =>
    axios.get(`${API_BASE_URL}/push-history?push_type=${pushType}&limit=${limit || 100}`).then(res => res.data),
};

// Weather Push Subscription API
export const weatherPushApi = {
  getAll: () => axios.get(`${API_BASE_URL}/weather-push-subscription`).then(res => res.data),
  getEnabled: () => axios.get(`${API_BASE_URL}/weather-push-subscription/enabled`).then(res => res.data),
  getById: (id: string) => axios.get(`${API_BASE_URL}/weather-push-subscription/${id}`).then(res => res.data),
  create: (data: any) => axios.post(`${API_BASE_URL}/weather-push-subscription`, data).then(res => res.data),
  update: (id: string, data: any) => axios.put(`${API_BASE_URL}/weather-push-subscription/${id}`, data).then(res => res.data),
  delete: (id: string) => axios.delete(`${API_BASE_URL}/weather-push-subscription/${id}`).then(res => res.data),
  trigger: (target?: string) => axios.post(`${API_BASE_URL}/weather-push-subscription/trigger`, { target }).then(res => res.data),
  preview: (template: string, target?: string, location_name?: string) =>
    axios.post(`${API_BASE_URL}/weather-push-subscription/preview`, { template, target, location_name }).then(res => res.data),
  getPresets: () => axios.get(`${API_BASE_URL}/weather-push-subscription/presets`).then(res => res.data),
};

// Income Push API
export const incomePushApi = {
  getAll: () => axios.get(`${API_BASE_URL}/income-push`).then(res => res.data),
  getEnabled: () => axios.get(`${API_BASE_URL}/income-push/enabled`).then(res => res.data),
  getById: (id: string) => axios.get(`${API_BASE_URL}/income-push/${id}`).then(res => res.data),
  create: (data: any) => axios.post(`${API_BASE_URL}/income-push`, data).then(res => res.data),
  update: (id: string, data: any) => axios.put(`${API_BASE_URL}/income-push/${id}`, data).then(res => res.data),
  delete: (id: string) => axios.delete(`${API_BASE_URL}/income-push/${id}`).then(res => res.data),
  trigger: (id: string) => axios.post(`${API_BASE_URL}/income-push/trigger/${id}`).then(res => res.data),
  preview: (data: any) => axios.post(`${API_BASE_URL}/income-push/preview`, data).then(res => res.data),
  getSalaryFields: () => axios.get(`${API_BASE_URL}/income-push/salary-fields`).then(res => res.data),
};
