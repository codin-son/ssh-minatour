import React, { useState, useEffect } from 'react';
import { LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

const App = () => {
  const [logs, setLogs] = useState([]);
  const [stats, setStats] = useState({
    totalAttempts: 0,
    successfulLogins: 0,
    failedLogins: 0,
    uniqueIPs: 0
  });
  const [timelineData, setTimelineData] = useState([]);
  const [topIPs, setTopIPs] = useState([]);
  const [filter, setFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchLogs();
    const interval = setInterval(fetchLogs, 5000);
    return () => clearInterval(interval);
  }, []);

  const fetchLogs = async () => {
    try {
      // Simulated data - replace with actual API call
      const response = await fetch('http://localhost:3001/api/logs');
      const data = await response.json();
      
      const mockLogs = generateMockLogs();
      setLogs(data);
      calculateStats(data);
      generateTimelineData(data);
      generateTopIPs(data);
    } catch (error) {
      console.error('Error fetching logs:', error);
    }
  };

  const generateMockLogs = () => {
    const types = ['success', 'failed', 'invalid'];
    const users = ['root', 'admin', 'user', 'ubuntu', 'pi'];
    const ips = ['192.168.1.100', '10.0.0.50', '172.16.0.25', '203.0.113.5', '198.51.100.10'];
    
    return Array.from({ length: 50 }, (_, i) => ({
      id: i + 1,
      timestamp: new Date(Date.now() - Math.random() * 86400000).toISOString(),
      type: types[Math.floor(Math.random() * types.length)],
      user: users[Math.floor(Math.random() * users.length)],
      ip: ips[Math.floor(Math.random() * ips.length)],
      port: 22,
      message: 'SSH login attempt'
    })).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  };

  const calculateStats = (logsData) => {
    const successful = logsData.filter(log => log.type === 'success').length;
    const failed = logsData.filter(log => log.type === 'failed' || log.type === 'invalid').length;
    const uniqueIPs = new Set(logsData.map(log => log.ip)).size;
    
    setStats({
      totalAttempts: logsData.length,
      successfulLogins: successful,
      failedLogins: failed,
      uniqueIPs
    });
  };

  const generateTimelineData = (logsData) => {
    const hourly = {};
    logsData.forEach(log => {
      const hour = new Date(log.timestamp).getHours();
      if (!hourly[hour]) hourly[hour] = { hour: `${hour}:00`, success: 0, failed: 0 };
      if (log.type === 'success') hourly[hour].success++;
      else hourly[hour].failed++;
    });
    setTimelineData(Object.values(hourly).sort((a, b) => parseInt(a.hour) - parseInt(b.hour)));
  };

  const generateTopIPs = (logsData) => {
    const ipCount = {};
    logsData.forEach(log => {
      ipCount[log.ip] = (ipCount[log.ip] || 0) + 1;
    });
    const sorted = Object.entries(ipCount)
      .map(([ip, count]) => ({ ip, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
    setTopIPs(sorted);
  };

  const filteredLogs = logs
    .filter(log => filter === 'all' || log.type === filter)
    .filter(log => 
      log.ip.includes(searchTerm) || 
      log.user.toLowerCase().includes(searchTerm.toLowerCase())
    );

  const pieData = [
    { name: 'Success', value: stats.successfulLogins, color: '#10b981' },
    { name: 'Failed', value: stats.failedLogins, color: '#ef4444' }
  ];

  return (
    <div className="min-h-screen bg-base-200 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="navbar bg-base-100 rounded-box shadow-lg mb-6">
          <div className="flex-1">
            <h1 className="text-3xl font-bold">SSH Log Monitor</h1>
          </div>
          <div className="flex-none">
            <div className="badge badge-success badge-lg">Live</div>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="stat bg-base-100 rounded-box shadow">
            <div className="stat-title">Total Attempts</div>
            <div className="stat-value text-primary">{stats.totalAttempts}</div>
          </div>
          <div className="stat bg-base-100 rounded-box shadow">
            <div className="stat-title">Successful</div>
            <div className="stat-value text-success">{stats.successfulLogins}</div>
          </div>
          <div className="stat bg-base-100 rounded-box shadow">
            <div className="stat-title">Failed</div>
            <div className="stat-value text-error">{stats.failedLogins}</div>
          </div>
          <div className="stat bg-base-100 rounded-box shadow">
            <div className="stat-title">Unique IPs</div>
            <div className="stat-value text-info">{stats.uniqueIPs}</div>
          </div>
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <div className="card bg-base-100 shadow-lg">
            <div className="card-body">
              <h2 className="card-title">Activity Timeline</h2>
              <ResponsiveContainer width="100%" height={250}>
                <LineChart data={timelineData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="hour" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="success" stroke="#10b981" strokeWidth={2} />
                  <Line type="monotone" dataKey="failed" stroke="#ef4444" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card bg-base-100 shadow-lg">
            <div className="card-body">
              <h2 className="card-title">Login Status</h2>
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card bg-base-100 shadow-lg">
            <div className="card-body">
              <h2 className="card-title">Top IP Addresses</h2>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={topIPs}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="ip" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="count" fill="#8b5cf6" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card bg-base-100 shadow-lg">
            <div className="card-body">
              <h2 className="card-title">Quick Stats</h2>
              <div className="space-y-4">
                {topIPs.map((item, idx) => (
                  <div key={idx} className="flex justify-between items-center">
                    <span className="font-mono text-sm">{item.ip}</span>
                    <div className="badge badge-primary">{item.count} attempts</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Filters and Search */}
        <div className="card bg-base-100 shadow-lg mb-6">
          <div className="card-body">
            <div className="flex flex-col md:flex-row gap-4">
              <input
                type="text"
                placeholder="Search by IP or username..."
                className="input input-bordered flex-1"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              <div className="btn-group">
                <button 
                  className={`btn ${filter === 'all' ? 'btn-active' : ''}`}
                  onClick={() => setFilter('all')}
                >
                  All
                </button>
                <button 
                  className={`btn ${filter === 'success' ? 'btn-active' : ''}`}
                  onClick={() => setFilter('success')}
                >
                  Success
                </button>
                <button 
                  className={`btn ${filter === 'failed' ? 'btn-active' : ''}`}
                  onClick={() => setFilter('failed')}
                >
                  Failed
                </button>
                <button 
                  className={`btn ${filter === 'invalid' ? 'btn-active' : ''}`}
                  onClick={() => setFilter('invalid')}
                >
                  Invalid
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Logs Table */}
        <div className="card bg-base-100 shadow-lg">
          <div className="card-body">
            <h2 className="card-title">Recent Logs</h2>
            <div className="overflow-x-auto">
              <table className="table table-zebra">
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Status</th>
                    <th>User</th>
                    <th>IP Address</th>
                    <th>Port</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLogs.map(log => (
                    <tr key={log.id}>
                      <td className="font-mono text-xs">
                        {new Date(log.timestamp).toLocaleString()}
                      </td>
                      <td>
                        <div className={`badge ${
                          log.type === 'success' ? 'badge-success' : 
                          log.type === 'failed' ? 'badge-error' : 'badge-warning'
                        }`}>
                          {log.type}
                        </div>
                      </td>
                      <td className="font-mono">{log.user}</td>
                      <td className="font-mono">{log.ip}</td>
                      <td>{log.port}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;