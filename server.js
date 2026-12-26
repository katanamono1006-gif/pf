const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn, execFile } = require('child_process');
const {
  nowTime,
  getLocalIps,
  sendJson,
  readBody,
  isAuthorized,
  cleanupOldUploads,
} = require('./lib/utils');
const {
  formatStepLabel,
  extractStepDetail,
  extractStepFullDetail,
  runCliSubcommand,
  parseCliConversations,
  fetchAccountUsage,
  runGitDiff,
  warmUpCliServer,
  findEmailInObject,
  detectAccountEmail,
} = require('./lib/cli');
const { createStreamManager } = require('./lib/stream-session');
const streamManager = createStreamManager();

const CONFIG_PATH = path.join(__dirname, 'config.json');
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const SESSIONS_PATH = path.join(DATA_DIR, 'sessions.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function loadConfig() {
  return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
}

function writeFileAtomic(filePath, content) {
  const tmpPath = `${filePath}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, content, 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function saveConfig(cfg) {
  writeFileAtomic(CONFIG_PATH, JSON.stringify(cfg, null, 2));
}

function makeThread(title = '새 대화') {
  return {
    id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title,
    conversationId: '',
    updatedAt: nowTime(),
    messages: [
      {
        id: 'welcome',
        role: 'system',
        text: '이 방의 대화를 시작해 보세요. 아래 빠른 버튼을 눌러도 됩니다.',
        time: nowTime(),
      },
    ],
  };
}

function loadSavedSessions() {
  try {
    if (fs.existsSync(SESSIONS_PATH)) {
      return JSON.parse(fs.readFileSync(SESSIONS_PATH, 'utf8'));
    }
  } catch {
    // ignore corrupt cache
  }
  return {};
}

const savedData = loadSavedSessions();
const sessions = new Map();
const sseClients = new Set();
let cachedModels = null;

function saveSessionsSoon() {
  const obj = {};
  for (const [id, s] of sessions.entries()) {
    obj[id] = {
      model: s.model || '',
      effort: s.effort || '',
      cliMode: s.cliMode || '',
      sandbox: Boolean(s.sandbox),
      agent: s.agent || '',
      unread: s.unread || 0,
      lastStatus: s.lastStatus || 'idle',
      detectedEmail: s.detectedEmail || '',
      queue: Array.isArray(s.queue) ? s.queue.slice(0, 20) : [],
      activeThreadId: s.activeThreadId,
      threads: s.threads.slice(0, 30).map((t) => ({
        id: t.id,
        title: t.title,
        conversationId: t.conversationId || '',
        pinned: Boolean(t.pinned),
        updatedAt: t.updatedAt || '',
        lastTotalTokens: Number(t.lastTotalTokens) || 0,
        messages: (t.messages || []).slice(-100),
      })),
    };
  }
  try {
    writeFileAtomic(SESSIONS_PATH, JSON.stringify(obj, null, 2));
  } catch {
    // ignore write failure
  }
}

let saveSessionsTimer = null;
function saveSessionsDebounced(delayMs = 800) {
  if (saveSessionsTimer) return;
  saveSessionsTimer = setTimeout(() => {
    saveSessionsTimer = null;
    saveSessionsSoon();
  }, delayMs);
}

function getSession(account) {
  const id = typeof account === 'string' ? account : account.id;
  if (!sessions.has(id)) {
    const saved = savedData[id] || {};
    let threads = [];

    if (Array.isArray(saved.threads) && saved.threads.length) {
      threads = saved.threads;
    } else if (Array.isArray(saved.messages) && saved.messages.length) {
      // migrate v0.2 single-thread cache
      const firstUser = saved.messages.find((m) => m.role === 'user');
      threads = [
        {
          id: `t-migrated`,
          title: firstUser ? String(firstUser.text).slice(0, 28) : '이전 대화',
          conversationId: saved.conversationId || '',
          updatedAt: nowTime(),
          messages: saved.messages,
        },
      ];
    } else {
      threads = [makeThread()];
    }

    const activeThreadId =
      saved.activeThreadId && threads.some((t) => t.id === saved.activeThreadId)
        ? saved.activeThreadId
        : threads[0].id;

    sessions.set(id, {
      model: saved.model || (account && account.defaultModel) || '',
      effort: saved.effort || (account && account.defaultEffort) || '',
      cliMode: saved.cliMode || '',
      sandbox: Boolean(saved.sandbox),
      agent: saved.agent || '',
      unread: saved.unread || 0,
      lastStatus: saved.lastStatus || 'idle',
      statusText: '대기',
      busy: false,
      process: null,
      demoTimer: null,
      queue: Array.isArray(saved.queue) ? saved.queue : [],
      usage: null,
      detectedEmail: saved.detectedEmail || '',
      activeThreadId,
      threads,
    });
  }
  return sessions.get(id);
}

function getActiveThread(session) {
  let t = session.threads.find((item) => item.id === session.activeThreadId);
  if (!t) {
    t = session.threads[0] || makeThread();
    if (!session.threads.length) session.threads.push(t);
    session.activeThreadId = t.id;
  }
  return t;
}

function broadcast(event, payload) {
  const msg = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(msg);
    } catch {
      sseClients.delete(res);
    }
  }
}

function detectPlanLabel(account, modelsList) {
  if (account.planLabel) return account.planLabel;
  if (account.mode !== 'cli') return '';
  if (!Array.isArray(modelsList) || modelsList.length <= 1) return '';
  const hasNeon = modelsList.some(
    (m) =>
      /neon/i.test(String(m.id || '')) || /neon/i.test(String(m.label || ''))
  );
  return hasNeon ? 'Pro' : 'Free';
}

const SERVER_VERSION = 'v5';
const SERVER_STARTED_AT = Date.now();

function buildStateSummary(config) {
  const projects = Array.isArray(config.projects) ? config.projects : [];
  return {
    serverVersion: SERVER_VERSION,
    pinRequired: Boolean(config.pin),
    projects,
    accounts: config.accounts.map((acc) => {
      const s = getSession(acc);
      const t = getActiveThread(s);
      const lastMsg = [...t.messages].reverse().find((m) => m.role !== 'system');
      const autoPlan = detectPlanLabel(acc, s.models || cachedModels);
      return {
        id: acc.id,
        name: acc.name,
        email: acc.email || s.detectedEmail || '',
        emailAuto: !acc.email && Boolean(s.detectedEmail),
        planLabel: autoPlan,
        rawPlanLabel: acc.planLabel || '',
        description: acc.description || '',
        color: acc.color || '#4f8cff',
        mode: acc.mode || 'demo',
        command: acc.command || 'agy',
        baseArgs: Array.isArray(acc.baseArgs) ? acc.baseArgs : [],
        cwd: acc.cwd || '',
        skipPermissions: acc.skipPermissions !== false,
        streamMode: Boolean(acc.streamMode),
        usage: s.usage || null,
        busy: s.busy,
        startedAt: s.busy && s.startedAt ? s.startedAt : 0,
        lastStatus: s.busy ? 'running' : s.lastStatus,
        statusText: s.statusText,
        unread: s.unread,
        model: s.model,
        effort: s.effort,
        cliMode: s.cliMode || '',
        sandbox: Boolean(s.sandbox),
        agent: s.agent || '',
        activeThreadId: t.id,
        activeThreadTitle: t.title,
        threadCount: s.threads.length,
        queueCount: Array.isArray(s.queue) ? s.queue.length : 0,
        conversationId: t.conversationId ? t.conversationId.slice(0, 8) : '',
        preview: lastMsg ? String(lastMsg.text).slice(0, 60) : '대화 없음',
        lastTime: lastMsg ? lastMsg.time : '',
      };
    }),
  };
}

function emitState() {
  broadcast('state', buildStateSummary(loadConfig()));
}

function emitMessages(accountId) {
  const s = getSession(accountId);
  const t = getActiveThread(s);
  broadcast('messages', {
    accountId,
    threadId: t.id,
    threadTitle: t.title,
    busy: s.busy,
    statusText: s.statusText,
    lastStatus: s.busy ? 'running' : s.lastStatus,
    startedAt: s.busy && s.startedAt ? s.startedAt : 0,
    queue: Array.isArray(s.queue) ? s.queue.map((q) => ({ id: q.id, text: q.text, time: q.time })) : [],
    conversationId: t.conversationId ? t.conversationId.slice(0, 8) : '',
    messages: t.messages,
  });
}

function fetchModelsForAccount(account) {
  return new Promise((resolve) => {
    if (!account || account.mode !== 'cli') {
      return resolve([
        { id: '', label: '기본 모델 (자동)' },
        { id: 'gemini-helium-medium', label: 'Gemini Helium (Medium)' },
        { id: 'gemini-helium-high', label: 'Gemini Helium (High)' },
      ]);
    }
    const s = getSession(account);
    if (s.models && s.models.length > 1) return resolve(s.models);

    const useStreamMode = Boolean(account.streamMode) && !forcePrintFallback;
  const args = Array.isArray(account.baseArgs) ? [...account.baseArgs] : [];
    args.push('models');
    execFile(
      account.command || 'agy',
      args,
      { windowsHide: true, timeout: 15000 },
      (err, stdout) => {
        if (err || !stdout) {
          return resolve([
            { id: '', label: '기본 모델 (자동)' },
            { id: 'gemini-helium-medium', label: 'Gemini Helium (Medium)' },
            { id: 'gemini-helium-high', label: 'Gemini Helium (High)' },
          ]);
        }
        const list = [{ id: '', label: '기본 모델 (자동)' }];
        for (const line of stdout.split(/\r?\n/)) {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith('Fetching')) continue;
          const parts = trimmed.split('\t');
          if (parts.length >= 2) {
            list.push({ id: parts[0].trim(), label: parts[1].trim() });
          }
        }
        s.models = list;
        if (!cachedModels) cachedModels = list;
        resolve(list);
      }
    );
  });
}

function refreshUsageAfterReply(account) {
  const s = getSession(account);
  fetchAccountUsage(account)
    .then((u) => {
      s.usage = u;
      emitState();
    })
    .catch(() => {});
}

async function handleSlashCommand(account, session, thread, text) {
  const parts = text.trim().split(/\s+/);
  const cmd = parts[0].toLowerCase();
  const arg = parts.slice(1).join(' ').trim();

  function pushLocal(reply) {
    thread.messages.push({
      id: `${Date.now()}-local`,
      role: 'assistant',
      text: reply,
      meta: '0 토큰 · 로컬 명령',
      time: nowTime(),
    });
    thread.updatedAt = nowTime();
    saveSessionsSoon();
    emitState();
    emitMessages(account.id);
  }

  if (cmd === '/help') {
    pushLocal([
      '**0 토큰 로컬 명령어**',
      '- `/status` — 현재 방 설정 요약 (모델/강도/모드/샌드박스/대기열)',
      '- `/usage` — 현재 방 남은 사용량 조회',
      '- `/models` — 사용 가능한 모델 목록 보기',
      '- `/model 이름` — 모델 변경 (예: `/model gemini-helium-high`)',
      '- `/effort 강도` — 생각 강도 변경 (`none` / `low` / `medium` / `high` / `xhigh` / `max`)',
      '- `/mode 모드` — 실행 모드 변경 (`auto` / `accept-edits` / `plan` / `기본`)',
      '- `/sandbox on|off` — 샌드박스 모드 전환',
      '- `/agents` · `/agent 이름` — 에이전트 목록/선택',
      '- `/mcp` — MCP 서버 목록',
      '- `/plugins` — 설치된 플러그인 목록',
      '- `/history` — CLI에 저장된 대화 목록 조회',
      '- `/resume 대화ID` — 기존 CLI 대화 이어하기',
      '- `/compact` — 현재 대화 파일 용량 줄이기',
      '- `/diff` — 현재 프로젝트 Git 변경 요약 보기',
      '- `/changelog` — CLI 릴리스 노트 보기',
      '- `/new` — 새 대화 시작',
      '- `/help` — 이 도움말 보기',
    ].join('\n'));
    return true;
  }

  if (cmd === '/status') {
    const qLen = Array.isArray(session.queue) ? session.queue.length : 0;
    pushLocal([
      `**${account.name} 상태**`,
      `- 모델: \`${session.model || '기본 (자동)'}\``,
      `- 강도: \`${session.effort || '기본'}\``,
      `- 실행 모드: \`${session.cliMode || '기본'}\``,
      `- 샌드박스: \`${session.sandbox ? 'ON' : 'OFF'}\``,
      `- 에이전트: \`${session.agent || '기본'}\``,
      `- 자동 승인: \`${account.skipPermissions !== false ? 'ON' : 'OFF'}\``,
      `- 대화 ID: \`${thread.conversationId || '없음'}\``,
      `- 대기열: \`${qLen}개\``,
    ].join('\n'));
    return true;
  }

  if (cmd === '/mode') {
    const allowed = ['', 'auto', 'accept-edits', 'plan'];
    const val = arg === '기본' || arg === 'default' ? '' : arg.toLowerCase();
    if (!arg) {
      pushLocal(`현재 실행 모드: \`${session.cliMode || '기본'}\`\n사용 가능: \`auto\`, \`accept-edits\`, \`plan\`, \`기본\``);
    } else if (!allowed.includes(val)) {
      pushLocal('사용 가능한 모드: `auto`, `accept-edits`, `plan`, `기본`');
    } else {
      session.cliMode = val;
      saveSessionsSoon();
      emitState();
      pushLocal(`실행 모드가 **\`${val || '기본'}\`**(으)로 변경되었습니다.`);
    }
    return true;
  }

  if (cmd === '/sandbox') {
    const v = arg.toLowerCase();
    if (!arg) {
      pushLocal(`샌드박스 모드: \`${session.sandbox ? 'ON' : 'OFF'}\`\n바꾸려면 \`/sandbox on\` 또는 \`/sandbox off\``);
    } else if (v === 'on' || v === 'true' || v === '1') {
      session.sandbox = true;
      saveSessionsSoon();
      emitState();
      pushLocal('샌드박스 모드가 **ON**으로 설정되었습니다. (`--sandbox`)');
    } else if (v === 'off' || v === 'false' || v === '0') {
      session.sandbox = false;
      saveSessionsSoon();
      emitState();
      pushLocal('샌드박스 모드가 **OFF**로 설정되었습니다.');
    } else {
      pushLocal('사용법: `/sandbox on` 또는 `/sandbox off`');
    }
    return true;
  }

  if (cmd === '/agent') {
    if (!arg) {
      pushLocal(`현재 에이전트: \`${session.agent || '기본'}\`\n해제하려면 \`/agent 기본\``);
    } else {
      session.agent = arg === '기본' || arg === 'default' ? '' : arg;
      saveSessionsSoon();
      emitState();
      pushLocal(`에이전트가 **\`${session.agent || '기본'}\`**(으)로 변경되었습니다.`);
    }
    return true;
  }

  if (cmd === '/agents') {
    const r = await runCliSubcommand(account, ['agents']);
    pushLocal(r.ok ? `**에이전트 목록**\n\`\`\`\n${r.output}\n\`\`\`` : `조회 실패: ${r.output}`);
    return true;
  }

  if (cmd === '/mcp') {
    const r = await runCliSubcommand(account, ['mcp', 'list']);
    pushLocal(r.ok ? `**MCP 서버 목록**\n\`\`\`\n${r.output}\n\`\`\`` : `조회 실패: ${r.output}`);
    return true;
  }

  if (cmd === '/plugins' || cmd === '/plugin') {
    const r = await runCliSubcommand(account, ['plugin', 'list']);
    pushLocal(r.ok ? `**플러그인 목록**\n\`\`\`\n${r.output}\n\`\`\`` : `조회 실패: ${r.output}`);
    return true;
  }

  if (cmd === '/history' || cmd === '/conversations') {
    const r = await runCliSubcommand(account, ['conversations', 'list']);
    pushLocal(r.ok ? `**CLI 저장 대화 목록**\n\`\`\`\n${r.output}\n\`\`\`\n이어하려면 \`/resume 대화ID\` 또는 목록 버튼을 사용하세요.` : `조회 실패: ${r.output}`);
    return true;
  }

  if (cmd === '/resume') {
    if (!arg) {
      pushLocal('사용법: `/resume 대화ID` (목록은 `/history`)');
    } else {
      thread.conversationId = arg.trim();
      saveSessionsSoon();
      emitState();
      pushLocal(`대화 ID **\`${thread.conversationId}\`**(으)로 연결되었습니다. 이제 이어서 말할 수 있어요.`);
    }
    return true;
  }

  if (cmd === '/changelog') {
    const r = await runCliSubcommand(account, ['changelog']);
    const clipped = r.output.length > 2600 ? r.output.slice(0, 2600) + '\n...(생략)' : r.output;
    pushLocal(r.ok ? `**CLI 변경 사항**\n\`\`\`\n${clipped}\n\`\`\`` : `조회 실패: ${r.output}`);
    return true;
  }

  if (cmd === '/compact') {
    if (account.mode !== 'cli') {
      pushLocal('체험 모드에서는 압축할 대화 파일이 없습니다.');
      return true;
    }
    const targetId = arg || thread.conversationId;
    if (!targetId) {
      pushLocal('아직 저장된 대화 ID가 없습니다. 메시지를 한 번 주고받은 뒤 실행해 주세요.');
      return true;
    }
    const args = Array.isArray(account.baseArgs) ? [...account.baseArgs] : [];
    args.push('conversations', 'compact', '-y', targetId);
    const out = await new Promise((resolve) => {
      execFile(
        account.command || 'agy',
        args,
        { windowsHide: true, timeout: 20000 },
        (err, stdout, stderr) => {
          const textOut = String(stdout || '').trim();
          const textErr = String(stderr || '').trim();
          if (err && !textOut) {
            resolve({ ok: false, msg: textErr || err.message || '압축 실패' });
          } else {
            resolve({ ok: true, msg: textOut || textErr || '압축 완료' });
          }
        }
      );
    });
    if (out.ok) {
      pushLocal(`**대화 파일 압축 완료** (\`${targetId.slice(0, 8)}\`)\n\`\`\`\n${out.msg}\n\`\`\``);
    } else {
      pushLocal(`압축 실패: ${out.msg}`);
    }
    return true;
  }

  if (cmd === '/usage') {
    const usage = await fetchAccountUsage(account);
    session.usage = usage;
    if (!usage.ok) {
      pushLocal(`사용량 조회 실패: ${usage.error || '알 수 없음'}`);
    } else if (!usage.rows || !usage.rows.length) {
      pushLocal('표시할 사용량 정보가 없습니다.');
    } else {
      const lines = usage.rows.map((r) => `- **${r.group}** · ${r.limit}: **${r.remainingText}**`);
      pushLocal([`**${account.name} 사용량**`, ...lines].join('\n'));
    }
    return true;
  }

  if (cmd === '/models') {
    const list = await fetchModelsForAccount(account);
    const lines = list
      .filter((m) => m.id)
      .map((m) => `- \`${m.id}\` — ${m.label}`);
    pushLocal([`**${account.name} 사용 가능 모델**`, ...lines].join('\n'));
    return true;
  }

  if (cmd === '/model') {
    if (!arg) {
      pushLocal(`현재 모델: \`${session.model || '기본 (자동)'}\`\n바꾸려면 \`/model 모델명\`을 입력하세요.`);
    } else {
      session.model = arg === 'default' || arg === '기본' ? '' : arg;
      saveSessionsSoon();
      emitState();
      pushLocal(`모델이 **\`${session.model || '기본 (자동)'}\`**(으)로 변경되었습니다.`);
    }
    return true;
  }

  if (cmd === '/effort') {
    const allowed = ['none', 'low', 'medium', 'high', 'xhigh', 'max', ''];
    const val = arg === '기본' || arg === 'default' ? '' : arg.toLowerCase();
    if (!allowed.includes(val)) {
      pushLocal('사용 가능한 값: `none`, `low`, `medium`, `high`, `xhigh`, `max`, `기본`');
    } else {
      session.effort = val;
      saveSessionsSoon();
      emitState();
      pushLocal(`생각 강도가 **\`${val || '기본'}\`**(으)로 변경되었습니다.`);
    }
    return true;
  }

  if (cmd === '/diff') {
    const d = await runGitDiff(account.cwd);
    if (!d.ok) {
      pushLocal(`Git 확인 실패: ${d.error}`);
    } else if (!d.status) {
      pushLocal('바뀐 파일이 없습니다.');
    } else {
      pushLocal(`**바뀐 파일 목록**\n\`\`\`\n${d.status}\n\`\`\``);
    }
    return true;
  }

  if (cmd === '/new') {
    const nt = makeThread('새 대화');
    session.threads.unshift(nt);
    session.activeThreadId = nt.id;
    session.lastStatus = 'idle';
    session.statusText = '대기';
    saveSessionsSoon();
    emitState();
    emitMessages(account.id);
    return true;
  }

  return false;
}

