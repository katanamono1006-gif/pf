const fs = require('fs');
const { execFile } = require('child_process');
const { nowTime } = require('./utils');

function formatStepLabel(rawType, toolName, detail) {
  const map = {
    thinking: '생각 중',
    agent_thought: '생각 중',
    tool_call: '도구 실행',
    tool_result: '도구 결과',
    read_file: '파일 읽기',
    view_file: '파일 보기',
    edit_file: '파일 수정',
    replace_file_content: '파일 수정',
    multi_replace_file_content: '파일 수정',
    write_file: '파일 작성',
    write_to_file: '파일 작성',
    run_command: '명령 실행',
    execute_bash: '명령 실행',
    command_status: '명령 상태',
    search_web: '웹 검색',
    google_search: '웹 검색',
    grep_search: '코드 검색',
    find_by_name: '파일 찾기',
    list_dir: '폴더 목록',
    read_url_content: '웹 페이지 읽기',
    system_message: '시스템 알림',
  };
  const lowerTool = String(toolName || '').toLowerCase();
  const lowerType = String(rawType || '').toLowerCase();
  if (lowerType === 'error_message') {
    if (/retry|retrying|429|503|overload|rate.?limit|quota|temporar|backoff|재시도/i.test(detail || '')) {
      return '모델 재시도';
    }
    return '오류 알림';
  }
  if (toolName) return map[lowerTool] || toolName;
  return map[lowerType] || rawType || '진행 중';
}

function pickStringDeep(val, depth = 0) {
  if (depth > 3 || val == null) return '';
  if (typeof val === 'string') return val.trim();
  if (Array.isArray(val)) {
    const joined = val.map((item) => pickStringDeep(item, depth + 1)).filter(Boolean).join(' ');
    return joined.trim();
  }
  if (typeof val === 'object') {
    const priorityKeys = [
      'message', 'error_message', 'user_message', 'detail', 'details',
      'text_delta', 'text', 'content', 'output', 'stderr',
      'description', 'summary', 'reason', 'status_message', 'error', 'body', 'payload',
    ];
    for (const k of priorityKeys) {
      if (val[k] != null) {
        const found = pickStringDeep(val[k], depth + 1);
        if (found) return found;
      }
    }
  }
  return '';
}

function collectStepParts(su) {
  const parts = [];
  const seen = new Set();
  const add = (val) => {
    const s = pickStringDeep(val, 0).replace(/\s+/g, ' ').trim();
    if (!s) return;
    const key = s.toLowerCase();
    if (seen.has(key)) return;
    // Skip redundant substrings that are already contained in a previous longer part
    if (parts.some((p) => p.toLowerCase().includes(key))) return;
    seen.add(key);
    parts.push(s);
  };
  if (su && typeof su === 'object') {
    for (const k of ['title', 'label', 'sub_type', 'kind', 'action', 'status_message', 'message', 'error_message', 'user_message', 'summary', 'description', 'explanation', 'detail', 'details', 'reason', 'hint', 'text', 'text_delta', 'content', 'stderr', 'output', 'error']) {
      if (su[k] != null) add(su[k]);
    }
    if (su.metadata && typeof su.metadata === 'object') add(su.metadata);
    if (su.payload && typeof su.payload === 'object') add(su.payload);
  }
  return parts;
}

function rawStepPayload(su) {
  try {
    const clone = Object.assign({}, su);
    for (const k of [
      'step_type', 'step_index', 'step_id', 'state',
      'conversation_id', 'duration_seconds', 'timestamp',
      'created_at', 'updated_at', 'usage',
    ]) {
      delete clone[k];
    }
    const raw = JSON.stringify(clone, null, 2);
    if (raw && raw !== '{}') return raw.slice(0, 1400);
  } catch {}
  return '';
}

function extractErrorText(su) {
  const parts = collectStepParts(su);
  if (parts.length) {
    return parts.join(' · ').slice(0, 600);
  }
  // Fallback: serialize remaining fields so CLI error details are never silently dropped
  const raw = rawStepPayload(su);
  return raw ? raw.replace(/\s+/g, ' ').slice(0, 600) : '';
}

