import React, { useState, useEffect, useRef } from 'react';
import MarginProtector from './MarginProtector';
import RevenueRecovery from './RevenueRecovery';
import './App.css';

function App() {
  const [activeTab, setActiveTab] = useState('command');
  const [messages, setMessages] = useState([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [queue, setQueue] = useState([]);
  const [activeScenario, setActiveScenario] = useState(null);
  const [activeReport, setActiveReport] = useState(null);
  const [syncStatus, setSyncStatus] = useState(null);
  const scrollRef = useRef(null);

  useEffect(() => {
    fetchQueue();
    const ws = new WebSocket('ws://localhost:8000/ws');
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === 'report') {
        setActiveReport(data.report);
        setIsAnalyzing(false);
      } else if (data.type === 'chat') {
        setMessages(prev => [...prev, data]);
        if (data.action_label) setIsAnalyzing(false);
      }
    };
    return () => ws.close();
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const fetchQueue = async () => {
    try {
      const res = await fetch('http://localhost:8000/queue');
      if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
      const data = await res.json();
      if (Array.isArray(data)) {
        setQueue(data);
      } else {
        console.error("Queue data is not an array:", data);
        setQueue([]);
      }
    } catch (error) {
      console.error("Failed to fetch queue:", error);
      setQueue([]);
    }
  };

  const startAnalysis = async (scenario) => {
    setMessages([]);
    setActiveReport(null);
    setSyncStatus(null);
    setIsAnalyzing(true);
    setActiveScenario(scenario);
    await fetch('http://localhost:8000/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: scenario.id })
    });
  };

  const handleSync = () => {
    setSyncStatus('processing');
    setTimeout(() => {
      setSyncStatus('success');
    }, 1500);
  };

  return (
    <div className="tab-layout">
      <header className="main-header">
        <div className="logo-section">
          <div className="logo">MEIJER ACT <span style={{ fontSize: '0.8rem', opacity: 0.6 }}>EXECUTIVE SUITE v4.0</span></div>
        </div>

        <nav className="tab-nav">
          <button
            className={`tab-btn ${activeTab === 'command' ? 'active' : ''}`}
            onClick={() => setActiveTab('command')}
          >
            Command Center
          </button>
          <button
            className={`tab-btn ${activeTab === 'margin' ? 'active' : ''}`}
            onClick={() => setActiveTab('margin')}
          >
            Margin Protector
          </button>
          <button
            className={`tab-btn ${activeTab === 'vendor' ? 'active' : ''}`}
            onClick={() => setActiveTab('vendor')}
          >
            Revenue Recovery
          </button>
        </nav>

        <div className="status">
          <span style={{ color: activeTab === 'command' && isAnalyzing ? '#4ade80' : '#a0a0b0' }}>
            {activeTab === 'command' && isAnalyzing ? `● Generating Artifact: ${activeScenario?.type}` : '● Connected'}
          </span>
        </div>
      </header>

      {activeTab === 'command' && (
        <div className="app-container">

          <aside className="sidebar">
            <div className="sidebar-header">
              <h3>Live Exception Queue</h3>
              <p style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>Audit Priority Focus</p>
            </div>

            <div className="exception-list">
              {queue.map(item => (
                <div
                  key={item.id}
                  className={`exception-card ${activeScenario?.id === item.id ? 'active' : ''}`}
                  onClick={() => !isAnalyzing && startAnalysis(item)}
                >
                  <div className="card-top">
                    <span className={`severity-tag ${item.severity.toLowerCase()}`}>{item.severity}</span>
                    <span className="domain-tag">{item.type}</span>
                  </div>
                  <h4>{item.alert}</h4>
                  <div className="card-bottom">
                    <span>{item.status}</span>
                    <button className="btn-ghost">{isAnalyzing && activeScenario?.id === item.id ? 'Drafting...' : 'Review Logic'}</button>
                  </div>
                </div>
              ))}
            </div>
          </aside>

          <main className="main-content">
            {!activeReport ? (
              <div className="console-view" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                <div className="dashboard-header">
                  <h2>Agentic Logic Trace</h2>
                  <p style={{ color: 'var(--text-secondary)' }}>Deterministic grounding for {activeScenario?.alert || 'Select Anomaly'}</p>
                </div>

                <div className="agent-console" ref={scrollRef} style={{ flex: 1, overflowY: 'auto' }}>
                  {messages.length === 0 && (
                    <div className="empty-state">
                      <div className="radar"></div>
                      <p>Monitoring Mission-Critical Systems...</p>
                    </div>
                  )}

                  <div className="messages-container">
                    {messages.map((msg, i) => (
                      <div key={i} className={`agent-message ${msg.agent.toLowerCase().split('_')[0]}`}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <strong style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>
                            {msg.agent.replace('_', ' ')}
                          </strong>
                          {msg.citation && (
                            <span className="citation-badge">
                              SOURCE: {msg.citation}
                            </span>
                          )}
                        </div>
                        <p style={{ marginTop: '0.5rem', lineHeight: '1.4' }}>{msg.content}</p>
                        {msg.action_label && <div className="logic-verified">✓ LOGIC VERIFIED</div>}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="report-preview animate-fadeIn">
                <div className="report-paper">
                  <div className="report-header">
                    <div>
                      <div className="confidential-label">{activeReport.header_label}</div>
                      <h3>{activeReport.title}</h3>
                    </div>
                    <div className="report-meta">REF: {activeScenario?.type} | {new Date().toLocaleDateString()}</div>
                  </div>

                  <div className="report-body">
                    <div className="report-section">
                      <h4>SUBJECT: {activeReport.subject}</h4>
                    </div>

                    <div className="report-section">
                      <p><strong>EXECUTIVE SUMMARY:</strong> {activeReport.summary}</p>
                    </div>

                    <div className="report-section">
                      <p><strong>DATA EVIDENCE LOG:</strong></p>
                      <table className="evidence-table">
                        <thead>
                          <tr>
                            <th>Source System / Audit Signal</th>
                            <th>Specific ID / Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activeReport.evidence.map((row, idx) => (
                            <tr key={idx}>
                              <td>{row.item}</td>
                              <td>{row.value || row.item_val}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="report-section">
                      <p><strong>OPERATIONAL DIRECTIVE:</strong></p>
                      <p className="action-directive">{activeReport.action}</p>
                    </div>
                  </div>

                  <div className="report-footer">
                    {!syncStatus ? (
                      <>
                        <button className="btn-export">Download PDF Artifact</button>
                        <button className="btn-sync" onClick={handleSync}>Sign-off & Sync to {activeScenario?.domain?.split(' ')[0]}</button>
                      </>
                    ) : syncStatus === 'processing' ? (
                      <div className="sync-loader">● Encrypting & Synchronizing with {activeScenario?.domain?.split(' ')[0]}...</div>
                    ) : (
                      <div className="sync-success">✓ Successfully Audited & Synchronized to System of Record</div>
                    )}
                  </div>
                </div>
                <button className="btn-back" onClick={() => setActiveReport(null)}>← Return to Live Trace</button>
              </div>
            )}
          </main>

          <aside className="sidebar-right">
            <h3>System Synergy</h3>
            <div className="system-grid">
              <div className="system-status active"><span>●</span> SAP S/4HANA</div>
              <div className="system-status active"><span>●</span> Workday</div>
              <div className="system-status active"><span>●</span> VendorNet</div>
            </div>

            <div className="domain-intel">
              <h4>Vulnerability Scan</h4>
              <div className="intel-item">
                <label>Margin Leakage</label>
                <div className="progress-bar"><div className="fill" style={{ width: `${activeScenario?.leakage || 65}%` }}></div></div>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>{activeScenario?.leakage || 65}%</span>
              </div>
              <div className="intel-item">
                <label>Audit Compliance</label>
                <div className="progress-bar"><div className="fill" style={{ width: `${activeScenario?.compliance || 92}%`, background: '#4ade80' }}></div></div>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>{activeScenario?.compliance || 92}%</span>
              </div>
            </div>

            <div className="policy-context">
              <h4>Policy Context</h4>
              <p>Section 29: Chargeback Dispute Windows</p>
              <p>ELS: Engineered Labor Standards v4.0</p>
            </div>
          </aside>
        </div>
      )}

      {activeTab === 'margin' && <MarginProtector />}
      {activeTab === 'vendor' && <RevenueRecovery />}

    </div>
  );
}

export default App;
