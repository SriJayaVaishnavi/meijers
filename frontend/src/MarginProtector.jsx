import React, { useState, useEffect, useRef } from 'react';
import { TrendingUp, Users, AlertCircle, LayoutDashboard, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';

export default function MarginProtector() {
  const [data, setData] = useState({ kpis: {}, departments: [] });
  const [messages, setMessages] = useState([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [activeDept, setActiveDept] = useState(null);
  const scrollRef = useRef(null);

  useEffect(() => {
    fetch('http://localhost:8000/labor-data')
      .then(res => res.json())
      .then(d => setData(d))
      .catch(err => console.error(err));

    const ws = new WebSocket('ws://localhost:8000/ws');
    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.type === 'labor_narrative') {
        setMessages(prev => [...prev, msg]);
        if (msg.done) setIsAnalyzing(false);
      }
    };
    return () => ws.close();
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const generateNarrative = async (dept) => {
    setMessages([]);
    setIsAnalyzing(true);
    setActiveDept(dept);
    await fetch('http://localhost:8000/labor-narrative', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ department: dept })
    });
  };

  const getBarColor = (variance) => {
    if (variance >= 10) return 'bg-red-500';
    if (variance >= 5) return 'bg-orange-400';
    return 'bg-green-500';
  };

  const maxVariance = Math.max(...(data.departments || []).map(d => d.variance_pct || 0), 15);

  const kpiCards = [
    { label: 'Budgeted Hours', val: data.kpis.budgeted_hours?.toLocaleString() || 0, icon: Users, color: 'text-slate-400' },
    { label: 'Actual Hours', val: data.kpis.actual_hours?.toLocaleString() || 0, icon: TrendingUp, color: 'text-red-500' },
    { label: 'Total Variance', val: `${data.kpis.total_variance > 0 ? '+' : ''}${data.kpis.total_variance?.toLocaleString() || 0} hrs`, icon: AlertCircle, color: 'text-red-600' },
    { label: 'Net Margin Impact', val: `-${data.kpis.margin_impact_pct || 0}%`, icon: LayoutDashboard, color: 'text-red-700' },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-4 gap-6">
        {kpiCards.map((stat, i) => (
          <div key={i} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex justify-between items-start mb-4">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">{stat.label}</span>
              <stat.icon className={`w-5 h-5 ${stat.color}`} />
            </div>
            <p className={`text-3xl font-black ${stat.color}`}>{stat.val}</p>
          </div>
        ))}
      </div>

      {/* Chart + Narrative */}
      <div className="grid grid-cols-12 gap-6">
        {/* Departmental Variance Chart */}
        <div className="col-span-7 bg-white p-8 rounded-2xl border border-slate-200 shadow-sm">
          <h3 className="text-lg font-bold text-slate-800 mb-6">Departmental Variance Analysis</h3>
          <div className="space-y-6">
            {data.departments?.map((dept, i) => (
              <div key={i}>
                <div className="flex justify-between items-center mb-2">
                  <div>
                    <span className="font-bold text-slate-800 text-sm">{dept.department}</span>
                    <span className="text-xs text-slate-400 ml-2 italic">{dept.variance_pct}% var</span>
                  </div>
                  <button
                    className="text-[10px] font-bold text-[#004b91] hover:underline uppercase tracking-widest flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    onClick={() => !isAnalyzing && generateNarrative(dept.department)}
                    disabled={isAnalyzing}
                  >
                    {isAnalyzing && activeDept === dept.department ? 'Analyzing...' : 'Generate Narrative'} <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
                <div className="w-full bg-slate-100 h-6 rounded-md overflow-hidden p-1">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${(dept.variance_pct / maxVariance) * 100}%` }}
                    className={`h-full rounded-sm ${getBarColor(dept.variance_pct)}`}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Narrative Panel */}
        <div className="col-span-5 bg-white p-8 rounded-2xl border border-slate-200 shadow-sm border-l-4 border-l-[#004b91]">
          {messages.length === 0 && !isAnalyzing ? (
            /* Empty state */
            <div className="h-full flex flex-col items-center justify-center text-center p-10 bg-slate-50 rounded-xl">
              <TrendingUp className="w-12 h-12 text-[#004b91] mb-6 opacity-20" />
              <h4 className="text-xl font-bold text-slate-800 mb-2 italic">Tri-Agent Logic Gate</h4>
              <p className="text-sm text-slate-400 max-w-[280px]">Select a department to generate auditable root-cause narratives and P&L allocations.</p>
            </div>
          ) : !messages.some(msg => msg.agent === 'Narrator') ? (
            /* Agent messages streaming */
            <div className="h-full flex flex-col">
              <h4 className="text-sm font-bold text-slate-700 mb-4 uppercase tracking-widest">Tri-Agent Logic Gate</h4>
              <div className="flex-1 overflow-y-auto space-y-3" ref={scrollRef}>
                {messages.map((msg, i) => (
                  <motion.div
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    key={i}
                    className="p-3 rounded-lg bg-slate-50 border border-slate-100"
                  >
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter block mb-1">
                      {msg.agent?.replace(/_/g, ' ')}
                    </span>
                    <p className="text-xs text-slate-700 leading-relaxed">{msg.content}</p>
                  </motion.div>
                ))}
                {isAnalyzing && (
                  <div className="text-center text-xs text-[#004b91] animate-pulse py-4">Processing...</div>
                )}
              </div>
            </div>
          ) : (
            /* Final narrative */
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="h-full flex flex-col"
            >
              <div className="flex justify-between items-center mb-4 pb-3 border-b border-slate-100">
                <span className="text-sm font-bold text-slate-800">Executive Narrative</span>
                <span className="text-[10px] font-bold text-[#c8102e] uppercase tracking-widest">Meijer Corporate Confidential</span>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap flex-1 overflow-y-auto">
                {messages.find(msg => msg.agent === 'Narrator')?.content}
              </p>
              <button
                className="mt-6 text-xs font-bold text-[#004b91] hover:underline cursor-pointer self-start"
                onClick={() => setMessages([])}
              >
                &larr; Analyze Another Department
              </button>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}
