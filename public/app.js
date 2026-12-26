let accounts = [];
let projects = [];
let models = [];
let currentId = '';
let editingRoomId = '';
let pin = localStorage.getItem('agy_remote_pin') || '';
let notifyEnabled = localStorage.getItem('agy_remote_notify') === '1';
let theme = localStorage.getItem('agy_remote_theme') || 'dark';
let serverVersion = '';
let eventSource = null;
let lastMacAddress = '';
let tickTimer = null;
let pendingAttachments = [];
let lastRenderedKeys = [];
let lastRenderedThreadId = '';

const expandedProgressIds = new Set();
let slashSelectedIdx = -1;
let slashCurrentHits = [];
let usageModalAccId = '';
let confirmResolver = null;
const appRoot = document.querySelector('.app');
const scrollBottomBtn = document.getElementById('scrollBottomBtn');
const dropOverlay = document.getElementById('dropOverlay');
const usageModal = document.getElementById('usageModal');
const usageModalTitle = document.getElementById('usageModalTitle');
const usageModalBody = document.getElementById('usageModalBody');
const usageModalRefreshBtn = document.getElementById('usageModalRefreshBtn');
const closeUsageBtn = document.getElementById('closeUsageBtn');
const confirmModal = document.getElementById('confirmModal');
const confirmTitle = document.getElementById('confirmTitle');
const confirmDesc = document.getElementById('confirmDesc');
const confirmCancelBtn = document.getElementById('confirmCancelBtn');
const confirmOkBtn = document.getElementById('confirmOkBtn');
const threadSearchInput = document.getElementById('threadSearchInput');
const refreshCliServersBtn = document.getElementById('refreshCliServersBtn');
const cliServersList = document.getElementById('cliServersList');
const inputModal = document.getElementById('inputModal');
const inputModalTitle = document.getElementById('inputModalTitle');
const inputModalField = document.getElementById('inputModalField');
const inputModalCancelBtn = document.getElementById('inputModalCancelBtn');
const inputModalOkBtn = document.getElementById('inputModalOkBtn');
let inputResolver = null;
let cachedThreadsPayload = null;
let lastRoomMessages = [];
let chatSearchMatches = [];
let chatSearchCursor = -1;
let sseWasOffline = false;
let verboseSteps = localStorage.getItem('agy_remote_verbose') === '1';
const DEFAULT_QUICK_PROMPTS = [
  { label: '상태 확인', text: '지금 상태 간단히 알려줘' },
  { label: '계속 진행', text: '계속 진행해줘' },
  { label: '네', text: '네, 그대로 진행해줘' },
  { label: '아니오', text: '아니오, 잠시 멈춰줘' },
];
const handoffBtn = document.getElementById('handoffBtn');
const handoffModal = document.getElementById('handoffModal');
const handoffList = document.getElementById('handoffList');
const closeHandoffBtn = document.getElementById('closeHandoffBtn');
const chatSearchBtn = document.getElementById('chatSearchBtn');
const chatSearchBar = document.getElementById('chatSearchBar');
const chatSearchInput = document.getElementById('chatSearchInput');
const chatSearchCount = document.getElementById('chatSearchCount');
const chatSearchPrevBtn = document.getElementById('chatSearchPrevBtn');
const chatSearchNextBtn = document.getElementById('chatSearchNextBtn');
const chatSearchCloseBtn = document.getElementById('chatSearchCloseBtn');
const artifactsBtn = document.getElementById('artifactsBtn');
const verboseToggleBtn = document.getElementById('verboseToggleBtn');
const artifactsModal = document.getElementById('artifactsModal');
const artifactsBody = document.getElementById('artifactsBody');
const closeArtifactsBtn = document.getElementById('closeArtifactsBtn');
const connBanner = document.getElementById('connBanner');
const quickBar = document.getElementById('quickBar');
const quickModal = document.getElementById('quickModal');
const quickEditorInput = document.getElementById('quickEditorInput');
const closeQuickBtn = document.getElementById('closeQuickBtn');
const saveQuickBtn = document.getElementById('saveQuickBtn');
const resetQuickBtn = document.getElementById('resetQuickBtn');

const headerTitle = document.getElementById('headerTitle');
const headerTabs = document.getElementById('headerTabs');
const homeBtn = document.getElementById('homeBtn');
const themeBtn = document.getElementById('themeBtn');
const themeIcon = document.getElementById('themeIcon');
const themeColorMeta = document.getElementById('themeColorMeta');
const powerBtn = document.getElementById('powerBtn');
const powerModal = document.getElementById('powerModal');
const closePowerBtn = document.getElementById('closePowerBtn');
const powerInfoBox = document.getElementById('powerInfoBox');
const copyMacBtn = document.getElementById('copyMacBtn');
const powerRestartBtn = document.getElementById('powerRestartBtn');
const powerResetStuckBtn = document.getElementById('powerResetStuckBtn');
const powerReloadUiBtn = document.getElementById('powerReloadUiBtn');
const powerSleepBtn = document.getElementById('powerSleepBtn');
const powerShutdownBtn = document.getElementById('powerShutdownBtn');
const powerCancelBtn = document.getElementById('powerCancelBtn');
const notifyBtn = document.getElementById('notifyBtn');
const threadsBtn = document.getElementById('threadsBtn');
const threadsBadge = document.getElementById('threadsBadge');
const roomSettingsBtn = document.getElementById('roomSettingsBtn');
const diffBtn = document.getElementById('diffBtn');
const stopBtn = document.getElementById('stopBtn');
const dashboardView = document.getElementById('dashboardView');
const roomView = document.getElementById('roomView');
const connDot = document.getElementById('connDot');
const connStatus = document.getElementById('connStatus');
const roomCountLabel = document.getElementById('roomCountLabel');
const cardList = document.getElementById('cardList');
const addRoomBtn = document.getElementById('addRoomBtn');
const refreshAllUsageBtn = document.getElementById('refreshAllUsageBtn');

const projectSelect = document.getElementById('projectSelect');
const modelSelect = document.getElementById('modelSelect');
const effortSelect = document.getElementById('effortSelect');
const metaMoreBtn = document.getElementById('metaMoreBtn');
const roomMetaExtra = document.getElementById('roomMetaExtra');
const modeSelect = document.getElementById('modeSelect');
const sandboxPill = document.getElementById('sandboxPill');
const roomStatusPill = document.getElementById('roomStatusPill');
const skipPermPill = document.getElementById('skipPermPill');
const usagePill = document.getElementById('usagePill');
const chatEl = document.getElementById('chat');
const queueBar = document.getElementById('queueBar');
const queueText = document.getElementById('queueText');
const sendNowQueueBtn = document.getElementById('sendNowQueueBtn');
const clearQueueBtn = document.getElementById('clearQueueBtn');
const attachBar = document.getElementById('attachBar');
const attachBtn = document.getElementById('attachBtn');
const attachInput = document.getElementById('attachInput');
const inputEl = document.getElementById('input');
const slashMenu = document.getElementById('slashMenu');
const sendBtn = document.getElementById('sendBtn');

const threadsModal = document.getElementById('threadsModal');
const threadsBody = document.getElementById('threadsBody');
const newThreadBtn = document.getElementById('newThreadBtn');
const closeThreadsBtn = document.getElementById('closeThreadsBtn');

const settingsModal = document.getElementById('settingsModal');
const settingsTitle = document.getElementById('settingsTitle');
const closeSettingsBtn = document.getElementById('closeSettingsBtn');
const saveSettingsBtn = document.getElementById('saveSettingsBtn');
const deleteRoomBtn = document.getElementById('deleteRoomBtn');

const diffModal = document.getElementById('diffModal');
const diffBody = document.getElementById('diffBody');
const closeDiffBtn = document.getElementById('closeDiffBtn');
const toastEl = document.getElementById('toast');
const toastDot = document.getElementById('toastDot');
const toastTitle = document.getElementById('toastTitle');
const toastBody = document.getElementById('toastBody');
const pinOverlay = document.getElementById('pinOverlay');
const pinInput = document.getElementById('pinInput');
const pinSaveBtn = document.getElementById('pinSaveBtn');

const SVG_SEND = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>';
const SVG_SUN = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>';
const SVG_MOON = '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>';

const SLASH_COMMANDS = [
  { cmd: '/status', desc: '현재 방 설정 요약 (0 토큰)', instant: true },
  { cmd: '/usage', desc: '사용량 조회 (0 토큰)', instant: true },
  { cmd: '/models', desc: '모델 목록 보기 (0 토큰)', instant: true },
  { cmd: '/model ', desc: '모델 변경 (0 토큰)', instant: false },
  { cmd: '/effort ', desc: '강도 변경 none~max (0 토큰)', instant: false },
  { cmd: '/mode ', desc: '실행 모드 auto/accept-edits/plan', instant: false },
  { cmd: '/sandbox ', desc: '샌드박스 on/off (--sandbox)', instant: false },
  { cmd: '/agents', desc: '에이전트 목록 보기 (0 토큰)', instant: true },
  { cmd: '/agent ', desc: '에이전트 지정 (--agent)', instant: false },
  { cmd: '/mcp', desc: 'MCP 서버 목록 (0 토큰)', instant: true },
  { cmd: '/plugins', desc: '설치된 플러그인 목록 (0 토큰)', instant: true },
  { cmd: '/history', desc: 'CLI 저장 대화 목록 (0 토큰)', instant: true },
  { cmd: '/resume ', desc: 'CLI 대화 ID로 이어하기', instant: false },
  { cmd: '/compact', desc: '대화 파일 용량 줄이기 (0 토큰)', instant: true },
  { cmd: '/diff', desc: 'Git 변경 파일 보기 (0 토큰)', instant: true },
  { cmd: '/changelog', desc: 'CLI 변경 사항 보기 (0 토큰)', instant: true },
  { cmd: '/new', desc: '새 대화 시작 (0 토큰)', instant: true },
  { cmd: '/help', desc: '명령어 도움말 (0 토큰)', instant: true },
];

// Mobile soft-keyboard height adjustment
function syncViewportHeight() {
  const h = window.visualViewport ? window.visualViewport.height : window.innerHeight;
  document.documentElement.style.setProperty('--vvh', `${Math.round(h)}px`);
}
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', syncViewportHeight);
  window.visualViewport.addEventListener('scroll', syncViewportHeight);
}
window.addEventListener('resize', syncViewportHeight);
syncViewportHeight();

function applyTheme(t) {
  theme = t === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('agy_remote_theme', theme);
  themeIcon.innerHTML = theme === 'light' ? SVG_MOON : SVG_SUN;
  themeColorMeta.setAttribute('content', theme === 'light' ? '#f2f2f7' : '#070709');
}

function openModal(el) {
  el.style.display = 'flex';
  requestAnimationFrame(() => el.classList.add('open'));
}

function closeModal(el) {
  el.classList.remove('open');
  setTimeout(() => {
    if (!el.classList.contains('open')) el.style.display = 'none';
  }, 220);
}

function showConfirm(desc, { title = '확인', okText = '확인', danger = false } = {}) {
  return new Promise((resolve) => {
    if (confirmResolver) confirmResolver(false);
    confirmResolver = resolve;
    confirmTitle.textContent = title;
    confirmDesc.textContent = desc;
    confirmOkBtn.textContent = okText;
    confirmOkBtn.className = danger ? 'btn danger' : 'btn primary';
    openModal(confirmModal);
  });
}

function resolveConfirm(result) {
  const r = confirmResolver;
  confirmResolver = null;
  closeModal(confirmModal);
  if (r) r(result);
}

function hexToRgba(hex, alpha = 0.14) {
  const clean = String(hex || '').replace('#', '').trim();
  if (!/^[0-9a-f]{6}$/i.test(clean)) return `rgba(10, 132, 255, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function showInput(title, defaultValue = '', placeholder = '') {
  return new Promise((resolve) => {
    if (inputResolver) inputResolver(null);
    inputResolver = resolve;
    inputModalTitle.textContent = title;
    inputModalField.value = defaultValue;
    inputModalField.placeholder = placeholder;
    openModal(inputModal);
    setTimeout(() => { inputModalField.focus(); inputModalField.select(); }, 80);
  });
}

function resolveInput(val) {
  const r = inputResolver;
  inputResolver = null;
  closeModal(inputModal);
  if (r) r(val);
}

function updateDocumentTitle() {
  const runningCount = accounts.filter((a) => a.busy).length;
  const unreadCount = accounts.reduce((sum, a) => sum + (Number(a.unread) || 0), 0);
  const currentAcc = currentId ? accounts.find((a) => a.id === currentId) : null;
  const base = currentAcc ? `${shortRoomName(currentAcc.name)} · agy 리모컨` : 'agy 리모컨';
  const tags = [];
  if (runningCount > 0) tags.push(`작업 중 ${runningCount}`);
  if (unreadCount > 0) tags.push(`새 답장 ${unreadCount}`);
  document.title = tags.length ? `(${tags.join(' · ')}) ${base}` : base;
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stripMarkdown(raw) {
  return String(raw || '')
    .replace(/```[\s\S]*?```/g, '[코드]')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[#>*_`~]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function renderPreviewMarkdown(raw) {
  const clean = String(raw || '')
    .replace(/```[\s\S]*?```/g, ' [코드] ')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/^\s*[-*]\s+/gm, '• ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
  let s = escapeHtml(clean);
  s = s.replace(/\[([^\]]+)\]\((file:\/\/[^\s)]+)\)/g, '$1');
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '$1');
  s = s.replace(/`([^`]+)`/g, '<code class="inline">$1</code>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  return s;
}

function showToast(title, body = '', kind = 'info') {
  const cleanTitle = stripMarkdown(title);
  const cleanBody = stripMarkdown(body);
  toastDot.className = 'toast-dot ' + (kind || 'info');
  toastTitle.textContent = cleanTitle;
  toastBody.textContent = cleanBody;
  toastBody.style.display = cleanBody ? 'block' : 'none';
  toastEl.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => { toastEl.classList.remove('show'); }, cleanBody ? 3600 : 2800);
}

function highlightCode(raw) {
  const esc = escapeHtml(raw);
  const tokenRe = /(\/\/[^\n]*|#[^\n]*|\"(?:\\.|[^\"\\])*\"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b(?:const|let|var|function|return|if|else|for|while|async|await|try|catch|class|import|export|from|default|new|def|elif|True|False|None|true|false|null|undefined)\b|\b\d+(?:\.\d+)?\b)/g;
  return esc.replace(tokenRe, (m) => {
    if (m.startsWith('//') || m.startsWith('#')) return `<span class="tok-com">${m}</span>`;
    if (m.startsWith('&quot;') || m.startsWith('&#39;') || m.startsWith('`') || m.startsWith('"') || m.startsWith("'")) return `<span class="tok-str">${m}</span>`;
    if (/^\d/.test(m)) return `<span class="tok-num">${m}</span>`;
    return `<span class="tok-kw">${m}</span>`;
  });
}

