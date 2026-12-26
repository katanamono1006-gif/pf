const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

function nowTime() {
  return new Date().toLocaleTimeString('ko-KR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getLocalIps() {
  const result = [];
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        result.push({ name, address: net.address });
      }
    }
  }
  return result;
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(data));
}

function readBody(req, maxBytes = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;
    let settled = false;
    req.on('data', (chunk) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += buf.length;
      if (totalBytes > maxBytes) {
        settled = true;
        reject(new Error('요청이 너무 큽니다.'));
        req.destroy();
        return;
      }
      chunks.push(buf);
    });
    req.on('end', () => {
      if (settled) return;
      settled = true;
      if (!totalBytes) return resolve({});
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('잘못된 요청 형식입니다.'));
      }
    });
    req.on('error', (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    });
  });
}

function safeEqual(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function isAuthorized(req, urlObj, config) {
  if (!config || !config.pin) return true;
  const expected = String(config.pin);
  const headerPin = req.headers['x-pin'];
  const queryPin = urlObj.searchParams.get('pin');
  return (headerPin != null && safeEqual(headerPin, expected)) ||
         (queryPin != null && safeEqual(queryPin, expected));
}

/**
 * Remove uploaded files older than maxAgeDays (default: 7 days) so data/uploads doesn't grow forever.
 */
function cleanupOldUploads(uploadsDir, maxAgeDays = 7) {
  try {
    if (!fs.existsSync(uploadsDir)) return 0;
    const cutoff = Date.now() - maxAgeDays * 24 * 60 * 60 * 1000;
    let removed = 0;
    for (const entry of fs.readdirSync(uploadsDir)) {
      const fullPath = path.join(uploadsDir, entry);
      try {
        const stat = fs.statSync(fullPath);
        if (stat.isFile() && stat.mtimeMs < cutoff) {
          fs.unlinkSync(fullPath);
          removed += 1;
        }
      } catch {
        // ignore individual file errors
      }
    }
    return removed;
  } catch {
    return 0;
  }
}

module.exports = {
  nowTime,
  getLocalIps,
  sendJson,
  readBody,
  isAuthorized,
  cleanupOldUploads,
};