function processNextQueue(account, session) {
  if (session.busy || !Array.isArray(session.queue) || !session.queue.length) return;
  const next = session.queue.shift();
  const thread = session.threads.find((item) => item.id === next.threadId) || getActiveThread(session);
  const queuedMsg = thread.messages.find((m) => m.id === next.msgId);
  if (queuedMsg) {
    delete queuedMsg.queued;
    queuedMsg.meta = '';
  }
  saveSessionsSoon();
  emitState();
  emitMessages(account.id);
  if (account.mode === 'cli') {
    runCliReply(account, session, thread, next.text);
  } else {
    runDemoReply(account, session, thread, next.text);
  }
}

function runDemoReply(account, session, thread, text) {
  session.busy = true;
  session.startedAt = Date.now();
  session.lastStatus = 'running';
  session.statusText = '체험 답변 중...';
  const botMsg = {
    id: `${Date.now()}-bot`,
    role: 'assistant',
    text: '',
    meta: '체험 모드',
    time: nowTime(),
  };
  thread.messages.push(botMsg);
  thread.updatedAt = nowTime();
  emitState();
  emitMessages(account.id);

  const fullText = [
    `**[체험 모드 · ${account.name}]**`,
    `보낸 말: \`${text}\``,
    '',
    '```js',
    `console.log("${account.name} 응답 테스트 완료!");`,
    '```',
    '',
    '방 설정 버튼에서 `cli`로 바꾸면 실제 `agy`가 답장합니다.',
  ].join('\n');

  if (session.demoTimer) {
    clearInterval(session.demoTimer);
    session.demoTimer = null;
  }

  let i = 0;
  const timer = setInterval(() => {
    if (!session.busy || session.demoTimer !== timer) {
      clearInterval(timer);
      if (session.demoTimer === timer) session.demoTimer = null;
      return;
    }
    i += 12;
    botMsg.text = fullText.slice(0, i);
    emitMessages(account.id);
    if (i >= fullText.length) {
      clearInterval(timer);
      session.demoTimer = null;
      botMsg.text = fullText;
      botMsg.time = nowTime();
      thread.updatedAt = nowTime();
      session.busy = false;
      session.startedAt = 0;
      session.lastStatus = 'done';
      session.statusText = '완료';
      session.unread = (session.unread || 0) + 1;
      saveSessionsSoon();
      emitState();
      emitMessages(account.id);
      refreshUsageAfterReply(account);
      broadcast('notify', {
        accountId: account.id,
        accountName: account.name,
        title: `${account.name} 완료`,
        body: text.slice(0, 50),
        status: 'done',
      });
      processNextQueue(account, session);
    }
  }, 40);
  session.demoTimer = timer;
}