function formatDurationKo(raw) {
  const m = String(raw || '').match(/Resets?\s+in\s+(?:(\d+)d)?(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?/i);
  if (!m) return '';
  let totalSec = (Number(m[1] || 0) * 86400) + (Number(m[2] || 0) * 3600) + (Number(m[3] || 0) * 60) + Number(m[4] || 0);
  if (!totalSec) return '';
  const days = Math.floor(totalSec / 86400);
  totalSec %= 86400;
  const hrs = Math.floor(totalSec / 3600);
  totalSec %= 3600;
  const mins = Math.floor(totalSec / 60);
  const parts = [];
  if (days) parts.push(`${days}일`);
  if (hrs) parts.push(`${hrs}시간`);
  if (mins && !days) parts.push(`${mins}분`);
  else if (mins && days && hrs < 24) parts.push(`${mins}분`);
  if (!parts.length) parts.push('잠시 후');
  return `${parts.join(' ')} 후 리셋`;
}

function parseAgyError(text) {
  const raw = String(text || '').trim();
  if (!raw) return null;
  let json = null;
  const agyMatch = raw.match(/AGY_ERROR:\s*(\{[\s\S]*\})/);
  if (agyMatch) {
    try { json = JSON.parse(agyMatch[1]); } catch {}
  }
  const hasQuotaHint = /individual quota reached|resource_exhausted|quota exceeded/i.test(raw);
  const hasErrorHint = Boolean(json) || (hasQuotaHint && /^error:/i.test(raw));
  if (!hasErrorHint) return null;

  const status = (json && json.status) || (hasQuotaHint ? 'RESOURCE_EXHAUSTED' : 'ERROR');
  const code = json && json.error_code != null ? String(json.error_code) : (hasQuotaHint ? '429' : '');
  const shortErr = (json && json.short_error) || raw.split(/AGY_ERROR:/)[0].replace(/^error:\s*/i, '').trim();
  const isQuota = /RESOURCE_EXHAUSTED|quota/i.test(`${status} ${shortErr}`) || code === '429';
  const isAuth = /UNAUTHENTICATED|auth|login/i.test(`${status} ${shortErr}`) || code === '401';
  const isOverload = /UNAVAILABLE|overload/i.test(`${status} ${shortErr}`) || code === '503';

  let title = '오류가 발생했습니다';
  if (isQuota) title = '개인 사용 한도에 도달했습니다';
  else if (isOverload) title = '모델 서버가 일시적으로 혼잡합니다';
  else if (isAuth) title = '계정 인증이 필요합니다';

  const badge = [code, isQuota ? '한도 초과' : (isOverload ? '일시 과부하' : (isAuth ? '인증 오류' : status))].filter(Boolean).join(' · ');
  const resetText = formatDurationKo(`${shortErr} ${raw}`);
  const cleanMsg = shortErr
    .replace(/^[A-Z_]+\s*\(code\s*\d+\):\s*/i, '')
    .replace(/Resets?\s+in\s+[^.]+\.?/i, '')
    .trim();
  const errorId = (json && json.error_id) || '';
  return { raw, badge, title, cleanMsg, resetText, isQuota, errorId, retryable: Boolean(json && json.retryable) };
}

function buildAgyErrorElement(info) {
  const card = document.createElement('div');
  card.className = 'agy-err-card' + (info.isQuota ? ' quota' : '');

  const head = document.createElement('div');
  head.className = 'agy-err-head';
  head.innerHTML = `<span class="agy-err-badge">${escapeHtml(info.badge)}</span>${info.resetText ? `<span class="agy-err-reset">↻ ${escapeHtml(info.resetText)}</span>` : ''}`;
  card.appendChild(head);

  const titleEl = document.createElement('div');
  titleEl.className = 'agy-err-title';
  titleEl.textContent = info.title;
  card.appendChild(titleEl);

  if (info.cleanMsg) {
    const msgEl = document.createElement('div');
    msgEl.className = 'agy-err-msg';
    msgEl.textContent = info.cleanMsg;
    card.appendChild(msgEl);
  }

  const actions = document.createElement('div');
  actions.className = 'agy-err-actions';

  if (info.isQuota && accounts.length > 1) {
    const handoffAction = document.createElement('button');
    handoffAction.type = 'button';
    handoffAction.className = 'btn primary';
    handoffAction.style.cssText = 'padding:5px 11px;font-size:12px;';
    handoffAction.textContent = '↪ 다른 방으로 바통 터치';
    handoffAction.onclick = () => openHandoffModal();
    actions.appendChild(handoffAction);
  }

  const rawBtn = document.createElement('button');
  rawBtn.type = 'button';
  rawBtn.className = 'msg-act-btn';
  rawBtn.textContent = '원본 오류 보기';

  const rawBox = document.createElement('div');
  rawBox.className = 'agy-err-raw';
  rawBox.textContent = info.raw + (info.errorId ? `\nerror_id: ${info.errorId}` : '');

  rawBtn.onclick = () => {
    const opened = rawBox.classList.toggle('open');
    rawBtn.textContent = opened ? '원본 숨기기' : '원본 오류 보기';
  };
  actions.appendChild(rawBtn);
  card.appendChild(actions);
  card.appendChild(rawBox);
  return card;
}

function renderMarkdown(raw) {
  const text = String(raw || '');
  const codeBlocks = [];
  const placeholder = text.replace(/```([a-zA-Z0-9_-]*)\r?\n([\s\S]*?)```/g, (_, lang, code) => {
    const idx = codeBlocks.length;
    codeBlocks.push({ lang: lang || 'code', code });
    return `@@CODEBLOCK_${idx}@@`;
  });

  const lines = placeholder.split(/\r?\n/);
  let html = '';
  let listType = '';

  function closeList() {
    if (listType) {
      html += `</${listType}>`;
      listType = '';
    }
  }

  function isTableRow(ln) {
    return /^\s*\|.+\|\s*$/.test(ln || '');
  }
  function isTableSep(ln) {
    return /^\s*\|[\s:|-]+\|\s*$/.test(ln || '') && (ln || '').includes('-');
  }
  function splitCells(ln) {
    return ln.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
  }

  function inlineFmt(str) {
    let s = escapeHtml(str);
    s = s.replace(/`([^`]+)`/g, '<code class="inline">$1</code>');
    s = s.replace(/~~([^~]+)~~/g, '<del>$1</del>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?]|$)/g, '$1<em>$2</em>');
    s = s.replace(/\[([^\]]+)\]\((file:\/\/[^\s)]+)\)/g, (_, label, url) => {
      const rawPath = url.replace(/^file:\/\//, '');
      let cleanPath = rawPath;
      try { cleanPath = decodeURIComponent(rawPath); } catch {}
      const encPath = encodeURIComponent(cleanPath);
      return `<span class="file-chip" data-file-path="${encPath}" title="${escapeHtml(cleanPath)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>${label}</span>`;
    });
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    return s;
  }

  for (let li = 0; li < lines.length; li++) {
    const line = lines[li];
    const cbMatch = line.trim().match(/^@@CODEBLOCK_(\d+)@@$/);
    if (cbMatch) {
      closeList();
      const cb = codeBlocks[Number(cbMatch[1])];
      const encoded = encodeURIComponent(cb.code);
      html += `<div class="code-wrap"><div class="code-head"><span>${escapeHtml(cb.lang)}</span><button class="copy-btn" data-copy="${encoded}">복사</button></div><pre>${highlightCode(cb.code)}</pre></div>`;
      continue;
    }
    if (/^\s*[-*]\s+/.test(line)) {
      if (listType !== 'ul') { closeList(); html += '<ul>'; listType = 'ul'; }
      html += `<li>${inlineFmt(line.replace(/^\s*[-*]\s+/, ''))}</li>`;
      continue;
    }
    if (/^\s*\d+\.\s+/.test(line)) {
      if (listType !== 'ol') { closeList(); html += '<ol>'; listType = 'ol'; }
      html += `<li>${inlineFmt(line.replace(/^\s*\d+\.\s+/, ''))}</li>`;
      continue;
    }
    closeList();

    if (/^\s*([-*_]){3,}\s*$/.test(line)) {
      html += '<hr />';
    } else if (isTableRow(line) && isTableSep(lines[li + 1])) {
      const headers = splitCells(line);
      let tbl = '<div class="md-table-wrap"><table class="md-table"><thead><tr>';
      tbl += headers.map((h) => `<th>${inlineFmt(h)}</th>`).join('');
      tbl += '</tr></thead><tbody>';
      li += 2;
      while (li < lines.length && isTableRow(lines[li])) {
        const cells = splitCells(lines[li]);
        tbl += '<tr>' + headers.map((_, ci) => `<td>${inlineFmt(cells[ci] || '')}</td>`).join('') + '</tr>';
        li++;
      }
      li--;
      tbl += '</tbody></table></div>';
      html += tbl;
    } else if (/^>\s?/.test(line)) {
      html += `<blockquote>${inlineFmt(line.replace(/^>\s?/, ''))}</blockquote>`;
    } else if (/^###\s+/.test(line)) {
      html += `<h3>${inlineFmt(line.replace(/^###\s+/, ''))}</h3>`;
    } else if (/^##\s+/.test(line)) {
      html += `<h2>${inlineFmt(line.replace(/^##\s+/, ''))}</h2>`;
    } else if (/^#\s+/.test(line)) {
      html += `<h1>${inlineFmt(line.replace(/^#\s+/, ''))}</h1>`;
    } else if (line.trim() === '') {
      html += '<div style="height:5px;"></div>';
    } else {
      html += `<p>${inlineFmt(line)}</p>`;
    }
  }
  closeList();
  return html;
}

function pickSlashCommand(h) {
  slashMenu.style.display = 'none';
  slashSelectedIdx = -1;
  slashCurrentHits = [];
  if (!h) return;
  if (h.instant) {
    sendText(h.cmd.trim());
  } else {
    inputEl.value = h.cmd;
    inputEl.focus();
  }
}

function renderSlashHighlight() {
  const items = slashMenu.querySelectorAll('.slash-item');
  items.forEach((el, i) => el.classList.toggle('selected', i === slashSelectedIdx));
}

function updateSlashMenu() {
  const val = inputEl.value;
  if (!val.startsWith('/') || val.includes('\n')) {
    slashMenu.style.display = 'none';
    slashSelectedIdx = -1;
    slashCurrentHits = [];
    return;
  }
  const q = val.toLowerCase();
  const hits = SLASH_COMMANDS.filter((c) => c.cmd.toLowerCase().startsWith(q));
  if (!hits.length) {
    slashMenu.style.display = 'none';
    slashSelectedIdx = -1;
    slashCurrentHits = [];
    return;
  }
  slashCurrentHits = hits;
  slashSelectedIdx = 0;
  slashMenu.innerHTML = '';
  hits.forEach((h, i) => {
    const div = document.createElement('div');
    div.className = 'slash-item' + (i === 0 ? ' selected' : '');
    div.innerHTML = `<span class="slash-cmd">${escapeHtml(h.cmd.trim())}</span><span class="slash-desc">${escapeHtml(h.desc)}</span>`;
    div.onclick = () => pickSlashCommand(h);
    slashMenu.appendChild(div);
  });
  slashMenu.style.display = 'block';
}

function updateNotifyBtn() {
  notifyBtn.classList.toggle('active', notifyEnabled);
  notifyBtn.title = notifyEnabled ? '완료 알림 켜짐' : '완료 알림 꺼짐';
}

function updateSendButton(busy) {
  sendBtn.disabled = false;
  sendBtn.innerHTML = SVG_SEND;
  sendBtn.title = busy ? '대기열에 추가' : '보내기';
  sendBtn.setAttribute('aria-label', busy ? '대기열에 추가' : '보내기');
  inputEl.placeholder = busy ? '진행 중에도 다음 메시지를 예약할 수 있어요' : '메시지 또는 /명령어 입력';
}

function updateQueueBar(queue) {
  const list = Array.isArray(queue) ? queue : [];
  if (!list.length) {
    queueBar.style.display = 'none';
    return;
  }
  queueBar.style.display = 'flex';
  queueText.textContent = `다음 실행 대기 ${list.length}개 · "${String(list[0].text || '').slice(0, 22)}"`;
}

function renderAttachBar() {
  if (!pendingAttachments.length) {
    attachBar.style.display = 'none';
    attachBar.innerHTML = '';
    return;
  }
  attachBar.style.display = 'flex';
  attachBar.innerHTML = '';
  pendingAttachments.forEach((att, idx) => {
    const chip = document.createElement('div');
    chip.className = 'attach-chip';
    if (att.previewUrl) {
      const img = document.createElement('img');
      img.src = att.previewUrl;
      chip.appendChild(img);
    }
    const label = document.createElement('span');
    label.textContent = att.name;
    chip.appendChild(label);
    const rm = document.createElement('button');
    rm.className = 'attach-remove';
    rm.type = 'button';
    rm.textContent = '×';
    rm.onclick = () => {
      pendingAttachments.splice(idx, 1);
      renderAttachBar();
    };
    chip.appendChild(rm);
    attachBar.appendChild(chip);
  });
}

async function api(url, options = {}) {
  const headers = Object.assign({}, options.headers || {});
  if (pin) headers['x-pin'] = pin;
  if (options.body) headers['Content-Type'] = 'application/json';
  const res = await fetch(url, Object.assign({}, options, { headers }));
  if (res.status === 401) {
    pinOverlay.style.display = 'flex';
    throw new Error('PIN 필요');
  }
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || '오류 발생');
  return data;
}

