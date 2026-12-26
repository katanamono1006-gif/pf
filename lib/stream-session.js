const fs = require('fs');
const { spawn } = require('child_process');

/**
 * Persistent NDJSON stream-json worker manager for Antigravity CLI.
 * Spawns `agy ... --input-format stream-json --output-format stream-json`
 * and keeps the process warm across turns with the same session signature.
 */
function createStreamManager() {
  // accountId -> { child, key, stdoutBuffer, stderrBuffer, activeTurn, alive }
  const workers = new Map();

  function buildArgs(account, session, thread) {
    const args = Array.isArray(account.baseArgs) ? [...account.baseArgs] : [];
    args.push('--input-format', 'stream-json', '--output-format', 'stream-json');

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
    return args;
  }

  function signatureFor(account, session, thread) {
    return JSON.stringify({
      cmd: account.command || 'agy',
      baseArgs: account.baseArgs || [],
      cwd: account.cwd || '',
      skip: account.skipPermissions !== false,
      conv: thread.conversationId || '',
      model: session.model || '',
      effort: session.effort || '',
      cliMode: session.cliMode || '',
      sandbox: Boolean(session.sandbox),
      agent: session.agent || '',
    });
  }

  function stopWorker(accountId) {
    const w = workers.get(accountId);
    if (!w) return;
    workers.delete(accountId);
    w.alive = false;
    try {
      if (w.child && !w.child.killed) {
        w.child.kill('SIGTERM');
      }
    } catch {}
  }

  function stopAll() {
    for (const id of [...workers.keys()]) {
      stopWorker(id);
    }
  }

  function ensureWorker(account, session, thread, fallbackDir) {
    const key = signatureFor(account, session, thread);
    const existing = workers.get(account.id);
    if (existing && existing.alive && existing.key === key && existing.child && !existing.child.killed) {
      return existing;
    }
    stopWorker(account.id);

    const args = buildArgs(account, session, thread);
    const cwd = account.cwd && fs.existsSync(account.cwd) ? account.cwd : fallbackDir;
    const child = spawn(account.command || 'agy', args, {
      cwd,
      shell: false,
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    const worker = {
      child,
      key,
      stdoutBuffer: '',
      stderrBuffer: '',
      activeTurn: null,
      alive: true,
    };
    workers.set(account.id, worker);

    child.stdout.on('data', (chunk) => {
      worker.stdoutBuffer += chunk.toString('utf8');
      const lines = worker.stdoutBuffer.split(/\r?\n/);
      worker.stdoutBuffer = lines.pop() || '';
      for (const line of lines) {
        if (worker.activeTurn && worker.activeTurn.onLine) {
          worker.activeTurn.onLine(line);
        }
      }
    });

    child.stderr.on('data', (chunk) => {
      const txt = chunk.toString('utf8');
      worker.stderrBuffer += txt;
      if (worker.activeTurn && worker.activeTurn.onStderr) {
        worker.activeTurn.onStderr(txt);
      }
    });

    child.on('error', (err) => {
      worker.alive = false;
      if (workers.get(account.id) === worker) workers.delete(account.id);
      if (worker.activeTurn && worker.activeTurn.onError) {
        const turn = worker.activeTurn;
        worker.activeTurn = null;
        turn.onError(err);
      }
    });

    child.on('close', (code) => {
      worker.alive = false;
      if (workers.get(account.id) === worker) workers.delete(account.id);
      if (worker.stdoutBuffer.trim() && worker.activeTurn && worker.activeTurn.onLine) {
        worker.activeTurn.onLine(worker.stdoutBuffer);
      }
      worker.stdoutBuffer = '';
      if (worker.activeTurn && worker.activeTurn.onClose) {
        const turn = worker.activeTurn;
        worker.activeTurn = null;
        turn.onClose(code, worker.stderrBuffer);
      }
      worker.stderrBuffer = '';
    });

    return worker;
  }

  function sendTurn(account, session, thread, text, fallbackDir, handlers) {
    const worker = ensureWorker(account, session, thread, fallbackDir);
    worker.stderrBuffer = '';
    worker.activeTurn = {
      onLine: handlers.onLine,
      onStderr: handlers.onStderr,
      onError: handlers.onError,
      onClose: handlers.onClose,
    };

    try {
      const payload = JSON.stringify({
        type: 'user',
        text,
        content: text,
      });
      worker.child.stdin.write(payload + '\n');
      return worker.child;
    } catch (err) {
      stopWorker(account.id);
      if (handlers.onError) handlers.onError(err);
      return null;
    }
  }

  function finishTurn(accountId) {
    const w = workers.get(accountId);
    if (w) {
      w.activeTurn = null;
      w.stderrBuffer = '';
    }
  }

  function hasAliveWorker(accountId) {
    const w = workers.get(accountId);
    return Boolean(w && w.alive && w.child && !w.child.killed);
  }

  return {
    sendTurn,
    finishTurn,
    stopWorker,
    stopAll,
    hasAliveWorker,
  };
}

module.exports = { createStreamManager };