function enqueueOrStartTurn(acc, s, t, text) {
  const msgId = `${Date.now()}-user-${Math.random().toString(36).slice(2, 5)}`;
  if (s.busy) {
    if (!Array.isArray(s.queue)) s.queue = [];
    const qItem = {
      id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      text,
      msgId,
      threadId: t.id,
      time: nowTime(),
    };
    s.queue.push(qItem);
    t.messages.push({
      id: msgId,
      role: 'user',
      text,
      queued: true,
      meta: `대기 중 #${s.queue.length}`,
      time: qItem.time,
    });
    saveSessionsSoon();
    emitState();
    emitMessages(acc.id);
    return { queued: true, queueLength: s.queue.length, msgId };
  }

  t.messages.push({
    id: msgId,
    role: 'user',
    text,
    time: nowTime(),
  });
  saveSessionsSoon();
  emitState();
  emitMessages(acc.id);

  if (acc.mode === 'cli') {
    runCliReply(acc, s, t, text);
  } else {
    runDemoReply(acc, s, t, text);
  }
  return { queued: false, msgId };
}

function runCliReply(account, session, thread, text, forcePrintFallback = false) {
  session.busy = true;
  session.startedAt = Date.now();
  session.lastStatus = 'running';
  session.statusText = '연결 중...';

  const botMsg = {
    id: `${Date.now()}-bot`,
    role: 'assistant',
    text: '',
    steps: [],
    meta: '',
    time: nowTime(),
  };
  thread.messages.push(botMsg);
  thread.updatedAt = nowTime();
  emitState();
  emitMessages(account.id);

  const args = Array.isArray(account.baseArgs) ? [...account.baseArgs] : [];
  args.push('--output-format', 'stream-json');

  if (account.skipPermissions !== false) {
    args.push('--dangerously-skip-permissions');
  }
  if (thread.conversationId) {
    args.push('--conversation', thread.conversationId);
  }
  if (session.model) {
    args.push('--model', session.model);
  }
  if (session.effort) {
    args.push('--effort', session.effort);
  }
  if (session.cliMode) {
    args.push('--mode', session.cliMode);
  }
  if (session.sandbox) {
    args.push('--sandbox');
  }
  if (session.agent) {
    args.push('--agent', session.agent);
  }
  args.push('--print', text);

  let child = null;
  let stdoutBuffer = '';
  let stderrBuffer = '';
  let finishedByResult = false;
  const turnPrevTotalTokens = Number(thread.lastTotalTokens) || 0;
  function formatTokenMeta(totalRaw) {
    const total = Number(totalRaw) || 0;
    if (total <= 0) return '';
    const delta = turnPrevTotalTokens > 0 && total >= turnPrevTotalTokens
      ? total - turnPrevTotalTokens
      : 0;
    thread.lastTotalTokens = total;
    if (delta > 0) {
      return ` · +${delta.toLocaleString()} 토큰 (누적 ${total.toLocaleString()})`;
    }
    return ` · 누적 ${total.toLocaleString()} 토큰`;
  }

  function handleJsonLine(line) {
    const trimmed = line.trim();
    if (!trimmed) return;
    let evt;
    try {
      evt = JSON.parse(trimmed);
    } catch {
      return;
    }

    if (evt.event === 'init') {
      const foundEmail = findEmailInObject(evt);
      if (foundEmail && foundEmail !== session.detectedEmail) {
        session.detectedEmail = foundEmail;
        saveSessionsDebounced();
        emitState();
      }
    }
    if (evt.event === 'init' && evt.conversation_id) {
      thread.conversationId = evt.conversation_id;
      session.statusText = '생각 중...';
      saveSessionsDebounced();
      emitState();
    } else if (evt.event === 'step_update' && evt.step_update) {
      const su = evt.step_update;
      if (su.step_type === 'agent_response') {
        session.statusText = '답변 작성 중...';
        if (typeof su.text_delta === 'string') {
          botMsg.text += su.text_delta;
        }
        if (su.state === 'DONE') {
          const turnSec = session.startedAt
            ? Math.max(0.1, (Date.now() - session.startedAt) / 1000)
            : Number(su.duration_seconds || 0);
          botMsg.meta = turnSec >= 60
            ? `${Math.floor(turnSec / 60)}분 ${Math.round(turnSec % 60)}초`
            : `${turnSec.toFixed(1)}초`;
          if (su.usage && su.usage.total_tokens) {
            botMsg.meta += formatTokenMeta(su.usage.total_tokens);
          }
        }
      } else if (su.step_type && su.step_type !== 'user_input') {
        const detail = extractStepDetail(su);
        const fullDetail = extractStepFullDetail(su);
        const isThought = su.step_type === 'thinking' || su.step_type === 'agent_thought';
        const label = formatStepLabel(su.step_type, su.tool_name, detail);
        const isRetry = su.step_type === 'error_message' && /retry|retrying|429|503|overload|rate.?limit|quota|temporar|backoff|재시도/i.test(detail || '');
        const stState = su.state === 'DONE'
          ? 'DONE'
          : (su.step_type === 'error_message' ? (isRetry ? 'RETRY' : 'ERROR') : (su.state === 'ERROR' ? 'ERROR' : 'RUNNING'));
        const stepId = su.step_index != null ? `idx-${su.step_index}` : (su.step_id || `${label}:${detail.slice(0, 24)}`);

        const existing = botMsg.steps.find((s) => s && typeof s === 'object' && s.id === stepId);
        if (existing) {
          existing.name = label;
          existing.state = stState;
          if (su.tool_name && !existing.toolName) existing.toolName = String(su.tool_name);
          if (su.step_type && !existing.type) existing.type = String(su.step_type);
          if ((stState === 'DONE' || stState === 'ERROR') && existing.startedAt && existing.durationSec == null) {
            existing.durationSec = Number(Math.max(0.1, (Date.now() - existing.startedAt) / 1000).toFixed(1));
          }
          if (detail) existing.detail = detail;
          if (fullDetail) {
            if (isThought && su.text_delta && typeof su.text_delta === 'string') {
              existing.full = ((existing.full || '') + su.text_delta).slice(0, 2500);
            } else {
              existing.full = fullDetail;
            }
          }
        } else {
          const item = { id: stepId, name: label, detail, state: stState, startedAt: Date.now() };
          if (su.tool_name) item.toolName = String(su.tool_name);
          if (su.step_type) item.type = String(su.step_type);
          if (fullDetail) item.full = fullDetail;
          if (isThought) item.isThought = true;
          if (Number(su.duration_seconds) > 0) {
            item.durationSec = Number(Number(su.duration_seconds).toFixed(1));
          }
          botMsg.steps.push(item);
        }

        if (isRetry) {
          session.statusText = detail ? `재시도 중: ${detail.slice(0, 80)}` : '모델 재시도 중...';
        } else if (stState === 'RUNNING') {
          session.statusText = detail ? `${label} · ${detail.slice(0, 28)}` : `작업 중: ${label}`;
        } else if (stState === 'ERROR') {
          session.statusText = detail ? `오류: ${detail.slice(0, 80)}` : '오류 발생';
        } else if (stState === 'DONE' && !botMsg.text) {
          session.statusText = '생각 중...';
        }

        const isErrorStep = su.step_type === 'error_message' || su.state === 'ERROR';
        if (isErrorStep && detail && !isRetry && !detail.trim().startsWith('{')) {
          const prefix = su.step_type === 'error_message' ? '[오류]' : `[${label}]`;
          botMsg.text += (botMsg.text ? '\n' : '') + `${prefix} ${detail}`;
        }
      }
      saveSessionsDebounced();
      emitMessages(account.id);
      emitState();
    } else if (evt.event === 'result' && evt.result) {
      finishedByResult = true;
      if (evt.result.conversation_id) {
        thread.conversationId = evt.result.conversation_id;
      }
      if (!botMsg.text.trim() && evt.result.response) {
        botMsg.text = String(evt.result.response).trim();
      }
      const turnSec = session.startedAt
        ? Math.max(0.1, (Date.now() - session.startedAt) / 1000)
        : Number(evt.result.duration_seconds || 0);
      const secText = turnSec >= 60
        ? `${Math.floor(turnSec / 60)}분 ${Math.round(turnSec % 60)}초`
        : `${turnSec.toFixed(1)}초`;
      botMsg.meta = secText;
      if (evt.result.usage && evt.result.usage.total_tokens) {
        botMsg.meta += formatTokenMeta(evt.result.usage.total_tokens);
      }
      const isOk = evt.result.status === 'SUCCESS';
      session.lastStatus = isOk ? 'done' : 'error';
      session.statusText = isOk ? '완료' : '오류';
    }
  }

  function finishTurn(code, errBuf) {
    if (stdoutBuffer.trim()) handleJsonLine(stdoutBuffer);
    stdoutBuffer = '';
    botMsg.text = botMsg.text.trim();
    if (!botMsg.text) {
      if (errBuf && errBuf.trim()) {
        botMsg.text = errBuf.trim();
      } else {
        botMsg.text = code === 0 ? '(빈 응답)' : `종료 코드: ${code}`;
      }
    }
    botMsg.time = nowTime();
    thread.updatedAt = nowTime();
    if (!finishedByResult) {
      session.lastStatus = code === 0 ? 'done' : 'error';
      session.statusText = code === 0 ? '완료' : '중단/오류';
    }
    session.busy = false;
    session.startedAt = 0;
    session.process = null;
    session.unread = (session.unread || 0) + 1;
    saveSessionsSoon();
    emitState();
    emitMessages(account.id);
    refreshUsageAfterReply(account);
    broadcast('notify', {
      accountId: account.id,
      accountName: account.name,
      title: `${account.name} ${session.statusText}`,
      body: botMsg.text.slice(0, 60),
      status: session.lastStatus,
    });
    processNextQueue(account, session);
  }

  function handleSpawnError(err) {
    if (child && session.process !== child) return;
    botMsg.text = `실행 실패: ${err.message}\n(방 설정의 command를 확인해 주세요.)`;
    botMsg.time = nowTime();
    session.busy = false;
    session.startedAt = 0;
    session.process = null;
    session.lastStatus = 'error';
    session.statusText = '오류';
    saveSessionsSoon();
    emitState();
    emitMessages(account.id);
    processNextQueue(account, session);
  }

  if (useStreamMode) {
    let streamTurnCompleted = false;
    child = streamManager.sendTurn(account, session, thread, text, __dirname, {
      onLine: (line) => {
        handleJsonLine(line);
        if (finishedByResult && !streamTurnCompleted) {
          streamTurnCompleted = true;
          streamManager.finishTurn(account.id);
          finishTurn(0, stderrBuffer);
        }
      },
      onStderr: (txt) => {
        stderrBuffer += txt;
      },
      onError: () => {
        if (streamTurnCompleted) return;
        streamManager.stopWorker(account.id);
        const idx = thread.messages.indexOf(botMsg);
        if (idx >= 0) thread.messages.splice(idx, 1);
        runCliReply(account, session, thread, text, true);
      },
      onClose: (code, errBuf) => {
        if (streamTurnCompleted) return;
        if (!finishedByResult && !botMsg.text.trim()) {
          const idx = thread.messages.indexOf(botMsg);
          if (idx >= 0) thread.messages.splice(idx, 1);
          runCliReply(account, session, thread, text, true);
          return;
        }
        finishTurn(code, errBuf || stderrBuffer);
      },
    });
    session.process = child;
    return;
  }

  child = spawn(account.command || 'agy', args, {
    cwd: account.cwd && fs.existsSync(account.cwd) ? account.cwd : __dirname,
    shell: false,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  session.process = child;

  child.stdout.on('data', (chunk) => {
    stdoutBuffer += chunk.toString('utf8');
    const lines = stdoutBuffer.split(/\r?\n/);
    stdoutBuffer = lines.pop() || '';
    for (const line of lines) handleJsonLine(line);
  });

  child.stderr.on('data', (chunk) => {
    stderrBuffer += chunk.toString('utf8');
  });

  child.on('error', handleSpawnError);

  child.on('close', (code) => {
    if (session.process !== child) {
      botMsg.time = nowTime();
      if (!botMsg.text.trim()) botMsg.text = '(중단됨)';
      saveSessionsSoon();
      return;
    }
    finishTurn(code, stderrBuffer);
  });
}

function serveStatic(reqPath, res) {
  const safePath = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
  const fullPath = path.resolve(PUBLIC_DIR, safePath);
  const isInsidePublic = fullPath === PUBLIC_DIR || fullPath.startsWith(PUBLIC_DIR + path.sep);
  if (!isInsidePublic || !fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }

  const ext = path.extname(fullPath).toLowerCase();
  const types = {
    '.html': 'text/html; charset=utf-8',
    '.json': 'application/manifest+json; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.ico': 'image/x-icon',
    '.webp': 'image/webp',
  };
  const headers = { 'Content-Type': types[ext] || 'application/octet-stream' };
  if (safePath === 'sw.js' || safePath === 'index.html' || safePath === 'manifest.json') {
    headers['Cache-Control'] = 'no-cache';
  }
  res.writeHead(200, headers);
  fs.createReadStream(fullPath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = urlObj.pathname;

  if (pathname.startsWith('/api/')) {
    const currentConfig = loadConfig();
    if (!isAuthorized(req, urlObj, currentConfig)) {
      return sendJson(res, 401, { error: 'PIN 번호가 맞지 않습니다.' });
    }

    if (req.method === 'GET' && pathname === '/api/events') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      });
      res.write(`event: state\ndata: ${JSON.stringify(buildStateSummary(currentConfig))}\n\n`);
      sseClients.add(res);
      const keepAlive = setInterval(() => {
        try {
          res.write(': ping\n\n');
        } catch {
          clearInterval(keepAlive);
          sseClients.delete(res);
        }
      }, 20000);
      req.on('close', () => {
        clearInterval(keepAlive);
        sseClients.delete(res);
      });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/state') {
      return sendJson(res, 200, buildStateSummary(currentConfig));
    }

    if (req.method === 'GET' && pathname === '/api/models') {
      const firstCli = currentConfig.accounts.find((a) => a.mode === 'cli') || currentConfig.accounts[0];
      const models = await fetchModelsForAccount(firstCli);
      return sendJson(res, 200, { models });
    }

    const accModelsMatch = pathname.match(/^\/api\/accounts\/([^/]+)\/models$/);
    if (req.method === 'GET' && accModelsMatch) {
      const accId = decodeURIComponent(accModelsMatch[1]);
      const acc = currentConfig.accounts.find((a) => a.id === accId);
      if (!acc) return sendJson(res, 404, { error: '방을 찾을 수 없습니다.' });
      const models = await fetchModelsForAccount(acc);
      emitState();
      return sendJson(res, 200, { models });
    }

    // Add project preset
    if (req.method === 'POST' && pathname === '/api/upload') {
      try {
        const body = await readBody(req, 16 * 1024 * 1024);
        const origName = path.basename(String(body.name || 'file')).replace(/[^\w.\-가-힣]/g, '_').slice(0, 80);
        const dataUrl = String(body.dataUrl || '');
        const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
        if (!match) {
          return sendJson(res, 400, { error: '유효한 파일 데이터가 아닙니다.' });
        }
        const mime = match[1];
        const buf = Buffer.from(match[2], 'base64');
        const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}-${origName || 'upload'}`;
        const destPath = path.join(UPLOADS_DIR, safeName);
        fs.writeFileSync(destPath, buf);
        return sendJson(res, 200, {
          ok: true,
          name: origName || safeName,
          mime,
          size: buf.length,
          path: destPath,
        });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    if (req.method === 'POST' && pathname === '/api/projects') {
      try {
        const body = await readBody(req);
        const name = String(body.name || '').trim();
        const projPath = String(body.path || '').trim();
        if (!name || !projPath) return sendJson(res, 400, { error: '이름과 경로를 모두 입력해 주세요.' });
        if (!Array.isArray(currentConfig.projects)) currentConfig.projects = [];
        currentConfig.projects.push({ name, path: projPath });
        saveConfig(currentConfig);
        emitState();
        return sendJson(res, 200, { ok: true, projects: currentConfig.projects });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    // Add new room
    if (req.method === 'POST' && pathname === '/api/accounts') {
      try {
        const body = await readBody(req);
        const name = String(body.name || '').trim();
        if (!name) return sendJson(res, 400, { error: '방 이름을 입력해 주세요.' });
        const id = `account-${Date.now().toString(36)}`;
        const baseArgs = Array.isArray(body.baseArgs)
          ? body.baseArgs
          : String(body.baseArgsText || '')
              .trim()
              .split(/\s+/)
              .filter(Boolean);
        const newAcc = {
          id,
          name,
          email: String(body.email || '').trim(),
          planLabel: String(body.planLabel || '').trim(),
          description: String(body.description || '').trim(),
          color: String(body.color || '#a855f7'),
          mode: body.mode === 'cli' ? 'cli' : 'demo',
          command: String(body.command || 'wsl').trim() || 'agy',
          baseArgs,
          cwd: String(body.cwd || '').trim(),
          defaultModel: '',
          defaultEffort: '',
          skipPermissions: body.skipPermissions !== false,
          streamMode: Boolean(body.streamMode),
        };
        currentConfig.accounts.push(newAcc);
        saveConfig(currentConfig);
        const s = getSession(newAcc);
        s.usage = await fetchAccountUsage(newAcc);
        emitState();
        return sendJson(res, 200, { ok: true, account: newAcc });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    // Update room settings
    const accUpdateMatch = pathname.match(/^\/api\/accounts\/([^/]+)$/);
    if (req.method === 'PUT' && accUpdateMatch) {
      const accId = decodeURIComponent(accUpdateMatch[1]);
      const acc = currentConfig.accounts.find((a) => a.id === accId);
      if (!acc) return sendJson(res, 404, { error: '방을 찾을 수 없습니다.' });
      try {
        const body = await readBody(req);
        if (typeof body.name === 'string' && body.name.trim()) acc.name = body.name.trim();
        if (typeof body.email === 'string') acc.email = body.email.trim();
        if (typeof body.planLabel === 'string') acc.planLabel = body.planLabel.trim();
        if (typeof body.description === 'string') acc.description = body.description.trim();
        if (typeof body.color === 'string' && body.color.trim()) acc.color = body.color.trim();
        if (body.mode === 'cli' || body.mode === 'demo') acc.mode = body.mode;
        if (typeof body.command === 'string' && body.command.trim()) acc.command = body.command.trim();
        if (Array.isArray(body.baseArgs)) {
          acc.baseArgs = body.baseArgs;
        } else if (typeof body.baseArgsText === 'string') {
          acc.baseArgs = body.baseArgsText.trim().split(/\s+/).filter(Boolean);
        }
        if (typeof body.cwd === 'string') acc.cwd = body.cwd.trim();
        if (typeof body.skipPermissions === 'boolean') acc.skipPermissions = body.skipPermissions;
        if (typeof body.streamMode === 'boolean') {
          acc.streamMode = body.streamMode;
          if (!acc.streamMode) streamManager.stopWorker(acc.id);
        }
        saveConfig(currentConfig);
        const s = getSession(acc);
        s.usage = await fetchAccountUsage(acc);
        emitState();
        return sendJson(res, 200, { ok: true });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    if (req.method === 'DELETE' && accUpdateMatch) {
      const accId = decodeURIComponent(accUpdateMatch[1]);
      if (currentConfig.accounts.length <= 1) {
        return sendJson(res, 400, { error: '최소 1개의 방은 남겨두어야 합니다.' });
      }
      const idx = currentConfig.accounts.findIndex((a) => a.id === accId);
      if (idx === -1) return sendJson(res, 404, { error: '방을 찾을 수 없습니다.' });
      const s = getSession(accId);
      if (s.demoTimer) {
        clearInterval(s.demoTimer);
        s.demoTimer = null;
      }
      if (s.process) {
        try { s.process.kill(); } catch {}
      }
      currentConfig.accounts.splice(idx, 1);
      sessions.delete(accId);
      saveConfig(currentConfig);
      saveSessionsSoon();
      emitState();
      return sendJson(res, 200, { ok: true });
    }

    const usageMatch = pathname.match(/^\/api\/accounts\/([^/]+)\/usage$/);
    if (req.method === 'GET' && usageMatch) {
      const accId = decodeURIComponent(usageMatch[1]);
      const acc = currentConfig.accounts.find((a) => a.id === accId);
      if (!acc) return sendJson(res, 404, { error: '방을 찾을 수 없습니다.' });
      const s = getSession(acc);
      const usage = await fetchAccountUsage(acc);
      s.usage = usage;
      emitState();
      return sendJson(res, 200, usage);
    }

    // Threads CRUD
    const threadsListMatch = pathname.match(/^\/api\/accounts\/([^/]+)\/threads$/);
    if (req.method === 'GET' && threadsListMatch) {
      const accId = decodeURIComponent(threadsListMatch[1]);
      const acc = currentConfig.accounts.find((a) => a.id === accId);
      if (!acc) return sendJson(res, 404, { error: '방을 찾을 수 없습니다.' });
      const s = getSession(acc);
      const sortedThreads = [...s.threads].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
      return sendJson(res, 200, {
        activeThreadId: s.activeThreadId,
        threads: sortedThreads.map((t) => ({
          id: t.id,
          title: t.title,
          pinned: Boolean(t.pinned),
          updatedAt: t.updatedAt || '',
          conversationId: t.conversationId ? t.conversationId.slice(0, 8) : '',
          count: (t.messages || []).filter((m) => m.role !== 'system').length,
        })),
      });
    }

    const threadNewMatch = pathname.match(/^\/api\/accounts\/([^/]+)\/threads\/new$/);
    if (req.method === 'POST' && threadNewMatch) {
      const accId = decodeURIComponent(threadNewMatch[1]);
      const acc = currentConfig.accounts.find((a) => a.id === accId);
      if (!acc) return sendJson(res, 404, { error: '방을 찾을 수 없습니다.' });
      const s = getSession(acc);
      if (s.busy) return sendJson(res, 409, { error: '실행 중에는 새 대화를 만들 수 없습니다.' });
      const nt = makeThread('새 대화');
      s.threads.unshift(nt);
      s.activeThreadId = nt.id;
      s.lastStatus = 'idle';
      s.statusText = '대기';
      saveSessionsSoon();
      emitState();
      emitMessages(acc.id);
      return sendJson(res, 200, { ok: true, threadId: nt.id });
    }

    const threadSelMatch = pathname.match(/^\/api\/accounts\/([^/]+)\/threads\/select$/);
    if (req.method === 'POST' && threadSelMatch) {
      const accId = decodeURIComponent(threadSelMatch[1]);
      const acc = currentConfig.accounts.find((a) => a.id === accId);
      if (!acc) return sendJson(res, 404, { error: '방을 찾을 수 없습니다.' });
      const s = getSession(acc);
      if (s.busy) return sendJson(res, 409, { error: '실행 중에는 대화를 바꿀 수 없습니다.' });
      const body = await readBody(req);
      if (!s.threads.some((t) => t.id === body.threadId)) {
        return sendJson(res, 404, { error: '대화를 찾을 수 없습니다.' });
      }
      s.activeThreadId = body.threadId;
      saveSessionsSoon();
      emitState();
      emitMessages(acc.id);
      return sendJson(res, 200, { ok: true });
    }

    const threadPinMatch = pathname.match(/^\/api\/accounts\/([^/]+)\/threads\/pin$/);
    if (req.method === 'POST' && threadPinMatch) {
      const accId = decodeURIComponent(threadPinMatch[1]);
      const acc = currentConfig.accounts.find((a) => a.id === accId);
      if (!acc) return sendJson(res, 404, { error: '방을 찾을 수 없습니다.' });
      const s = getSession(acc);
      try {
        const body = await readBody(req);
        const t = s.threads.find((item) => item.id === body.threadId);
        if (!t) return sendJson(res, 404, { error: '대화를 찾을 수 없습니다.' });
        t.pinned = typeof body.pinned === 'boolean' ? body.pinned : !t.pinned;
        saveSessionsSoon();
        emitState();
        return sendJson(res, 200, { ok: true, pinned: t.pinned });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    const threadRenameMatch = pathname.match(/^\/api\/accounts\/([^/]+)\/threads\/rename$/);
    if (req.method === 'POST' && threadRenameMatch) {
      const accId = decodeURIComponent(threadRenameMatch[1]);
      const acc = currentConfig.accounts.find((a) => a.id === accId);
      if (!acc) return sendJson(res, 404, { error: '방을 찾을 수 없습니다.' });
      const s = getSession(acc);
      try {
        const body = await readBody(req);
        const title = String(body.title || '').trim().slice(0, 60);
        if (!title) return sendJson(res, 400, { error: '새 제목을 입력해 주세요.' });
        const t = s.threads.find((item) => item.id === body.threadId);
        if (!t) return sendJson(res, 404, { error: '대화를 찾을 수 없습니다.' });
        t.title = title;
        saveSessionsSoon();
        emitState();
        emitMessages(acc.id);
        return sendJson(res, 200, { ok: true, title: t.title });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    if (req.method === 'GET' && pathname === '/api/cli-servers') {
      const results = await Promise.all(
        currentConfig.accounts.map(async (acc) => {
          if (acc.mode !== 'cli') {
            return { id: acc.id, name: acc.name, mode: acc.mode, ok: false, output: '체험 모드' };
          }
          const r = await runCliSubcommand(acc, ['server', 'status'], 6000);
          return { id: acc.id, name: acc.name, mode: acc.mode, ok: r.ok, output: r.output };
        })
      );
      return sendJson(res, 200, { ok: true, servers: results });
    }

    const cliSrvMatch = pathname.match(/^\/api\/accounts\/([^/]+)\/cli-server$/);
    if (req.method === 'POST' && cliSrvMatch) {
      const accId = decodeURIComponent(cliSrvMatch[1]);
      const acc = currentConfig.accounts.find((a) => a.id === accId);
      if (!acc) return sendJson(res, 404, { error: '방을 찾을 수 없습니다.' });
      if (acc.mode !== 'cli') return sendJson(res, 400, { error: '체험 모드 방에서는 사용할 수 없습니다.' });
      try {
        const body = await readBody(req);
        const action = String(body.action || 'status').toLowerCase();
        if (!['status', 'start', 'stop'].includes(action)) {
          return sendJson(res, 400, { error: '지원하지 않는 명령입니다.' });
        }
        const r = await runCliSubcommand(acc, ['server', action], 15000);
        return sendJson(res, 200, { ok: r.ok, action, output: r.output });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    const threadDelMatch = pathname.match(/^\/api\/accounts\/([^/]+)\/threads\/([^/]+)$/);
    if (req.method === 'DELETE' && threadDelMatch) {
      const accId = decodeURIComponent(threadDelMatch[1]);
      const threadId = decodeURIComponent(threadDelMatch[2]);
      const acc = currentConfig.accounts.find((a) => a.id === accId);
      if (!acc) return sendJson(res, 404, { error: '방을 찾을 수 없습니다.' });
      const s = getSession(acc);
      if (s.busy && s.activeThreadId === threadId) {
        return sendJson(res, 409, { error: '실행 중인 대화는 삭제할 수 없습니다.' });
      }
      const idx = s.threads.findIndex((t) => t.id === threadId);
      if (idx !== -1) s.threads.splice(idx, 1);
      if (!s.threads.length) s.threads.push(makeThread('새 대화'));
      if (s.activeThreadId === threadId) s.activeThreadId = s.threads[0].id;
      saveSessionsSoon();
      emitState();
      emitMessages(acc.id);
      return sendJson(res, 200, { ok: true });
    }

    const msgMatch = pathname.match(/^\/api\/accounts\/([^/]+)\/messages$/);
    if (req.method === 'GET' && msgMatch) {
      const accId = decodeURIComponent(msgMatch[1]);
      const acc = currentConfig.accounts.find((a) => a.id === accId);
      if (!acc) return sendJson(res, 404, { error: '방을 찾을 수 없습니다.' });
      const s = getSession(acc);
      const t = getActiveThread(s);
      return sendJson(res, 200, {
        accountId: acc.id,
        threadId: t.id,
        threadTitle: t.title,
        busy: s.busy,
        statusText: s.statusText,
        lastStatus: s.busy ? 'running' : s.lastStatus,
        startedAt: s.busy && s.startedAt ? s.startedAt : 0,
        queue: Array.isArray(s.queue) ? s.queue.map((q) => ({ id: q.id, text: q.text, time: q.time })) : [],
        conversationId: t.conversationId ? t.conversationId.slice(0, 8) : '',
        messages: t.messages,
      });
    }

    const readMatch = pathname.match(/^\/api\/accounts\/([^/]+)\/read$/);
    if (req.method === 'POST' && readMatch) {
      const accId = decodeURIComponent(readMatch[1]);
      const acc = currentConfig.accounts.find((a) => a.id === accId);
      if (!acc) return sendJson(res, 404, { error: '방을 찾을 수 없습니다.' });
      const s = getSession(acc);
      if (s.unread) {
        s.unread = 0;
        saveSessionsSoon();
        emitState();
      }
      return sendJson(res, 200, { ok: true });
    }

    const cliConvMatch = pathname.match(/^\/api\/accounts\/([^/]+)\/cli-conversations$/);
    if (req.method === 'GET' && cliConvMatch) {
      const accId = decodeURIComponent(cliConvMatch[1]);
      const acc = currentConfig.accounts.find((a) => a.id === accId);
      if (!acc) return sendJson(res, 404, { error: '방을 찾을 수 없습니다.' });
      const r = await runCliSubcommand(acc, ['conversations', 'list']);
      if (!r.ok) return sendJson(res, 200, { ok: false, error: r.output, conversations: [] });
      return sendJson(res, 200, { ok: true, conversations: parseCliConversations(r.output), raw: r.output });
    }

    const threadResumeMatch = pathname.match(/^\/api\/accounts\/([^/]+)\/threads\/resume$/);
    if (req.method === 'POST' && threadResumeMatch) {
      const accId = decodeURIComponent(threadResumeMatch[1]);
      const acc = currentConfig.accounts.find((a) => a.id === accId);
      if (!acc) return sendJson(res, 404, { error: '방을 찾을 수 없습니다.' });
      const s = getSession(acc);
      if (s.busy) return sendJson(res, 409, { error: '실행 중에는 대화를 바꿀 수 없습니다.' });
      const body = await readBody(req);
      const convId = String(body.conversationId || '').trim();
      const title = String(body.title || `이어하기 (${convId.slice(0, 8)})`).trim();
      if (!convId) return sendJson(res, 400, { error: 'conversationId 필요' });
      let existing = s.threads.find((t) => t.conversationId === convId);
      if (!existing) {
        existing = makeThread(title.slice(0, 32));
        existing.conversationId = convId;
        existing.messages.push({
          id: `${Date.now()}-resume`,
          role: 'system',
          text: `CLI 저장 대화(${convId.slice(0, 8)})에 연결되었습니다. 이어서 메시지를 보내세요.`,
          time: nowTime(),
        });
        s.threads.unshift(existing);
      }
      s.activeThreadId = existing.id;
      saveSessionsSoon();
      emitState();
      emitMessages(acc.id);
      return sendJson(res, 200, { ok: true, threadId: existing.id });
    }

    const optMatch = pathname.match(/^\/api\/accounts\/([^/]+)\/options$/);
    if (req.method === 'POST' && optMatch) {
      const accId = decodeURIComponent(optMatch[1]);
      const acc = currentConfig.accounts.find((a) => a.id === accId);
      if (!acc) return sendJson(res, 404, { error: '방을 찾을 수 없습니다.' });
      const s = getSession(acc);
      try {
        const body = await readBody(req);
        if (typeof body.model === 'string') s.model = body.model;
        if (typeof body.effort === 'string') s.effort = body.effort;
        if (typeof body.cliMode === 'string') s.cliMode = body.cliMode;
        if (typeof body.sandbox === 'boolean') s.sandbox = body.sandbox;
        if (typeof body.agent === 'string') s.agent = body.agent;
        saveSessionsSoon();
        emitState();
        return sendJson(res, 200, {
          ok: true,
          model: s.model,
          effort: s.effort,
          cliMode: s.cliMode,
          sandbox: s.sandbox,
          agent: s.agent,
        });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    const handoffMatch = pathname.match(/^\/api\/accounts\/([^/]+)\/handoff$/);
    if (req.method === 'POST' && handoffMatch) {
      const accId = decodeURIComponent(handoffMatch[1]);
      const srcAcc = currentConfig.accounts.find((a) => a.id === accId);
      if (!srcAcc) return sendJson(res, 404, { error: '원본 방을 찾을 수 없습니다.' });
      try {
        const body = await readBody(req);
        const targetId = String(body.targetAccountId || '').trim();
        const dstAcc = currentConfig.accounts.find((a) => a.id === targetId);
        if (!dstAcc) return sendJson(res, 404, { error: '대상 방을 찾을 수 없습니다.' });
        if (dstAcc.id === srcAcc.id) return sendJson(res, 400, { error: '다른 방을 선택해 주세요.' });

        const srcSession = getSession(srcAcc);
        const srcThread = getActiveThread(srcSession);
        const dstSession = getSession(dstAcc);
        if (dstSession.busy) return sendJson(res, 409, { error: '대상 방이 현재 작업 중입니다.' });

        const limit = Math.min(12, Math.max(2, Number(body.limit) || 6));
        const recent = (srcThread.messages || [])
          .filter((m) => m.role === 'user' || m.role === 'assistant')
          .slice(-limit)
          .map((m) => `[${m.role === 'user' ? '사용자' : '이전 답변'}] ${String(m.text || '').trim().slice(0, 700)}`)
          .join('\n\n');

        const promptText = recent
          ? `[${srcAcc.name}에서 이어받은 대화 · "${srcThread.title}"]\n아래는 직전 대화 맥락입니다. 이 내용을 바탕으로 이어서 도와주세요.\n\n${recent}`
          : `[${srcAcc.name}에서 이어받은 대화 · "${srcThread.title}"] 이어서 도와주세요.`;

        const autoSend = Boolean(body.autoSend);
        const nt = makeThread(`[이어받기] ${srcThread.title}`.slice(0, 36));
        nt.messages.push({
          id: `${Date.now()}-handoff-sys`,
          role: 'system',
          text: `${srcAcc.name}의 대화 맥락(${Math.min(limit, (srcThread.messages || []).filter((m) => m.role !== 'system').length)}개 메시지)을 이어받았습니다.`,
          time: nowTime(),
        });
        dstSession.threads.unshift(nt);
        dstSession.activeThreadId = nt.id;
        dstSession.lastStatus = 'idle';
        dstSession.statusText = '대기';

        if (autoSend) {
          nt.messages.push({
            id: `${Date.now()}-user-handoff`,
            role: 'user',
            text: promptText,
            time: nowTime(),
          });
          saveSessionsSoon();
          emitState();
          emitMessages(dstAcc.id);
          if (dstAcc.mode === 'cli') {
            runCliReply(dstAcc, dstSession, nt, promptText);
          } else {
            runDemoReply(dstAcc, dstSession, nt, promptText);
          }
          return sendJson(res, 200, { ok: true, targetAccountId: dstAcc.id, threadId: nt.id, sent: true });
        }

        saveSessionsSoon();
        emitState();
        emitMessages(dstAcc.id);
        return sendJson(res, 200, { ok: true, targetAccountId: dstAcc.id, threadId: nt.id, sent: false, promptText });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    const diffMatch = pathname.match(/^\/api\/accounts\/([^/]+)\/diff$/);
    if (req.method === 'GET' && diffMatch) {
      const accId = decodeURIComponent(diffMatch[1]);
      const acc = currentConfig.accounts.find((a) => a.id === accId);
      if (!acc) return sendJson(res, 404, { error: '방을 찾을 수 없습니다.' });
      const result = await runGitDiff(acc.cwd);
      return sendJson(res, 200, result);
    }

    if (req.method === 'POST' && pathname === '/api/broadcast') {
      try {
        const body = await readBody(req);
        const text = String(body.text || '').trim();
        const ids = Array.isArray(body.accountIds) ? body.accountIds.map(String) : [];
        if (!text) return sendJson(res, 400, { error: '보낼 내용을 입력해 주세요.' });
        if (!ids.length) return sendJson(res, 400, { error: '전송할 방을 1개 이상 선택해 주세요.' });
        const results = [];
        for (const id of ids) {
          const acc = currentConfig.accounts.find((a) => a.id === id);
          if (!acc) continue;
          const s = getSession(acc);
          const t = getActiveThread(s);
          if (!t.messages.some((m) => m.role === 'user')) {
            t.title = text.slice(0, 28);
          }
          s.unread = 0;
          t.updatedAt = nowTime();
          const r = enqueueOrStartTurn(acc, s, t, text);
          results.push({ id: acc.id, name: acc.name, queued: r.queued });
        }
        if (!results.length) return sendJson(res, 400, { error: '유효한 방이 없습니다.' });
        return sendJson(res, 200, { ok: true, count: results.length, results });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    const sendMatch = pathname.match(/^\/api\/accounts\/([^/]+)\/send$/);
    if (req.method === 'POST' && sendMatch) {
      const accId = decodeURIComponent(sendMatch[1]);
      const acc = currentConfig.accounts.find((a) => a.id === accId);
      if (!acc) return sendJson(res, 404, { error: '방을 찾을 수 없습니다.' });
      const s = getSession(acc);
      try {
        const body = await readBody(req);
        const text = String(body.text || '').trim();
        if (!text) return sendJson(res, 400, { error: '보낼 내용을 입력해 주세요.' });

        const t = getActiveThread(s);
        if (!t.messages.some((m) => m.role === 'user')) {
          t.title = text.slice(0, 28);
        }
        s.unread = 0;
        t.updatedAt = nowTime();

        // Allow 0-token instant slash commands even while busy
        if (text.startsWith('/')) {
          const cmd = text.split(/\s+/)[0].toLowerCase();
          const allowWhileBusy = [
            '/status', '/usage', '/models', '/model', '/effort',
            '/mode', '/sandbox', '/agent', '/agents', '/mcp',
            '/plugins', '/plugin', '/history', '/conversations',
            '/diff', '/changelog', '/help',
          ];
          if (!s.busy || allowWhileBusy.includes(cmd)) {
            t.messages.push({
              id: `${Date.now()}-user`,
              role: 'user',
              text,
              time: nowTime(),
            });
            saveSessionsSoon();
            const handled = await handleSlashCommand(acc, s, t, text);
            if (handled) return sendJson(res, 200, { ok: true, local: true });
          }
        }

        const msgId = `${Date.now()}-user-${Math.random().toString(36).slice(2, 5)}`;
        if (s.busy) {
          if (!Array.isArray(s.queue)) s.queue = [];
          const qItem = { id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, text, msgId, threadId: t.id, time: nowTime() };
          s.queue.push(qItem);
          t.messages.push({
            id: msgId,
            role: 'user',
            text,
            queued: true,
            meta: `대기 중 #${s.queue.length}`,
            time: qItem.time,
          });
          saveSessionsSoon();
          emitState();
          emitMessages(acc.id);
          return sendJson(res, 200, { ok: true, queued: true, position: s.queue.length });
        }

        t.messages.push({
          id: msgId,
          role: 'user',
          text,
          time: nowTime(),
        });
        saveSessionsSoon();

        if (acc.mode === 'cli') {
          runCliReply(acc, s, t, text);
        } else {
          runDemoReply(acc, s, t, text);
        }
        return sendJson(res, 200, { ok: true });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    const queueClearMatch = pathname.match(/^\/api\/accounts\/([^/]+)\/queue\/clear$/);
    if (req.method === 'POST' && queueClearMatch) {
      const accId = decodeURIComponent(queueClearMatch[1]);
      const acc = currentConfig.accounts.find((a) => a.id === accId);
      if (!acc) return sendJson(res, 404, { error: '방을 찾을 수 없습니다.' });
      const s = getSession(acc);
      const removedIds = new Set((s.queue || []).map((q) => q.msgId));
      s.queue = [];
      for (const th of s.threads) {
        th.messages = (th.messages || []).filter((m) => !removedIds.has(m.id));
      }
      saveSessionsSoon();
      emitState();
      emitMessages(acc.id);
      return sendJson(res, 200, { ok: true });
    }

    const queueSendNowMatch = pathname.match(/^\/api\/accounts\/([^/]+)\/queue\/send-now$/);
    if (req.method === 'POST' && queueSendNowMatch) {
      const accId = decodeURIComponent(queueSendNowMatch[1]);
      const acc = currentConfig.accounts.find((a) => a.id === accId);
      if (!acc) return sendJson(res, 404, { error: '방을 찾을 수 없습니다.' });
      const s = getSession(acc);
      if (!Array.isArray(s.queue) || !s.queue.length) {
        return sendJson(res, 200, { ok: true, started: false });
      }
      if (s.demoTimer) {
        clearInterval(s.demoTimer);
        s.demoTimer = null;
      }
      if (s.process) {
        try { s.process.kill(); } catch {}
        s.process = null;
      }
      s.busy = false;
      s.startedAt = 0;
      s.statusText = '즉시 전환 중...';
      // close event on killed process may also call processNextQueue, guarded by s.busy
      processNextQueue(acc, s);
      return sendJson(res, 200, { ok: true, started: true });
    }

    const stopMatch = pathname.match(/^\/api\/accounts\/([^/]+)\/stop$/);
    if (req.method === 'POST' && stopMatch) {
      const accId = decodeURIComponent(stopMatch[1]);
      const acc = currentConfig.accounts.find((a) => a.id === accId);
      if (!acc) return sendJson(res, 404, { error: '방을 찾을 수 없습니다.' });
      const s = getSession(acc);
      if (s.demoTimer) {
        clearInterval(s.demoTimer);
        s.demoTimer = null;
      }
      if (s.process) {
        try { s.process.kill(); } catch {}
        s.process = null;
      }
      s.busy = false;
      s.startedAt = 0;
      s.lastStatus = 'error';
      s.statusText = '중단됨';
      saveSessionsSoon();
      emitState();
      emitMessages(acc.id);
      return sendJson(res, 200, { ok: true });
    }

    const clearMatch = pathname.match(/^\/api\/accounts\/([^/]+)\/clear$/);
    if (req.method === 'POST' && clearMatch) {
      const accId = decodeURIComponent(clearMatch[1]);
      const acc = currentConfig.accounts.find((a) => a.id === accId);
      if (!acc) return sendJson(res, 404, { error: '방을 찾을 수 없습니다.' });
      const s = getSession(acc);
      if (s.busy) {
        return sendJson(res, 409, { error: '실행 중에는 비울 수 없습니다.' });
      }
      const nt = makeThread('새 대화');
      s.threads.unshift(nt);
      s.activeThreadId = nt.id;
      s.unread = 0;
      s.lastStatus = 'idle';
      s.statusText = '대기';
      saveSessionsSoon();
      emitState();
      emitMessages(acc.id);
      return sendJson(res, 200, { ok: true });
    }


    if (req.method === 'GET' && pathname === '/api/deploy') {
      return sendJson(res, 200, deployJob);
    }

    if (req.method === 'POST' && pathname === '/api/deploy/stop') {
      if (!deployJob.running) {
        return sendJson(res, 200, { ok: true, status: deployJob.status });
      }
      deployCancelRequested = true;
      appendDeployLog('[STOP] 사용자 요청으로 빌드·설치를 중지합니다...');
      if (activeDeployChild && activeDeployChild.pid) {
        try {
          if (process.platform === 'win32') {
            spawn('taskkill', ['/pid', String(activeDeployChild.pid), '/T', '/F'], { shell: false, windowsHide: true });
          } else {
            activeDeployChild.kill('SIGTERM');
          }
        } catch (err) {
          appendDeployLog(`[STOP ERROR] ${err.message}`);
        }
      }
      return sendJson(res, 200, { ok: true, job: deployJob });
    }

    if (req.method === 'GET' && pathname === '/api/deploy/quick') {
      if (deployJob.running) {
        return sendJson(res, 409, { error: '이미 빌드·설치가 진행 중입니다.' });
      }
      const qDir = String(new URL(req.url, `http://${req.headers.host || 'localhost'}`).searchParams.get('dir') || process.env.DEPLOY_PROJECT_DIR || 'D:\\project_tku').trim();
      const qBranch = String(new URL(req.url, `http://${req.headers.host || 'localhost'}`).searchParams.get('branch') || 'dev').trim();
      const qPkg = String(new URL(req.url, `http://${req.headers.host || 'localhost'}`).searchParams.get('pkg') || 'com.tku.play').trim();
      if (!qDir || !fs.existsSync(qDir) || !fs.statSync(qDir).isDirectory()) {
        return sendJson(res, 400, { error: '유효한 프로젝트 폴더 경로를 찾을 수 없습니다.' });
      }
      if (!/^[a-zA-Z0-9._\-/]+$/.test(qBranch)) {
        return sendJson(res, 400, { error: '유효하지 않은 브랜치 이름입니다.' });
      }
      if (qPkg && !/^[a-zA-Z][a-zA-Z0-9_.]*$/.test(qPkg)) {
        return sendJson(res, 400, { error: '유효하지 않은 패키지 이름입니다.' });
      }
      startDeployJob({ projectDir: qDir, branch: qBranch, packageName: qPkg });
      return sendJson(res, 202, { ok: true, job: deployJob });
    }

    if (req.method === 'POST' && pathname === '/api/deploy') {
      if (deployJob.running) {
        return sendJson(res, 409, { error: '이미 빌드·설치가 진행 중입니다.' });
      }
      const body = await readBody(req);
      const rawDir = String(body.projectDir || process.env.DEPLOY_PROJECT_DIR || '').trim();
      const branch = String(body.branch || 'dev').trim();
      const pkg = String(body.packageName || '').trim();
      if (!rawDir || !fs.existsSync(rawDir) || !fs.statSync(rawDir).isDirectory()) {
        return sendJson(res, 400, { error: '유효한 프로젝트 폴더 경로를 입력해 주세요.' });
      }
      if (!/^[a-zA-Z0-9._\-/]+$/.test(branch)) {
        return sendJson(res, 400, { error: '유효하지 않은 브랜치 이름입니다.' });
      }
      if (pkg && !/^[a-zA-Z][a-zA-Z0-9_.]*$/.test(pkg)) {
        return sendJson(res, 400, { error: '유효하지 않은 패키지 이름입니다.' });
      }
      startDeployJob({ projectDir: rawDir, branch, packageName: pkg });
      return sendJson(res, 202, { ok: true, job: deployJob });
    }

    if (req.method === 'GET' && pathname === '/api/system') {
      const nets = os.networkInterfaces();
      const interfaces = [];
      for (const name of Object.keys(nets)) {
        if (/wsl|hyper-v|virtual|loopback/i.test(name)) continue;
        for (const net of nets[name] || []) {
          if (net.family === 'IPv4' && !net.internal) {
            interfaces.push({
              name,
              ip: net.address,
              mac: net.mac ? net.mac.toUpperCase().replace(/:/g, '-') : '',
            });
          }
        }
      }
      return sendJson(res, 200, {
        ok: true,
        hostname: os.hostname(),
        port: currentConfig.port || 4500,
        serverVersion: SERVER_VERSION,
        pid: process.pid,
        uptimeSec: Math.floor((Date.now() - SERVER_STARTED_AT) / 1000),
        interfaces,
      });
    }

    if (req.method === 'POST' && pathname === '/api/power') {
      try {
        const body = await readBody(req);
        const action = String(body.action || '').toLowerCase();
        if (action === 'shutdown') {
          execFile('shutdown', ['/s', '/t', '10', '/c', 'agy 리모컨에서 PC 종료를 요청했습니다.'], { windowsHide: true }, () => {});
          return sendJson(res, 200, { ok: true, message: '10초 후 PC가 종료됩니다. (취소 가능)' });
        }
        if (action === 'cancel') {
          execFile('shutdown', ['/a'], { windowsHide: true }, (err) => {
            if (err) return sendJson(res, 200, { ok: true, message: '취소할 종료 예약이 없습니다.' });
            return sendJson(res, 200, { ok: true, message: 'PC 종료 예약이 취소되었습니다.' });
          });
          return;
        }
        if (action === 'sleep') {
          execFile('rundll32.exe', ['powrprof.dll,SetSuspendState', '0,1,0'], { windowsHide: true }, () => {});
          return sendJson(res, 200, { ok: true, message: 'PC를 절전 모드로 전환합니다.' });
        }
        if (action === 'restart') {
          saveSessionsSoon();
          const serverScript = path.join(__dirname, 'server.js');
          const nodeExec = process.execPath;
          const workDir = __dirname;
          const oldPid = process.pid;

          sendJson(res, 200, { ok: true, oldPid, message: '서버를 안전하게 재시작합니다...' });

          setTimeout(() => {
            try {
              // Spawn a tiny detached watcher that waits for this process to exit, then starts a fresh node server.js
              const launcher = `
                setTimeout(() => {
                  const { spawn } = require('child_process');
                  const c = spawn(${JSON.stringify(nodeExec)}, [${JSON.stringify(serverScript)}], {
                    cwd: ${JSON.stringify(workDir)},
                    detached: true,
                    stdio: 'ignore',
                    windowsHide: true,
                  });
                  c.unref();
                  process.exit(0);
                }, 900);
              `;
              const helper = spawn(nodeExec, ['-e', launcher], {
                cwd: workDir,
                detached: true,
                stdio: 'ignore',
                windowsHide: true,
              });
              helper.unref();
            } catch {}

            try {
              server.close(() => process.exit(0));
            } catch {
              process.exit(0);
            }
            setTimeout(() => process.exit(0), 600);
          }, 200);
          return;
        }
        if (action === 'reset-stuck') {
          for (const [, s] of sessions.entries()) {
            if (s.demoTimer) {
              clearInterval(s.demoTimer);
              s.demoTimer = null;
            }
            if (s.process) {
              try { s.process.kill(); } catch {}
              s.process = null;
            }
            s.busy = false;
            s.startedAt = 0;
            s.statusText = '대기';
            s.lastStatus = 'idle';
          }
          saveSessionsSoon();
          emitState();
          return sendJson(res, 200, { ok: true, message: '모든 방의 실행 상태를 초기화했습니다.' });
        }
        return sendJson(res, 400, { error: '지원하지 않는 전원 명령입니다.' });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    return sendJson(res, 404, { error: '알 수 없는 API입니다.' });
  }

  serveStatic(pathname, res);
});