function barColor(pct) {
  if (pct == null) return '#0a84ff';
  if (pct <= 15) return '#ff453a';
  if (pct <= 35) return '#ff9f0a';
  return '#30d158';
}

function shortRoomName(name) {
  return String(name || '').split('·')[0].trim() || name;
}

function avatarInitial(name) {
  const clean = String(name || '').trim();
  const num = clean.match(/\d+/);
  if (num) return num[0];
  return clean ? clean.slice(0, 1).toUpperCase() : '?';
}

function formatElapsed(startedAt) {
  if (!startedAt) return '';
  const sec = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
  if (sec < 60) return `${sec}초`;
  return `${Math.floor(sec / 60)}분 ${sec % 60}초`;
}

function renderHeaderTabs() {
  if (!currentId) {
    headerTabs.style.display = 'none';
    headerTabs.innerHTML = '';
    return;
  }
  headerTabs.style.display = 'flex';
  headerTabs.innerHTML = '';
  for (const acc of accounts) {
    const btn = document.createElement('button');
    const isActive = acc.id === currentId;
    btn.className = 'h-tab' + (isActive ? ' active' : '') + (acc.busy ? ' running' : '');

    let pctText = '';
    if (acc.usage && acc.usage.ok && acc.usage.rows && acc.usage.rows.length) {
      const u = acc.usage.rows[0];
      if (u.remainingPct != null) pctText = `${Math.round(u.remainingPct)}%`;
    }
    const runHtml = acc.busy
      ? `<span data-tab-elapsed="${escapeHtml(acc.id)}" style="font-size:11px;color:var(--accent);font-weight:600;">${escapeHtml(formatElapsed(acc.startedAt) || '중')}</span>`
      : (pctText ? `<span style="font-size:11px;color:var(--muted);font-weight:600;">${escapeHtml(pctText)}</span>` : '');

    btn.innerHTML = `
      <span class="dot${acc.busy ? ' running' : ''}" style="width:7px;height:7px;background:${acc.busy ? 'var(--accent)' : escapeHtml(acc.color || '#0a84ff')}"></span>
      <span>${escapeHtml(shortRoomName(acc.name))}</span>
      ${runHtml}
      ${acc.unread ? `<span style="width:6px;height:6px;border-radius:50%;background:var(--accent);"></span>` : ''}
    `;
    btn.onclick = () => openRoom(acc.id);
    headerTabs.appendChild(btn);
  }

  const addBtn = document.createElement('button');
  addBtn.className = 'h-tab add-tab';
  addBtn.textContent = '+';
  addBtn.title = '새 방 추가';
  addBtn.onclick = () => openSettings(null);
  headerTabs.appendChild(addBtn);
}

function projectLabelForPath(cwd) {
  const p = projects.find((item) => String(item.path).toLowerCase() === String(cwd || '').toLowerCase());
  return p ? p.name : '';
}

function renderProjectSelects() {
  projectSelect.innerHTML = '';
  for (const p of projects) {
    const opt = document.createElement('option');
    opt.value = p.path;
    opt.textContent = p.name;
    projectSelect.appendChild(opt);
  }
  const presetWrap = document.getElementById('set_projPresets');
  if (presetWrap) {
    presetWrap.innerHTML = '';
    for (const p of projects) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn soft';
      b.style.padding = '4px 10px';
      b.style.fontSize = '12px';
      b.textContent = p.name;
      b.onclick = () => {
        document.getElementById('set_cwd').value = p.path;
      };
      presetWrap.appendChild(b);
    }
  }
}

function renderDashboard() {
  updateDocumentTitle();
  renderHeaderTabs();
  roomCountLabel.textContent = `${accounts.length}개`;
  cardList.innerHTML = '';

  if (!accounts.length) {
    const empty = document.createElement('div');
    empty.className = 'card empty-state';
    empty.textContent = '아직 연결된 방이 없습니다.\n오른쪽 위 "+ 새 방"을 눌러 시작해 보세요.';
    cardList.appendChild(empty);
    return;
  }

  for (const acc of accounts) {
    const card = document.createElement('div');
    card.className = 'card' + (acc.busy ? ' is-running' : '');
    card.style.setProperty('--card-glow', hexToRgba(acc.color || '#0a84ff', 0.14));

    const projName = projectLabelForPath(acc.cwd);
    const u = (acc.usage && acc.usage.ok && acc.usage.rows && acc.usage.rows.length) ? acc.usage.rows[0] : null;
    const pct = u && u.remainingPct != null ? Math.max(0, Math.min(100, Math.round(u.remainingPct))) : null;
    const pctColor = pct == null ? 'var(--muted)' : barColor(pct);

    const metaParts = [];
    if (projName) metaParts.push(projName);
    if (acc.planLabel) metaParts.push(acc.planLabel);
    if (acc.lastStatus === 'error' && !acc.busy) metaParts.push('오류');
    const resetLabel = u && u.resetAt ? formatResetCountdown(u.resetAt) : '';

    const subHtml = acc.busy
      ? `${escapeHtml(metaParts.length ? metaParts.join(' · ') + ' · ' : '')}<span data-card-elapsed="${escapeHtml(acc.id)}" style="color:var(--accent);font-weight:600;">실행 중 · ${escapeHtml(formatElapsed(acc.startedAt))}</span>`
      : escapeHtml(metaParts.join(' · ') || '대기 중');

    const emailHtml = acc.email
      ? `<div class="card-email" title="${escapeHtml(acc.email)}">✉ ${escapeHtml(acc.email)}</div>`
      : `<button type="button" class="card-email empty" data-set-email="${escapeHtml(acc.id)}">이메일 미설정 · 등록</button>`;

    const ringState = acc.busy ? 'running' : (acc.lastStatus === 'error' ? 'error' : (acc.mode === 'cli' ? '' : 'idle'));
    const bgColor = acc.color || '#0a84ff';

    const head = document.createElement('div');
    head.className = 'card-head';
    head.innerHTML = `
      <div style="display:flex;align-items:center;gap:12px;min-width:0;flex:1;">
        <div class="card-avatar" style="background:linear-gradient(145deg, ${escapeHtml(bgColor)}, ${escapeHtml(bgColor)}cc);">
          ${escapeHtml(avatarInitial(acc.name))}
          <span class="status-ring ${ringState}"></span>
        </div>
        <div style="min-width:0;flex:1;">
          <div class="card-name">${escapeHtml(acc.name)}</div>
          ${emailHtml}
          <div class="card-sub">${subHtml}</div>
          ${resetLabel ? `<div class="card-reset">↻ ${escapeHtml(resetLabel)}</div>` : ''}
        </div>
      </div>
      <div class="card-right">
        ${acc.unread ? `<span class="pill unread">${acc.unread}</span>` : ''}
        <button type="button" class="card-pct card-pct-btn" data-usage="${escapeHtml(acc.id)}" style="color:${pctColor};" title="사용량 상세">${pct != null ? pct + '%' : '—'}</button>
        <button class="card-more" data-edit="${escapeHtml(acc.id)}" title="설정" aria-label="설정">⋯</button>
      </div>
    `;
    const emailBtn = head.querySelector('[data-set-email]');
    if (emailBtn) {
      emailBtn.onclick = (e) => {
        e.stopPropagation();
        openSettings(acc);
      };
    }
    head.querySelector('[data-usage]').onclick = (e) => {
      e.stopPropagation();
      openUsageModal(acc.id);
    };
    head.querySelector('[data-edit]').onclick = (e) => {
      e.stopPropagation();
      openSettings(acc);
    };
    card.appendChild(head);

    if (pct != null) {
      const bar = document.createElement('div');
      bar.className = 'thin-bar';
      bar.innerHTML = `<div class="thin-bar-fill" style="width:${pct}%;background:${pctColor};"></div>`;
      card.appendChild(bar);
    }

    if (acc.busy && acc.statusText) {
      const liveEl = document.createElement('div');
      liveEl.className = 'card-live-step';
      liveEl.textContent = acc.statusText;
      card.appendChild(liveEl);
    }

    if (acc.preview && acc.preview !== '대화 없음') {
      const prev = document.createElement('div');
      prev.className = 'preview';
      prev.innerHTML = renderPreviewMarkdown(acc.preview);
      card.appendChild(prev);
    }

    card.onclick = () => openRoom(acc.id);
    cardList.appendChild(card);
  }
}

function syncRoomHeader() {
  updateDocumentTitle();
  renderHeaderTabs();
  const acc = accounts.find((a) => a.id === currentId);
  if (!acc) return;
  headerTitle.textContent = acc.name;
  renderProjectSelects();
  if (acc.cwd && !Array.from(projectSelect.options).some((o) => o.value.toLowerCase() === acc.cwd.toLowerCase())) {
    const customOpt = document.createElement('option');
    customOpt.value = acc.cwd;
    customOpt.textContent = acc.cwd.split(/[\\/]/).pop() || acc.cwd;
    projectSelect.appendChild(customOpt);
  }
  projectSelect.value = acc.cwd || '';
  modelSelect.value = acc.model || '';
  effortSelect.value = acc.effort || '';
  modeSelect.value = acc.cliMode || '';
  sandboxPill.textContent = acc.sandbox ? '샌드박스 ON' : '샌드박스 OFF';
  sandboxPill.className = 'pill ' + (acc.sandbox ? 'run' : '');
  skipPermPill.style.display = acc.skipPermissions ? 'inline-flex' : 'none';
  roomStatusPill.textContent = acc.busy
    ? `${acc.statusText || '실행 중'} · ${formatElapsed(acc.startedAt)}`
    : (acc.statusText || '대기');
  roomStatusPill.className = 'pill ' + (acc.busy ? 'run' : acc.lastStatus === 'error' ? 'err' : '');
  stopBtn.style.display = acc.busy ? 'inline-flex' : 'none';
  updateSendButton(acc.busy);
  threadsBadge.textContent = String(acc.threadCount || 1);

  if (acc.usage && acc.usage.ok && acc.usage.rows && acc.usage.rows.length) {
    const u = acc.usage.rows[0];
    usagePill.textContent = `남음 ${u.remainingText || '?'}`;
  } else {
    usagePill.textContent = '사용량';
  }
}

function bindBubbleInteractive(rootEl) {
  rootEl.querySelectorAll('.copy-btn').forEach((btn) => {
    btn.onclick = async () => {
      const code = decodeURIComponent(btn.getAttribute('data-copy') || '');
      try {
        await navigator.clipboard.writeText(code);
        btn.textContent = '복사됨';
        setTimeout(() => { btn.textContent = '복사'; }, 1400);
      } catch {
        showToast('복사 실패', '브라우저 권한을 확인해 주세요', 'error');
      }
    };
  });
  rootEl.querySelectorAll('.file-chip').forEach((chip) => {
    chip.onclick = async () => {
      const fp = decodeURIComponent(chip.getAttribute('data-file-path') || '');
      try {
        await navigator.clipboard.writeText(fp);
        showToast('파일 경로 복사됨', fp, 'done');
      } catch {
        showToast('파일 경로', fp, 'info');
      }
    };
  });
}

