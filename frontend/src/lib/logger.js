/**
 * Frontend logger — logs to browser console AND ships each entry to the
 * backend where it is written to backend/logs/frontend.log
 */

const ENDPOINT = '/api/log';

function send(level, message, data) {
  const ts = new Date().toISOString();
  // Always show in browser console too
  const consoleMsg = `[${ts}] [${level}] ${message}`;
  if (level === 'ERROR') console.error(consoleMsg, data ?? '');
  else if (level === 'WARN')  console.warn(consoleMsg,  data ?? '');
  else                        console.log(consoleMsg,   data ?? '');

  // Ship to backend (fire-and-forget, never throws)
  fetch(ENDPOINT, {
    method : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body   : JSON.stringify({ level, message, data }),
  }).catch(() => {});
}

export const logger = {
  info : (msg, data) => send('INFO',  msg, data),
  warn : (msg, data) => send('WARN',  msg, data),
  error: (msg, data) => send('ERROR', msg, data),
};
