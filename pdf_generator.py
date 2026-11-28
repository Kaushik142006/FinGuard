"""
pdf_generator.py
================
Generates institutional-grade, audit-ready PDF investigation reports for FinGuard.
Uses ReportLab to build clean, professional multi-page documents adhering to BFSI compliance standards.
"""

import io
from datetime import datetime
from pathlib import Path
from typing import Any

from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.lib.units import inch
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether, HRFlowable
)
from reportlab.pdfgen import canvas

from Tab_4_case_management import get_case_details


class NumberedCanvas(canvas.Canvas):
    """
    Two-pass canvas to dynamically compute and print 'Page X of Y'
    along with running header and footer on every page.
    """
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._saved_page_states = []

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        num_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self.draw_page_decorations(num_pages)
            super().showPage()
        super().save()

    def draw_page_decorations(self, page_count):
        self.saveState()
        self.setFont("Helvetica", 8)
        self.setFillColor(colors.HexColor("#64748b"))

        # Running Header (pages > 1)
        if self._pageNumber > 1:
            self.drawString(54, letter[1] - 36, "FINGUARD — FINANCIAL CRIME & AML RISK INVESTIGATION REPORT")
            self.setStrokeColor(colors.HexColor("#e2e8f0"))
            self.setLineWidth(0.5)
            self.line(54, letter[1] - 42, letter[0] - 54, letter[1] - 42)

        # Running Footer (all pages)
        self.setStrokeColor(colors.HexColor("#e2e8f0"))
        self.setLineWidth(0.5)
        self.line(54, 45, letter[0] - 54, 45)

        self.drawString(54, 32, "CONFIDENTIAL & PROPRIETARY — FOR INTERNAL COMPLIANCE USE ONLY")
        page_str = f"Page {self._pageNumber} of {page_count}"
        self.drawRightString(letter[0] - 54, 32, page_str)
        self.restoreState()


def _format_curr(val: Any) -> str:
    if val is None or val == "" or str(val).lower() == "nan":
        return "N/A"
    try:
        f = float(val)
        return f"${f:,.2f}"
    except (ValueError, TypeError):
        return str(val)


def _safe_str(val: Any, default="N/A") -> str:
    if val is None or val == "" or str(val).lower() in ["nan", "none", "<na>"]:
        return default
    return str(val)