function buildMessageElement(m, idx, msgs, payload, lastBotIdx) {
  const div = document.createElement('div');
  div.className = 'msg ' + m.role + (m.queued ? ' queued' : '');
  div.dataset.msgId = m.id || `m-${idx}`;
  const isLiveBot = Boolean(payload.busy && idx === lastBotIdx && m.role === 'assistant');

  if (m.role === 'assistant' && ((Array.isArray(m.steps) && m.steps.length) || isLiveBot)) {
    const steps = Array.isArray(m.steps) ? m.steps : [];
    const pId = m.id || `m-${idx}`;
    const isCollapsed = !isLiveBot && !expandedProgressIds.has(pId);

    const card = document.createElement('div');
    card.className = 'progress-card' + (isCollapsed ? ' collapsed' : '');

    const head = document.createElement('div');
    head.className = 'progress-head';
    let titleTxt = payload.statusText || '작업 중...';
    if (!isLiveBot) {
      const sysCnt = steps.filter((s) => s && typeof s === 'object' && (s.type === 'system_message' || s.type === 'error_message')).length;
      const toolCnt = steps.length - sysCnt;
      if (sysCnt && toolCnt) titleTxt = `도구 ${toolCnt}개 · 알림 ${sysCnt}개`;
      else if (sysCnt) titleTxt = `알림 ${sysCnt}개`;
      else titleTxt = `도구 ${steps.length}개 실행됨`;
    }
    const liveTimerHtml = isLiveBot && payload.startedAt
      ? `<span class="p-live-timer" data-started-at="${Number(payload.startedAt)}">${formatElapsedShort(Date.now() - Number(payload.startedAt))}</span>`
      : '';
    head.innerHTML = `
      ${isLiveBot ? '<span class="progress-spinner"></span>' : '<span class="p-dot" style="margin-top:0;"></span>'}
      <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(titleTxt)}</span>
      ${liveTimerHtml}
      ${steps.length ? `<button type="button" class="p-toggle-badge${verboseSteps ? ' active' : ''}" data-ctrl-o="1" title="Ctrl+O로 전체 생각·도구 상세 토글">${verboseSteps ? '상세 ON' : '상세'}</button><span class="progress-chevron">▾</span>` : ''}
    `;
    if (steps.length) {
      const voBtn = head.querySelector('[data-ctrl-o]');
      if (voBtn) {
        voBtn.onclick = (e) => {
          e.stopPropagation();
          toggleVerboseSteps();
        };
      }
      head.onclick = () => {
        if (expandedProgressIds.has(pId)) expandedProgressIds.delete(pId);
        else expandedProgressIds.add(pId);
        card.classList.toggle('collapsed');
      };
    }
    card.appendChild(head);

    if (steps.length) {
      const list = document.createElement('div');
      list.className = 'progress-list';
      // Group consecutive identical steps when they carry no unique full payload
      const groupedSteps = [];
      for (const st of steps) {
        const key = typeof st === 'string'
          ? `s:${st}`
          : (!st.full && !st.detail ? `o:${st.name || ''}|${st.toolName || ''}|${st.state || ''}|${st.type || ''}` : '');
        const prev = groupedSteps[groupedSteps.length - 1];
        if (key && prev && prev.groupKey === key) {
          prev.count += 1;
          if (typeof st === 'object' && st.durationSec != null) {
            prev.totalDur = Number(((prev.totalDur || 0) + Number(st.durationSec)).toFixed(1));
          }
        } else {
          groupedSteps.push({
            st,
            groupKey: key,
            count: 1,
            totalDur: typeof st === 'object' && st.durationSec != null ? Number(st.durationSec) : null,
          });
        }
      }

      for (const entry of groupedSteps) {
        const { st, count, totalDur } = entry;
        const row = document.createElement('div');
        row.className = 'progress-row';
        if (typeof st === 'string') {
          const legacyMap = {
            error_message: ['retry', '모델 재시도/알림 (이전 기록)'],
            read_file: ['', '파일 읽기'],
            edit_file: ['', '파일 수정'],
            write_file: ['', '파일 작성'],
            run_command: ['', '명령 실행'],
            search_web: ['', '웹 검색'],
          };
          const mapped = legacyMap[st];
          const labelTxt = mapped ? mapped[1] : st;
          const dotCls = mapped ? mapped[0] : '';
          row.innerHTML = `<span class="p-dot ${dotCls}"></span><span class="p-name-line"><span class="p-name">${escapeHtml(labelTxt)}</span>${count > 1 ? `<span class="p-count-badge">×${count}</span>` : ''}</span>`;
        } else {
          const stCls = st.state === 'RUNNING'
            ? 'running'
            : (st.state === 'RETRY' ? 'retry' : (st.state === 'ERROR' ? 'error' : ''));
          const showToolTag = st.toolName && st.toolName !== st.name;
          const fallbackDetail = '';
          const displayDetail = st.detail || '';
          const showFull = Boolean(st.full && st.full.trim() && st.full.trim() !== (st.detail || '').trim());
          const durText = totalDur != null
            ? (totalDur >= 60 ? `${Math.floor(totalDur / 60)}m ${Math.round(totalDur % 60)}s` : `${totalDur.toFixed(1)}s`)
            : '';
          if (showFull) row.classList.add('has-full');
          row.innerHTML = `
            <span class="p-dot ${stCls}"></span>
            <div style="min-width:0;flex:1;">
              <div class="p-top-row">
                <span class="p-name-line">
                  <span class="p-name">${escapeHtml(st.name || '')}</span>
                  ${showToolTag ? `<span class="p-tool-tag">${escapeHtml(st.toolName)}</span>` : ''}
                  ${count > 1 ? `<span class="p-count-badge">×${count}</span>` : ''}
                </span>
                ${durText ? `<span class="p-dur">${escapeHtml(durText)}</span>` : ''}
              </div>
              ${displayDetail ? `<div class="p-detail${fallbackDetail ? ' muted' : ''}">${escapeHtml(displayDetail)}</div>` : ''}
              ${showFull ? `<div class="p-full${st.isThought ? ' thought' : ''}"><button type="button" class="p-copy-btn">복사</button>${escapeHtml(st.full)}</div>` : ''}
            </div>
          `;
          if (showFull) {
            row.title = '눌러서 상세 내용 열기/닫기';
            row.onclick = (e) => {
              if (e.target.closest('.p-copy-btn')) return;
              e.stopPropagation();
              row.classList.toggle('open');
            };
            const copyBtn = row.querySelector('.p-copy-btn');
            if (copyBtn) {
              copyBtn.onclick = async (e) => {
                e.stopPropagation();
                try {
                  await navigator.clipboard.writeText(st.full);
                  copyBtn.textContent = '복사됨';
                  setTimeout(() => { copyBtn.textContent = '복사'; }, 1200);
                } catch {
                  showToast('복사 실패', '브라우저 권한을 확인해줘', 'error');
                }
              };
            }
          }
        }
        list.appendChild(row);
      }
      card.appendChild(list);
    }

    div.appendChild(card);
  }

  const txt = document.createElement('div');
  if (m.role === 'assistant') {
    if (!m.text && payload.busy && isLiveBot) {
      txt.innerHTML = '<div class="typing" aria-label="생각 중"><span></span><span></span><span></span></div>';
    } else {
      const agyErr = parseAgyError(m.text || '');
      if (agyErr) {
        txt.appendChild(buildAgyErrorElement(agyErr));
      } else {
        txt.className = 'md';
        txt.innerHTML = renderMarkdown(m.text || '');
      }
    }
  } else {
    txt.textContent = m.text || '';
  }
  div.appendChild(txt);

  if (m.role !== 'system') {
    const foot = document.createElement('div');
    foot.className = 'msg-foot';
    const leftSpan = document.createElement('span');
    leftSpan.textContent = m.meta || '';
    foot.appendChild(leftSpan);

    const rightWrap = document.createElement('div');
    rightWrap.className = 'msg-actions';

    if (m.role === 'assistant' && m.text && !isLiveBot) {
      const copyAll = document.createElement('button');
      copyAll.type = 'button';
      copyAll.className = 'msg-act-btn';
      copyAll.textContent = '복사';
      copyAll.onclick = async () => {
        try {
          await navigator.clipboard.writeText(m.text);
          copyAll.textContent = '복사됨';
          setTimeout(() => { copyAll.textContent = '복사'; }, 1400);
        } catch {
          showToast('복사 실패', '', 'error');
        }
      };
      rightWrap.appendChild(copyAll);

      const prevUser = [...msgs.slice(0, idx)].reverse().find((x) => x.role === 'user');
      if (prevUser && prevUser.text) {
        const retryBtn = document.createElement('button');
        retryBtn.type = 'button';
        retryBtn.className = 'msg-act-btn';
        retryBtn.textContent = '다시 질문';
        retryBtn.onclick = () => sendText(prevUser.text);
        rightWrap.appendChild(retryBtn);
      }
    }

    const timeSpan = document.createElement('span');
    timeSpan.textContent = m.time || '';
    rightWrap.appendChild(timeSpan);
    foot.appendChild(rightWrap);
    div.appendChild(foot);
  }

  bindBubbleInteractive(div);
  return div;
}

function renderMessages(payload, forceScroll = false) {
  if (payload.accountId && payload.accountId !== currentId) return;
  const atBottom = chatEl.scrollHeight - chatEl.scrollTop - chatEl.clientHeight < 95;
  const msgs = payload.messages || [];
  lastRoomMessages = msgs;
  const lastBotIdx = [...msgs].map((x) => x.role).lastIndexOf('assistant');
  const keys = msgs.map((m, i) => m.id || `m-${i}`);

  // Delta update: if only the last message updated (typical during streaming), patch only the last DOM node!
  const sameThread = payload.threadId === lastRenderedThreadId;
  const canDeltaPatch =
    !forceScroll &&
    sameThread &&
    keys.length > 0 &&
    keys.length === lastRenderedKeys.length &&
    keys.slice(0, -1).every((k, i) => k === lastRenderedKeys[i]) &&
    chatEl.lastElementChild;

  if (canDeltaPatch) {
    const lastIdx = msgs.length - 1;
    const newEl = buildMessageElement(msgs[lastIdx], lastIdx, msgs, payload, lastBotIdx);
    newEl.style.animation = 'none';
    chatEl.replaceChild(newEl, chatEl.lastElementChild);
  } else {
    chatEl.innerHTML = '';
    msgs.forEach((m, idx) => {
      chatEl.appendChild(buildMessageElement(m, idx, msgs, payload, lastBotIdx));
    });
  }

  lastRenderedKeys = keys;
  lastRenderedThreadId = payload.threadId || '';

  if (forceScroll || atBottom) {
    chatEl.scrollTop = chatEl.scrollHeight;
  }
  updateScrollBottomBtn();

  if (Array.isArray(payload.queue)) {
    updateQueueBar(payload.queue);
  }

  if (typeof payload.busy === 'boolean') {
    updateSendButton(payload.busy);
    stopBtn.style.display = payload.busy ? 'inline-flex' : 'none';
    roomStatusPill.textContent = payload.statusText || (payload.busy ? '실행 중' : '대기');
    roomStatusPill.className = 'pill ' + (payload.busy ? 'run' : payload.lastStatus === 'error' ? 'err' : '');
  }
}

async function openRoom(id) {
  currentId = id;
  localStorage.setItem('agy_remote_last_room', id);
  if (location.hash !== '#' + encodeURIComponent(id)) {
    history.replaceState(null, '', '#' + encodeURIComponent(id));
  }
  if (appRoot) appRoot.classList.add('in-room');
  lastRenderedKeys = [];
  lastRenderedThreadId = '';
  dashboardView.style.display = 'none';
  roomView.style.display = 'flex';
  homeBtn.style.display = 'inline-flex';
  threadsBtn.style.display = 'inline-flex';
  roomSettingsBtn.style.display = 'inline-flex';
  diffBtn.style.display = 'inline-flex';
  syncRoomHeader();
  loadModelsForRoom(id);
  try {
    await api(`/api/accounts/${encodeURIComponent(id)}/read`, { method: 'POST' });
    const data = await api(`/api/accounts/${encodeURIComponent(id)}/messages`);
    renderMessages(data, true);
  } catch {}
}

function openHome() {
  currentId = '';
  localStorage.removeItem('agy_remote_last_room');
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  if (appRoot) appRoot.classList.remove('in-room');
  lastRenderedKeys = [];
  headerTitle.textContent = 'agy 리모컨';
  dashboardView.style.display = 'flex';
  roomView.style.display = 'none';
  homeBtn.style.display = 'none';
  threadsBtn.style.display = 'none';
  roomSettingsBtn.style.display = 'none';
  diffBtn.style.display = 'none';
  stopBtn.style.display = 'none';
  renderDashboard();
}

function renderThreadsList(data) {
  const q = (threadSearchInput ? threadSearchInput.value : '').trim().toLowerCase();
  const rawThreads = (data && data.threads) || [];
  const filtered = q
    ? rawThreads.filter((t) => String(t.title || '').toLowerCase().includes(q))
    : rawThreads;

  threadsBody.innerHTML = '';
  if (!filtered.length) {
    const empty = document.createElement('div');
    empty.style.cssText = 'font-size:13px;color:var(--muted);padding:12px 4px;text-align:center;';
    empty.textContent = q ? '검색 결과가 없습니다.' : '대화가 없습니다.';
    threadsBody.appendChild(empty);
  }
  for (const t of filtered) {
    const item = document.createElement('div');
    item.className = 'thread-item'
      + (t.id === data.activeThreadId ? ' active' : '')
      + (t.pinned ? ' pinned' : '');
    const pinBadge = t.pinned ? '<span class="thread-pin-badge">고정</span>' : '';
    item.innerHTML = `
      <div style="min-width:0;flex:1;">
        <div style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${pinBadge}${escapeHtml(t.title)}</div>
        <div style="font-size:12px;color:var(--muted);margin-top:2px;">메시지 ${t.count}개 · ${escapeHtml(t.updatedAt)}</div>
      </div>
      <div class="thread-actions">
        <button class="btn subtle" style="padding:5px 8px;font-size:11.5px;" data-pin="${escapeHtml(t.id)}">${t.pinned ? '해제' : '고정'}</button>
        <button class="btn subtle" style="padding:5px 8px;font-size:11.5px;" data-rename="${escapeHtml(t.id)}">이름</button>
        <button class="btn danger" style="padding:5px 9px;font-size:11.5px;" data-del="${escapeHtml(t.id)}">삭제</button>
      </div>
    `;
    item.onclick = async () => {
      await api(`/api/accounts/${encodeURIComponent(currentId)}/threads/select`, {
        method: 'POST',
        body: JSON.stringify({ threadId: t.id }),
      });
      closeModal(threadsModal);
      const msgs = await api(`/api/accounts/${encodeURIComponent(currentId)}/messages`);
      renderMessages(msgs, true);
    };
    item.querySelector('[data-pin]').onclick = async (e) => {
      e.stopPropagation();
      try {
        await api(`/api/accounts/${encodeURIComponent(currentId)}/threads/pin`, {
          method: 'POST',
          body: JSON.stringify({ threadId: t.id, pinned: !t.pinned }),
        });
        openThreadsModal();
      } catch (err) {
        showToast('고정 변경 실패', err.message, 'error');
      }
    };
    item.querySelector('[data-rename]').onclick = async (e) => {
      e.stopPropagation();
      const next = await showInput('대화 이름 변경', t.title, '새 대화 제목');
      if (!next || !next.trim() || next.trim() === t.title) return;
      try {
        await api(`/api/accounts/${encodeURIComponent(currentId)}/threads/rename`, {
          method: 'POST',
          body: JSON.stringify({ threadId: t.id, title: next.trim() }),
        });
        openThreadsModal();
      } catch (err) {
        showToast('이름 변경 실패', err.message, 'error');
      }
    };
    item.querySelector('[data-del]').onclick = async (e) => {
      e.stopPropagation();
      if (!(await showConfirm('이 대화를 삭제할까요?', { title: '대화 삭제', okText: '삭제', danger: true }))) return;
      await api(`/api/accounts/${encodeURIComponent(currentId)}/threads/${encodeURIComponent(t.id)}`, {
        method: 'DELETE',
      });
      openThreadsModal();
    };
    threadsBody.appendChild(item);
  }

  const cliHdr = document.createElement('div');
  cliHdr.style.cssText = 'font-size:12px;font-weight:700;color:var(--muted);margin:14px 2px 8px;';
  cliHdr.textContent = 'CLI 저장 대화 (이어하기)';
  threadsBody.appendChild(cliHdr);

  const cliWrap = document.createElement('div');
  cliWrap.id = 'cliConvWrap';
  cliWrap.style.cssText = 'font-size:12.5px;color:var(--muted);padding:4px 2px;';
  cliWrap.textContent = '불러오는 중...';
  threadsBody.appendChild(cliWrap);
}

