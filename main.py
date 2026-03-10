import autogen
import pandas as pd
import os
import json
import asyncio
from fastapi import FastAPI, WebSocket
from fastapi.middleware.cors import CORSMiddleware
from typing import List
from dotenv import load_dotenv

load_dotenv()

app = FastAPI()

# Enable CORS for the React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configuration for the agents (using Gemini)
config_list = [
    {
        "model": "gemini-2.5-flash",
        "api_key": os.environ.get("GEMINI_API_KEY"),
        "api_type": "google"
    }
]
llm_config = {"config_list": config_list, "temperature": 0}

# Global list to store WebSocket connections
active_connections: List[WebSocket] = []

# --- Command Center Agent Definitions (Meijer Executive Grade) ---

manager_agent = autogen.AssistantAgent(
    name="Manager_Agent",
    llm_config=llm_config,
    system_message="""You are the ACT Command Center Orchestrator. 
    TASK: Proactively scan SAP, VendorNet, and Workday mock data for leakage points.
    MISSION PROFILES: [REVENUE_RECOVERY], [PROFIT_PROTECTOR], [RETENTION_GUARD]."""
)

data_architect = autogen.AssistantAgent(
    name="Data_Architect",
    llm_config=llm_config,
    system_message="""Deterministic Data Grounding. 
    NEW REQUIREMENT: Every data fetch must return a 'Code Snippet' of the exact row.
    Example: 'SAP_001 | 2024-06-01 | STORE_214 | 12% Variance'."""
)

policy_bot = autogen.AssistantAgent(
    name="Meijer_Policy_Bot",
    llm_config=llm_config,
    system_message="""Domain Compliance Specialist. 
    Analyze bereavement or leave policy inquiries. 
    Check Section 29 (Supplier Guide) for 90-day dispute windows."""
)

financial_analyst = autogen.AssistantAgent(
    name="Financial_Analyst",
    llm_config=llm_config,
    system_message="""Profit Margin Specialist. Focus on the 1.7% net profit impact.
    Correlate price drops with labor variance and calculate 'Inefficient Overtime' versus 'Volume-Justified' spend."""
)

brutal_critic = autogen.AssistantAgent(
    name="The_Brutal_Critic",
    llm_config=llm_config,
    system_message="""The Auditor. MANDATORY: For every exception, you must force the Data_Architect to display a raw data citation. 
    Reject any claim that lacks 'SAP Row X vs. VendorNet Row Y' level precision."""
)

document_generator = autogen.AssistantAgent(
    name="Document_Generator",
    llm_config=llm_config,
    system_message="""You are the Meijer Finance Controller. 
    TASK: Transform the 'Logic Trace' into a formal Executive Brief.
    HEADER: MEIJER CORPORATE CONFIDENTIAL.
    REQUIRED ELEMENTS:
    1. Bottom-Line Impact (Recoverable Dollars).
    2. Evidence Table (Source system IDs vs Policy).
    3. Governance Anchor (ELS v4.0 or Supplier Guide Section 29).
    4. Action: A 'Sign-off' button to trigger mock API calls."""
)

user_proxy = autogen.UserProxyAgent(
    name="User_Proxy",
    human_input_mode="NEVER",
    max_consecutive_auto_reply=10,
    code_execution_config={"work_dir": "execution", "use_docker": False},
)

# --- Command Center API ---

@app.get("/queue")
async def get_live_queue():
    """Returns the proactively scanned exceptions for the dashboard."""
    return [
        {
            "id": "A",
            "type": "PROC-8849-CL",
            "alert": "Vendor Dispute - Claim 8849",
            "domain": "VendorNet Procurement",
            "status": "Action Required",
            "severity": "High",
            "leakage": 85,
            "compliance": 95
        },
        {
            "id": "B",
            "type": "FIN-214-VAR",
            "alert": "Labor Variance - Store 214",
            "domain": "SAP / POS Finance",
            "status": "Critical",
            "severity": "Medium",
            "leakage": 45,
            "compliance": 88
        },
        {
            "id": "C",
            "type": "HR-REG4-LVE",
            "alert": "Leave Inquiry Spike - Region 4",
            "domain": "Workday HR Operations",
            "status": "Monitoring",
            "severity": "Low",
            "leakage": 12,
            "compliance": 91
        }
    ]

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    active_connections.append(websocket)
    try:
        while True:
            await websocket.receive_text()
    except:
        active_connections.remove(websocket)

@app.post("/analyze")
async def start_analysis(data: dict):
    scenario_id = data.get("id", "A")
    asyncio.create_task(simulate_command_center_flow(scenario_id))
    return {"status": "started", "scenario": scenario_id}

async def broadcast_command(agent: str, content: str, citation: str = None, action_label: str = None):
    msg = {"agent": agent, "content": content, "citation": citation, "action_label": action_label, "type": "chat"}
    print(f"BROADCAST CHAT: {agent} -> {content[:50]}...")
    for conn in active_connections:
        await conn.send_text(json.dumps(msg))