const initialConfig = loadConfig();
const port = initialConfig.port || 4500;
const host = initialConfig.host || '0.0.0.0';

async function refreshAllAccountMeta() {
  const currentConfig = loadConfig();
  await Promise.all(
    currentConfig.accounts.map(async (acc) => {
      const s = getSession(acc);
      const tasks = [
        fetchAccountUsage(acc),
        fetchModelsForAccount(acc),
      ];
      if (!acc.email && !s.detectedEmail && acc.mode === 'cli') {
        tasks.push(detectAccountEmail(acc));
      }
      const [usage, , foundEmail] = await Promise.all(tasks);
      s.usage = usage;
      if (foundEmail && !s.detectedEmail) {
        s.detectedEmail = foundEmail;
        saveSessionsDebounced();
      }
    })
  );
  emitState();
}

function warmUpAllCliServers() {
  const currentConfig = loadConfig();
  for (const acc of currentConfig.accounts) {
    if (acc.mode === 'cli') {
      warmUpCliServer(acc).catch(() => {});
    }
  }
}


let activeDeployChild = null;
let deployCancelRequested = false;

const deployJob = {
  running: false,
  status: 'idle',
  startedAt: null,
  endedAt: null,
  branch: 'dev',
  projectDir: '',
  packageName: '',
  exitCode: null,
  log: [],
};