async function openThreadsModal() {
  if (!currentId) return;
  openModal(threadsModal);
  if (threadSearchInput && !threadSearchInput._bound) {
    threadSearchInput._bound = true;
    threadSearchInput.addEventListener('input', () => {
      if (cachedThreadsPayload) renderThreadsList(cachedThreadsPayload);
    });
  }
  threadsBody.textContent = '불러오는 중...';
  try {
    const data = await api(`/api/accounts/${encodeURIComponent(currentId)}/threads`);
    cachedThreadsPayload = data;
    renderThreadsList(data);
    const cliWrap = document.getElementById('cliConvWrap');
    if (!cliWrap) return;
    try {
      const cliData = await api(`/api/accounts/${encodeURIComponent(currentId)}/cli-conversations`);
      const list = (cliData && cliData.conversations) || [];
      cliWrap.innerHTML = '';
      if (!list.length) {
        cliWrap.textContent = cliData.ok ? '저장된 CLI 대화가 없습니다.' : (cliData.error || '불러올 수 없습니다.');
      } else {
        for (const c of list) {
          const ci = document.createElement('div');
          ci.className = 'thread-item';
          ci.innerHTML = `
            <div style="min-width:0;flex:1;">
              <div style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(c.title)}</div>
              <div style="font-size:11.5px;color:var(--muted);margin-top:2px;">${escapeHtml(c.modified)} · ${escapeHtml(c.size)} · ${escapeHtml(c.id.slice(0, 8))}</div>
            </div>
            <button class="btn soft" style="padding:5px 10px;font-size:12px;">이어하기</button>
          `;
          ci.onclick = async () => {
            try {
              await api(`/api/accounts/${encodeURIComponent(currentId)}/threads/resume`, {
                method: 'POST',
                body: JSON.stringify({ conversationId: c.id, title: c.title }),
              });
              closeModal(threadsModal);
              const msgs = await api(`/api/accounts/${encodeURIComponent(currentId)}/messages`);
              renderMessages(msgs, true);
              showToast('CLI 대화 연결 완료', c.title, 'done');
            } catch (err) {
              showToast('연결 실패', err.message, 'error');
            }
          };
          cliWrap.appendChild(ci);
        }
      }
    } catch (err) {
      cliWrap.textContent = err.message;
    }
  } catch (err) {
    threadsBody.textContent = err.message;
  }
}

function openSettings(acc) {
  editingRoomId = acc ? acc.id : '';
  settingsTitle.textContent = acc ? `${acc.name} 설정` : '새 방 추가';
  document.getElementById('set_name').value = acc ? acc.name : `방 ${accounts.length + 1} · 새 계정`;
  document.getElementById('set_email').value = acc ? (acc.email || '') : '';
  document.getElementById('set_planLabel').value = acc ? (acc.rawPlanLabel || '') : '';
  document.getElementById('set_color').value = acc ? (acc.color || '#0a84ff') : '#af52de';
  document.getElementById('set_cwd').value = acc ? (acc.cwd || '') : '';
  document.getElementById('set_mode').value = acc ? (acc.mode || 'demo') : 'demo';
  document.getElementById('set_command').value = acc ? (acc.command || 'agy') : 'wsl';
  document.getElementById('set_baseArgs').value = acc ? (acc.baseArgs || []).join(' ') : '-d Ubuntu -- agy';
  document.getElementById('set_skipPerm').checked = acc ? acc.skipPermissions !== false : true;
  const smEl = document.getElementById('set_streamMode');
  if (smEl) smEl.checked = Boolean(acc && acc.streamMode);
  deleteRoomBtn.style.display = acc && accounts.length > 1 ? 'inline-flex' : 'none';
  openModal(settingsModal);
}

async function saveSettings() {
  const payload = {
    name: document.getElementById('set_name').value.trim(),
    email: document.getElementById('set_email').value.trim(),
    planLabel: document.getElementById('set_planLabel').value.trim(),
    color: document.getElementById('set_color').value,
    cwd: document.getElementById('set_cwd').value.trim(),
    mode: document.getElementById('set_mode').value,
    command: document.getElementById('set_command').value.trim(),
    baseArgsText: document.getElementById('set_baseArgs').value.trim(),
    skipPermissions: document.getElementById('set_skipPerm').checked,
    streamMode: Boolean(document.getElementById('set_streamMode') && document.getElementById('set_streamMode').checked),
  };
  try {
    if (editingRoomId) {
      await api(`/api/accounts/${encodeURIComponent(editingRoomId)}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      showToast('방 설정 저장됨', payload.name, 'done');
    } else {
      await api('/api/accounts', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      showToast('새 방 추가됨', payload.name, 'done');
    }
    closeModal(settingsModal);
  } catch (err) {
    alert(err.message);
  }
}

async function loadModelsForRoom(accId) {
  try {
    const url = accId
      ? `/api/accounts/${encodeURIComponent(accId)}/models`
      : '/api/models';
    const data = await api(url);
    models = data.models || [];
    modelSelect.innerHTML = '';
    for (const m of models) {
      const opt = document.createElement('option');
      opt.value = m.id;
      opt.textContent = m.label;
      modelSelect.appendChild(opt);
    }
    syncRoomHeader();
  } catch {}
}

function playDoneChime() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  } catch {}
}

async function fetchUsage(accId) {
  try { await api(`/api/accounts/${encodeURIComponent(accId)}/usage`); } catch {}
}

async function refreshAllUsage() {
  refreshAllUsageBtn.disabled = true;
  refreshAllUsageBtn.textContent = '조회 중…';
  await Promise.all(accounts.map((a) => fetchUsage(a.id)));
  refreshAllUsageBtn.disabled = false;
  refreshAllUsageBtn.textContent = '사용량';
}

function setConnectionStatus(state, text) {
  connDot.className = 'conn-dot ' + state;
  connStatus.textContent = serverVersion && state === 'online' ? `${text} · ${serverVersion}` : text;
  if (connBanner) {
    connBanner.classList.toggle('show', state === 'offline');
  }
  if (state === 'offline') {
    sseWasOffline = true;
  } else if (state === 'online' && sseWasOffline) {
    sseWasOffline = false;
    if (currentId) {
      api(`/api/accounts/${encodeURIComponent(currentId)}/messages`)
        .then((d) => renderMessages(d, false))
        .catch(() => {});
    }
  }
}

function connectEvents() {
  if (eventSource) eventSource.close();
  const url = pin ? `/api/events?pin=${encodeURIComponent(pin)}` : '/api/events';
  eventSource = new EventSource(url);
  eventSource.onopen = () => setConnectionStatus('online', '실시간 연결됨');
  eventSource.onerror = () => setConnectionStatus('offline', '재연결 중...');
  eventSource.addEventListener('state', (e) => {
    let data;
    try { data = JSON.parse(e.data); } catch { return; }
    if (data.serverVersion) {
      serverVersion = data.serverVersion;
      setConnectionStatus('online', '실시간 연결됨');
    }
    projects = data.projects || [];
    accounts = data.accounts || [];
    renderDashboard();
    if (currentId) {
      if (!accounts.some((a) => a.id === currentId)) {
        openHome();
      } else {
        syncRoomHeader();
      }
    }
  });
  eventSource.addEventListener('messages', (e) => {
    let data;
    try { data = JSON.parse(e.data); } catch { return; }
    if (data.accountId === currentId) {
      renderMessages(data, false);
    }
  });
  eventSource.addEventListener('notify', (e) => {
    let n;
    try { n = JSON.parse(e.data); } catch { return; }
    const kind = n.status === 'error' ? 'error' : (n.status === 'done' ? 'done' : 'info');
    showToast(n.title || '알림', n.body || '', kind);
    if (notifyEnabled && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(stripMarkdown(n.title || 'agy 리모컨'), {
          body: stripMarkdown(n.body || ''),
        });
      } catch {}
    }
    if (notifyEnabled && navigator.vibrate) navigator.vibrate(100);
    if (notifyEnabled) playDoneChime();
  });
}

async function sendText(rawText) {
  const prevInput = inputEl.value;
  const prevAtts = [...pendingAttachments];
  let msg = String(rawText || '').trim();
  if (prevAtts.length) {
    const attLines = prevAtts.map((a) => `[첨부파일: ${a.name}] ${a.path}`).join('\n');
    msg = msg ? `${msg}\n\n${attLines}` : `${attLines}\n이 파일을 확인해줘.`;
    pendingAttachments = [];
    renderAttachBar();
  }
  if (!msg || !currentId) return;
  inputEl.value = '';
  inputEl.style.height = '40px';
  slashMenu.style.display = 'none';
  slashSelectedIdx = -1;
  try {
    const res = await api(`/api/accounts/${encodeURIComponent(currentId)}/send`, {
      method: 'POST',
      body: JSON.stringify({ text: msg }),
    });
    if (res && res.queued) {
      showToast('대기열에 추가됨', `순서 #${res.position}`, 'warn');
    }
  } catch (err) {
    if (!inputEl.value) {
      inputEl.value = prevInput || rawText || '';
      inputEl.style.height = Math.min(Math.max(inputEl.scrollHeight, 40), 128) + 'px';
    }
    if (prevAtts.length && !pendingAttachments.length) {
      pendingAttachments = prevAtts;
      renderAttachBar();
    }
    showToast('전송 실패 (내용 복구됨)', err.message, 'error');
  }
}

async function saveOptions(extra = {}) {
  if (!currentId) return;
  try {
    await api(`/api/accounts/${encodeURIComponent(currentId)}/options`, {
      method: 'POST',
      body: JSON.stringify(Object.assign({
        model: modelSelect.value,
        effort: effortSelect.value,
        cliMode: modeSelect.value,
      }, extra)),
    });
    showToast('CLI 옵션 저장됨', '', 'done');
  } catch (err) {
    alert(err.message);
  }
}

function renderDiffHtml(status, diff) {
  let html = '';
  if (status) {
    html += `<div class="info-card" style="margin-bottom:12px;"><div class="info-card-title">바뀐 파일 목록</div><div class="mono" style="font-size:11.5px;color:var(--text-secondary);">${escapeHtml(status)}</div></div>`;
  }
  if (!diff) {
    html += `<div style="font-size:13px;color:var(--muted);padding:8px 2px;">${status ? '상세 텍스트 변경사항 없음' : '바뀐 파일이 없습니다.'}</div>`;
    return html;
  }
  const chunks = diff.split(/(?=^diff --git )/m).filter((c) => c.trim());
  for (let idx = 0; idx < chunks.length; idx++) {
    const chunk = chunks[idx];
    const lines = chunk.split('\n');
    const hdr = lines[0] || '';
    const m = hdr.match(/b\/(.+)$/);
    const fileName = m ? m[1] : `변경 파일 #${idx + 1}`;
    let adds = 0;
    let dels = 0;
    const bodyHtml = lines.map((line) => {
      const esc = escapeHtml(line);
      if (line.startsWith('+') && !line.startsWith('+++')) { adds++; return `<span class="diff-add">${esc}</span>`; }
      if (line.startsWith('-') && !line.startsWith('---')) { dels++; return `<span class="diff-del">${esc}</span>`; }
      if (line.startsWith('diff ') || line.startsWith('@@')) return `<span class="diff-hdr">${esc}</span>`;
      return esc + '\n';
    }).join('');
    html += `
      <div class="diff-file-card${chunks.length > 3 && idx > 0 ? ' collapsed' : ''}">
        <div class="diff-file-head" data-diff-toggle="1">
          <span class="diff-file-name">${escapeHtml(fileName)}</span>
          <span class="diff-stats"><span class="diff-stat-add">+${adds}</span><span class="diff-stat-del">-${dels}</span></span>
        </div>
        <div class="diff-file-body">${bodyHtml}</div>
      </div>
    `;
  }
  return html;
}

// Surgical 1-second timer update (no full DOM rebuild!)
function startTicker() {
  if (tickTimer) return;
  tickTimer = setInterval(() => {
    for (const acc of accounts) {
      if (!acc.busy || !acc.startedAt) continue;
      const elapsed = formatElapsed(acc.startedAt);
      const tabEl = document.querySelector(`[data-tab-elapsed="${CSS.escape(acc.id)}"]`);
      if (tabEl) tabEl.textContent = elapsed || '중';
      const cardEl = document.querySelector(`[data-card-elapsed="${CSS.escape(acc.id)}"]`);
      if (cardEl) cardEl.textContent = `실행 중 · ${elapsed}`;
      if (currentId === acc.id) {
        roomStatusPill.textContent = `${acc.statusText || '실행 중'} · ${elapsed}`;
      }
    }
  }, 1000);
}

// File / Image upload handler
attachBtn.onclick = () => attachInput.click();
async function uploadFiles(files) {
  for (const file of files) {
    if (file.size > 10 * 1024 * 1024) {
      showToast('파일이 너무 큽니다', `${file.name} (최대 10MB)`, 'error');
      continue;
    }
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('파일 읽기 실패'));
        reader.readAsDataURL(file);
      });
      const res = await api('/api/upload', {
        method: 'POST',
        body: JSON.stringify({ name: file.name, dataUrl }),
      });
      pendingAttachments.push({
        name: res.name,
        path: res.path,
        previewUrl: String(file.type || '').startsWith('image/') ? dataUrl : '',
      });
      renderAttachBar();
      showToast('첨부 완료', res.name, 'done');
    } catch (err) {
      showToast('첨부 실패', err.message, 'error');
    }
  }
}

attachInput.onchange = async () => {
  const files = Array.from(attachInput.files || []);
  attachInput.value = '';
  await uploadFiles(files);
};

// Paste image/file directly into composer (Ctrl+V)
inputEl.addEventListener('paste', async (e) => {
  const items = Array.from((e.clipboardData && e.clipboardData.items) || []);
  const files = items
    .filter((it) => it.kind === 'file')
    .map((it) => it.getAsFile())
    .filter(Boolean);
  if (files.length) {
    e.preventDefault();
    await uploadFiles(files);
  }
});

// Drag & drop files into chat stage
let dragCounter = 0;
const chatStage = document.querySelector('.chat-stage');
if (chatStage && dropOverlay) {
  chatStage.addEventListener('dragenter', (e) => {
    e.preventDefault();
    dragCounter++;
    dropOverlay.classList.add('show');
  });
  chatStage.addEventListener('dragover', (e) => e.preventDefault());
  chatStage.addEventListener('dragleave', () => {
    dragCounter = Math.max(0, dragCounter - 1);
    if (dragCounter === 0) dropOverlay.classList.remove('show');
  });
  chatStage.addEventListener('drop', async (e) => {
    e.preventDefault();
    dragCounter = 0;
    dropOverlay.classList.remove('show');
    const files = Array.from((e.dataTransfer && e.dataTransfer.files) || []);
    if (files.length) await uploadFiles(files);
  });
}