async def broadcast_report(agent: str, report: dict):
    msg = {"agent": agent, "report": report, "type": "report"}
    print(f"BROADCAST REPORT: {agent} -> {report.get('title')}")
    for conn in active_connections:
        await conn.send_text(json.dumps(msg))

async def simulate_command_center_flow(scenario_id: str):
    """Full multi-agent orchestration -> then Document_Generator produces the artifact."""
    print(f"DEBUG: Entering simulation for scenario_{scenario_id}")

    # ═══════════════════════════════════════════════════════
    # SCENARIO A: VENDOR DISPUTE — Claim #8849 ($50,000)
    # ═══════════════════════════════════════════════════════
    if scenario_id == "A":
        await asyncio.sleep(1)
        await broadcast_command("Manager_Agent",
            "Mission Profile: REVENUE_RECOVERY activated. Orchestrating cross-system audit for Claim #8849.",
            "VendorNet CMS → SAP Dock Receipts")
        await asyncio.sleep(1.5)
        await broadcast_command("Data_Architect",
            "Fetching VendorNet Row 12: 100 units billed at $333.33/unit. Cross-ref SAP Row 45: 85 units received. MISMATCH = 15 units × $333.33 = $50,000.",
            "VendorNet_Row_12 vs SAP_Row_45 | Delta: 15 units")
        await asyncio.sleep(1.5)
        await broadcast_command("Meijer_Policy_Bot",
            "Supplier Guide Section 29 check: 90-day dispute window is ACTIVE. Filing deadline: 12 days remaining. Chargeback is procedurally valid.")
        await asyncio.sleep(1.5)
        await broadcast_command("Financial_Analyst",
            "Margin Impact: $50,000 recovery = 0.03% net margin improvement. At 1.7% baseline, this is material for store-level P&L.")
        await asyncio.sleep(1.5)
        await broadcast_command("The_Brutal_Critic",
            "AUDIT VERDICT: All claims grounded. SAP Row 45 signature verified against VendorNet Row 12. No hallucination detected. Dispute is VALID.",
            "SAP_Row_45 vs VendorNet_Row_12 — PASS")
        await asyncio.sleep(1.5)
        await broadcast_command("Manager_Agent",
            "All agents verified. Handing off to Document_Generator for Executive Brief.", None, "Generating Dispute Evidence Pack...")
        await asyncio.sleep(2)
        await broadcast_report("Document_Generator", {
            "title": "MEIJER FINANCE: DISPUTE EVIDENCE PACK",
            "subject": "Claim #8849 — Short Shipment Audit Flag ($50,000)",
            "header_label": "MEIJER CORPORATE CONFIDENTIAL",
            "summary": "Recoverable Value: $50,000.00. Analysis confirms a material data mismatch between VendorNet Claim (100 units) and SAP Dock Receipt (85 units). Dispute window: 12 days remaining.",
            "evidence": [
                {"item": "SAP Dock Receipt (Row 45)", "value": "85 units received — Signature VERIFIED"},
                {"item": "VendorNet Claim (Row 12)", "value": "100 units billed — OVERSTATED"},
                {"item": "Unit Delta", "value": "15 units × $333.33 = $50,000 leakage"},
                {"item": "Governance Anchor", "value": "Supplier Guide Section 29 — 90-day window ACTIVE"},
                {"item": "Margin Impact", "value": "0.03% net margin recovery at 1.7% baseline"}
            ],
            "action": "Proceed with formal denial. Evidence pack ready for automated submission to VendorNet CMS."
        })

    # ═══════════════════════════════════════════════════════
    # SCENARIO B: LABOR VARIANCE — Store #214 (12%)
    # ═══════════════════════════════════════════════════════
    elif scenario_id == "B":
        await asyncio.sleep(1)
        await broadcast_command("Manager_Agent",
            "Mission Profile: PROFIT_PROTECTOR activated. Orchestrating variance audit for Store #214 Grocery dept.",
            "SAP S/4HANA → POS Transaction Logs")
        await asyncio.sleep(1.5)
        await broadcast_command("Data_Architect",
            "Fetching SAP P&L Row 001: Store #214 Grocery — Actual $112.4k vs Budget $100k. Variance: 12%. POS Row 101 shows +15% sales spike (Summer Staples promo).",
            "SAP_Row_001 ↔ POS_Row_101 | 12% Var + Promo_Flag_A")
        await asyncio.sleep(1.5)
        await broadcast_command("Financial_Analyst",
            "ELS v4.0 Calibration: 15% sales spike justifies 9% labor increase (volume-driven). Residual 3% = $3.7k Inefficient Overtime. Root cause: Manual Friday shift override.",
            "ELS_v4.0 Standard Applied")
        await asyncio.sleep(1.5)
        await broadcast_command("Meijer_Policy_Bot",
            "ELS v4.0 compliance check: Friday overtime manual override violates Engineered Standard for Grocery dept staffing ratios.")
        await asyncio.sleep(1.5)
        await broadcast_command("The_Brutal_Critic",
            "AUDIT VERDICT: Math verified. 9% justified (POS_101 promo correlation). 3% waste confirmed (manual override). 0.04% margin drag at 1.7% baseline. No hallucination.",
            "SAP_Row_001 ↔ POS_Row_101 — PASS")
        await asyncio.sleep(1.5)
        await broadcast_command("Manager_Agent",
            "All agents verified. Handing off to Document_Generator for Variance Brief.", None, "Generating Variance Executive Summary...")
        await asyncio.sleep(2)
        await broadcast_report("Document_Generator", {
            "title": "MEIJER OPERATIONS: VARIANCE EXECUTIVE SUMMARY",
            "subject": "Store #214 — Labor Variance Performance Audit",
            "header_label": "MEIJER CORPORATE CONFIDENTIAL",
            "summary": "Impact: $12.4k total variance, of which $3.7k is inefficient labor spend. Audit confirms 9% is volume-justified by Summer Staples promo; 3% is operational waste from manual Friday shift override, violating ELS v4.0.",
            "evidence": [
                {"item": "SAP P&L (Row 001)", "value": "Actual $112.4k vs Budget $100k — 12% Variance"},
                {"item": "POS Sales (Row 101)", "value": "+15% spike (Promo_Flag_A: Summer Staples)"},
                {"item": "Justified Variance", "value": "9% — Volume-driven, ELS v4.0 compliant"},
                {"item": "Inefficient Overtime", "value": "3% ($3.7k) — Manual Friday schedule override"},
                {"item": "Margin Drag", "value": "0.04% at 1.7% net profit baseline"}
            ],
            "action": "Adjust Friday staffing per ELS v4.0. Export Variance Narrative to SAP P&L Commentary."
        })

    # ═══════════════════════════════════════════════════════
    # SCENARIO C: HR LEAVE SPIKE — Region 4 (22%)
    # ═══════════════════════════════════════════════════════
    elif scenario_id == "C":
        await asyncio.sleep(1)
        await broadcast_command("Manager_Agent",
            "Mission Profile: RETENTION_GUARD activated. Orchestrating support queue analysis for Region 4.",
            "Workday HR → Policy Handbook")
        await asyncio.sleep(1.5)
        await broadcast_command("Data_Architect",
            "Querying WD_201: Region 4 shows 22 bereavement inquiries (+22% WoW). Schedule cross-ref: 12 unfilled shifts across Stores #122, #118, #131 in next 7 days.",
            "WD_201 ↔ WD_SCHED | 22 tickets + 12 shift gaps")
        await asyncio.sleep(1.5)
        await broadcast_command("Meijer_Policy_Bot",
            "Handbook Section 4 check: Michigan bereavement policy allows 3 days paid leave. Ohio policy allows 5 days. Region 4 spans both — dual-state compliance required.")
        await asyncio.sleep(1.5)
        await broadcast_command("Financial_Analyst",
            "Operational Cost: 12 unfilled shifts × avg $285/shift = $3,420 exposure. If backfilled via overtime: $4,560 (33% premium). Recommend mTeam shift-swap first.")
        await asyncio.sleep(1.5)
        await broadcast_command("The_Brutal_Critic",
            "AUDIT VERDICT: WD_201 signal verified. 12 shift gaps confirmed against schedule data. Handbook Section 4 dual-state policy correctly applied. No hallucination.",
            "WD_201 ↔ WD_SCHED — PASS")
        await asyncio.sleep(1.5)
        await broadcast_command("Manager_Agent",
            "All agents verified. Handing off to Document_Generator for Staffing Alert.", None, "Generating Staffing Readiness Alert...")
        await asyncio.sleep(2)
        await broadcast_report("Document_Generator", {
            "title": "MEIJER HR: STAFFING READINESS ALERT",
            "subject": "Region 4 — Bereavement/Leave Support Spike",
            "header_label": "MEIJER CORPORATE CONFIDENTIAL",
            "summary": "Operational Risk: 22% surge in bereavement inquiries will result in 12 unfilled shifts across 3 stores. Estimated exposure: $3,420 (standard) to $4,560 (overtime backfill).",
            "evidence": [
                {"item": "Workday Signal (WD_201)", "value": "22 support tickets — Region 4 Queue"},
                {"item": "Schedule Analysis", "value": "12 unfilled shifts — Stores #122, #118, #131"},
                {"item": "Policy Compliance", "value": "Handbook Section 4 — MI (3-day) / OH (5-day) dual-state"},
                {"item": "Cost Exposure", "value": "$3,420 standard / $4,560 overtime backfill"},
                {"item": "Recommended Action", "value": "mTeam shift-swap before overtime authorization"}
            ],
            "action": "Push 12 shift gaps to mTeam platform. Draft Workday Shift-Swap Alert for Regional Manager."
        })

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
