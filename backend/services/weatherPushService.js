const WeatherPushSubscription = require('../models/WeatherPushSubscription');
const PushHistory = require('../models/PushHistory');
const loggerHelper = require('../utils/loggerHelper');
const https = require('https');
const zlib = require('zlib');

// 天气API配置
// 和风天气新账号必须使用控制台分配的专属API Host（配置 VITE_WEATHER_API_HOST）
// 未配置或请求失败时使用无需Key的 Open-Meteo
const WEATHER_API_KEY = process.env.VITE_WEATHER_API_KEY || '';
const WEATHER_API_HOST = (process.env.VITE_WEATHER_API_HOST || '')
  .trim()
  .replace(/^https?:\/\//i, '')
  .replace(/\/+$/, '');
const QWEATHER_API_URL = WEATHER_API_HOST ? `https://${WEATHER_API_HOST}/v7/weather/now` : '';
const OPEN_METEO_API_URL = 'https://api.open-meteo.com/v1/forecast';

// WMO天气代码 → 中文天气描述
const WMO_WEATHER_TEXT = {
  0: '晴',
  1: '晴间多云',
  2: '多云',
  3: '阴',
  45: '雾',
  48: '雾凇',
  51: '轻度毛毛雨',
  53: '毛毛雨',
  55: '浓毛毛雨',
  56: '冻毛毛雨',
  57: '强冻毛毛雨',
  61: '小雨',
  63: '中雨',
  65: '大雨',
  66: '冻雨',
  67: '强冻雨',
  71: '小雪',
  73: '中雪',
  75: '大雪',
  77: '雪粒',
  80: '阵雨',
  81: '强阵雨',
  82: '暴雨',
  85: '阵雪',
  86: '强阵雪',
  95: '雷阵雨',
  96: '雷阵雨伴冰雹',
  99: '强雷阵雨伴冰雹'
};

function getWeatherTextByWmoCode(code) {
  return WMO_WEATHER_TEXT[code] || '未知';
}

function getWindDirByDegrees(degrees) {
  const dirs = ['北风', '东北风', '东风', '东南风', '南风', '西南风', '西风', '西北风'];
  const normalized = ((degrees % 360) + 360) % 360;
  return dirs[Math.round(normalized / 45) % 8];
}

function getWindScaleBySpeed(speedMs) {
  const thresholds = [0.3, 1.6, 3.4, 5.5, 8.0, 10.8, 13.9, 17.2, 20.8, 24.5, 28.5, 32.7];
  let scale = 0;
  while (scale < thresholds.length && speedMs >= thresholds[scale]) scale++;
  return scale;
}

// 发起HTTPS GET并解析JSON响应（支持gzip/deflate压缩）
function requestJson(url, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        try {
          const raw = Buffer.concat(chunks);
          const encoding = (res.headers['content-encoding'] || '').toLowerCase();
          let text;
          if (encoding === 'gzip' || encoding === 'x-gzip') {
            text = zlib.gunzipSync(raw).toString('utf-8');
          } else if (encoding === 'deflate') {
            text = zlib.inflateSync(raw).toString('utf-8');
          } else {
            text = raw.toString('utf-8');
          }
          resolve({ statusCode: res.statusCode, body: JSON.parse(text) });
        } catch (error) {
          reject(new Error(`解析天气响应失败: ${error.message}`));
        }
      });
    });
    req.setTimeout(timeoutMs, () => {
      req.destroy(new Error(`天气API请求超时(${timeoutMs}ms)`));
    });
    req.on('error', reject);
  });
}

// Bark设备Key配置（从环境变量读取，支持VITE_前缀）
const BARK_DEVICE_KEYS = {
  zxx: process.env.VITE_BARK_KEY_ZXX || process.env.BARK_KEY_ZXX || '',
  xiaofei: process.env.VITE_BARK_KEY_XIAOFEI || process.env.BARK_KEY_XIAOFEI || ''
};

// 检查环境变量是否正确加载
loggerHelper.logBusinessProcess(
  'WeatherPushService',
  '初始化Bark设备Key配置',
  {
    zxx_configured: !!BARK_DEVICE_KEYS.zxx,
    xiaofei_configured: !!BARK_DEVICE_KEYS.xiaofei,
    env_keys_present: {
      VITE_BARK_KEY_ZXX: !!process.env.VITE_BARK_KEY_ZXX,
      VITE_BARK_KEY_XIAOFEI: !!process.env.VITE_BARK_KEY_XIAOFEI
    }
  },
  'info'
);