function extractStepDetail(su) {
  if (su.step_type === 'error_message' || su.step_type === 'system_message' || su.state === 'ERROR') {
    return extractErrorText(su);
  }
  const candidates = [
    su.summary,
    su.description,
    su.title,
    su.path,
    su.file_path,
    su.file,
    su.command,
    su.command_line,
    su.cmd,
    su.query,
    su.url,
    su.explanation,
    su.hint,
    su.status_message,
    su.label,
    su.action,
  ];
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim()) {
      return c.trim().replace(/\s+/g, ' ').slice(0, 240);
    }
  }
  const input = su.tool_input || su.tool_args || su.input || su.args || su.arguments || su.params || su.parameters;
  if (typeof input === 'string' && input.trim()) {
    return input.trim().replace(/\s+/g, ' ').slice(0, 240);
  }
  if (input && typeof input === 'object') {
    const val =
      input.CommandLine ||
      input.command_line ||
      input.command ||
      input.cmd ||
      input.AbsolutePath ||
      input.TargetFile ||
      input.Path ||
      input.path ||
      input.file_path ||
      input.file ||
      input.toolSummary ||
      input.explanation ||
      input.description ||
      input.query ||
      input.Query ||
      input.url ||
      input.Url ||
      input.Target ||
      input.pattern;
    if (typeof val === 'string' && val.trim()) {
      return val.trim().replace(/\s+/g, ' ').slice(0, 240);
    }
    try {
      const compact = JSON.stringify(input);
      if (compact && compact !== '{}') return compact.slice(0, 240);
    } catch {}
  }
  if (su.step_type === 'thinking' || su.step_type === 'agent_thought') {
    const th = pickStringDeep(su.thought || su.thinking || su.text_delta || su.text || su.content);
    if (th) return th.replace(/\s+/g, ' ').slice(0, 240);
  }
  return '';
}

function extractStepFullDetail(su) {
  if (su.step_type === 'thinking' || su.step_type === 'agent_thought') {
    const th = su.thought || su.thinking || su.text_delta || su.text || su.content || '';
    if (typeof th === 'string' && th.trim()) return th.trim().slice(0, 2000);
    return pickStringDeep(th).slice(0, 2000);
  }
  const input = su.tool_input || su.tool_args || su.input || su.args || su.arguments || su.params || su.parameters;
  if (input && typeof input === 'object') {
    try {
      const pretty = JSON.stringify(input, null, 2);
      if (pretty && pretty !== '{}') return pretty.slice(0, 1400);
    } catch {}
  }
  if (su.output && typeof su.output === 'string' && su.output.trim()) {
    return su.output.trim().slice(0, 1400);
  }
  if (su.step_type === 'error_message' || su.step_type === 'system_message' || su.state === 'ERROR') {
    const text = extractErrorText(su);
    const raw = rawStepPayload(su);
    if (text && raw && raw.length > text.length + 20) {
      return `${text}\n\n[원본 JSON]\n${raw}`.slice(0, 2000);
    }
    return (text || raw).slice(0, 1400);
  }
  return '';
}

function extractResetText(line, fallback = '') {
  if (fallback && String(fallback).trim()) return String(fallback).trim();
  const s = String(line || '');
  const iso = s.match(/\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?/);
  if (iso) return iso[0];
  const resets = s.match(/(?:resets?\s+(?:in|at)|리셋(?:까지| 예정| 시간)?)\s*:?\s*([^\t|]+?)(?:\s{2,}|$)/i);
  if (resets && resets[1]) return resets[1].trim();
  const dur = s.match(/\b(?:\d+d\s*)?(?:\d+h\s*)?(?:\d+m\s*)?(?:\d+s)\b/);
  if (dur && /\d+[dh]/i.test(dur[0])) return dur[0].trim();
  return '';
}

function parseUsageOutput(stdout) {
  const rows = [];
  for (const line of String(stdout || '').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const tabParts = trimmed.split('\t').map((p) => p.trim()).filter(Boolean);
    const parts = tabParts.length >= 3
      ? tabParts
      : trimmed.split(/\s{2,}/).map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 3) {
      const pctMatch = parts[2].match(/(\d+(?:\.\d+)?)\s*%/);
      rows.push({
        group: parts[0],
        limit: parts[1],
        remainingText: parts[2],
        remainingPct: pctMatch ? Number(pctMatch[1]) : null,
        resetAt: extractResetText(trimmed, parts[3] || ''),
      });
    } else {
      const pctMatch = trimmed.match(/(\d+(?:\.\d+)?)\s*%/);
      rows.push({
        group: trimmed,
        limit: '',
        remainingText: pctMatch ? `${pctMatch[1]}%` : '',
        remainingPct: pctMatch ? Number(pctMatch[1]) : null,
        resetAt: extractResetText(trimmed, ''),
      });
    }
  }
  return rows;
}

function runCliSubcommand(account, subArgs, timeout = 20000) {
  return new Promise((resolve) => {
    if (account.mode !== 'cli') {
      resolve({ ok: false, output: '체험 모드에서는 CLI 명령을 실행할 수 없습니다.' });
      return;
    }
    const args = Array.isArray(account.baseArgs) ? [...account.baseArgs] : [];
    args.push(...subArgs);
    execFile(
      account.command || 'agy',
      args,
      { windowsHide: true, timeout, maxBuffer: 2 * 1024 * 1024 },
      (err, stdout, stderr) => {
        const out = String(stdout || '').trim();
        const errOut = String(stderr || '').trim();
        if (err && !out) {
          resolve({ ok: false, output: errOut || err.message || '실행 실패' });
        } else {
          resolve({ ok: true, output: out || errOut || '(출력 없음)' });
        }
      }
    );
  });
}