function appendDeployLog(line) {
  const clean = String(line || '').replace(/\r/g, '');
  if (!clean) return;
  for (const part of clean.split('\n')) {
    if (!part) continue;
    deployJob.log.push(part);
  }
  if (deployJob.log.length > 200) {
    deployJob.log = deployJob.log.slice(-200);
  }
}

function resolveAdbBinary() {
  if (process.platform === 'win32' && process.env.LOCALAPPDATA) {
    const sdkAdb = path.join(process.env.LOCALAPPDATA, 'Android', 'Sdk', 'platform-tools', 'adb.exe');
    if (fs.existsSync(sdkAdb)) return sdkAdb;
  }
  return 'adb';
}

function runStepCmd(cmd, args, cwd) {
  return new Promise((resolve) => {
    appendDeployLog(`> ${cmd} ${args.join(' ')}`);
    const child = spawn(cmd, args, { cwd, shell: false, windowsHide: true });
    activeDeployChild = child;
    child.stdout.on('data', (d) => appendDeployLog(d.toString('utf8')));
    child.stderr.on('data', (d) => appendDeployLog(d.toString('utf8')));
    child.on('error', (err) => {
      if (activeDeployChild === child) activeDeployChild = null;
      appendDeployLog(`[ERROR] ${err.message}`);
      resolve(-1);
    });
    child.on('close', (code) => {
      if (activeDeployChild === child) activeDeployChild = null;
      resolve(code ?? -1);
    });
  });
}