// 根据target获取对应的device_key
function getDeviceKeyByTarget(target) {
  if (target === 'zxx') {
    const key = BARK_DEVICE_KEYS.zxx;
    if (!key) {
      loggerHelper.logBusinessProcess(
        'WeatherPushService',
        '未找到zxx的设备Key',
        { availableKeys: Object.keys(BARK_DEVICE_KEYS) },
        'warn'
      );
    }
    return key;
  } else if (target === '小菲') {
    const key = BARK_DEVICE_KEYS.xiaofei;
    if (!key) {
      loggerHelper.logBusinessProcess(
        'WeatherPushService',
        '未找到小菲的设备Key',
        { availableKeys: Object.keys(BARK_DEVICE_KEYS) },
        'warn'
      );
    }
    return key;
  }
  loggerHelper.logBusinessProcess(
    'WeatherPushService',
    `未知的推送目标: ${target}`,
    {},
    'warn'
  );
  return '';
}

class WeatherPushService {
  // 模板变量定义（供前后端共享）
  static TEMPLATE_VARIABLES = [
    { key: '{target}', label: '称呼', desc: '接收人的昵称', example: '我的小公主' },
    { key: '{temp}', label: '温度', desc: '当前温度（摄氏度）', example: '22' },
    { key: '{text}', label: '天气', desc: '天气状况文字', example: '晴' },
    { key: '{windDir}', label: '风向', desc: '风的方向', example: '东南风' },
    { key: '{windScale}', label: '风力', desc: '风力等级', example: '2' },
    { key: '{humidity}', label: '湿度', desc: '空气湿度（百分比）', example: '45' },
    { key: '{location}', label: '地区', desc: '推送的地区名称', example: '浙江省湖州市德清县' },
  ];

  // 预置模板
  static PRESET_TEMPLATES = [
    {
      id: 'cute_sunny',
      name: '☀️ 甜美晴天版',
      template: '☀️ 早安呀{target}！今天{location}阳光超级好哦~\n🌡️ 当前温度：{temp}°C\n😊 天气：{text}\n💨 风力：{windDir}{windScale}级\n💧 湿度：{humidity}%\n✨ 记得涂防晒，戴墨镜哦！爱你哟~ 💕',
    },
    {
      id: 'cute_rainy',
      name: '🌧️ 温柔雨天版',
      template: '🌧️ {target}，今天{location}下雨了呢！\n🌡️ 当前温度：{temp}°C\n☔ 天气：{text}\n💨 风力：{windDir}{windScale}级\n💧 湿度：{humidity}%\n☂️ 一定要带伞哦！别淋湿了，我会心疼的~ 💕',
    },
    {
      id: 'simple',
      name: '📋 简洁实用版',
      template: '📍 {location} 天气播报\n🌡️ 温度：{temp}°C | {text}\n💨 {windDir}{windScale}级 | 💧 湿度{humidity}%\n💡 出门注意天气变化哦~',
    },
    {
      id: 'romantic',
      name: '💕 浪漫关怀版',
      template: '💌 亲爱的{target}，新的一天~\n📍 {location} | 🌡️ {temp}°C | {text}\n🍃 {windDir}{windScale}级 | 💦 湿度{humidity}%\n🌸 不管天气怎样，有你的每天都是好天气 💖',
    },
  ];

  // 模拟天气数据（用于预览）
  static MOCK_WEATHER = {
    temp: '22', text: '晴', windDir: '东南风', windScale: '2', humidity: '45'
  };

