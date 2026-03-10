import React, { useState, useEffect, useRef } from 'react';
import { TrendingDown, Users, DollarSign, Activity, AlertCircle } from 'lucide-react';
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

    const getBarWidth = (value, max) => {
        if (max === 0) return 0;
        return (value / max) * 100;
    };

    const maxVariance = Math.max(...(data.departments || []).map(d => d.variance_pct || 0), 15);

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mp-container"
        >
            <div className="mp-header">
                <h2>Labor Variance Narrator</h2>
                <p>Margin Protector Module</p>
            </div>

            <div className="mp-kpis">
                <div className="mp-kpi-card">
                    <div className="mp-kpi-header">
                        <span>Budgeted Hours</span>
                        <Users size={16} />
                    </div>
                    <h3>{data.kpis.budgeted_hours?.toLocaleString() || 0}</h3>
                </div>
                <div className="mp-kpi-card">
                    <div className="mp-kpi-header">
                        <span>Actual Hours</span>
                        <Activity size={16} color="#e31837" />
                    </div>
                    <h3 style={{ color: '#e31837' }}>{data.kpis.actual_hours?.toLocaleString() || 0}</h3>
                </div>
                <div className="mp-kpi-card">
                    <div className="mp-kpi-header">
                        <span>Total Variance</span>
                        <AlertCircle size={16} color="#e31837" />
                    </div>
                    <h3 style={{ color: '#e31837' }}>{data.kpis.total_variance > 0 ? '+' : ''}{data.kpis.total_variance?.toLocaleString() || 0} hrs</h3>
                </div>
                <div className="mp-kpi-card mp-kpi-impact">
                    <div className="mp-kpi-header">
                        <span>Net Margin Impact</span>
                        <TrendingDown size={16} />
                    </div>
                    <h3>-{data.kpis.margin_impact_pct || 0}%</h3>
                </div>
            </div>

            <div className="mp-content-grid">
                <div className="mp-chart-section">
                    <h3>Departmental Variance</h3>
                    <div className="mp-chart">
                        {data.departments?.map(dept => (
                            <div key={dept.department} className="mp-chart-row">
                                <div className="mp-chart-label">
                                    <strong>{dept.department}</strong>
                                    <span>{dept.variance_pct}% var</span>
                                </div>
                                <div className="mp-bar-bg">
                                    <div
                                        className="mp-bar-fill"
                                        style={{ width: `${getBarWidth(dept.variance_pct, maxVariance)}%` }}
                                    ></div>
                                </div>
                                <button
                                    className="mp-btn-narrative"
                                    onClick={() => !isAnalyzing && generateNarrative(dept.department)}
                                    disabled={isAnalyzing}
                                >
                                    {isAnalyzing && activeDept === dept.department ? 'Analyzing...' : 'Generate Narrative'}
                                </button>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="mp-narrative-section">
                    {!messages.some(msg => msg.agent === 'Narrator') ? (
                        <>
                            <h3>Tri-Agent Logic Gate</h3>
                            <div className="mp-console" ref={scrollRef}>
                                {messages.length === 0 ? (
                                    <div className="mp-empty">
                                        <p>Select a department to generate actionable insights.</p>
                                    </div>
                                ) : (
                                    messages.map((msg, i) => (
                                        <motion.div
                                            initial={{ opacity: 0, x: -10 }}
                                            animate={{ opacity: 1, x: 0 }}
                                            key={i}
                                            className={`mp-message ${msg.agent.toLowerCase().split('_')[0]}`}
                                        >
                                            <div className="mp-message-header">
                                                <strong>{msg.agent.replace(/_/g, ' ')}</strong>
                                            </div>
                                            <p>{msg.content}</p>
                                        </motion.div>
                                    ))
                                )}
                                {isAnalyzing && <div className="mp-loading">Processing...</div>}
                            </div>
                        </>
                    ) : (
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="mp-final-narrative-full"
                        >
                            <div className="mp-final-header">
                                <strong>Executive Narrative</strong>
                                <span>MEIJER CORPORATE CONFIDENTIAL</span>
                            </div>
                            <p className="narrative-body">{messages.find(msg => msg.agent === 'Narrator').content}</p>

                            <button
                                className="mp-btn-narrative"
                                style={{ marginTop: '2rem', alignSelf: 'flex-start' }}
                                onClick={() => setMessages([])}
                            >
                                ← Analyze Another Department
                            </button>
                        </motion.div>
                    )}
                </div>
            </div>
        </motion.div>
    );
}
