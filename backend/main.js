// server.js
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const { Tail } = require('tail');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Store logs in memory (consider using a database for production)
let logs = [];
const MAX_LOGS = 1000;

// SSH log file path (adjust based on your system)
const SSH_LOG_PATH = process.env.SSH_LOG_PATH || './auth.log';

// Parse SSH log line
function parseSSHLog(line) {
  const patterns = {
    success: /Accepted\s+(\w+)\s+for\s+(\w+)\s+from\s+([\d.]+)\s+port\s+(\d+)/,
    failed: /Failed\s+password\s+for\s+(?:invalid user\s+)?(\w+)\s+from\s+([\d.]+)\s+port\s+(\d+)/,
    invalid: /Invalid\s+user\s+(\w+)\s+from\s+([\d.]+)\s+port\s+(\d+)/,
    disconnect: /Disconnected\s+from\s+(?:invalid user\s+)?(\w+)?\s*([\d.]+)\s+port\s+(\d+)/
  };

  let type = 'unknown';
  let user = 'unknown';
  let ip = 'unknown';
  let port = 22;

  for (const [logType, pattern] of Object.entries(patterns)) {
    const match = line.match(pattern);
    if (match) {
      type = logType;
      if (logType === 'success') {
        [, , user, ip, port] = match;
      } else if (logType === 'failed' || logType === 'invalid') {
        [, user, ip, port] = match;
      } else if (logType === 'disconnect') {
        [, user, ip, port] = match;
        user = user || 'unknown';
      }
      break;
    }
  }

  if (type === 'unknown') return null;

  return {
    id: Date.now() + Math.random(),
    timestamp: new Date().toISOString(),
    type,
    user,
    ip,
    port: parseInt(port),
    message: line,
    raw: line
  };
}

// Initialize log monitoring
function initLogMonitoring() {
  if (!fs.existsSync(SSH_LOG_PATH)) {
    console.error(`SSH log file not found: ${SSH_LOG_PATH}`);
    console.log('Continuing without real-time monitoring...');
    return;
  }

  try {
    const tail = new Tail(SSH_LOG_PATH, {
      follow: true,
      useWatchFile: true
    });

    tail.on('line', (line) => {
      const logEntry = parseSSHLog(line);
      if (logEntry) {
        logs.unshift(logEntry);
        if (logs.length > MAX_LOGS) {
          logs = logs.slice(0, MAX_LOGS);
        }
        console.log('New SSH log:', logEntry);
      }
    });

    tail.on('error', (error) => {
      console.error('Tail error:', error);
    });

    console.log(`Monitoring SSH logs at: ${SSH_LOG_PATH}`);
  } catch (error) {
    console.error('Error initializing log monitoring:', error);
  }
}

// Load existing logs on startup
function loadExistingLogs() {
  if (!fs.existsSync(SSH_LOG_PATH)) {
    return;
  }

  try {
    const content = fs.readFileSync(SSH_LOG_PATH, 'utf8');
    const lines = content.split('\n').slice(-100); // Last 100 lines
    
    lines.forEach(line => {
      const logEntry = parseSSHLog(line);
      if (logEntry) {
        logs.push(logEntry);
      }
    });

    console.log(`Loaded ${logs.length} existing log entries`);
  } catch (error) {
    console.error('Error loading existing logs:', error);
  }
}

// API Routes

// Get all logs with optional filtering
app.get('/api/logs', (req, res) => {
  const { type, user, ip, limit = 50 } = req.query;
  
  let filteredLogs = [...logs];

  if (type) {
    filteredLogs = filteredLogs.filter(log => log.type === type);
  }
  if (user) {
    filteredLogs = filteredLogs.filter(log => log.user.includes(user));
  }
  if (ip) {
    filteredLogs = filteredLogs.filter(log => log.ip.includes(ip));
  }

  res.json(filteredLogs.slice(0, parseInt(limit)));
});

// Get statistics
app.get('/api/stats', (req, res) => {
  const stats = {
    totalAttempts: logs.length,
    successfulLogins: logs.filter(log => log.type === 'success').length,
    failedLogins: logs.filter(log => log.type === 'failed' || log.type === 'invalid').length,
    uniqueIPs: new Set(logs.map(log => log.ip)).size,
    uniqueUsers: new Set(logs.map(log => log.user)).size
  };

  res.json(stats);
});

// Get top IP addresses
app.get('/api/top-ips', (req, res) => {
  const { limit = 10 } = req.query;
  
  const ipCount = {};
  logs.forEach(log => {
    ipCount[log.ip] = (ipCount[log.ip] || 0) + 1;
  });

  const topIPs = Object.entries(ipCount)
    .map(([ip, count]) => ({ ip, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, parseInt(limit));

  res.json(topIPs);
});

// Get timeline data
app.get('/api/timeline', (req, res) => {
  const { interval = 'hour' } = req.query;
  
  const timeline = {};
  
  logs.forEach(log => {
    const date = new Date(log.timestamp);
    let key;
    
    if (interval === 'hour') {
      key = `${date.getHours()}:00`;
    } else if (interval === 'day') {
      key = date.toISOString().split('T')[0];
    }
    
    if (!timeline[key]) {
      timeline[key] = { time: key, success: 0, failed: 0, invalid: 0 };
    }
    
    timeline[key][log.type]++;
  });

  res.json(Object.values(timeline));
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    logsCount: logs.length,
    monitoring: fs.existsSync(SSH_LOG_PATH)
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`SSH Log Monitor API running on port ${PORT}`);
  loadExistingLogs();
  initLogMonitoring();
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully...');
  process.exit(0);
});