  // 获取默认模板（供前端展示）
  static getDefaultTemplates() {
    const mockTarget = '小菲';
    const mockLocation = '浙江省湖州市德清县';
    const mockWeather = this.MOCK_WEATHER;
    const nickname = '我的小公主';

    return {
      sunny: `☀️ 早安呀${nickname}！今天${mockLocation}阳光超级好哦~\n🌡️ 当前温度：${mockWeather.temp}°C\n😊 天气：${mockWeather.text}\n💨 风力：${mockWeather.windDir}${mockWeather.windScale}级\n💧 湿度：${mockWeather.humidity}%\n✨ 记得涂防晒，戴墨镜哦！爱你哟~ 💕`,
      cloudy: `☁️ 宝贝，今天${mockLocation}是阴天呢，不过也很舒适哦~\n🌡️ 当前温度：${mockWeather.temp}°C\n🌤️ 天气：${mockWeather.text}\n💨 风力：${mockWeather.windDir}${mockWeather.windScale}级\n💧 湿度：${mockWeather.humidity}%\n🎀 这样的天气最适合散步啦，要不要一起走走？💖`,
      rainy: `🌧️ 小可爱，今天${mockLocation}下雨了呢！\n🌡️ 当前温度：${mockWeather.temp}°C\n☔ 天气：${mockWeather.text}\n💨 风力：${mockWeather.windDir}${mockWeather.windScale}级\n💧 湿度：${mockWeather.humidity}%\n☂️ 一定要带伞哦！别淋湿了，我会心疼的~ 💕`,
      default: `🌈 早安我的女孩！新的一天开始啦~\n📍 地区：${mockLocation}\n🌡️ 当前温度：${mockWeather.temp}°C\n🌤️ 天气：${mockWeather.text}\n💨 风力：${mockWeather.windDir}${mockWeather.windScale}级\n💧 湿度：${mockWeather.humidity}%\n✨ 今天也要元气满满哦！加油！💪💕`,
    };
  }

  // 替换模板中的变量
  static replaceTemplateVariables(template, weatherData, target, locationName) {
    const { temp, text, windDir, windScale, humidity } = weatherData;
    const nickname = target === '小菲' ? '我的小公主' : '亲爱的';
    const location = locationName || (target === '小菲' ? '浙江省湖州市德清县' : '浙江省湖州市吴兴区');
    
    return template
      .replace(/{target}/g, nickname)
      .replace(/{temp}/g, temp)
      .replace(/{text}/g, text)
      .replace(/{windDir}/g, windDir)
      .replace(/{windScale}/g, windScale)
      .replace(/{humidity}/g, humidity)
      .replace(/{location}/g, location);
  }

  // 预览模板渲染效果
  static previewTemplate(template, target = '小菲', locationName = '浙江省湖州市德清县') {
    if (!template || !template.trim()) {
      return { title: '', body: '', error: '模板内容为空' };
    }
    try {
      const rendered = this.replaceTemplateVariables(template, this.MOCK_WEATHER, target, locationName);
      const lines = rendered.split('\n');
      return {
        title: lines[0],
        body: lines.slice(1).join('\n'),
        fullText: rendered,
        error: null,
      };
    } catch (e) {
      return { title: '', body: '', error: '模板渲染失败: ' + e.message };
    }
  }

  // 可爱的天气消息模板
  static generateWeatherMessage(weatherData, target, locationName) {
    const { temp, text, windDir, windScale, humidity } = weatherData;
    
    // 地区名称
    const location = locationName || (target === '小菲' ? '浙江省湖州市德清县' : '浙江省湖州市吴兴区');
    
    // 根据天气状况选择不同的可爱模板
    const templates = {
      sunny: [
        `☀️ 早安呀${target === '小菲' ? '我的小公主' : '亲爱的'}！今天${location}阳光超级好哦~\n🌡️ 当前温度：${temp}°C\n😊 天气：${text}\n💨 风力：${windDir}${windScale}级\n💧 湿度：${humidity}%\n✨ 记得涂防晒，戴墨镜哦！爱你哟~ 💕`,
        `🌞 新的一天开始啦！今天${location}的阳光特别温暖呢~\n🌡️ 温度：${temp}°C\n☁️ 天气：${text}\n🍃 微风：${windDir}${windScale}级\n💦 湿度：${humidity}%\n🌸 出门前记得喝水，保持好心情哦！😘`
      ],
      cloudy: [
        `☁️ ${target === '小菲' ? '宝贝' : '亲爱的'}，今天${location}是阴天呢，不过也很舒适哦~\n🌡️ 当前温度：${temp}°C\n🌤️ 天气：${text}\n💨 风力：${windDir}${windScale}级\n💧 湿度：${humidity}%\n🎀 这样的天气最适合散步啦，要不要一起走走？💖`,
        `🌥️ 早安！虽然看不到太阳，但心情要像晴天一样哦~\n🌡️ 温度：${temp}°C\n☁️ 天气：${text}\n🍂 微风：${windDir}${windScale}级\n💦 湿度：${humidity}%\n💝 记得带件薄外套，别着凉啦！关心你~ 😊`
      ],
      rainy: [
        `🌧️ ${target === '小菲' ? '小可爱' : '亲爱的'}，今天${location}下雨了呢！\n🌡️ 当前温度：${temp}°C\n☔ 天气：${text}\n💨 风力：${windDir}${windScale}级\n💧 湿度：${humidity}%\n☂️ 一定要带伞哦！别淋湿了，我会心疼的~ 💕`,
        `☔ 下雨天也要开心哦！听雨声也是一种浪漫呢~\n🌡️ 温度：${temp}°C\n🌧️ 天气：${text}\n🍃 微风：${windDir}${windScale}级\n💦 湿度：${humidity}%\n🚗 路滑小心，注意安全！想你啦~ 😘`
      ],
      default: [
        `🌈 早安${target === '小菲' ? '我的女孩' : '亲爱的'}！新的一天开始啦~\n📍 地区：${location}\n🌡️ 当前温度：${temp}°C\n🌤️ 天气：${text}\n💨 风力：${windDir}${windScale}级\n💧 湿度：${humidity}%\n✨ 今天也要元气满满哦！加油！💪💕`,
        `💫 美好的一天从查看天气开始！\n📍 ${location}\n🌡️ 温度：${temp}°C\n☁️ 天气：${text}\n🍂 微风：${windDir}${windScale}级\n💦 湿度：${humidity}%\n🌸 记得照顾好自己，我永远关心你~ 😊💖`
      ]
    };

    // 根据天气类型选择模板
    let category = 'default';
    if (text.includes('晴')) category = 'sunny';
    else if (text.includes('云') || text.includes('阴')) category = 'cloudy';
    else if (text.includes('雨')) category = 'rainy';

    const categoryTemplates = templates[category];
    return categoryTemplates[Math.floor(Math.random() * categoryTemplates.length)];
  }

