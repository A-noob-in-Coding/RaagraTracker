const fs   = require('fs');
const path = require('path');

const logDir = path.join(__dirname, '../logs');
if (!fs.existsSync(logDir)) fs.mkdirSync(logDir, { recursive: true });

const BACKEND_LOG  = path.join(logDir, 'backend.log');
const FRONTEND_LOG = path.join(logDir, 'frontend.log');

function stamp() { return new Date().toISOString(); }

function write(filePath, level, message, data) {
  const extra = data !== undefined ? ' ' + JSON.stringify(data) : '';
  const line  = `[${stamp()}] [${level}] ${message}${extra}\n`;
  process.stdout.write(line);
  try {
    // keeps at most one old file of 5 MB beside the current one
    if (fs.existsSync(filePath) && fs.statSync(filePath).size > 5e6) fs.renameSync(filePath, `${filePath}.1`);
    fs.appendFileSync(filePath, line);
  } catch (_) {}
}

const logger = {
  info  : (msg, data) => write(BACKEND_LOG, 'INFO ', msg, data),
  warn  : (msg, data) => write(BACKEND_LOG, 'WARN ', msg, data),
  error : (msg, data) => write(BACKEND_LOG, 'ERROR', msg, data),

  // Called by the /api/log endpoint to persist frontend log lines
  frontend: (level, message, data) => write(FRONTEND_LOG, level, message, data),

  paths: { backend: BACKEND_LOG, frontend: FRONTEND_LOG },
};

module.exports = logger;
