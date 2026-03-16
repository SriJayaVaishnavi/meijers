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

# ═══════════════════════════════════════════════════════
# NEW ENDPOINTS: Margin Protector + Revenue Recovery
# (Existing /queue, /analyze, /ws endpoints are UNTOUCHED above)
# ═══════════════════════════════════════════════════════

@app.get("/labor-data")
async def get_labor_data():
    """Returns department-level labor variance data + KPIs from mock CSVs."""
    sap_df = pd.read_csv("data/mock_sap_pl.csv")
    pos_df = pd.read_csv("data/mock_pos_sales.csv")
    
    departments = []
    total_actual = 0
    total_budget = 0
    
    for _, row in sap_df.iterrows():
        dept = row["department"]
        pos_match = pos_df[pos_df["department"] == dept]
        promo = pos_match.iloc[0]["event_name"] if len(pos_match) > 0 else "None"
        promo_flag = pos_match.iloc[0]["promo_flag"] if len(pos_match) > 0 else "NONE"
        tx_count = int(pos_match.iloc[0]["transaction_count"]) if len(pos_match) > 0 else 0
        
        total_actual += row["actual_hours"]
        total_budget += row["budget_hours"]
        
        departments.append({
            "row_id": row["row_id"],
            "department": dept,
            "actual_hours": int(row["actual_hours"]),
            "budget_hours": int(row["budget_hours"]),
            "variance_pct": float(row["variance_pct"]),
            "variance_hours": int(row["actual_hours"] - row["budget_hours"]),
            "promo": promo,
            "promo_flag": promo_flag,
            "transaction_count": tx_count
        })
    
    total_variance = total_actual - total_budget
    margin_impact = round((total_variance / total_budget) * 1.7, 2)
    
    return {
        "kpis": {
            "budgeted_hours": int(total_budget),
            "actual_hours": int(total_actual),
            "total_variance": int(total_variance),
            "margin_impact_pct": margin_impact
        },
        "departments": departments
    }

@app.post("/labor-narrative")
async def generate_labor_narrative(data: dict):
    """Tri-Agent Logic Gate: Real Gemini calls for labor variance narrative."""
    dept = data.get("department", "Grocery")
    asyncio.create_task(run_labor_narrative(dept))
    return {"status": "started", "department": dept}