  // 从和风天气获取实时天气（需配置专属API Host）
  static async fetchQWeather(latitude, longitude) {
    const url = `${QWEATHER_API_URL}?location=${longitude},${latitude}&key=${WEATHER_API_KEY}`;

    loggerHelper.logBusinessProcess(
      'WeatherAPI',
      '请求和风天气数据',
      { url: url.replace(WEATHER_API_KEY, '***') }
    );

    const { body: response } = await requestJson(url);
    if (response.code === '200' && response.now) {
      return response.now;
    }

    const detail = response.error
      ? `${response.error.status} ${response.error.title}: ${response.error.detail}`
      : `code=${response.code}`;
    throw new Error(`和风天气API返回错误: ${detail}`);
  }

  // 从Open-Meteo获取实时天气（无需API Key）
  static async fetchOpenMeteoWeather(latitude, longitude) {
    const params = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
      current: 'temperature_2m,relative_humidity_2m,weather_code,wind_direction_10m,wind_speed_10m',
      wind_speed_unit: 'ms',
      timezone: 'Asia/Shanghai'
    });
    const url = `${OPEN_METEO_API_URL}?${params.toString()}`;

    loggerHelper.logBusinessProcess('WeatherAPI', '请求Open-Meteo天气数据', { url });

    const { body: response } = await requestJson(url);
    const current = response.current;
    if (!current) {
      throw new Error(`Open-Meteo返回错误: ${response.reason || '缺少current字段'}`);
    }

    return {
      temp: String(Math.round(current.temperature_2m)),
      text: getWeatherTextByWmoCode(current.weather_code),
      windDir: getWindDirByDegrees(current.wind_direction_10m),
      windScale: String(getWindScaleBySpeed(current.wind_speed_10m)),
      humidity: String(Math.round(current.relative_humidity_2m))
    };
  }

  // 获取城市天气信息（使用经纬度）
  static async getWeather(latitude = 30.8575, longitude = 120.1255) {
    const startTime = Date.now();

    if (QWEATHER_API_URL && WEATHER_API_KEY) {
      try {
        const weather = await this.fetchQWeather(latitude, longitude);
        loggerHelper.logPerformance(
          'WeatherAPI_GetQWeather',
          Date.now() - startTime,
          {
            location: `${latitude},${longitude}`,
            weatherText: weather.text
          }
        );
        return weather;
      } catch (error) {
        loggerHelper.logError('和风天气API请求失败，回退到Open-Meteo', error, [
          '确认 VITE_WEATHER_API_HOST 与 VITE_WEATHER_API_KEY 匹配',
          '在和风天气控制台查看账号的专属API Host'
        ]);
      }
    }

    try {
      const weather = await this.fetchOpenMeteoWeather(latitude, longitude);
      loggerHelper.logPerformance(
        'WeatherAPI_GetOpenMeteo',
        Date.now() - startTime,
        {
          location: `${latitude},${longitude}`,
          weatherText: weather.text
        }
      );
      return weather;
    } catch (error) {
      loggerHelper.logError('获取天气数据失败', error, [
        '检查服务器网络是否可以访问 api.open-meteo.com',
        '验证经纬度坐标是否有效'
      ]);
      return null;
    }
  }

  // 推送天气消息到Bark
  static async pushWeatherMessage(subscription) {
    const startTime = Date.now();
    try {
      const { target, message_template, location_name, latitude, longitude } = subscription;
      
      // 从环境变量动态获取设备key，而不是使用数据库中存储的值
      const device_key = getDeviceKeyByTarget(target);
      
      if (!device_key) {
        loggerHelper.logError(
          `Bark推送失败 - 未找到目标用户 ${target} 的设备Key`,
          new Error('Device key not found'),
          ['检查.env文件中是否配置了对应的BARK_KEY']
        );
        return false;
      }
      
      // 获取天气信息：优先使用订阅中的经纬度，否则使用默认值
      const lat = latitude || (target === '小菲' ? 30.5425 : 30.8575);
      const lon = longitude || (target === '小菲' ? 119.9774 : 120.1255);
      
      loggerHelper.logBusinessProcess(
        'WeatherPush',
        `获取${location_name || '默认地区'}的天气数据`,
        { target, latitude: lat, longitude: lon }
      );
      
      const weatherData = await this.getWeather(lat, lon);
      if (!weatherData) {
        loggerHelper.logError(
          `获取${location_name || '默认地区'}天气数据失败，跳过推送给${target}`,
          new Error('Weather data unavailable'),
          ['检查天气API网络连通性', '查看上方天气API错误日志']
        );
        return false;
      }
      
      // 生成消息：优先使用自定义模板，否则使用默认模板
      let message;
      if (message_template && message_template.trim()) {
        loggerHelper.logBusinessProcess(
          'WeatherPush',
          '使用自定义消息模板',
          { target, hasTemplate: true }
        );
        // 使用自定义模板，替换变量
        message = this.replaceTemplateVariables(message_template, weatherData, target, location_name);
      } else {
        loggerHelper.logBusinessProcess(
          'WeatherPush',
          '使用默认可爱模板',
          { target, hasTemplate: false }
        );
        // 使用默认的可爱模板
        message = this.generateWeatherMessage(weatherData, target, location_name);
      }
      
      // 提取标题（第一行）
      const title = message.split('\n')[0];
      const body = message.split('\n').slice(1).join('\n');
      
      // 推送到Bark
      const barkUrl = process.env.VITE_BARK_PUSH_URL || 'https://api.day.app/push';
      
      const payload = {
        title: title,
        body: body,
        level: 'active',
        sound: subscription.push_sound || 'bell',
        icon: 'https://picsum.photos/id/10/400/300',
        group: '每日天气提醒',
        url: process.env.VITE_BARK_JUMP_URL || 'http://cheerout.cn:40001',
        device_keys: [device_key]
      };

      loggerHelper.logBusinessProcess(
        'BarkPush',
        `向${target}推送天气消息`,
        { 
          target,
          title: title.substring(0, 50),
          barkUrl: barkUrl
        }
      );

      return new Promise((resolve, reject) => {
        const postData = JSON.stringify(payload);
        
        const options = {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Content-Length': Buffer.byteLength(postData)
          }
        };

        const req = https.request(barkUrl, options, async (res) => {
          let data = '';
          
          res.on('data', (chunk) => {
            data += chunk;
          });
          
          res.on('end', async () => {
            const duration = Date.now() - startTime;
            
            if (res.statusCode === 200) {
              loggerHelper.logPerformance(
                'BarkPush_Success',
                duration,
                { 
                  target,
                  statusCode: res.statusCode,
                  responseSize: data.length
                }
              );

              // 记录推送历史
              try {
                await PushHistory.create({
                  title: title,
                  body: body,
                  target: target,
                  device_key: device_key,
                  sound: 'bell',
                  status: 'success',
                  push_type: 'weather',
                });
              } catch (historyErr) {
                loggerHelper.logError('记录天气推送历史失败', historyErr);
              }

              resolve(true);
            } else {
              loggerHelper.logError(
                `Bark API返回错误状态码: ${res.statusCode}`,
                new Error(data),
                ['检查Bark服务是否正常', '验证device_key是否正确']
              );

              // 记录失败的推送历史
              try {
                await PushHistory.create({
                  title: title,
                  body: body,
                  target: target,
                  device_key: device_key,
                  sound: 'bell',
                  status: 'failed',
                  push_type: 'weather',
                });
              } catch (historyErr) {
                loggerHelper.logError('记录天气推送历史失败', historyErr);
              }

              resolve(false);
            }
          });
        });

        req.on('error', async (error) => {
          loggerHelper.logError('Bark请求失败', error);

          try {
            await PushHistory.create({
              title: title,
              body: body,
              target: target,
              device_key: device_key,
              sound: 'bell',
              status: 'failed',
              push_type: 'weather',
            });
          } catch (historyErr) {
            loggerHelper.logError('记录天气推送历史失败', historyErr);
          }

          resolve(false);
        });

        req.write(postData);
        req.end();
      });
    } catch (error) {
      loggerHelper.logError('推送天气消息异常', error);
      return false;
    }
  }

  // 执行定时推送任务
  static async executeDailyPush() {
    const startTime = Date.now();
    try {
      loggerHelper.logScheduledTask(
        'DailyWeatherPush',
        {},
        'start'
      );
      
      // 获取所有启用的订阅
      const subscriptions = await WeatherPushSubscription.findEnabled();
      
      if (subscriptions.length === 0) {
        loggerHelper.logBusinessProcess(
          'DailyWeatherPush',
          '未找到启用的天气推送订阅',
          {},
          'info'
        );
        return { success: true, message: 'No subscriptions to push' };
      }

      loggerHelper.logBusinessProcess(
        'DailyWeatherPush',
        `发现${subscriptions.length}个启用的订阅`,
        { count: subscriptions.length }
      );
      
      const results = [];
      let successCount = 0;
      let failCount = 0;
      
      for (const subscription of subscriptions) {
        loggerHelper.logBusinessProcess(
          'DailyWeatherPush',
          `向${subscription.target}推送天气`,
          { 
            target: subscription.target,
            location: subscription.location_name 
          }
        );
        
        const success = await this.pushWeatherMessage(subscription);
        
        results.push({
          target: subscription.target,
          success: success
        });
        
        if (success) {
          successCount++;
          loggerHelper.logBusinessProcess(
            'DailyWeatherPush',
            `✓ 成功推送给${subscription.target}`,
            { target: subscription.target }
          );
        } else {
          failCount++;
          loggerHelper.logBusinessProcess(
            'DailyWeatherPush',
            `✗ 推送失败: ${subscription.target}`,
            { target: subscription.target },
            'warn'
          );
        }
      }

      loggerHelper.logScheduledTask(
        'DailyWeatherPush',
        {
          success: true,
          totalSubscriptions: subscriptions.length,
          successCount,
          failCount,
          results,
          duration: Date.now() - startTime
        },
        'end'
      );
      
      return {
        success: true,
        message: 'Daily weather push completed',
        results: results
      };
    } catch (error) {
      loggerHelper.logError('每日天气推送任务执行失败', error, [
        '检查数据库连接是否正常',
        '确认WeatherPushSubscription模型是否正确加载',
        '验证Bark API配置'
      ]);
      return {
        success: false,
        message: 'Daily weather push failed',
        error: error.message
      };
    }
  }

  // 手动触发天气推送（用于测试）
  static async triggerWeatherPush(target) {
    try {
      let subscriptions;
      
      if (target) {
        subscriptions = await WeatherPushSubscription.findByTarget(target);
      } else {
        subscriptions = await WeatherPushSubscription.findEnabled();
      }
      
      if (subscriptions.length === 0) {
        return { success: false, message: 'No subscriptions found' };
      }

      const results = [];
      for (const subscription of subscriptions) {
        const success = await this.pushWeatherMessage(subscription);
        results.push({ target: subscription.target, success });
      }

      return {
        success: true,
        message: 'Weather push triggered',
        results: results
      };
    } catch (error) {
      loggerHelper.logError('手动触发天气推送失败', error);
      return {
        success: false,
        message: 'Failed to trigger weather push',
        error: error.message
      };
    }
  }
}

module.exports = WeatherPushService;