async function startDeployJob({ projectDir, branch, packageName }) {
  deployCancelRequested = false;
  deployJob.running = true;
  deployJob.status = 'running';
  deployJob.startedAt = new Date().toISOString();
  deployJob.endedAt = null;
  deployJob.branch = branch;
  deployJob.projectDir = projectDir;
  deployJob.packageName = packageName;
  deployJob.exitCode = null;
  deployJob.log = [`[START] ${branch} @ ${projectDir}`];

  try {
    let code = await runStepCmd('git', ['pull', '--ff-only', 'origin', branch], projectDir);
    if (code !== 0) throw new Error(`git pull failed (exit ${code})`);

    const isWin = process.platform === 'win32';
    const gradlew = isWin ? path.join(projectDir, 'gradlew.bat') : path.join(projectDir, 'gradlew');
    const apkPath = path.join(projectDir, 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
    if (!fs.existsSync(gradlew)) throw new Error(`gradlew not found: ${gradlew}`);

    if (isWin) {
      code = await runStepCmd('cmd.exe', ['/c', gradlew, ':app:assembleDebug', '--build-cache', '--parallel'], projectDir);
    } else {
      code = await runStepCmd(gradlew, [':app:assembleDebug', '--build-cache', '--parallel'], projectDir);
    }
    if (code !== 0) throw new Error(`Gradle build failed (exit ${code})`);
    if (!fs.existsSync(apkPath)) throw new Error(`APK not found: ${apkPath}`);

    const adb = resolveAdbBinary();
    code = await runStepCmd(adb, ['install', '-r', '-t', apkPath], projectDir);
    if (code !== 0) throw new Error(`ADB install failed (exit ${code})`);

    if (packageName) {
      await runStepCmd(adb, ['shell', 'monkey', '-p', packageName, '-c', 'android.intent.category.LAUNCHER', '1'], projectDir);
    }

    deployJob.status = 'success';
    deployJob.exitCode = 0;
    appendDeployLog('[DONE] 빌드·설치 완료!');
  } catch (err) {
    if (deployCancelRequested) {
      deployJob.status = 'cancelled';
      deployJob.exitCode = -2;
      appendDeployLog('[CANCELLED] 빌드·설치가 중지되었습니다.');
    } else {
      deployJob.status = 'failed';
      deployJob.exitCode = 1;
      appendDeployLog(`[FAILED] ${err.message}`);
    }
  } finally {
    activeDeployChild = null;
    deployCancelRequested = false;
    deployJob.running = false;
    deployJob.endedAt = new Date().toISOString();
  }
}

server.listen(port, host, () => {
  console.log('==========================================');
  console.log(`  agy 리모컨 ${SERVER_VERSION} 실행됨!`);
  console.log(`  컴퓨터에서 열기: http://localhost:${port}`);
  const ips = getLocalIps();
  if (ips.length) {
    console.log('  같은 와이파이(폰)에서 열기:');
    for (const ip of ips) {
      console.log(`    http://${ip.address}:${port}  (${ip.name})`);
    }
  }
  console.log('  끄려면 Ctrl + C 또는 stop.bat 을 실행하세요.');
  console.log('==========================================');
  cleanupOldUploads(UPLOADS_DIR, 7);
  setInterval(() => cleanupOldUploads(UPLOADS_DIR, 7), 6 * 60 * 60 * 1000).unref();
  refreshAllAccountMeta().catch(() => {});
  warmUpAllCliServers();
  setInterval(() => refreshAllAccountMeta().catch(() => {}), 5 * 60 * 1000).unref();
});

let shuttingDown = false;
function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  if (saveSessionsTimer) {
    clearTimeout(saveSessionsTimer);
    saveSessionsTimer = null;
  }
  saveSessionsSoon();
  for (const s of sessions.values()) {
    if (s.demoTimer) {
      clearInterval(s.demoTimer);
      s.demoTimer = null;
    }
    if (s.process) {
      try { s.process.kill(); } catch {}
      s.process = null;
    }
  }
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1000).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