// Floating scroll-to-bottom button
function updateScrollBottomBtn() {
  if (!scrollBottomBtn) return;
  const dist = chatEl.scrollHeight - chatEl.scrollTop - chatEl.clientHeight;
  scrollBottomBtn.classList.toggle('show', dist > 160);
}
chatEl.addEventListener('scroll', updateScrollBottomBtn);
if (scrollBottomBtn) {
  scrollBottomBtn.onclick = () => {
    chatEl.scrollTo({ top: chatEl.scrollHeight, behavior: 'smooth' });
  };
}

// Event bindings
homeBtn.onclick = openHome;
themeBtn.onclick = () => {
  applyTheme(theme === 'dark' ? 'light' : 'dark');
  showToast(theme === 'light' ? '라이트 모드' : '다크 모드', '', 'info');
};
addRoomBtn.onclick = () => openSettings(null);
roomSettingsBtn.onclick = () => {
  const acc = accounts.find((a) => a.id === currentId);
  if (acc) openSettings(acc);
};

threadsBtn.onclick = openThreadsModal;
closeThreadsBtn.onclick = () => closeModal(threadsModal);
threadsModal.onclick = (e) => { if (e.target === threadsModal) closeModal(threadsModal); };
newThreadBtn.onclick = async () => {
  try {
    await api(`/api/accounts/${encodeURIComponent(currentId)}/threads/new`, { method: 'POST' });
    closeModal(threadsModal);
    const msgs = await api(`/api/accounts/${encodeURIComponent(currentId)}/messages`);
    renderMessages(msgs, true);
  } catch (err) { alert(err.message); }
};

closeSettingsBtn.onclick = () => closeModal(settingsModal);
settingsModal.onclick = (e) => { if (e.target === settingsModal) closeModal(settingsModal); };
saveSettingsBtn.onclick = saveSettings;
deleteRoomBtn.onclick = async () => {
  if (!editingRoomId || !(await showConfirm('이 방과 연결 설정을 삭제할까요?', { title: '방 삭제', okText: '삭제', danger: true }))) return;
  try {
    await api(`/api/accounts/${encodeURIComponent(editingRoomId)}`, { method: 'DELETE' });
    closeModal(settingsModal);
    if (currentId === editingRoomId) openHome();
  } catch (err) { alert(err.message); }
};

document.getElementById('addProjPresetBtn').onclick = async () => {
  const p = document.getElementById('set_cwd').value.trim();
  if (!p) return alert('먼저 경로를 입력해 주세요.');
  const n = prompt('이 프로젝트의 짧은 이름을 입력해 주세요 (예: 새프로젝트)');
  if (!n || !n.trim()) return;
  try {
    await api('/api/projects', {
      method: 'POST',
      body: JSON.stringify({ name: n.trim(), path: p }),
    });
    showToast('프로젝트 추가됨', n.trim(), 'done');
  } catch (err) { alert(err.message); }
};

refreshAllUsageBtn.onclick = refreshAllUsage;
projectSelect.onchange = async () => {
  if (!currentId) return;
  try {
    await api(`/api/accounts/${encodeURIComponent(currentId)}`, {
      method: 'PUT',
      body: JSON.stringify({ cwd: projectSelect.value }),
    });
    const label = projectLabelForPath(projectSelect.value) || projectSelect.value;
    showToast('프로젝트 변경됨', label, 'done');
  } catch (err) { alert(err.message); }
};
modelSelect.onchange = () => saveOptions();
effortSelect.onchange = () => saveOptions();
modeSelect.onchange = () => saveOptions();
metaMoreBtn.onclick = () => {
  const isOpen = roomMetaExtra.classList.toggle('open');
  metaMoreBtn.textContent = isOpen ? '옵션 ▴' : '옵션 ▾';
  metaMoreBtn.classList.toggle('run', isOpen);
};
sandboxPill.onclick = () => {
  const acc = accounts.find((a) => a.id === currentId);
  if (!acc) return;
  saveOptions({ sandbox: !acc.sandbox });
};
function renderUsageModalContent(acc, usage) {
  usageModalTitle.textContent = `${acc ? acc.name : '방'} 사용량`;
  if (!usage || !usage.ok) {
    usageModalBody.innerHTML = `<div class="usage-note">${escapeHtml((usage && usage.error) || '사용량 정보를 불러오지 못했습니다.')}</div>`;
    return;
  }
  const rows = Array.isArray(usage.rows) ? usage.rows : [];
  if (!rows.length) {
    usageModalBody.innerHTML = '<div class="usage-note">표시할 사용량 항목이 없습니다.</div>';
    return;
  }
  const htmlRows = rows.map((r) => {
    const pct = r.remainingPct != null ? Math.max(0, Math.min(100, Math.round(r.remainingPct))) : null;
    const color = barColor(pct);
    return `
      <div class="usage-row">
        <div class="usage-row-head">
          <span class="usage-group">${escapeHtml(r.group || '-')}</span>
          <span class="usage-pct" style="color:${color};">${escapeHtml(r.remainingText || (pct != null ? pct + '%' : '—'))}</span>
        </div>
        <div class="usage-meta">
          <span>${escapeHtml(r.limit || '')}</span>
          <span>${r.resetAt ? '↻ ' + escapeHtml(formatResetCountdown(r.resetAt)) : ''}</span>
        </div>
        ${pct != null ? `<div class="thin-bar"><div class="thin-bar-fill" style="width:${pct}%;background:${color};"></div></div>` : ''}
      </div>
    `;
  }).join('');
  const metaNote = `${usage.updatedAt ? `기준 시각: ${escapeHtml(usage.updatedAt)}` : ''}${usage.note ? `<br>${escapeHtml(usage.note)}` : ''}`;
  usageModalBody.innerHTML = htmlRows + (metaNote ? `<div class="usage-note">${metaNote}</div>` : '');
}

async function openUsageModal(accId, forceRefresh = false) {
  if (!accId) return;
  usageModalAccId = accId;
  const acc = accounts.find((a) => a.id === accId);
  openModal(usageModal);
  if (!forceRefresh && acc && acc.usage) {
    renderUsageModalContent(acc, acc.usage);
  } else {
    usageModalTitle.textContent = `${acc ? acc.name : '방'} 사용량`;
    usageModalBody.textContent = '조회 중...';
  }
  try {
    const usage = await api(`/api/accounts/${encodeURIComponent(accId)}/usage`);
    renderUsageModalContent(accounts.find((a) => a.id === accId) || acc, usage);
  } catch (err) {
    if (!acc || !acc.usage) {
      usageModalBody.textContent = err.message;
    }
  }
}

usagePill.onclick = () => currentId && openUsageModal(currentId);
closeUsageBtn.onclick = () => closeModal(usageModal);
usageModal.onclick = (e) => { if (e.target === usageModal) closeModal(usageModal); };
usageModalRefreshBtn.onclick = () => usageModalAccId && openUsageModal(usageModalAccId, true);
confirmCancelBtn.onclick = () => resolveConfirm(false);
confirmOkBtn.onclick = () => resolveConfirm(true);
confirmModal.onclick = (e) => { if (e.target === confirmModal) resolveConfirm(false); };

notifyBtn.onclick = async () => {
  if (!notifyEnabled) {
    if ('Notification' in window && Notification.permission === 'default') {
      try { await Notification.requestPermission(); } catch {}
    }
    notifyEnabled = true;
    showToast('완료 알림 켜짐', '답변이 끝나면 알려드려요', 'done');
  } else {
    notifyEnabled = false;
    showToast('완료 알림 꺼짐', '', 'info');
  }
  localStorage.setItem('agy_remote_notify', notifyEnabled ? '1' : '0');
  updateNotifyBtn();
};

diffBtn.onclick = async () => {
  if (!currentId) return;
  openModal(diffModal);
  diffBody.textContent = '불러오는 중...';
  try {
    const data = await api(`/api/accounts/${encodeURIComponent(currentId)}/diff`);
    diffBody.innerHTML = data.ok ? renderDiffHtml(data.status, data.diff) : escapeHtml(data.error || '불러올 수 없습니다.');
    diffBody.querySelectorAll('[data-diff-toggle]').forEach((h) => {
      h.onclick = () => h.parentElement.classList.toggle('collapsed');
    });
  } catch (err) { diffBody.textContent = err.message; }
};
closeDiffBtn.onclick = () => closeModal(diffModal);
diffModal.onclick = (e) => { if (e.target === diffModal) closeModal(diffModal); };

powerBtn.onclick = async () => {
  openModal(powerModal);
  powerInfoBox.innerHTML = '<div class="info-card">PC 정보 불러오는 중...</div>';
  try {
    const data = await api('/api/system');
    const upSec = Number(data.uptimeSec || 0);
    const upText = upSec >= 3600
      ? `${Math.floor(upSec / 3600)}시간 ${Math.floor((upSec % 3600) / 60)}분`
      : (upSec >= 60 ? `${Math.floor(upSec / 60)}분 ${upSec % 60}초` : `${upSec}초`);
    const srvCard = `
      <div class="info-card">
        <div class="info-card-title">서버 상태</div>
        <div class="info-card-row"><span>버전</span><span>${escapeHtml(data.serverVersion || '구버전 (수동 재시작 1회 필요)')}</span></div>
        <div class="info-card-row"><span>PID / 가동</span><span>${escapeHtml(data.pid || '-')} · ${escapeHtml(upText)}</span></div>
      </div>
    `;
    const list = data.interfaces || [];
    if (list.length) {
      lastMacAddress = list[0].mac || '';
      powerInfoBox.innerHTML = srvCard + list
        .map((n) => `
          <div class="info-card">
            <div class="info-card-title">${escapeHtml(n.name)}</div>
            <div class="info-card-row"><span>IP</span><span>${escapeHtml(n.ip)}:${data.port}</span></div>
            <div class="info-card-row"><span>MAC</span><span>${escapeHtml(n.mac)}</span></div>
          </div>
        `).join('');
    } else {
      powerInfoBox.innerHTML = srvCard + `<div class="info-card">호스트: ${escapeHtml(data.hostname)}<br>연결된 랜 정보를 찾지 못했습니다.</div>`;
    }
  } catch (err) {
    powerInfoBox.innerHTML = `<div class="info-card">${escapeHtml(err.message)}</div>`;
  }
};
closePowerBtn.onclick = () => closeModal(powerModal);
powerModal.onclick = (e) => { if (e.target === powerModal) closeModal(powerModal); };
copyMacBtn.onclick = async () => {
  if (!lastMacAddress) return showToast('복사할 MAC 주소가 없습니다.', '', 'warn');
  try {
    await navigator.clipboard.writeText(lastMacAddress);
    showToast('MAC 주소 복사됨', lastMacAddress, 'done');
  } catch {
    prompt('MAC 주소를 복사하세요:', lastMacAddress);
  }
};
powerRestartBtn.onclick = async () => {
  if (!(await showConfirm('진행 중이던 대화와 대기열은 자동 저장됩니다.', { title: '서버 재시작', okText: '재시작' }))) return;
  powerRestartBtn.disabled = true;
  powerRestartBtn.textContent = '재시작 중...';
  try {
    const r = await api('/api/power', { method: 'POST', body: JSON.stringify({ action: 'restart' }) });
    const oldPid = r.oldPid;
    showToast('서버 재시작 중...', '새 서버 응답을 기다립니다', 'warn');
    closeModal(powerModal);

    let tries = 0;
    const poll = setInterval(async () => {
      tries += 1;
      try {
        const sys = await api('/api/system');
        if (sys && (!oldPid || sys.pid !== oldPid)) {
          clearInterval(poll);
          showToast('새 서버로 재시작 완료!', sys.serverVersion || '', 'done');
          setTimeout(() => location.reload(), 250);
          return;
        }
      } catch {}
      if (tries >= 30) {
        clearInterval(poll);
        powerRestartBtn.disabled = false;
        powerRestartBtn.textContent = '서버 재시작';
        showToast('재시작 대기 시간 초과', '페이지를 새로고침해 보세요', 'error');
      }
    }, 500);
  } catch (err) {
    powerRestartBtn.disabled = false;
    powerRestartBtn.textContent = '서버 재시작';
    alert(err.message);
  }
};
powerResetStuckBtn.onclick = async () => {
  if (!(await showConfirm('모든 방의 실행 중 상태를 강제로 대기로 초기화할까요?', { title: '상태 초기화', okText: '초기화' }))) return;
  try {
    const r = await api('/api/power', { method: 'POST', body: JSON.stringify({ action: 'reset-stuck' }) });
    showToast('상태 초기화 완료', r.message || '', 'done');
    closeModal(powerModal);
  } catch (err) { alert(err.message); }
};
powerReloadUiBtn.onclick = () => location.reload();
powerSleepBtn.onclick = async () => {
  if (!(await showConfirm('PC를 절전 모드로 전환할까요?', { title: '절전 모드', okText: '전환' }))) return;
  try {
    const r = await api('/api/power', { method: 'POST', body: JSON.stringify({ action: 'sleep' }) });
    showToast('절전 요청됨', r.message || '', 'info');
    closeModal(powerModal);
  } catch (err) { alert(err.message); }
};
powerShutdownBtn.onclick = async () => {
  if (!(await showConfirm('10초 후 PC가 종료됩니다. 잘못 눌렀다면 바로 종료 예약 취소를 누르세요.', { title: 'PC 종료', okText: '10초 후 종료', danger: true }))) return;
  try {
    const r = await api('/api/power', { method: 'POST', body: JSON.stringify({ action: 'shutdown' }) });
    showToast('종료 예약됨', r.message || '', 'warn');
  } catch (err) { alert(err.message); }
};
powerCancelBtn.onclick = async () => {
  try {
    const r = await api('/api/power', { method: 'POST', body: JSON.stringify({ action: 'cancel' }) });
    showToast('종료 취소됨', r.message || '', 'done');
  } catch (err) { alert(err.message); }
};