function parseCliConversations(text) {
  const lines = String(text || '').split(/\r?\n/);
  const list = [];
  for (const line of lines) {
    const m = line.match(/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\s+(\S+\s+\S+)\s+(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2})\s+(\S+)\s+(.*)$/i);
    if (m) {
      list.push({
        id: m[1],
        size: m[2].trim(),
        modified: m[3].trim(),
        status: m[4].trim(),
        title: (m[5] || '').trim() || '(제목 없음)',
      });
    }
  }
  return list;
}

function fetchAccountUsage(account) {
  return new Promise((resolve) => {
    if (account.mode !== 'cli') {
      return resolve({
        ok: true,
        demo: true,
        updatedAt: nowTime(),
        note: '체험 모드 예시 데이터',
        rows: [
          {
            group: 'Gemini Models',
            limit: 'Weekly Limit Remaining',
            remainingText: '92%',
            remainingPct: 92,
            resetAt: '',
          },
        ],
      });
    }
    const args = Array.isArray(account.baseArgs) ? [...account.baseArgs] : [];
    args.push('usage');
    execFile(
      account.command || 'agy',
      args,
      { windowsHide: true, timeout: 12000 },
      (err, stdout, stderr) => {
        if (err && !stdout) {
          return resolve({
            ok: false,
            updatedAt: nowTime(),
            error: (stderr || err.message || '사용량 조회 실패').trim(),
            rows: [],
          });
        }
        resolve({
          ok: true,
          updatedAt: nowTime(),
          rows: parseUsageOutput(stdout),
          note: '※ agy usage는 플랜 이름(Pro/Free)은 별도로 내려주지 않습니다.',
        });
      }
    );
  });
}

function runGitDiff(cwd) {
  return new Promise((resolve) => {
    if (!cwd || !fs.existsSync(cwd)) {
      return resolve({ ok: false, error: '작업 폴더를 찾을 수 없습니다.', status: '', diff: '' });
    }
    execFile('git', ['status', '--short'], { cwd, windowsHide: true, timeout: 8000 }, (err, statusOut, statusErr) => {
      if (err) {
        return resolve({
          ok: false,
          error: (statusErr || err.message || 'Git 저장소가 아닙니다.').trim(),
          status: '',
          diff: '',
        });
      }
      execFile(
        'git',
        ['diff', '--no-color'],
        { cwd, windowsHide: true, timeout: 10000, maxBuffer: 2 * 1024 * 1024 },
        (diffErr, diffOut) => {
          resolve({
            ok: true,
            status: (statusOut || '').trim(),
            diff: diffErr ? '' : (diffOut || '').trim(),
          });
        }
      );
    });
  });
}

/**
 * Warm up the shared local agy CLI server so subsequent --print turns skip cold start.
 */
function warmUpCliServer(account) {
  if (!account || account.mode !== 'cli') return Promise.resolve({ ok: false, skipped: true });
  return runCliSubcommand(account, ['server', 'start'], 15000);
}


function extractEmailFromText(text) {
  const m = String(text || '').match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
  return m ? m[0] : '';
}

function findEmailInObject(obj, depth = 0) {
  if (!obj || typeof obj !== 'object' || depth > 4) return '';
  for (const [k, v] of Object.entries(obj)) {
    if (typeof v === 'string' && /email|user|account/i.test(k)) {
      const e = extractEmailFromText(v);
      if (e) return e;
    } else if (v && typeof v === 'object') {
      const nested = findEmailInObject(v, depth + 1);
      if (nested) return nested;
    }
  }
  return '';
}

/**
 * Try lightweight CLI subcommands to auto-detect the logged-in account email.
 * Stops at the first command that outputs a valid email address.
 */
async function detectAccountEmail(account) {
  if (!account || account.mode !== 'cli') return '';
  const candidates = [
    ['server', 'status'],
    ['remote-control', 'status'],
    ['usage'],
  ];
  for (const subArgs of candidates) {
    try {
      const r = await runCliSubcommand(account, subArgs, 6000);
      const email = extractEmailFromText(r && r.output);
      if (email) return email;
    } catch {
      // try next subcommand
    }
  }
  return '';
}

module.exports = {
  formatStepLabel,
  extractErrorText,
  extractStepDetail,
  extractStepFullDetail,
  parseUsageOutput,
  runCliSubcommand,
  parseCliConversations,
  fetchAccountUsage,
  runGitDiff,
  warmUpCliServer,
  extractEmailFromText,
  findEmailInObject,
  detectAccountEmail,
};
