import React, { useState, useEffect, useRef } from 'react';
import MarginProtector from './MarginProtector';
import RevenueRecovery from './RevenueRecovery';
import {
  ShieldAlert,
  FileText,
  CheckCircle,
  Download,
  Search,
  LayoutDashboard,
  ArrowRight,
  ChevronRight,
  History,
  Info
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import jsPDF from 'jspdf';
import './App.css';

const PERSONA = {
  name: "Sarah Jenkins",
  role: "Regional Finance Director",
  region: "Midwest - District 4",
  focus: "Margin Recovery & Labor Engineering",
  avatar: "SJ"
};

function App() {
  const [activeTab, setActiveTab] = useState('command');
  const [messages, setMessages] = useState([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [queue, setQueue] = useState([]);
  const [activeScenario, setActiveScenario] = useState(null);
  const [activeReport, setActiveReport] = useState(null);
  const [syncStatus, setSyncStatus] = useState(null);
  const [showReport, setShowReport] = useState(false);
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
    setShowReport(false);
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

  const exportReportPDF = () => {
    if (!activeReport || !activeScenario) return;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const w = doc.internal.pageSize.getWidth();
    let y = 20;

    // Red header bar
    doc.setFillColor(200, 16, 46);
    doc.rect(0, 0, w, 8, 'F');

    // Confidential label
    doc.setFontSize(8);
    doc.setTextColor(200, 16, 46);
    doc.text((activeReport.header_label || 'MEIJER CORPORATE CONFIDENTIAL').toUpperCase(), w / 2, y, { align: 'center' });
    y += 8;

    // Title
    doc.setFontSize(18);
    doc.setTextColor(30, 30, 30);
    doc.setFont(undefined, 'bold');
    doc.text(activeReport.title || 'EXECUTIVE DECISION BRIEF', w / 2, y, { align: 'center' });
    y += 6;

    // Ref line
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.setFont(undefined, 'normal');
    doc.text(`REF: ${activeScenario.type} | ${new Date().toLocaleDateString()}`, w / 2, y, { align: 'center' });
    y += 12;

    // Subject
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text('SUBJECT', 20, y);
    y += 5;
    doc.setFontSize(11);
    doc.setTextColor(30, 30, 30);
    doc.setFont(undefined, 'bold');
    doc.text(activeReport.subject || '', 20, y);
    y += 10;

    // Summary
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.setFont(undefined, 'normal');
    doc.text('EXECUTIVE SUMMARY', 20, y);
    y += 5;
    doc.setFontSize(10);
    doc.setTextColor(60);
    const summaryLines = doc.splitTextToSize(activeReport.summary || '', w - 40);
    doc.text(summaryLines, 20, y);
    y += summaryLines.length * 5 + 8;

    // Evidence
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text('DATA EVIDENCE LOG', 20, y);
    y += 6;
    doc.setFillColor(248, 250, 252);
    doc.rect(20, y - 3, w - 40, (activeReport.evidence?.length || 0) * 7 + 6, 'F');
    activeReport.evidence?.forEach((row) => {
      doc.setFontSize(9);
      doc.setTextColor(100);
      doc.text(row.item || '', 25, y + 2);
      doc.setTextColor(30, 30, 30);
      doc.setFont(undefined, 'bold');
      doc.text(row.value || row.item_val || '', w - 25, y + 2, { align: 'right' });
      doc.setFont(undefined, 'normal');
      y += 7;
    });
    y += 10;

    // Action Directive
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text('ACTION DIRECTIVE', 20, y);
    y += 5;
    doc.setFillColor(255, 251, 235);
    const actionLines = doc.splitTextToSize(activeReport.action || '', w - 50);
    doc.rect(20, y - 3, w - 40, actionLines.length * 5 + 6, 'F');
    doc.setFontSize(10);
    doc.setTextColor(30, 30, 30);
    doc.setFont(undefined, 'bold');
    doc.text(actionLines, 25, y + 2);
    y += actionLines.length * 5 + 14;

    // Footer
    doc.setDrawColor(230);
    doc.line(20, y, w - 20, y);
    y += 6;
    doc.setFontSize(7);
    doc.setTextColor(150);
    doc.setFont(undefined, 'normal');
    doc.text('AUTHORIZED BY', 20, y);
    doc.setFontSize(10);
    doc.setTextColor(60);
    doc.setFont(undefined, 'italic');
    doc.text('Sarah Jenkins', 20, y + 5);

    doc.save(`Meijer_Report_${activeScenario.id || 'brief'}_${new Date().toISOString().slice(0,10)}.pdf`);
  };

  const getPriorityStyle = (severity) => {
    const s = severity?.toLowerCase();
    if (s === 'high') return 'bg-red-50 text-red-600';
    if (s === 'medium') return 'bg-orange-50 text-orange-600';
    return 'bg-blue-50 text-blue-600';
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900 selection:bg-blue-100">
      {/* Top Navigation */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-[1600px] mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-[#c8102e] p-1.5 rounded">
              <ShieldAlert className="text-white w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-[#004b91]">
                Meijer Margin Sentinel <span className="text-slate-400 font-normal text-xs ml-2 uppercase tracking-widest">Executive Suite v5.0</span>
              </h1>
            </div>
          </div>

          <nav className="flex items-center gap-1">
            {[
              { key: 'command', label: 'Command Center' },
              { key: 'margin', label: 'Margin Protector' },
              { key: 'vendor', label: 'Revenue Recovery' }
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => { setActiveTab(tab.key); setShowReport(false); }}
                className={`px-4 py-2 text-sm font-medium rounded-md transition-all cursor-pointer ${
                  activeTab === tab.key
                    ? 'bg-blue-50 text-[#004b91] shadow-sm'
                    : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-green-600 bg-green-50 px-3 py-1 rounded-full border border-green-100">
              <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
              {isAnalyzing ? `GENERATING: ${activeScenario?.type}` : 'SYSTEMS CONNECTED'}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-[1600px] mx-auto p-6 pb-32">
        <AnimatePresence mode="wait">
          {activeTab === 'command' && (
            <motion.div
              key="cc"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="grid grid-cols-12 gap-6"
            >
              {/* Left: Exception Queue */}
              <div className="col-span-3 space-y-4">
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500">Live Exception Queue</h3>
                  <Search className="w-4 h-4 text-slate-400 cursor-pointer" />
                </div>
                {queue.map(item => (
                  <div
                    key={item.id}
                    onClick={() => !isAnalyzing && startAnalysis(item)}
                    className={`p-4 rounded-xl border transition-all cursor-pointer group ${
                      activeScenario?.id === item.id
                        ? 'bg-white border-[#004b91] shadow-lg ring-1 ring-[#004b91]'
                        : 'bg-white border-slate-200 hover:border-blue-300'
                    }`}
                  >
                    <div className="flex justify-between items-start mb-2">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-tighter ${getPriorityStyle(item.severity)}`}>
                        {item.severity}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono uppercase">{item.type}</span>
                    </div>
                    <h4 className="font-bold text-sm text-slate-800 mb-1 group-hover:text-[#004b91]">{item.alert}</h4>
                    <p className="text-xs text-slate-500 mb-3 italic">Status: {item.status}</p>
                    <button className="w-full flex items-center justify-between text-xs font-bold text-[#004b91] bg-blue-50 py-2 px-3 rounded-lg group-hover:bg-[#004b91] group-hover:text-white transition-colors cursor-pointer">
                      {isAnalyzing && activeScenario?.id === item.id ? 'Drafting...' : 'Review Logic'} <ChevronRight className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Center: Logic Trace or Report */}
              <div className="col-span-6 space-y-6">
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm min-h-[600px] flex flex-col overflow-hidden">
                  <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                    <h3 className="text-sm font-bold text-slate-700 flex items-center gap-2">
                      {(showReport || activeReport) ? <FileText className="w-4 h-4 text-[#c8102e]" /> : <LayoutDashboard className="w-4 h-4 text-[#004b91]" />}
                      {(showReport || activeReport) && activeReport ? 'Executive Outcome Report' : 'Agentic Logic Trace'}
                    </h3>
                    <div className="text-[10px] text-slate-400 uppercase tracking-widest font-mono">
                      {activeScenario?.id || 'SELECT ANOMALY'}
                    </div>
                  </div>

                  <div className="flex-1 p-8">
                    {!(showReport && activeReport) ? (
                      <div className="space-y-6">
                        {messages.length === 0 && !isAnalyzing ? (
                          <div className="h-[400px] flex flex-col items-center justify-center space-y-4">
                            <LayoutDashboard className="w-12 h-12 text-slate-200" />
                            <p className="text-sm font-medium text-slate-400 uppercase tracking-widest">Monitoring Mission-Critical Systems...</p>
                          </div>
                        ) : isAnalyzing && messages.length === 0 ? (
                          <div className="h-[400px] flex flex-col items-center justify-center space-y-4">
                            <div className="w-12 h-12 border-4 border-blue-100 border-t-[#004b91] rounded-full animate-spin" />
                            <p className="text-sm font-medium text-slate-400 animate-pulse uppercase tracking-widest">Re-Validating Grounds...</p>
                          </div>
                        ) : (
                          <>
                            <div className="mb-6 flex items-center gap-3">
                              <Info className="w-5 h-5 text-blue-500" />
                              <p className="text-sm font-medium text-slate-600">
                                Deterministic grounding for <span className="text-slate-900 font-bold">{activeScenario?.alert || 'Select Anomaly'}</span>
                              </p>
                            </div>

                            <div className="space-y-4" ref={scrollRef} style={{ maxHeight: '400px', overflowY: 'auto' }}>
                              {messages.map((msg, idx) => (
                                <motion.div
                                  key={idx}
                                  initial={{ opacity: 0, x: -10 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  transition={{ delay: idx * 0.1 }}
                                  className="relative pl-6 pb-6 border-l-2 border-slate-100 last:border-0 last:pb-0"
                                >
                                  <div className={`absolute left-[-9px] top-0 w-4 h-4 rounded-full border-4 border-white shadow-sm ${
                                    msg.agent?.toLowerCase().includes('critic') ? 'bg-red-500' : 'bg-[#004b91]'
                                  }`} />
                                  <div className="flex justify-between items-start mb-1">
                                    <span className="text-xs font-bold text-slate-400 uppercase tracking-tighter">
                                      {msg.agent?.replace(/_/g, ' ')}
                                    </span>
                                    {msg.citation && (
                                      <span className="text-[10px] bg-green-50 text-green-700 px-2 py-0.5 rounded font-mono border border-green-100">
                                        {msg.citation}
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-sm text-slate-800 leading-relaxed">{msg.content}</p>
                                  {msg.action_label && (
                                    <div className="mt-2 text-xs font-bold text-green-600 uppercase tracking-widest">
                                      {msg.action_label}
                                    </div>
                                  )}
                                </motion.div>
                              ))}
                              {isAnalyzing && (
                                <div className="pl-6 text-sm text-slate-400 animate-pulse">Processing...</div>
                              )}
                            </div>

                            {!isAnalyzing && messages.length > 0 && !activeReport && (
                              <motion.div
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ delay: 0.3 }}
                                className="mt-12 p-6 rounded-2xl bg-slate-50 border-2 border-dashed border-slate-200 flex flex-col items-center text-center"
                              >
                                <div className="flex items-center gap-2 mb-4">
                                  <CheckCircle className="text-green-500 w-5 h-5" />
                                  <span className="text-xs font-bold uppercase tracking-widest text-slate-600">Logic Verified | 1.7% Margin Calibration Pass</span>
                                </div>
                                <p className="text-sm text-slate-400 mb-4">Awaiting report generation from backend...</p>
                              </motion.div>
                            )}

                            {activeReport && !showReport && (
                              <motion.div
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ delay: 0.3 }}
                                className="mt-12 p-6 rounded-2xl bg-slate-50 border-2 border-dashed border-slate-200 flex flex-col items-center text-center"
                              >
                                <div className="flex items-center gap-2 mb-4">
                                  <CheckCircle className="text-green-500 w-5 h-5" />
                                  <span className="text-xs font-bold uppercase tracking-widest text-slate-600">Logic Verified | 1.7% Margin Calibration Pass</span>
                                </div>
                                <button
                                  onClick={() => setShowReport(true)}
                                  className="bg-[#c8102e] hover:bg-red-700 text-white px-8 py-3 rounded-xl font-bold shadow-lg shadow-red-100 transition-all transform hover:scale-[1.02] flex items-center gap-2 cursor-pointer"
                                >
                                  Finalize Outcome Report <ArrowRight className="w-4 h-4" />
                                </button>
                              </motion.div>
                            )}
                          </>
                        )}
                      </div>
                    ) : (
                      /* Report View */
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="bg-white border border-slate-200 rounded-lg p-10 shadow-sm max-w-[500px] mx-auto relative overflow-hidden"
                      >
                        <div className="absolute top-0 left-0 w-full h-1.5 bg-[#c8102e]" />
                        <div className="text-center mb-8">
                          <p className="text-[10px] font-bold text-[#c8102e] uppercase tracking-[0.2em] mb-2">
                            {activeReport.header_label || 'Meijer Corporate Confidential'}
                          </p>
                          <h2 className="text-2xl font-black text-slate-900 leading-tight">
                            {activeReport.title || 'EXECUTIVE DECISION BRIEF'}
                          </h2>
                          <p className="text-xs text-slate-400 mt-2 font-mono">
                            REF: {activeScenario?.type} | {new Date().toLocaleDateString()}
                          </p>
                        </div>

                        <div className="space-y-6">
                          <div>
                            <h5 className="text-[10px] font-black uppercase text-slate-400 border-b border-slate-100 pb-1 mb-2">Subject</h5>
                            <p className="text-sm font-bold text-slate-800 uppercase">{activeReport.subject}</p>
                          </div>

                          <div>
                            <h5 className="text-[10px] font-black uppercase text-slate-400 border-b border-slate-100 pb-1 mb-2">Executive Summary</h5>
                            <p className="text-xs text-slate-700 leading-relaxed italic">{activeReport.summary}</p>
                          </div>

                          <div className="bg-slate-50 p-4 rounded-lg border border-slate-100">
                            <h5 className="text-[10px] font-black uppercase text-slate-400 mb-2">Data Evidence Log</h5>
                            <div className="space-y-2">
                              {activeReport.evidence?.map((row, idx) => (
                                <div key={idx} className="flex justify-between text-[10px]">
                                  <span className="text-slate-500 uppercase">{row.item}</span>
                                  <span className="font-bold">{row.value || row.item_val}</span>
                                </div>
                              ))}
                            </div>
                          </div>

                          <div>
                            <h5 className="text-[10px] font-black uppercase text-slate-400 border-b border-slate-100 pb-1 mb-2">Action Directive</h5>
                            <p className="text-xs font-bold text-slate-900 bg-yellow-50 p-2 rounded border border-yellow-200">
                              {activeReport.action}
                            </p>
                          </div>
                        </div>

                        <div className="mt-10 pt-6 border-t border-slate-100 flex items-center justify-between">
                          <div className="flex flex-col">
                            <span className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">Authorized By</span>
                            <span className="text-xs font-serif italic text-slate-800">Sarah Jenkins</span>
                          </div>
                          {!syncStatus ? (
                            <div className="flex gap-2">
                              <button onClick={exportReportPDF} className="bg-[#004b91] text-white px-4 py-2 rounded text-xs font-bold flex items-center gap-2 cursor-pointer">
                                <Download className="w-3 h-3" /> PDF Export
                              </button>
                              <button
                                className="bg-slate-900 text-white px-4 py-2 rounded text-xs font-bold cursor-pointer"
                                onClick={handleSync}
                              >
                                Sign-off & Sync
                              </button>
                            </div>
                          ) : syncStatus === 'processing' ? (
                            <span className="text-xs text-[#004b91] font-semibold animate-pulse">Encrypting & Synchronizing...</span>
                          ) : (
                            <span className="text-xs text-green-600 font-bold">Successfully Audited & Synchronized</span>
                          )}
                        </div>

                        <button
                          className="mt-6 text-xs text-slate-400 hover:text-[#004b91] transition-colors cursor-pointer"
                          onClick={() => { setShowReport(false); setActiveReport(null); }}
                        >
                          &larr; Return to Live Trace
                        </button>
                      </motion.div>
                    )}
                  </div>
                </div>
              </div>

              {/* Right: Stats and Policy */}
              <div className="col-span-3 space-y-6">
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                  <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-4">System Synergy</h3>
                  <div className="space-y-3">
                    {['SAP S/4HANA', 'Workday', 'VendorNet'].map(sys => (
                      <div key={sys} className="flex items-center justify-between text-xs p-3 bg-slate-50 rounded-lg border border-slate-100">
                        <span className="font-semibold text-slate-700">{sys}</span>
                        <div className="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.5)]" />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                  <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-4">Vulnerability Scan</h3>
                  <div className="space-y-6">
                    <div>
                      <div className="flex justify-between text-xs mb-2">
                        <span className="text-slate-500">Margin Leakage</span>
                        <span className="font-bold text-red-600">{activeScenario?.leakage || 65}% Risk</span>
                      </div>
                      <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                        <motion.div initial={{ width: 0 }} animate={{ width: `${activeScenario?.leakage || 65}%` }} className="h-full bg-red-500" />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-xs mb-2">
                        <span className="text-slate-500">Audit Compliance</span>
                        <span className="font-bold text-green-600">{activeScenario?.compliance || 92}%</span>
                      </div>
                      <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                        <motion.div initial={{ width: 0 }} animate={{ width: `${activeScenario?.compliance || 92}%` }} className="h-full bg-green-500" />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                  <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-4">Policy Context</h3>
                  <div className="space-y-2">
                    <div className="p-3 bg-blue-50/50 rounded-lg border border-blue-100 text-[10px] font-bold text-[#004b91]">
                      Section 29: Chargeback Dispute Windows
                    </div>
                    <div className="p-3 bg-blue-50/50 rounded-lg border border-blue-100 text-[10px] font-bold text-[#004b91]">
                      ELS: Engineered Labor Standards v4.0
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'margin' && (
            <motion.div
              key="mp"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
            >
              <MarginProtector />
            </motion.div>
          )}

          {activeTab === 'vendor' && (
            <motion.div
              key="rr"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
            >
              <RevenueRecovery />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Persona Footer */}
      <footer className="fixed bottom-0 left-0 w-full bg-white border-t border-slate-200 px-6 py-4 z-[100] shadow-[0_-4px_20px_rgba(0,0,0,0.05)]">
        <div className="max-w-[1600px] mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-[#004b91] flex items-center justify-center text-white font-bold shadow-md text-sm">
              {PERSONA.avatar}
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">{PERSONA.name}</p>
              <p className="text-[10px] font-medium text-slate-500 uppercase tracking-widest">{PERSONA.role} | {PERSONA.region}</p>
            </div>
          </div>

          <div className="flex items-center gap-12 text-xs">
            <div className="flex flex-col">
              <span className="text-slate-400 font-bold uppercase tracking-tighter text-[9px] mb-1">Primary Objective</span>
              <span className="text-slate-700 font-bold">{PERSONA.focus}</span>
            </div>
            <div className="h-8 w-[1px] bg-slate-100" />
            <div className="flex items-center gap-4">
              <span className="text-slate-400 italic">"Grounded in verified operational signals."</span>
              <div className="flex gap-1">
                {[1,2,3].map(i => <div key={i} className="w-1 h-1 rounded-full bg-blue-200" />)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button className="text-xs font-bold text-slate-400 flex items-center gap-2 hover:text-[#004b91] transition-colors cursor-pointer">
              <History className="w-4 h-4" /> Audit Log
            </button>
            <button className="bg-slate-900 text-white px-5 py-2 rounded-lg text-xs font-bold hover:bg-slate-800 transition-all cursor-pointer">
              System Preferences
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