async def run_labor_narrative(dept: str):
    """Runs the Tri-Agent chain with Gemini 2.5 Flash for a specific department."""
    import google.generativeai as genai
    genai.configure(api_key=os.environ.get("GEMINI_API_KEY"))
    model = genai.GenerativeModel("gemini-2.5-flash")
    
    sap_df = pd.read_csv("data/mock_sap_pl.csv")
    pos_df = pd.read_csv("data/mock_pos_sales.csv")
    
    sap_row = sap_df[sap_df["department"] == dept].iloc[0] if len(sap_df[sap_df["department"] == dept]) > 0 else None
    pos_row = pos_df[pos_df["department"] == dept].iloc[0] if len(pos_df[pos_df["department"] == dept]) > 0 else None
    
    if sap_row is None:
        await broadcast_ws({"type": "labor_narrative", "agent": "System", "content": f"No data found for department: {dept}", "done": True})
        return
    
    sap_context = f"Row {sap_row['row_id']}: {dept} dept, Store {sap_row['store_id']}, Actual={sap_row['actual_hours']}hrs, Budget={sap_row['budget_hours']}hrs, Variance={sap_row['variance_pct']}%"
    pos_context = f"Row {pos_row['row_id']}: {pos_row['transaction_count']} transactions, ${pos_row['sales_volume']} sales, Event='{pos_row['event_name']}', Promo_Flag={pos_row['promo_flag']}" if pos_row is not None else "No POS data available."
    
    # AGENT 1: Data Architect (Fact Finder)
    await broadcast_ws({"type": "labor_narrative", "agent": "Data_Architect", "content": f"Extracting data for {dept}... {sap_context}", "done": False})
    await asyncio.sleep(1)
    
    # AGENT 2: Meijer Policy Bot (Contextualizer)
    agent2_prompt = f"""You are the Meijer Policy Bot (Contextualizer). You analyze labor variances at Meijer retail stores.
    
SAP P&L DATA: {sap_context}
POS SALES DATA: {pos_context}

Your task: Correlate the labor variance with POS signals. Does the promo/event explain the labor spike? 
Apply Meijer-specific knowledge: promotions like "Price Drop" require extra stocking hours.
Be specific about which promo drove the variance. Cite [Source: {sap_row['row_id']}] and [Source: {pos_row['row_id'] if pos_row is not None else 'N/A'}].
Keep response under 80 words."""

    # Build fallback data from CSVs
    variance_hrs = int(sap_row['actual_hours'] - sap_row['budget_hours'])
    variance_cost = variance_hrs * 15  # $15/hr labor cost
    promo_name = pos_row['event_name'] if pos_row is not None else "N/A"
    promo_flag = pos_row['promo_flag'] if pos_row is not None else "NONE"
    is_promo = promo_flag != "NONE" and promo_name != "Regular"
    justified_pct = round(sap_row['variance_pct'] * 0.75, 1) if is_promo else 0
    waste_pct = round(sap_row['variance_pct'] - justified_pct, 1)
    waste_cost = round(variance_cost * (waste_pct / sap_row['variance_pct']), 2) if sap_row['variance_pct'] > 0 else 0
    margin_drag = round((variance_hrs / sap_row['budget_hours']) * 1.7, 2)

    try:
        response2 = model.generate_content(agent2_prompt, generation_config={"temperature": 0.1})
        agent2_text = response2.text
    except Exception as e:
        print(f"[FALLBACK] Policy Bot Gemini error: {e}")
        if is_promo:
            agent2_text = (f"Correlation identified: \"{promo_name}\" (Promo_Flag={promo_flag}) drove a {sap_row['variance_pct']}% labor variance in {dept}. "
                          f"Promotional events of this type typically require additional stocking and floor coverage hours, justifying approximately {justified_pct}% of the variance. "
                          f"Residual {waste_pct}% ({waste_pct * variance_hrs / sap_row['variance_pct']:.0f} hrs) flagged as potential inefficiency. "
                          f"[Source: {sap_row['row_id']}] [Source: {pos_row['row_id'] if pos_row is not None else 'N/A'}]")
        else:
            agent2_text = (f"No active promotional event detected for {dept} department. The {sap_row['variance_pct']}% labor variance "
                          f"({variance_hrs} hours over budget) lacks a clear volume-driven justification. "
                          f"ELS v4.0 standards suggest manual scheduling override as probable root cause. Manual review recommended. "
                          f"[Source: {sap_row['row_id']}]")

    await broadcast_ws({"type": "labor_narrative", "agent": "Meijer_Policy_Bot", "content": agent2_text, "done": False})
    await asyncio.sleep(1)

    # AGENT 3: Brutal Critic (Verification)
    agent3_prompt = f"""You are The Brutal Critic at Meijer. Your job is to verify the analysis and prevent hallucination.

SAP DATA: {sap_context}
POS DATA: {pos_context}
CONTEXTUALIZER ANALYSIS: {agent2_text}

Your task: Verify the correlation. Is there a direct, provable link between the promo and the labor overage?
If correlation is strong, approve.
If correlation is weak or data is missing, state: "Insufficient data to determine root cause. Manual review required."
Cite your sources with [Source: row_id]. Keep to 60 words."""

    try:
        response3 = model.generate_content(agent3_prompt, generation_config={"temperature": 0.1})
        agent3_text = response3.text
    except Exception as e:
        print(f"[FALLBACK] Brutal Critic Gemini error: {e}")
        if is_promo:
            agent3_text = (f"AUDIT VERDICT: Correlation VERIFIED. {promo_name} event ({pos_row['transaction_count'] if pos_row is not None else 0} transactions) "
                          f"provides direct justification for {justified_pct}% of the {sap_row['variance_pct']}% variance. "
                          f"Residual {waste_pct}% remains unjustified — flagged for operational review. "
                          f"Math verified: {variance_hrs} hrs × $15 = ${variance_cost:,}. "
                          f"[Source: {sap_row['row_id']}] [Source: {pos_row['row_id'] if pos_row is not None else 'N/A'}]")
        else:
            agent3_text = (f"AUDIT VERDICT: Insufficient promotional correlation. No active event to justify {sap_row['variance_pct']}% overage. "
                          f"Full variance of {variance_hrs} hrs (${variance_cost:,}) classified as unjustified. "
                          f"Manual review required per ELS v4.0 audit protocol. [Source: {sap_row['row_id']}]")

    await broadcast_ws({"type": "labor_narrative", "agent": "The_Brutal_Critic", "content": agent3_text, "done": False})
    await asyncio.sleep(1)

    # FINAL: Narrator — synthesize into executive narrative
    narrator_prompt = f"""You are the Meijer Finance Copilot Narrator. Write a concise, auditable executive narrative.

DEPARTMENT: {dept}
SAP DATA: {sap_context}
POS DATA: {pos_context}
CONTEXTUALIZER ANALYSIS: {agent2_text}
VERIFICATION: {agent3_text}

Write a 2-3 sentence narrative that:
1. States the exact variance in hours and dollars (assume $15/hr labor cost)
2. Explains WHY (citing promos, events, or manual overrides)
3. Cites sources as [Source: SAP_Row_ID] and [Source: POS_Row_ID]
4. Frames impact through 1.7% net profit margin lens
If the critic flagged weak correlation, note that manual review is needed."""

    try:
        response_final = model.generate_content(narrator_prompt, generation_config={"temperature": 0.1})
        narrator_text = response_final.text
    except Exception as e:
        print(f"[FALLBACK] Narrator Gemini error: {e}")
        if is_promo:
            narrator_text = (f"{dept} department recorded a {sap_row['variance_pct']}% labor variance — {variance_hrs} hours over budget, "
                            f"costing ${variance_cost:,} at $15/hr. The \"{promo_name}\" promotional event "
                            f"({pos_row['transaction_count'] if pos_row is not None else 0} transactions, [Source: {pos_row['row_id'] if pos_row is not None else 'N/A'}]) "
                            f"justifies approximately {justified_pct}% of this overage through volume-driven demand. "
                            f"The remaining {waste_pct}% (${waste_cost:,.0f}) is classified as inefficient overtime, representing a "
                            f"{margin_drag}% drag on Meijer's 1.7% net profit margin [Source: {sap_row['row_id']}]. "
                            f"Recommend: Adjust staffing model per ELS v4.0 to capture promo-driven demand without overtime leakage.")
        else:
            narrator_text = (f"{dept} department recorded a {sap_row['variance_pct']}% labor variance — {variance_hrs} hours over budget, "
                            f"costing ${variance_cost:,} at $15/hr [Source: {sap_row['row_id']}]. "
                            f"No promotional activity was detected to justify the overage. "
                            f"The full variance of ${variance_cost:,} is classified as unjustified labor spend, "
                            f"representing a {margin_drag}% drag on Meijer's 1.7% net profit margin. "
                            f"Manual review required per ELS v4.0 protocol to identify scheduling root cause.")

    await broadcast_ws({"type": "labor_narrative", "agent": "Narrator", "content": narrator_text, "done": True})


