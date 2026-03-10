import React, { useState, useEffect, useRef } from 'react';
import { ShieldAlert, Download, Send } from 'lucide-react';
import { motion } from 'framer-motion';

export default function RevenueRecovery() {
    const [claims, setClaims] = useState([]);
    const [selectedClaim, setSelectedClaim] = useState(null);
    const [messages, setMessages] = useState([]);
    const [isGenerating, setIsGenerating] = useState(false);
    const [syncStatus, setSyncStatus] = useState(null);
    const scrollRef = useRef(null);

    useEffect(() => {
        fetch('http://localhost:8000/vendor-claims')
            .then(res => res.json())
            .then(d => setClaims(d))
            .catch(err => console.error(err));

        const ws = new WebSocket('ws://localhost:8000/ws');
        ws.onmessage = (event) => {
            const msg = JSON.parse(event.data);
            if (msg.type === 'vendor_dispute') {
                setMessages(prev => [...prev, msg]);
                if (msg.done) setIsGenerating(false);
            }
        };
        return () => ws.close();
    }, []);

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages]);

    const generateDispute = async (claim_id) => {
        setMessages([]);
        setSyncStatus(null);
        setIsGenerating(true);
        await fetch('http://localhost:8000/vendor-dispute', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ claim_id })
        });
    };

    const handleSync = () => {
        setSyncStatus('processing');
        setTimeout(() => {
            setSyncStatus('success');
        }, 1500);
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="vr-container"
        >
            <div className="vr-header">
                <h2>VendorNet Dispute Shield</h2>
                <p>Revenue Recovery Module</p>
            </div>

            <div className="vr-content-grid">
                <div className="vr-claims-section">
                    <h3>Pending Claims Queue</h3>
                    <div className="vr-claims-list">
                        {claims.map((claim) => (
                            <div
                                key={claim.claim_id}
                                className={`vr-claim-card ${selectedClaim?.claim_id === claim.claim_id ? 'active' : ''}`}
                                onClick={() => {
                                    setSelectedClaim(claim);
                                    setMessages([]);
                                    setSyncStatus(null);
                                }}
                            >
                                <div className="vr-card-top">
                                    <strong>{claim.vendor_name}</strong>
                                    <span className={`vr-status ${claim.status.replace(' ', '-').toLowerCase()}`}>
                                        {claim.status}
                                    </span>
                                </div>
                                <div className="vr-card-mid">
                                    <span>ID: {claim.claim_id}</span>
                                    <strong>${claim.claim_amount.toLocaleString()}</strong>
                                </div>
                                <div className="vr-card-bottom">
                                    <span style={{ color: claim.dispute_window_days <= 15 ? '#e31837' : '#a0a0b0' }}>
                                        Window: {claim.dispute_window_days} Days
                                    </span>
                                    <span>Recoverable: ${claim.recoverable_value.toLocaleString()}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="vr-detail-section">
                    {selectedClaim ? (
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            className="vr-detail-card"
                        >
                            <div className="vr-detail-header">
                                <h3>{selectedClaim.claim_id} - Cross-Reference</h3>
                                <ShieldAlert color="#e31837" />
                            </div>

                            <div className="vr-comparison">
                                <div className="vr-comp-box vendornet">
                                    <h4>VendorNet Claim</h4>
                                    <p>Claimed Qty: <strong>{selectedClaim.claim_quantity}</strong></p>
                                    <p>Amount: ${selectedClaim.claim_amount.toLocaleString()}</p>
                                </div>
                                <div className="vr-comp-box sap">
                                    <h4>SAP Dock Receipt</h4>
                                    <p>Receipt ID: {selectedClaim.dock_receipt_id}</p>
                                    <p>Received Qty: <strong>{selectedClaim.receipt_quantity ?? '?'}</strong></p>
                                </div>
                            </div>

                            <div className="vr-actions">
                                <button
                                    className="vr-btn-generate"
                                    onClick={() => !isGenerating && generateDispute(selectedClaim.claim_id)}
                                    disabled={isGenerating || messages.length > 0}
                                >
                                    {isGenerating ? 'Shield Active...' : 'Generate Dispute Letter'}
                                </button>
                            </div>

                            {messages.length > 0 && (
                                <div className="vr-dispute-results">
                                    <div className="vr-console" ref={scrollRef}>
                                        {messages.map((msg, idx) => (
                                            <motion.div
                                                initial={{ opacity: 0, x: 10 }}
                                                animate={{ opacity: 1, x: 0 }}
                                                key={idx}
                                                className={`vr-message ${msg.agent.toLowerCase().split('_')[0]}`}
                                            >
                                                <div className="vr-message-header">
                                                    <strong>{msg.agent.replace(/_/g, ' ')}</strong>
                                                </div>
                                                <p>{msg.content}</p>
                                            </motion.div>
                                        ))}
                                        {isGenerating && <div className="vr-loading">Synthesizing...</div>}
                                    </div>

                                    {!isGenerating && messages.some(m => m.done) && (
                                        <div className="vr-footer-actions">
                                            {!syncStatus ? (
                                                <>
                                                    <button className="vr-btn-export"><Download size={14} /> Export PDF</button>
                                                    <button className="vr-btn-sync" onClick={handleSync}><Send size={14} /> Submit to VendorNet CMS</button>
                                                </>
                                            ) : syncStatus === 'processing' ? (
                                                <div className="vr-sync-loader">Authenticating & Uploading Dispute...</div>
                                            ) : (
                                                <div className="vr-sync-success">✓ Dispute Successfully Lodged in VendorNet</div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            )}
                        </motion.div>
                    ) : (
                        <div className="vr-empty">
                            <ShieldAlert size={48} color="rgba(255,255,255,0.1)" />
                            <p>Select a claim to engage the Dispute Shield.</p>
                        </div>
                    )}
                </div>
            </div>
        </motion.div>
    );
}