sendBtn.onclick = () => sendText(inputEl.value);
sendNowQueueBtn.onclick = async () => {
  if (!currentId) return;
  try {
    await api(`/api/accounts/${encodeURIComponent(currentId)}/queue/send-now`, { method: 'POST' });
    showToast('즉시 전송 시작', '현재 작업을 중단하고 바로 보냅니다', 'warn');
  } catch (err) {
    alert(err.message);
  }
};
clearQueueBtn.onclick = async () => {
  if (!currentId) return;
  try {
    await api(`/api/accounts/${encodeURIComponent(currentId)}/queue/clear`, { method: 'POST' });
    showToast('대기 중인 메시지 취소됨', '', 'info');
  } catch (err) {
    alert(err.message);
  }
};
inputEl.addEventListener('keydown', (e) => {
  if (slashMenu.style.display === 'block' && slashCurrentHits.length) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      slashSelectedIdx = (slashSelectedIdx + 1) % slashCurrentHits.length;
      renderSlashHighlight();
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      slashSelectedIdx = (slashSelectedIdx - 1 + slashCurrentHits.length) % slashCurrentHits.length;
      renderSlashHighlight();
      return;
    }
    if (e.key === 'Tab' || (e.key === 'Enter' && !e.shiftKey && inputEl.value.trim() !== slashCurrentHits[slashSelectedIdx]?.cmd.trim())) {
      e.preventDefault();
      pickSlashCommand(slashCurrentHits[Math.max(0, slashSelectedIdx)]);
      return;
    }
    if (e.key === 'Escape') {
      slashMenu.style.display = 'none';
      return;
    }
  }
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendText(inputEl.value);
  }
});
inputEl.addEventListener('input', () => {
  inputEl.style.height = '40px';
  inputEl.style.height = Math.min(inputEl.scrollHeight, 128) + 'px';
  updateSlashMenu();
});
document.querySelectorAll('[data-quick]').forEach((btn) => {
  btn.onclick = () => sendText(btn.getAttribute('data-quick'));
});
stopBtn.onclick = async () => {
  if (!currentId) return;
  await api(`/api/accounts/${encodeURIComponent(currentId)}/stop`, { method: 'POST' });
};
pinSaveBtn.onclick = () => {
  pin = pinInput.value.trim();
  localStorage.setItem('agy_remote_pin', pin);
  pinOverlay.style.display = 'none';
  init();
};
pinInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') pinSaveBtn.click();
});

async function loadCliServersStatus() {
  if (!cliServersList) return;
  cliServersList.textContent = '조회 중...';
  try {
    const data = await api('/api/cli-servers');
    const rows = (data && data.servers) || [];
    if (!rows.length) {
      cliServersList.textContent = '연결된 방이 없습니다.';
      return;
    }
    cliServersList.innerHTML = rows.map((r) => `
      <div class="cli-srv-row">
        <div class="cli-srv-info">
          <div class="cli-srv-name">${escapeHtml(r.name)}</div>
          <div class="cli-srv-status" title="${escapeHtml(r.output || '')}">${escapeHtml(String(r.output || '').split('\n')[0] || '-')}</div>
        </div>
        ${r.mode === 'cli' ? `
          <div class="cli-srv-btns">
            <button type="button" class="msg-act-btn" data-srv-act="start" data-srv-id="${escapeHtml(r.id)}">시작</button>
            <button type="button" class="msg-act-btn" data-srv-act="stop" data-srv-id="${escapeHtml(r.id)}">중지</button>
          </div>
        ` : ''}
      </div>
    `).join('');
    cliServersList.querySelectorAll('[data-srv-act]').forEach((btn) => {
      btn.onclick = async () => {
        const id = btn.getAttribute('data-srv-id');
        const action = btn.getAttribute('data-srv-act');
        btn.disabled = true;
        try {
          const r = await api(`/api/accounts/${encodeURIComponent(id)}/cli-server`, {
            method: 'POST',
            body: JSON.stringify({ action }),
          });
          showToast(r.ok ? `CLI 서버 ${action === 'start' ? '시작' : '중지'}됨` : 'CLI 서버 명령 실패', r.output || '', r.ok ? 'done' : 'error');
          loadCliServersStatus();
        } catch (err) {
          showToast('오류', err.message, 'error');
        } finally {
          btn.disabled = false;
        }
      };
    });
  } catch (err) {
    cliServersList.textContent = err.message;
  }
}

if (refreshCliServersBtn) refreshCliServersBtn.onclick = loadCliServersStatus;
inputModalCancelBtn.onclick = () => resolveInput(null);
inputModalOkBtn.onclick = () => resolveInput(inputModalField.value);
inputModal.onclick = (e) => { if (e.target === inputModal) resolveInput(null); };
inputModalField.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); resolveInput(inputModalField.value); }
});

function applyVerboseSteps() {
  if (appRoot) appRoot.classList.toggle('verbose-steps', verboseSteps);
  if (verboseToggleBtn) {
    verboseToggleBtn.textContent = verboseSteps ? '상세 ON' : '상세 OFF';
    verboseToggleBtn.className = 'pill ' + (verboseSteps ? 'run' : '');
  }
  document.querySelectorAll('[data-ctrl-o]').forEach((b) => {
    b.classList.toggle('active', verboseSteps);
    b.textContent = verboseSteps ? '상세 ON' : '상세';
  });
}

function toggleVerboseSteps() {
  verboseSteps = !verboseSteps;
  localStorage.setItem('agy_remote_verbose', verboseSteps ? '1' : '0');
  applyVerboseSteps();
  showToast(verboseSteps ? '생각·도구 상세 보기 ON' : '생각·도구 상세 보기 OFF', 'Ctrl+O로 언제든 전환', 'info');
}

document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'o' && !e.shiftKey && !e.altKey) {
    e.preventDefault();
    toggleVerboseSteps();
    return;
  }

  if (e.key === 'Escape') {
    [threadsModal, settingsModal, powerModal, diffModal, usageModal, handoffModal, artifactsModal, quickModal].forEach((m) => {
      if (m.classList.contains('open')) closeModal(m);
    });
    if (confirmModal.classList.contains('open')) resolveConfirm(false);
    if (inputModal.classList.contains('open')) resolveInput(null);
  }
});

async function init() {
  applyTheme(theme);
  applyVerboseSteps();
  updateNotifyBtn();
  startTicker();
  try {
    const data = await api('/api/state');
    if (data.serverVersion) serverVersion = data.serverVersion;
    projects = data.projects || [];
    accounts = data.accounts || [];
    renderProjectSelects();
    renderDashboard();
    loadModelsForRoom('');
    connectEvents();
    const hashId = location.hash ? decodeURIComponent(location.hash.slice(1)) : '';
    const lastId = hashId || localStorage.getItem('agy_remote_last_room') || '';
    if (lastId && accounts.some((a) => a.id === lastId)) {
      openRoom(lastId);
    }
  } catch {}
}


// Custom Quick Prompts
function loadQuickPrompts() {
  try {
    const raw = localStorage.getItem('agy_remote_quick');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length) return parsed;
    }
  } catch {}
  return DEFAULT_QUICK_PROMPTS;
}

function renderQuickBar() {
  if (!quickBar) return;
  const list = loadQuickPrompts();
  quickBar.innerHTML = '';
  for (const item of list) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = item.label;
    btn.onclick = () => sendText(item.text);
    quickBar.appendChild(btn);
  }
  const editBtn = document.createElement('button');
  editBtn.type = 'button';
  editBtn.className = 'quick-edit-btn';
  editBtn.textContent = '✎ 편집';
  editBtn.onclick = () => {
    quickEditorInput.value = loadQuickPrompts().map((q) => `${q.label} | ${q.text}`).join('\n');
    openModal(quickModal);
  };
  quickBar.appendChild(editBtn);
}
if (closeQuickBtn) closeQuickBtn.onclick = () => closeModal(quickModal);
if (quickModal) quickModal.onclick = (e) => { if (e.target === quickModal) closeModal(quickModal); };
if (saveQuickBtn) {
  saveQuickBtn.onclick = () => {
    const rows = quickEditorInput.value.split('\n').map((l) => l.trim()).filter(Boolean);
    const next = rows.map((line) => {
      const parts = line.split('|');
      if (parts.length >= 2) return { label: parts[0].trim(), text: parts.slice(1).join('|').trim() };
      return { label: line.slice(0, 14), text: line };
    }).filter((x) => x.label && x.text);
    if (!next.length) return showToast('최소 1개 이상 입력해 주세요', '', 'warn');
    localStorage.setItem('agy_remote_quick', JSON.stringify(next));
    renderQuickBar();
    closeModal(quickModal);
    showToast('빠른 버튼 저장됨', `${next.length}개`, 'done');
  };
}
if (resetQuickBtn) {
  resetQuickBtn.onclick = () => {
    localStorage.removeItem('agy_remote_quick');
    quickEditorInput.value = DEFAULT_QUICK_PROMPTS.map((q) => `${q.label} | ${q.text}`).join('\n');
    renderQuickBar();
    showToast('기본값으로 복원됨', '', 'info');
  };
}

// Handoff to another room
function openHandoffModal() {
  if (!currentId) return;
  const others = accounts
    .filter((a) => a.id !== currentId)
    .sort((a, b) => {
      const pa = (a.usage && a.usage.ok && a.usage.rows && a.usage.rows[0] && a.usage.rows[0].remainingPct) ?? -1;
      const pb = (b.usage && b.usage.ok && b.usage.rows && b.usage.rows[0] && b.usage.rows[0].remainingPct) ?? -1;
      return pb - pa;
    });
  if (!others.length) {
    handoffList.innerHTML = '<div style="font-size:13px;color:var(--muted);">이어받을 다른 방이 없습니다.</div>';
  } else {
    handoffList.innerHTML = others.map((a) => {
      const u = a.usage && a.usage.ok && a.usage.rows && a.usage.rows[0];
      const pctTxt = u && u.remainingPct != null ? `${Math.round(u.remainingPct)}% 남음` : (a.busy ? '작업 중' : '대기');
      return `
        <div class="handoff-row">
          <div style="min-width:0;flex:1;">
            <div style="font-size:14px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(a.name)}</div>
            <div style="font-size:12px;color:var(--muted);margin-top:2px;">${escapeHtml(pctTxt)}${a.email ? ' · ' + escapeHtml(a.email) : ''}</div>
          </div>
          <div class="handoff-btns">
            <button type="button" class="btn primary" style="padding:6px 12px;font-size:12px;" data-ho-id="${escapeHtml(a.id)}" ${a.busy ? 'disabled' : ''}>이어받기</button>
          </div>
        </div>
      `;
    }).join('');
    handoffList.querySelectorAll('[data-ho-id]').forEach((btn) => {
      btn.onclick = async () => {
        const targetId = btn.getAttribute('data-ho-id');
        btn.disabled = true;
        try {
          const r = await api(`/api/accounts/${encodeURIComponent(currentId)}/handoff`, {
            method: 'POST',
            body: JSON.stringify({ targetAccountId: targetId, limit: 6, autoSend: false }),
          });
          closeModal(handoffModal);
          await openRoom(targetId);
          if (r && r.promptText) {
            inputEl.value = r.promptText;
            inputEl.style.height = Math.min(Math.max(inputEl.scrollHeight, 40), 128) + 'px';
            inputEl.focus();
          }
          showToast('대화 맥락 전달 완료', '보내기 버튼을 누르면 바로 이어갑니다', 'done');
        } catch (err) {
          showToast('바통 터치 실패', err.message, 'error');
        } finally {
          btn.disabled = false;
        }
      };
    });
  }
  openModal(handoffModal);
}
if (handoffBtn) handoffBtn.onclick = openHandoffModal;
if (closeHandoffBtn) closeHandoffBtn.onclick = () => closeModal(handoffModal);
if (handoffModal) handoffModal.onclick = (e) => { if (e.target === handoffModal) closeModal(handoffModal); };

// In-chat Search
function clearChatSearchHits() {
  chatEl.querySelectorAll('.msg.search-hit').forEach((el) => el.classList.remove('search-hit'));
  chatSearchMatches = [];
  chatSearchCursor = -1;
  if (chatSearchCount) chatSearchCount.textContent = '';
}
function runChatSearch() {
  clearChatSearchHits();
  const q = (chatSearchInput.value || '').trim().toLowerCase();
  if (!q) return;
  const nodes = Array.from(chatEl.querySelectorAll('.msg'));
  nodes.forEach((node) => {
    if ((node.textContent || '').toLowerCase().includes(q)) {
      chatSearchMatches.push(node);
    }
  });
  if (!chatSearchMatches.length) {
    chatSearchCount.textContent = '0/0';
    return;
  }
  chatSearchCursor = chatSearchMatches.length - 1;
  focusChatSearchMatch();
}
function focusChatSearchMatch() {
  chatEl.querySelectorAll('.msg.search-hit').forEach((el) => el.classList.remove('search-hit'));
  const target = chatSearchMatches[chatSearchCursor];
  if (!target) return;
  target.classList.add('search-hit');
  target.scrollIntoView({ behavior: 'smooth', block: 'center' });
  chatSearchCount.textContent = `${chatSearchCursor + 1}/${chatSearchMatches.length}`;
}
if (chatSearchBtn) {
  chatSearchBtn.onclick = () => {
    const open = chatSearchBar.classList.toggle('open');
    if (open) setTimeout(() => chatSearchInput.focus(), 40);
    else clearChatSearchHits();
  };
}
if (chatSearchCloseBtn) chatSearchCloseBtn.onclick = () => { chatSearchBar.classList.remove('open'); clearChatSearchHits(); };
if (chatSearchInput) chatSearchInput.addEventListener('input', runChatSearch);
if (chatSearchPrevBtn) chatSearchPrevBtn.onclick = () => {
  if (!chatSearchMatches.length) return;
  chatSearchCursor = (chatSearchCursor - 1 + chatSearchMatches.length) % chatSearchMatches.length;
  focusChatSearchMatch();
};
if (chatSearchNextBtn) chatSearchNextBtn.onclick = () => {
  if (!chatSearchMatches.length) return;
  chatSearchCursor = (chatSearchCursor + 1) % chatSearchMatches.length;
  focusChatSearchMatch();
};