def generate_case_pdf(case_id: str, output_path: str | Path = None) -> bytes:
    """
    Generates a professional PDF report for the given case_id.
    If output_path is provided, writes to disk; also returns raw bytes.
    """
    details = get_case_details(case_id)
    summary = details.get("summary", {})
    trig_df = details.get("triggering_transaction")
    assoc_df = details.get("associated_activity")
    conn_accs = details.get("connected_accounts", [])
    seq_df = details.get("suspicious_sequences")
    evid_df = details.get("evidence")
    timeline_df = details.get("timeline")
    classif = details.get("evidence_classification", {})

    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        leftMargin=54,
        rightMargin=54,
        topMargin=54,
        bottomMargin=54
    )

    styles = getSampleStyleSheet()

    # Custom styles
    primary_color = colors.HexColor("#0f2942")     # Deep FinGuard Navy
    accent_blue = colors.HexColor("#1e40af")       # Professional Royal Blue
    slate_text = colors.HexColor("#1e293b")        # Dark slate body
    muted_text = colors.HexColor("#64748b")        # Muted caption
    border_color = colors.HexColor("#cbd5e1")      # Light border
    bg_subtle = colors.HexColor("#f8fafc")         # Light surface fill

    title_style = ParagraphStyle(
        "DocTitle",
        fontName="Helvetica-Bold",
        fontSize=20,
        leading=24,
        textColor=primary_color
    )
    subtitle_style = ParagraphStyle(
        "DocSubTitle",
        fontName="Helvetica",
        fontSize=10,
        leading=14,
        textColor=muted_text
    )
    h1_style = ParagraphStyle(
        "H1",
        fontName="Helvetica-Bold",
        fontSize=12,
        leading=16,
        textColor=primary_color,
        spaceBefore=14,
        spaceAfter=6,
        keepWithNext=True
    )
    h2_style = ParagraphStyle(
        "H2",
        fontName="Helvetica-Bold",
        fontSize=10,
        leading=14,
        textColor=accent_blue,
        spaceBefore=10,
        spaceAfter=4,
        keepWithNext=True
    )
    body_style = ParagraphStyle(
        "Body",
        fontName="Helvetica",
        fontSize=8.5,
        leading=12,
        textColor=slate_text
    )
    body_bold = ParagraphStyle(
        "BodyBold",
        fontName="Helvetica-Bold",
        fontSize=8.5,
        leading=12,
        textColor=slate_text
    )
    small_style = ParagraphStyle(
        "Small",
        fontName="Helvetica",
        fontSize=7.5,
        leading=10,
        textColor=muted_text
    )
    cell_style = ParagraphStyle(
        "TableCell",
        fontName="Helvetica",
        fontSize=8,
        leading=11,
        textColor=slate_text
    )
    cell_bold = ParagraphStyle(
        "TableCellBold",
        fontName="Helvetica-Bold",
        fontSize=8,
        leading=11,
        textColor=slate_text
    )
    cell_header = ParagraphStyle(
        "TableHeader",
        fontName="Helvetica-Bold",
        fontSize=8,
        leading=11,
        textColor=colors.white
    )

    story = []

    # -------------------------------------------------------------
    # 1. HEADER SECTION
    # -------------------------------------------------------------
    risk_level = _safe_str(summary.get("risk_level"), "UNKNOWN").upper()
    risk_color_hex = "#16a34a" if risk_level == "LOW" else "#d97706" if risk_level == "MEDIUM" else "#dc2626"
    decision = _safe_str(details.get("decision"), "Pending")

    header_table_data = [
        [
            Paragraph("<b>FINGUARD</b><br/><font size=7 color='#64748b'>INTELLIGENT RISK & INVESTIGATION PLATFORM</font>", title_style),
            Paragraph(
                f"<font size=8 color='#64748b'>CASE DOSSIER</font><br/>"
                f"<b><font size=14 color='#0f2942'>{case_id}</font></b><br/>"
                f"<font size=7.5 color='{risk_color_hex}'><b>ASSESSMENT: {risk_level}</b></font> | "
                f"<font size=7.5 color='#334155'>DECISION: <b>{decision.upper()}</b></font>",
                ParagraphStyle("HeaderRight", alignment=2, leading=14)
            )
        ]
    ]
    t_header = Table(header_table_data, colWidths=[3.25 * inch, 3.75 * inch])
    t_header.setStyle(TableStyle([
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
        ('BOTTOMPADDING', (0,0), (-1,-1), 8),
    ]))
    story.append(t_header)

    story.append(HRFlowable(width="100%", thickness=1.5, color=primary_color, spaceAfter=12))

    # -------------------------------------------------------------
    # 2. CASE OVERVIEW METRICS TABLE
    # -------------------------------------------------------------
    created_at_fmt = details.get("created_at", "N/A")
    if created_at_fmt != "N/A" and "T" in created_at_fmt:
        created_at_fmt = created_at_fmt.replace("T", " ")

    overview_data = [
        [
            Paragraph("<b>Case Reference:</b>", cell_style),
            Paragraph(case_id, cell_bold),
            Paragraph("<b>Investigation Date:</b>", cell_style),
            Paragraph(created_at_fmt, cell_style)
        ],
        [
            Paragraph("<b>Triggering Sender:</b>", cell_style),
            Paragraph(_safe_str(summary.get("triggering_sender")), cell_bold),
            Paragraph("<b>Unified Risk Score:</b>", cell_style),
            Paragraph(f"<b>{_safe_str(summary.get('risk_score'))} / 100</b> ({risk_level})", cell_bold)
        ],
        [
            Paragraph("<b>Triggering Receiver:</b>", cell_style),
            Paragraph(_safe_str(summary.get("triggering_destination")), cell_bold),
            Paragraph("<b>Investigator Decision:</b>", cell_style),
            Paragraph(f"<b>{decision}</b>", cell_bold)
        ],
        [
            Paragraph("<b>Transaction Amount:</b>", cell_style),
            Paragraph(_format_curr(summary.get("triggering_amount")), cell_bold),
            Paragraph("<b>Connected Accounts:</b>", cell_style),
            Paragraph(str(len(conn_accs)), cell_style)
        ]
    ]

    t_overview = Table(overview_data, colWidths=[1.6 * inch, 2.0 * inch, 1.6 * inch, 1.8 * inch])
    t_overview.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), bg_subtle),
        ('BOX', (0,0), (-1,-1), 0.5, border_color),
        ('INNERGRID', (0,0), (-1,-1), 0.5, border_color),
        ('TOPPADDING', (0,0), (-1,-1), 5),
        ('BOTTOMPADDING', (0,0), (-1,-1), 5),
        ('LEFTPADDING', (0,0), (-1,-1), 6),
        ('RIGHTPADDING', (0,0), (-1,-1), 6),
    ]))
    story.append(t_overview)
    story.append(Spacer(1, 12))

    # -------------------------------------------------------------
    # 3. TRIGGERING TRANSACTION DETAILS
    # -------------------------------------------------------------
    story.append(Paragraph("1. Triggering Transaction Details", h1_style))

    if not trig_df.empty:
        trig_row = trig_df.iloc[0]
        tt_data = [
            [
                Paragraph("Step / Time", cell_header),
                Paragraph("Type", cell_header),
                Paragraph("Origin Account", cell_header),
                Paragraph("Destination Account", cell_header),
                Paragraph("Amount", cell_header),
                Paragraph("Unified Risk", cell_header)
            ],
            [
                Paragraph(_safe_str(trig_row.get("step")), cell_style),
                Paragraph(_safe_str(trig_row.get("type")), cell_bold),
                Paragraph(_safe_str(trig_row.get("nameorig")), cell_style),
                Paragraph(_safe_str(trig_row.get("namedest")), cell_style),
                Paragraph(_format_curr(trig_row.get("amount")), cell_bold),
                Paragraph(f"{_safe_str(trig_row.get('unified_risk_score'))} ({_safe_str(trig_row.get('unified_risk_level'))})", cell_bold)
            ]
        ]
        t_tt = Table(tt_data, colWidths=[1.0 * inch, 1.1 * inch, 1.3 * inch, 1.3 * inch, 1.2 * inch, 1.1 * inch])
        t_tt.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,0), primary_color),
            ('BOX', (0,0), (-1,-1), 0.5, border_color),
            ('INNERGRID', (0,0), (-1,-1), 0.5, border_color),
            ('TOPPADDING', (0,0), (-1,-1), 4),
            ('BOTTOMPADDING', (0,0), (-1,-1), 4),
            ('LEFTPADDING', (0,0), (-1,-1), 5),
            ('RIGHTPADDING', (0,0), (-1,-1), 5),
        ]))
        story.append(t_tt)
    else:
        story.append(Paragraph("No triggering transaction record found.", body_style))

    story.append(Spacer(1, 10))

    # -------------------------------------------------------------
    # 4. UNIFIED RISK ASSESSMENT & DETECTOR BREAKDOWN
    # -------------------------------------------------------------
    story.append(Paragraph("2. Multi-Engine Risk Assessment Breakdown", h1_style))

    rf_res = trig_df.iloc[0].get("random_forest_result") if not trig_df.empty else {}
    if_res = trig_df.iloc[0].get("isolation_forest_result") if not trig_df.empty else {}
    rule_res = trig_df.iloc[0].get("rule_engine_result") if not trig_df.empty else {}

    rf_score = rf_res.get("risk_score") if isinstance(rf_res, dict) else "N/A"
    rf_pred = rf_res.get("prediction") if isinstance(rf_res, dict) else "N/A"

    if_score = if_res.get("risk_score") if isinstance(if_res, dict) else "N/A"
    if_pred = if_res.get("prediction") if isinstance(if_res, dict) else "N/A"

    rule_score = rule_res.get("risk_score") if isinstance(rule_res, dict) else "N/A"
    rule_pred = rule_res.get("prediction") if isinstance(rule_res, dict) else "N/A"
    rule_trig = ", ".join(rule_res.get("triggered_rules", [])) if isinstance(rule_res, dict) and rule_res.get("triggered_rules") else "None"

    detector_data = [
        [
            Paragraph("Detector Component", cell_header),
            Paragraph("Engine Type", cell_header),
            Paragraph("Computed Score", cell_header),
            Paragraph("Prediction", cell_header),
            Paragraph("Key Contributing Factors / Indicators", cell_header)
        ],
        [
            Paragraph("<b>Random Forest (ML1)</b>", cell_style),
            Paragraph("Supervised Ensemble", cell_style),
            Paragraph(f"{rf_score} / 100", cell_bold),
            Paragraph(str(rf_pred), cell_style),
            Paragraph(f"Trained on global dataset patterns (Fraud Probability: {rf_res.get('fraud_probability', 'N/A') if isinstance(rf_res, dict) else 'N/A'})", cell_style)
        ],
        [
            Paragraph("<b>Isolation Forest (ML2)</b>", cell_style),
            Paragraph("Unsupervised Outlier", cell_style),
            Paragraph(f"{if_score} / 100", cell_bold),
            Paragraph(str(if_pred), cell_style),
            Paragraph(f"Calibrated anomaly deviation from blended user & global baseline (Decision: {if_res.get('decision_function', 'N/A') if isinstance(if_res, dict) else 'N/A'})", cell_style)
        ],
        [
            Paragraph("<b>Rule Engine</b>", cell_style),
            Paragraph("Deterministic Heuristics", cell_style),
            Paragraph(f"{rule_score} / 100", cell_bold),
            Paragraph(str(rule_pred), cell_style),
            Paragraph(f"Triggered: {rule_trig}", cell_style)
        ],
        [
            Paragraph("<b>Unified Risk Engine</b>", cell_bold),
            Paragraph("Multi-Agent Synthesizer", cell_bold),
            Paragraph(f"<b>{_safe_str(summary.get('risk_score'))} / 100</b>", cell_bold),
            Paragraph(f"<b>{risk_level}</b>", cell_bold),
            Paragraph("Weighted cross-engine consensus combining supervised, unsupervised, and behavioural profiling.", cell_bold)
        ]
    ]

    t_detectors = Table(detector_data, colWidths=[1.6 * inch, 1.3 * inch, 1.0 * inch, 1.0 * inch, 2.1 * inch])
    t_detectors.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), primary_color),
        ('BACKGROUND', (0,4), (-1,4), colors.HexColor("#e0f2fe")),
        ('BOX', (0,0), (-1,-1), 0.5, border_color),
        ('INNERGRID', (0,0), (-1,-1), 0.5, border_color),
        ('TOPPADDING', (0,0), (-1,-1), 4),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
        ('LEFTPADDING', (0,0), (-1,-1), 5),
        ('RIGHTPADDING', (0,0), (-1,-1), 5),
    ]))
    story.append(t_detectors)
    story.append(Spacer(1, 10))

    # -------------------------------------------------------------
    # 5. SUSPICIOUS TRANSACTION SEQUENCES & NETWORK FINDINGS
    # -------------------------------------------------------------
    story.append(Paragraph("3. Suspicious Sequences & Network Relationship Findings", h1_style))

    if not seq_df.empty:
        seq_table_data = [
            [
                Paragraph("Pattern Identified", cell_header),
                Paragraph("Primary Account", cell_header),
                Paragraph("Transfer Direction", cell_header),
                Paragraph("Total Amount", cell_header),
                Paragraph("Sequence Description & Modus Operandi", cell_header)
            ]
        ]
        for _, srow in seq_df.iterrows():
            seq_table_data.append([
                Paragraph(_safe_str(srow.get("pattern")), cell_bold),
                Paragraph(_safe_str(srow.get("account")), cell_style),
                Paragraph(_safe_str(srow.get("direction")), cell_style),
                Paragraph(_format_curr(srow.get("amount")), cell_style),
                Paragraph(_safe_str(srow.get("description")), cell_style)
            ])
        t_seq = Table(seq_table_data, colWidths=[1.6 * inch, 1.1 * inch, 1.1 * inch, 1.0 * inch, 2.2 * inch])
        t_seq.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,0), primary_color),
            ('BOX', (0,0), (-1,-1), 0.5, border_color),
            ('INNERGRID', (0,0), (-1,-1), 0.5, border_color),
            ('TOPPADDING', (0,0), (-1,-1), 4),
            ('BOTTOMPADDING', (0,0), (-1,-1), 4),
            ('LEFTPADDING', (0,0), (-1,-1), 5),
            ('RIGHTPADDING', (0,0), (-1,-1), 5),
        ]))
        story.append(t_seq)
    else:
        story.append(Paragraph("<i>No suspicious multi-transaction sequences (e.g., rapid forwarding or fund splitting) were detected for this transaction.</i>", body_style))

    story.append(Spacer(1, 6))

    # Connected Accounts Summary
    conn_str = ", ".join(conn_accs) if conn_accs else "None directly linked in Fraud.csv records"
    story.append(Paragraph(f"<b>Connected Financial Network Accounts ({len(conn_accs)}):</b> {conn_str}", body_style))
    story.append(Spacer(1, 10))

    # -------------------------------------------------------------
    # 6. EVIDENCE CLASSIFICATION TABLE
    # -------------------------------------------------------------
    story.append(Paragraph("4. Evidence Classification & Corroborating Facts", h1_style))

    cf = classif.get("confirmed_facts", {})
    dp = classif.get("detected_patterns", {})
    missing_info = classif.get("missing_investigation_information", [])

    facts_summary = f"Records verified: {len(evid_df) if not evid_df.empty else 0} transaction logs. "
    if cf.get("transaction_amounts"):
        ta = cf["transaction_amounts"]
        facts_summary += f"Triggering: {_format_curr(ta.get('triggering_amount'))} | Associated Total: {_format_curr(ta.get('total_associated_amount'))}."

    patterns_summary = f"Active sequence patterns detected: {len(seq_df) if not seq_df.empty else 0}."
    risk_summary = f"Unified risk index: {_safe_str(summary.get('risk_score'))}/100. Supervised RF: {rf_score}, Unsupervised IF: {if_score}, Rules: {rule_score}."
    missing_str = "; ".join(missing_info) if missing_info else "All primary investigation parameters supplied."

    classif_table_data = [
        [Paragraph("Classification Tier", cell_header), Paragraph("Investigative Findings & Supporting Elements", cell_header)],
        [Paragraph("<b>Confirmed Facts</b><br/><font size=7 color='#64748b'>Direct transaction log records</font>", cell_style), Paragraph(facts_summary, cell_style)],
        [Paragraph("<b>Detected Patterns</b><br/><font size=7 color='#64748b'>Algorithmic topology detection</font>", cell_style), Paragraph(patterns_summary, cell_style)],
        [Paragraph("<b>Risk Indicators</b><br/><font size=7 color='#64748b'>ML & rule-based anomaly scores</font>", cell_style), Paragraph(risk_summary, cell_style)],
        [Paragraph("<b>Information Gaps</b><br/><font size=7 color='#64748b'>Missing or unconfirmed data</font>", cell_style), Paragraph(missing_str, cell_style)],
    ]

    t_classif = Table(classif_table_data, colWidths=[2.2 * inch, 4.8 * inch])
    t_classif.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), primary_color),
        ('BOX', (0,0), (-1,-1), 0.5, border_color),
        ('INNERGRID', (0,0), (-1,-1), 0.5, border_color),
        ('TOPPADDING', (0,0), (-1,-1), 4),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
        ('LEFTPADDING', (0,0), (-1,-1), 5),
        ('RIGHTPADDING', (0,0), (-1,-1), 5),
    ]))
    story.append(t_classif)
    story.append(Spacer(1, 10))

    # -------------------------------------------------------------
    # 7. INVESTIGATION TIMELINE
    # -------------------------------------------------------------
    story.append(Paragraph("5. Chronological Investigation Timeline", h1_style))

    if not timeline_df.empty:
        tline_data = [
            [
                Paragraph("Step", cell_header),
                Paragraph("Sender Account", cell_header),
                Paragraph("Destination Account", cell_header),
                Paragraph("Amount", cell_header),
                Paragraph("Event / Role in Case", cell_header),
                Paragraph("Evidence Category", cell_header)
            ]
        ]
        # Show up to 10 key events on timeline
        for _, tlrow in timeline_df.head(10).iterrows():
            tline_data.append([
                Paragraph(_safe_str(tlrow.get("step")), cell_style),
                Paragraph(_safe_str(tlrow.get("nameorig")), cell_style),
                Paragraph(_safe_str(tlrow.get("namedest")), cell_style),
                Paragraph(_format_curr(tlrow.get("amount")), cell_style),
                Paragraph(_safe_str(tlrow.get("event")), cell_style),
                Paragraph(_safe_str(tlrow.get("evidence_category")), cell_style)
            ])
        t_tline = Table(tline_data, colWidths=[0.7 * inch, 1.2 * inch, 1.2 * inch, 1.1 * inch, 1.5 * inch, 1.3 * inch])
        t_tline.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,0), primary_color),
            ('BOX', (0,0), (-1,-1), 0.5, border_color),
            ('INNERGRID', (0,0), (-1,-1), 0.5, border_color),
            ('TOPPADDING', (0,0), (-1,-1), 4),
            ('BOTTOMPADDING', (0,0), (-1,-1), 4),
            ('LEFTPADDING', (0,0), (-1,-1), 5),
            ('RIGHTPADDING', (0,0), (-1,-1), 5),
        ]))
        story.append(t_tline)
        if len(timeline_df) > 10:
            story.append(Paragraph(f"<i>Displaying top 10 chronological events of {len(timeline_df)} total events recorded.</i>", small_style))
    else:
        story.append(Paragraph("<i>No multi-step chronological events recorded.</i>", body_style))

    story.append(Spacer(1, 14))

    # -------------------------------------------------------------
    # 8. INVESTIGATOR DETERMINATION & COMPLIANCE SIGN-OFF
    # -------------------------------------------------------------
    decision_bg = colors.HexColor("#fef2f2") if decision == "Suspicious" else colors.HexColor("#f0fdf4") if decision == "Legitimate" else colors.HexColor("#fefce8")
    decision_border = colors.HexColor("#ef4444") if decision == "Suspicious" else colors.HexColor("#22c55e") if decision == "Legitimate" else colors.HexColor("#eab308")

    signoff_data = [
        [
            Paragraph(
                f"<b>INVESTIGATOR FINAL DETERMINATION:</b> <font color='{risk_color_hex}'><b>{decision.upper()}</b></font><br/>"
                f"<font size=7.5 color='#475569'>Recorded At: {_safe_str(details.get('decision_recorded_at'), 'Pending Formal Review')}</font><br/><br/>"
                f"<b>Compliance Governance Statement:</b> FinGuard is an intelligent investigation and decision-support system. "
                f"All risk assessments, sequence classifications, and anomaly detections are advisory indicators intended to support "
                f"authorized compliance officers. Final decisions remain strictly under human-in-the-loop governance in compliance with applicable AML regulations.",
                cell_style
            ),
            Paragraph(
                "<b>OFFICIAL AUDIT SIGN-OFF</b><br/><br/>"
                "Signature: __________________________<br/>"
                "Authorized Compliance Officer<br/>"
                f"Date: {datetime.now().strftime('%Y-%m-%d')}",
                cell_style
            )
        ]
    ]

    t_signoff = Table(signoff_data, colWidths=[4.6 * inch, 2.4 * inch])
    t_signoff.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), decision_bg),
        ('BOX', (0,0), (-1,-1), 1, decision_border),
        ('INNERGRID', (0,0), (-1,-1), 0.5, border_color),
        ('TOPPADDING', (0,0), (-1,-1), 8),
        ('BOTTOMPADDING', (0,0), (-1,-1), 8),
        ('LEFTPADDING', (0,0), (-1,-1), 8),
        ('RIGHTPADDING', (0,0), (-1,-1), 8),
    ]))
    story.append(KeepTogether([t_signoff]))

    # Build PDF with NumberedCanvas
    doc.build(story, canvasmaker=NumberedCanvas)
    pdf_bytes = buffer.getvalue()
    buffer.close()

    if output_path:
        with open(output_path, "wb") as f:
            f.write(pdf_bytes)

    return pdf_bytes


if __name__ == "__main__":
    import sys
    test_case = "FG-2026-0001"
    print(f"Generating test PDF for {test_case}...")
    pdf_data = generate_case_pdf(test_case, "test_case_report.pdf")
    print(f"PDF generated successfully! Size: {len(pdf_data)} bytes.")