@app.get("/vendor-claims")
async def get_vendor_claims():
    """Returns vendor claims with cross-referenced receipt data."""
    claims_df = pd.read_csv("data/mock_vendornet_claims.csv")
    receipts_df = pd.read_csv("data/mock_edi_receipts.csv")
    
    claims = []
    for _, row in claims_df.iterrows():
        receipt = receipts_df[receipts_df["claim_id"] == row["claim_id"]]
        receipt_qty = int(receipt.iloc[0]["receipt_quantity"]) if len(receipt) > 0 else None
        dock_id = receipt.iloc[0]["dock_receipt_id"] if len(receipt) > 0 else "N/A"
        receipt_status = receipt.iloc[0]["receipt_status"] if len(receipt) > 0 else "Unknown"
        
        delta = int(row["claim_quantity"] - receipt_qty) if receipt_qty is not None else None
        recoverable = round(row["claim_amount"] * (delta / row["claim_quantity"]), 2) if delta and delta > 0 else 0
        
        claims.append({
            "row_id": row["row_id"],
            "claim_id": row["claim_id"],
            "vendor_name": row["vendor_name"],
            "claim_amount": float(row["claim_amount"]),
            "claim_quantity": int(row["claim_quantity"]),
            "receipt_quantity": receipt_qty,
            "dock_receipt_id": dock_id,
            "receipt_status": receipt_status,
            "unit_delta": delta,
            "recoverable_value": recoverable,
            "status": row["status"],
            "dispute_window_days": int(row["dispute_window_days"])
        })
    
    return claims

@app.post("/vendor-dispute")
async def generate_vendor_dispute(data: dict):
    """Dispute Shield: Gemini-powered formal dispute letter."""
    claim_id = data.get("claim_id", "CLM_8849")
    asyncio.create_task(run_dispute_shield(claim_id))
    return {"status": "started", "claim_id": claim_id}