// Code & File Artifacts Collector Modal
function openArtifactsModal() {
  const files = new Set();
  const blocks = [];
  for (const m of lastRoomMessages) {
    if (m.role !== 'assistant' || !m.text) continue;
    const fMatches = m.text.match(/\[[^\]]+\]\(file:\/\/([^\s)]+)\)/g) || [];
    for (const fm of fMatches) {
      const p = fm.match(/file:\/\/([^\s)]+)/);
      if (p) {
        let cp = p[1];
        try { cp = decodeURIComponent(cp); } catch {}
        files.add(cp);
      }
    }
    const cRe = /```([a-zA-Z0-9_-]*)\r?\n([\s\S]*?)```/g;
    let cm;
    while ((cm = cRe.exec(m.text)) !== null) {
      blocks.push({ lang: cm[1] || 'code', code: cm[2] });
    }
  }
  let html = '';
  if (files.size) {
    html += '<div class="artifact-section-title">언급된 파일</div><div class="artifact-files">';
    for (const fp of files) {
      const name = fp.split(/[\\/]/).pop() || fp;
      html += `<span class="file-chip" data-file-path="${encodeURIComponent(fp)}" title="${escapeHtml(fp)}">${escapeHtml(name)}</span>`;
    }
    html += '</div>';
  }
  if (blocks.length) {
    html += `<div class="artifact-section-title">코드 블록 (${blocks.length}개)</div>`;
    for (const b of blocks.slice(-20).reverse()) {
      html += `<div class="code-wrap"><div class="code-head"><span>${escapeHtml(b.lang)}</span><button class="copy-btn" data-copy="${encodeURIComponent(b.code)}">복사</button></div><pre>${highlightCode(b.code)}</pre></div>`;
    }
  }
  if (!html) {
    html = '<div style="font-size:13px;color:var(--muted);text-align:center;padding:24px 0;">이 대화에서 추출된 파일이나 코드 블록이 아직 없습니다.</div>';
  }
  artifactsBody.innerHTML = html;
  bindBubbleInteractive(artifactsBody);
  openModal(artifactsModal);
}
if (artifactsBtn) artifactsBtn.onclick = openArtifactsModal;
if (verboseToggleBtn) verboseToggleBtn.onclick = toggleVerboseSteps;
if (closeArtifactsBtn) closeArtifactsBtn.onclick = () => closeModal(artifactsModal);
if (artifactsModal) artifactsModal.onclick = (e) => { if (e.target === artifactsModal) closeModal(artifactsModal); };

renderQuickBar();

init();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

function formatElapsedShort(ms) {
  const sec = Math.max(0, Math.floor((ms || 0) / 1000));
  if (sec >= 60) return `${Math.floor(sec / 60)}m ${sec % 60}s`;
  return `${sec}s`;
}

setInterval(() => {
  const timers = document.querySelectorAll('.p-live-timer[data-started-at]');
  if (!timers.length) return;
  const now = Date.now();
  timers.forEach((el) => {
    const started = Number(el.getAttribute('data-started-at')) || 0;
    if (started > 0) el.textContent = formatElapsedShort(now - started);
  });
}, 1000);

function formatResetCountdown(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^(\d+d\s*)?(\d+h\s*)?(\d+m\s*)?(\d+s)?$/i.test(s) && /\d/.test(s)) {
    const d = Number((s.match(/(\d+)d/i) || [])[1] || 0);
    const h = Number((s.match(/(\d+)h/i) || [])[1] || 0);
    const m = Number((s.match(/(\d+)m/i) || [])[1] || 0);
    const totalH = d * 24 + h;
    const days = Math.floor(totalH / 24);
    const hrs = totalH % 24;
    const parts = [];
    if (days > 0) parts.push(`${days}일`);
    if (hrs > 0) parts.push(`${hrs}시간`);
    if (m > 0 && days === 0) parts.push(`${m}분`);
    return parts.length ? `${parts.join(' ')} 후 리셋` : `${s} 후 리셋`;
  }
  const parsed = Date.parse(s);
  if (!Number.isNaN(parsed)) {
    const diffMs = parsed - Date.now();
    if (diffMs <= 0) return '곧 리셋';
    const totalMin = Math.floor(diffMs / 60000);
    const days = Math.floor(totalMin / 1440);
    const hrs = Math.floor((totalMin % 1440) / 60);
    const mins = totalMin % 60;
    const dt = new Date(parsed);
    const clock = `${dt.getMonth() + 1}/${dt.getDate()} ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
    if (days > 0) return `${days}일 ${hrs}시간 후 (${clock})`;
    if (hrs > 0) return `${hrs}시간 ${mins}분 후 (${clock})`;
    return `${Math.max(1, mins)}분 후 (${clock})`;
  }
  return s.includes('리셋') ? s : `${s} 리셋`;
}

const broadcastBtn = document.getElementById('broadcastBtn');
const broadcastModal = document.getElementById('broadcastModal');
const closeBroadcastBtn = document.getElementById('closeBroadcastBtn');
const bcList = document.getElementById('bcList');
const bcPromptInput = document.getElementById('bcPromptInput');
const bcSendBtn = document.getElementById('bcSendBtn');
const bcSelectAllBtn = document.getElementById('bcSelectAllBtn');
const bcClearAllBtn = document.getElementById('bcClearAllBtn');

function renderBroadcastRooms() {
  if (!bcList) return;
  bcList.innerHTML = '';
  for (const acc of accounts) {
    const label = document.createElement('label');
    label.className = 'bc-item';
    label.innerHTML = `
      <input type="checkbox" value="${escapeHtml(acc.id)}" checked />
      <span class="dot" style="width:8px;height:8px;background:${escapeHtml(acc.color || '#0a84ff')};"></span>
      <span class="bc-name">${escapeHtml(acc.name)}</span>
      <span class="bc-state">${acc.busy ? '작업 중(대기열)' : '대기'}</span>
    `;
    bcList.appendChild(label);
  }
}

if (broadcastBtn && broadcastModal) {
  broadcastBtn.onclick = () => {
    renderBroadcastRooms();
    openModal(broadcastModal);
  };
}
if (closeBroadcastBtn && broadcastModal) {
  closeBroadcastBtn.onclick = () => closeModal(broadcastModal);
}
if (broadcastModal) {
  broadcastModal.onclick = (e) => { if (e.target === broadcastModal) closeModal(broadcastModal); };
}
if (bcSelectAllBtn && bcList) {
  bcSelectAllBtn.onclick = () => bcList.querySelectorAll('input[type="checkbox"]').forEach((cb) => { cb.checked = true; });
}
if (bcClearAllBtn && bcList) {
  bcClearAllBtn.onclick = () => bcList.querySelectorAll('input[type="checkbox"]').forEach((cb) => { cb.checked = false; });
}
if (bcSendBtn && bcList && bcPromptInput) {
  bcSendBtn.onclick = async () => {
    const text = bcPromptInput.value.trim();
    const accountIds = Array.from(bcList.querySelectorAll('input[type="checkbox"]:checked')).map((cb) => cb.value);
    if (!accountIds.length) return showToast('방 선택 필요', '전송할 방을 1개 이상 선택해줘', 'error');
    if (!text) return showToast('내용 입력 필요', '보낼 메시지를 입력해줘', 'error');
    bcSendBtn.disabled = true;
    try {
      const res = await api('/api/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountIds, text }),
      });
      bcPromptInput.value = '';
      closeModal(broadcastModal);
      showToast('동시 전송 완료', `${res.count}개 방으로 보냈어`, 'info');
    } catch (err) {
      showToast('전송 실패', err.message, 'error');
    } finally {
      bcSendBtn.disabled = false;
    }
  };
}


// ---------- Remote Build & ADB Install ----------
const deployBtn = document.getElementById('deployBtn');
const deployModal = document.getElementById('deployModal');
const closeDeployBtn = document.getElementById('closeDeployBtn');
const deployDirInput = document.getElementById('deployDirInput');
const deployBranchInput = document.getElementById('deployBranchInput');
const deployPkgInput = document.getElementById('deployPkgInput');
const deployStatusText = document.getElementById('deployStatusText');
const deployLogBox = document.getElementById('deployLogBox');
const deployStartBtn = document.getElementById('deployStartBtn');
let deployPollTimer = null;

function renderDeployState(job) {
  if (!job) return;
  const labelMap = {
    idle: '대기 중',
    running: '진행 중...',
    success: '완료 ✓',
    failed: '실패 ✕',
  };
  deployStatusText.textContent = labelMap[job.status] || job.status;
  deployStartBtn.disabled = !!job.running;
  deployStartBtn.textContent = job.running ? '빌드·설치 진행 중...' : 'pull → 빌드 → 설치 시작';
  if (deployBtn) {
    if (job.running) {
      deployBtn.textContent = '빌드 중...';
      deployBtn.style.borderColor = 'rgba(28, 232, 216, 0.75)';
      deployBtn.style.color = '#1ce8d8';
    } else if (job.status === 'success') {
      deployBtn.textContent = '빌드·설치 ✓';
      deployBtn.style.borderColor = '';
      deployBtn.style.color = '';
    } else if (job.status === 'failed') {
      deployBtn.textContent = '빌드·설치 ✕';
      deployBtn.style.borderColor = 'rgba(255, 69, 58, 0.75)';
      deployBtn.style.color = '#ff6b6b';
    } else {
      deployBtn.textContent = '빌드·설치';
      deployBtn.style.borderColor = '';
      deployBtn.style.color = '';
    }
  }
  const deployStopBtnEl = document.getElementById('deployStopBtn');
  if (deployStopBtnEl) {
    deployStopBtnEl.style.display = job.running ? 'inline-flex' : 'none';
  }
  const logText = (job.log || []).join('\n');
  deployLogBox.textContent = logText || (job.running ? 'PC에서 작업을 시작하는 중...' : '(로그 없음)');
  deployLogBox.scrollTop = deployLogBox.scrollHeight;
}

async function pollDeployOnce() {
  try {
    const job = await api('/api/deploy');
    renderDeployState(job);
    if (!job.running && deployPollTimer) {
      clearInterval(deployPollTimer);
      deployPollTimer = null;
      if (job.status === 'success') {
        showToast('빌드·설치 완료', `${job.branch} 반영 끝!`, 'info');
      } else if (job.status === 'failed') {
        showToast('빌드·설치 실패', '로그를 확인해 줘', 'error');
      }
    }
  } catch (_) {}
}

function startDeployPolling() {
  if (deployPollTimer) return;
  deployPollTimer = setInterval(pollDeployOnce, 1500);
}

if (deployBtn && deployModal) {
  deployDirInput.value = localStorage.getItem('pf_deploy_dir') || 'D:\\project_tku';
  deployBranchInput.value = localStorage.getItem('pf_deploy_branch') || 'dev';
  deployPkgInput.value = localStorage.getItem('pf_deploy_pkg') || 'com.tku.play';

  deployBtn.onclick = () => {
    openModal(deployModal);
    pollDeployOnce().then((_) => startDeployPolling());
  };
  closeDeployBtn.onclick = () => {
    closeModal(deployModal);
    if (deployPollTimer) {
      clearInterval(deployPollTimer);
      deployPollTimer = null;
    }
  };
  deployModal.onclick = (e) => {
    if (e.target === deployModal) {
      closeModal(deployModal);
      if (deployPollTimer) {
        clearInterval(deployPollTimer);
        deployPollTimer = null;
      }
    }
  };
  deployStartBtn.onclick = async () => {
    const projectDir = deployDirInput.value.trim();
    const branch = deployBranchInput.value.trim() || 'dev';
    const packageName = deployPkgInput.value.trim();
    if (!projectDir) {
      showToast('경로 필요', 'PC 프로젝트 경로를 입력해 줘 (예: D:\\project_tku)', 'error');
      return;
    }
    localStorage.setItem('pf_deploy_dir', projectDir);
    localStorage.setItem('pf_deploy_branch', branch);
    localStorage.setItem('pf_deploy_pkg', packageName);
    deployStartBtn.disabled = true;
    deployStatusText.textContent = 'PC에 요청 보내는 중...';
    deployLogBox.textContent = '요청 전송 중... 잠시만 기다려 줘.';
    try {
      const res = await api('/api/deploy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectDir, branch, packageName }),
      });
      renderDeployState(res.job);
      startDeployPolling();
    } catch (err) {
      showToast('시작 실패', err.message, 'error');
      deployStartBtn.disabled = false;
    }
  };
}


const copyDeployLogBtn = document.getElementById('copyDeployLogBtn');
if (copyDeployLogBtn && deployLogBox) {
  copyDeployLogBtn.onclick = async () => {
    const text = (deployLogBox.textContent || '').trim();
    if (!text || text === '(로그 없음)') {
      showToast('복사할 내용 없음', '아직 빌드 로그가 없어', 'error');
      return;
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      showToast('복사 완료', '에러 로그를 클립보드에 복사했어', 'info');
    } catch (err) {
      showToast('복사 실패', err.message, 'error');
    }
  };
}

if (deployBtn) { pollDeployOnce().then(() => { if (deployStartBtn && deployStartBtn.disabled) startDeployPolling(); }); }


const deployStopBtn = document.getElementById('deployStopBtn');
if (deployStopBtn) {
  deployStopBtn.onclick = async () => {
    deployStopBtn.disabled = true;
    try {
      await api('/api/deploy/stop', { method: 'POST' });
      showToast('중지 요청됨', '현재 실행 중인 단계를 멈추는 중...', 'info');
      pollDeployOnce();
    } catch (err) {
      showToast('중지 실패', err.message, 'error');
    } finally {
      deployStopBtn.disabled = false;
    }
  };
}

const copyDeployErrBtn = document.getElementById('copyDeployErrBtn');
if (copyDeployErrBtn && deployLogBox) {
  copyDeployErrBtn.onclick = async () => {
    const raw = (deployLogBox.textContent || '').trim();
    if (!raw || raw === '(로그 없음)') {
      showToast('복사할 내용 없음', '아직 빌드 로그가 없어', 'error');
      return;
    }
    const lines = raw.split('\n');
    const hits = lines.filter((l) => /^e:\s|\[FAILED\]|\[ERROR\]|FAILURE:|Exception|Error:|Unresolved reference|compileDebugKotlin FAILED/i.test(l));
    const text = hits.length ? hits.join('\n') : lines.slice(-25).join('\n');
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      showToast('에러 복사 완료', hits.length ? `핵심 ${hits.length}줄 복사됨` : '마지막 25줄 복사됨', 'info');
    } catch (_) {
      showToast('복사 실패', '로그를 직접 길게 눌러 복사해 줘', 'error');
    }
  };
}