async def run_dispute_shield(claim_id: str):
    """Generates a formal dispute letter using Gemini."""
    import google.generativeai as genai
    genai.configure(api_key=os.environ.get("GEMINI_API_KEY"))
    model = genai.GenerativeModel("gemini-2.5-flash")
    
    claims_df = pd.read_csv("data/mock_vendornet_claims.csv")
    receipts_df = pd.read_csv("data/mock_edi_receipts.csv")
    
    claim = claims_df[claims_df["claim_id"] == claim_id]
    receipt = receipts_df[receipts_df["claim_id"] == claim_id]
    
    if len(claim) == 0:
        await broadcast_ws({"type": "vendor_dispute", "agent": "System", "content": f"Claim {claim_id} not found.", "done": True})
        return
    
    c = claim.iloc[0]
    r = receipt.iloc[0] if len(receipt) > 0 else None
    
    claim_context = f"Claim {c['claim_id']}: {c['vendor_name']}, Amount=${c['claim_amount']}, Claimed Qty={c['claim_quantity']}, Status={c['status']}, Window={c['dispute_window_days']} days"
    receipt_context = f"Dock Receipt {r['dock_receipt_id']}: PO#{r['po_number']}, Received Qty={r['receipt_quantity']}, Status={r['receipt_status']}" if r is not None else "No receipt record found."
    
    # Step 1: Evidence extraction
    delta = int(c['claim_quantity'] - r['receipt_quantity']) if r is not None else 0
    await broadcast_ws({"type": "vendor_dispute", "agent": "Data_Architect", 
                        "content": f"Discrepancy identified: {c['vendor_name']} claims {c['claim_quantity']} units, Dock Receipt {r['dock_receipt_id'] if r is not None else 'N/A'} shows {r['receipt_quantity'] if r is not None else '?'} units. Delta = {delta} units.",
                        "done": False})
    await asyncio.sleep(1.5)
    
    # Step 2: Gemini generates formal dispute
    dispute_prompt = f"""You are the Meijer Revenue Recovery Specialist. Draft a formal, professional dispute response for VendorNet.

CLAIM DATA: {claim_context}
RECEIPT DATA: {receipt_context}
UNIT DISCREPANCY: {delta} units short

Write a formal dispute letter (150 words max) that:
1. Opens with "Formal Dispute for {c['claim_id']}"
2. States the discrepancy between claimed and received quantities
3. Cites the specific Dock Receipt ID as evidence
4. References Meijer Supplier Guide Section 29 (90-day dispute window)
5. States the recoverable amount
6. Closes with the action required from the vendor"""

    recoverable = round(c['claim_amount'] * (delta / c['claim_quantity']), 2) if delta > 0 else 0

    try:
        response = model.generate_content(dispute_prompt, generation_config={"temperature": 0.1})
        dispute_text = response.text
    except Exception as e:
        print(f"[FALLBACK] Dispute Shield Gemini error: {e}")
        dock_id = r['dock_receipt_id'] if r is not None else 'N/A'
        receipt_qty = int(r['receipt_quantity']) if r is not None else '?'
        dispute_text = (
            f"Formal Dispute for {c['claim_id']}\n\n"
            f"To: {c['vendor_name']} Accounts Receivable\n"
            f"From: Meijer Corporate Procurement — Revenue Recovery Division\n"
            f"Date: {pd.Timestamp.now().strftime('%B %d, %Y')}\n"
            f"Re: Dispute of Claim {c['claim_id']} — ${c['claim_amount']:,.2f}\n\n"
            f"Dear {c['vendor_name']} Team,\n\n"
            f"Upon cross-referencing your submitted claim {c['claim_id']} against our receiving records, "
            f"we have identified a material discrepancy. Your claim states {c['claim_quantity']} units delivered; "
            f"however, our Dock Receipt {dock_id} confirms only {receipt_qty} units physically received and verified.\n\n"
            f"This results in a shortfall of {delta} units, representing a recoverable value of ${recoverable:,.2f}.\n\n"
            f"Per the Meijer Supplier Guide, Section 29, this dispute is filed within the 90-day chargeback window "
            f"({c['dispute_window_days']} days remaining). All supporting documentation — including signed Dock Receipt "
            f"{dock_id} and EDI 856 shipment records — is available upon request.\n\n"
            f"We respectfully request that {c['vendor_name']} issue a revised credit memo reflecting the verified "
            f"receipt quantity of {receipt_qty} units within 10 business days.\n\n"
            f"Regards,\nMeijer Revenue Recovery Division\n"
            f"Meijer Margin Sentinel — Automated Dispute Shield"
        )

    await broadcast_ws({"type": "vendor_dispute", "agent": "Dispute_Shield", "content": dispute_text, "done": True})


async def broadcast_ws(msg: dict):
    """Utility to broadcast any typed message to all WebSocket connections."""
    for conn in active_connections:
        await conn.send_text(json.dumps(msg))

# ═══════════════════════════════════════════════════════
# EXISTING: Command Center simulation (UNTOUCHED)
# ═══════════════════════════════════════════════════════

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
