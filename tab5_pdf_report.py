"""
tab5_pdf_report.py
==================
Generates a professional PDF batch screening report for FinGuard Tab 5.

Uses A4 LANDSCAPE orientation so the full 14-column results table fits
without truncation. The same NumberedCanvas / colour-palette style as the
existing pdf_generator.py is preserved.

Two sections:
  Section A — Batch Screening Summary Dashboard  (page 1)
  Section B — Complete Transaction Results Table  (multi-page)
"""

from __future__ import annotations

import io
from datetime import datetime
from typing import Any

# A4 landscape: (841.89 pt wide × 595.28 pt tall)
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib import colors
from reportlab.lib.units import inch
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
    PageBreak,
    HRFlowable,
    KeepTogether,
)
from reportlab.pdfgen import canvas

# ─────────────────────────────────────────────────────────────────────────────
# PAGE SIZE
# ─────────────────────────────────────────────────────────────────────────────
PAGE_SIZE = landscape(A4)          # 841.89 × 595.28 pt
L_MARGIN  = 0.55 * inch
R_MARGIN  = 0.55 * inch
T_MARGIN  = 0.55 * inch
B_MARGIN  = 0.55 * inch

# Usable width = 841.89 − 2×0.55×72 ≈ 762.69 pt ≈ 10.59 inch
USABLE_W  = PAGE_SIZE[0] - L_MARGIN - R_MARGIN   # in points

# ─────────────────────────────────────────────────────────────────────────────
# COLOUR PALETTE  (mirrors pdf_generator.py)
# ─────────────────────────────────────────────────────────────────────────────
PRIMARY      = colors.HexColor("#0f2942")
ACCENT_BLUE  = colors.HexColor("#1e40af")
SLATE_TEXT   = colors.HexColor("#1e293b")
MUTED_TEXT   = colors.HexColor("#64748b")
BORDER_COL   = colors.HexColor("#cbd5e1")
BG_SUBTLE    = colors.HexColor("#f8fafc")
SUCCESS_BG   = colors.HexColor("#dcfce7")
DANGER_BG    = colors.HexColor("#fee2e2")
WARNING_BG   = colors.HexColor("#fef9c3")
LIGHT_BLUE   = colors.HexColor("#e0f2fe")


# ─────────────────────────────────────────────────────────────────────────────
# NUMBERED CANVAS  (page X of Y, header, footer)
# ─────────────────────────────────────────────────────────────────────────────

class _NumberedCanvas(canvas.Canvas):
    """Two-pass canvas for 'Page X of Y' footers on every page."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._saved_page_states: list[dict] = []

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        num_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self._draw_decorations(num_pages)
            super().showPage()
        super().save()

    def _draw_decorations(self, page_count: int):
        self.saveState()
        self.setFont("Helvetica", 7.5)
        self.setFillColor(MUTED_TEXT)

        w, h = PAGE_SIZE   # landscape: w > h

        # Running header (pages > 1)
        if self._pageNumber > 1:
            self.drawString(
                L_MARGIN, h - 28,
                "FINGUARD — BATCH TRANSACTION SCREENING REPORT  |  CONFIDENTIAL"
            )
            self.setStrokeColor(colors.HexColor("#e2e8f0"))
            self.setLineWidth(0.5)
            self.line(L_MARGIN, h - 34, w - R_MARGIN, h - 34)

        # Footer
        self.setStrokeColor(colors.HexColor("#e2e8f0"))
        self.setLineWidth(0.5)
        self.line(L_MARGIN, 36, w - R_MARGIN, 36)

        self.drawString(L_MARGIN, 24,
                        "CONFIDENTIAL & PROPRIETARY — FOR INTERNAL COMPLIANCE USE ONLY")
        self.drawRightString(w - R_MARGIN, 24,
                             f"Page {self._pageNumber} of {page_count}")
        self.restoreState()


# ─────────────────────────────────────────────────────────────────────────────
# HELPERS
# ─────────────────────────────────────────────────────────────────────────────

def _fmt_curr(val: Any) -> str:
    if val is None or str(val).lower() in ("nan", "none", ""):
        return "N/A"
    try:
        return f"${float(val):,.2f}"
    except (ValueError, TypeError):
        return str(val)


def _safe(val: Any, default: str = "N/A") -> str:
    if val is None or str(val).strip().lower() in ("nan", "none", "", "<na>"):
        return default
    return str(val)


# ─────────────────────────────────────────────────────────────────────────────
# STYLE FACTORY
# ─────────────────────────────────────────────────────────────────────────────

def _make_styles() -> dict:
    return {
        "title": ParagraphStyle(
            "T5Title", fontName="Helvetica-Bold", fontSize=20, leading=25,
            textColor=PRIMARY,
        ),
        "subtitle": ParagraphStyle(
            "T5Sub", fontName="Helvetica", fontSize=10, leading=14,
            textColor=MUTED_TEXT,
        ),
        "h1": ParagraphStyle(
            "T5H1", fontName="Helvetica-Bold", fontSize=11, leading=15,
            textColor=PRIMARY, spaceBefore=12, spaceAfter=5, keepWithNext=True,
        ),
        "h2": ParagraphStyle(
            "T5H2", fontName="Helvetica-Bold", fontSize=9.5, leading=13,
            textColor=ACCENT_BLUE, spaceBefore=8, spaceAfter=4, keepWithNext=True,
        ),
        "body": ParagraphStyle(
            "T5Body", fontName="Helvetica", fontSize=8.5, leading=12,
            textColor=SLATE_TEXT,
        ),
        "small": ParagraphStyle(
            "T5Small", fontName="Helvetica", fontSize=7, leading=9,
            textColor=MUTED_TEXT,
        ),
        "cell": ParagraphStyle(
            "T5Cell", fontName="Helvetica", fontSize=7.5, leading=10,
            textColor=SLATE_TEXT,
        ),
        "cell_bold": ParagraphStyle(
            "T5CellBold", fontName="Helvetica-Bold", fontSize=7.5, leading=10,
            textColor=SLATE_TEXT,
        ),
        "cell_hdr": ParagraphStyle(
            "T5CellHdr", fontName="Helvetica-Bold", fontSize=7.5, leading=10,
            textColor=colors.white,
        ),
        "cell_sm": ParagraphStyle(
            "T5CellSm", fontName="Helvetica", fontSize=7, leading=9,
            textColor=SLATE_TEXT,
        ),
        "cell_sm_bold": ParagraphStyle(
            "T5CellSmBold", fontName="Helvetica-Bold", fontSize=7, leading=9,
            textColor=SLATE_TEXT,
        ),
        "cell_hdr_sm": ParagraphStyle(
            "T5CellHdrSm", fontName="Helvetica-Bold", fontSize=7, leading=9,
            textColor=colors.white,
        ),
    }


# ─────────────────────────────────────────────────────────────────────────────
# SECTION A — SUMMARY DASHBOARD  (landscape page 1)
# ─────────────────────────────────────────────────────────────────────────────
# Usable width on landscape A4 ≈ 10.59 inch

def _build_summary_section(story: list, summary: dict, styles: dict) -> None:
    s = styles

    # ── Title block ───────────────────────────────────────────────────────
    story.append(Paragraph(
        "<b>FINGUARD</b>  "
        "<font size=9 color='#64748b'>INTELLIGENT RISK &amp; INVESTIGATION PLATFORM</font>",
        s["title"]
    ))
    story.append(Paragraph("Batch Transaction Screening Report", s["subtitle"]))
    story.append(Spacer(1, 4))
    story.append(Paragraph(
        f"<font size=8 color='#64748b'>"
        f"Generated: {summary.get('generated_at', datetime.now().isoformat())}  |  "
        f"Engines: Random Forest (ML1) + Rule-Based Engine"
        f"</font>",
        s["body"]
    ))
    story.append(HRFlowable(width="100%", thickness=1.5, color=PRIMARY, spaceAfter=12))

    # ── Section header ────────────────────────────────────────────────────
    story.append(Paragraph("Section A — Batch Screening Summary", s["h1"]))

    total_suspicious = summary.get("total_suspicious", 0)
    total_safe       = summary.get("total_safe", 0)
    total_processed  = summary.get("total_processed", 0)
    susp_pct = f"{(total_suspicious / total_processed * 100):.1f}%" if total_processed > 0 else "0.0%"
    safe_pct = f"{(total_safe       / total_processed * 100):.1f}%" if total_processed > 0 else "0.0%"

    # ── Key metrics table (4 columns × 4 rows)
    # Total width must stay within USABLE_W.
    # We use 4 equal-ish pairs: label(2.3") | value(2.0") | label(2.3") | value(2.0") = 8.6"
    # That safely fits in 10.59" usable width.
    mw = [2.40 * inch, 2.10 * inch, 2.40 * inch, 2.10 * inch]  # = 9.0 in; fine for landscape

    metric_rows = [
        [
            Paragraph("<b>Total Transactions Uploaded</b>", s["cell"]),
            Paragraph(f"<b>{summary.get('total_uploaded', 0):,}</b>", s["cell_bold"]),
            Paragraph("<b>Total Successfully Processed</b>", s["cell"]),
            Paragraph(f"<b>{total_processed:,}</b>", s["cell_bold"]),
        ],
        [
            Paragraph(
                "<font color='#dc2626'><b>Suspicious Transactions</b></font>", s["cell"]
            ),
            Paragraph(
                f"<font color='#dc2626'><b>{total_suspicious:,}</b></font> "
                f"<font size=7 color='#64748b'>({susp_pct})</font>",
                s["cell_bold"]
            ),
            Paragraph(
                "<font color='#16a34a'><b>Safe Transactions</b></font>", s["cell"]
            ),
            Paragraph(
                f"<font color='#16a34a'><b>{total_safe:,}</b></font> "
                f"<font size=7 color='#64748b'>({safe_pct})</font>",
                s["cell_bold"]
            ),
        ],
        [
            Paragraph("<b>Total Transaction Amount</b>", s["cell"]),
            Paragraph(f"<b>{_fmt_curr(summary.get('total_amount'))}</b>", s["cell_bold"]),
            Paragraph("<b>Failed / Error Rows</b>", s["cell"]),
            Paragraph(f"<b>{summary.get('total_failed', 0):,}</b>", s["cell_bold"]),
        ],
        [
            Paragraph(
                "<font color='#dc2626'><b>Suspicious Amount</b></font>", s["cell"]
            ),
            Paragraph(
                f"<font color='#dc2626'><b>{_fmt_curr(summary.get('suspicious_amount'))}</b></font>",
                s["cell_bold"]
            ),
            Paragraph(
                "<font color='#16a34a'><b>Safe Amount</b></font>", s["cell"]
            ),
            Paragraph(
                f"<font color='#16a34a'><b>{_fmt_curr(summary.get('safe_amount'))}</b></font>",
                s["cell_bold"]
            ),
        ],
    ]

    t_metrics = Table(metric_rows, colWidths=mw)
    t_metrics.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), BG_SUBTLE),
        ("BOX",        (0, 0), (-1, -1), 0.5, BORDER_COL),
        ("INNERGRID",  (0, 0), (-1, -1), 0.5, BORDER_COL),
        ("TOPPADDING",    (0, 0), (-1, -1), 7),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
        ("LEFTPADDING",   (0, 0), (-1, -1), 8),
        ("RIGHTPADDING",  (0, 0), (-1, -1), 8),
        ("BACKGROUND", (0, 1), (-1, 1), colors.HexColor("#fef2f2")),  # suspicious row
        ("BACKGROUND", (0, 3), (-1, 3), colors.HexColor("#f0fdf4")),  # safe row
    ]))
    story.append(t_metrics)
    story.append(Spacer(1, 14))

    # ── Detector summary table ────────────────────────────────────────────
    story.append(Paragraph("Detection Engine Breakdown", s["h2"]))

    det_rows = [
        [
            Paragraph("Detection Engine", s["cell_hdr"]),
            Paragraph("Engine Type", s["cell_hdr"]),
            Paragraph("Flagged Suspicious", s["cell_hdr"]),
            Paragraph("Classified Safe", s["cell_hdr"]),
            Paragraph("Detection Rate", s["cell_hdr"]),
        ],
        [
            Paragraph("<b>Random Forest (ML1)</b>", s["cell"]),
            Paragraph("Supervised Ensemble", s["cell"]),
            Paragraph(
                f"<font color='#dc2626'><b>{summary.get('rf_suspicious', 0):,}</b></font>",
                s["cell_bold"]
            ),
            Paragraph(
                f"<font color='#16a34a'><b>{summary.get('rf_safe', 0):,}</b></font>",
                s["cell_bold"]
            ),
            Paragraph(
                f"{(summary.get('rf_suspicious', 0) / total_processed * 100):.1f}% flagged"
                if total_processed > 0 else "N/A",
                s["cell"]
            ),
        ],
        [
            Paragraph("<b>Rule-Based Engine</b>", s["cell"]),
            Paragraph("Deterministic Heuristics", s["cell"]),
            Paragraph(
                f"<font color='#dc2626'><b>{summary.get('rule_suspicious', 0):,}</b></font>",
                s["cell_bold"]
            ),
            Paragraph(
                f"<font color='#16a34a'><b>{summary.get('rule_safe', 0):,}</b></font>",
                s["cell_bold"]
            ),
            Paragraph(
                f"{(summary.get('rule_suspicious', 0) / total_processed * 100):.1f}% flagged"
                if total_processed > 0 else "N/A",
                s["cell"]
            ),
        ],
        [
            Paragraph("<b>Unified Final Result</b>", s["cell_bold"]),
            Paragraph("2-Engine Consensus (RF + Rules, equal weight)", s["cell_bold"]),
            Paragraph(
                f"<font color='#dc2626'><b>{total_suspicious:,}</b></font>",
                s["cell_bold"]
            ),
            Paragraph(
                f"<font color='#16a34a'><b>{total_safe:,}</b></font>",
                s["cell_bold"]
            ),
            Paragraph(
                f"{(total_suspicious / total_processed * 100):.1f}% flagged"
                if total_processed > 0 else "N/A",
                s["cell_bold"]
            ),
        ],
    ]

    t_det = Table(
        det_rows,
        colWidths=[2.2 * inch, 2.6 * inch, 1.6 * inch, 1.6 * inch, 1.6 * inch]
    )   # total = 9.6 in — fits in landscape usable 10.59"
    t_det.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), PRIMARY),
        ("BACKGROUND", (0, 3), (-1, 3), LIGHT_BLUE),
        ("BOX",        (0, 0), (-1, -1), 0.5, BORDER_COL),
        ("INNERGRID",  (0, 0), (-1, -1), 0.5, BORDER_COL),
        ("TOPPADDING",    (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ("LEFTPADDING",   (0, 0), (-1, -1), 6),
        ("RIGHTPADDING",  (0, 0), (-1, -1), 6),
    ]))
    story.append(t_det)
    story.append(Spacer(1, 12))

    # Compliance disclaimer
    story.append(Paragraph(
        "<b>Compliance Governance Statement:</b> FinGuard Batch Screening outputs are advisory "
        "indicators produced by the Random Forest (ML1) supervised ensemble and the deterministic "
        "Rule-Based Engine. All risk assessments are advisory indicators intended to support "
        "authorised compliance officers. Final determinations remain under human-in-the-loop "
        "governance in accordance with applicable AML/CFT regulations.",
        s["body"]
    ))


# ─────────────────────────────────────────────────────────────────────────────
# SECTION B — COMPLETE TRANSACTION RESULTS TABLE
# ─────────────────────────────────────────────────────────────────────────────
#
# 14 columns must fit in USABLE_W (≈ 10.59 inch = 762 pt).
#
# Column allocation (inches):
#   #        : 0.35
#   Type     : 0.65
#   Amount   : 0.85
#   OrigAcct : 0.90
#   OldOrig  : 0.78
#   NewOrig  : 0.78
#   DestAcct : 0.90
#   OldDest  : 0.78
#   NewDest  : 0.78
#   RF Score : 0.52
#   RF Result: 0.60
#   Rule Scr : 0.52
#   Rule Res : 0.60
#   Final    : 0.58
#   TOTAL    = 9.59" ✓  (fits with 1.0" of head-room)

_COL_WIDTHS = [
    0.35 * inch,   # #
    0.65 * inch,   # Type
    0.85 * inch,   # Amount
    0.90 * inch,   # Origin Acct
    0.78 * inch,   # Old Orig Bal
    0.78 * inch,   # New Orig Bal
    0.90 * inch,   # Dest Acct
    0.78 * inch,   # Old Dest Bal
    0.78 * inch,   # New Dest Bal
    0.52 * inch,   # RF Score
    0.60 * inch,   # RF Result
    0.52 * inch,   # Rule Score
    0.60 * inch,   # Rule Result
    0.58 * inch,   # Final
]
assert sum(_COL_WIDTHS) < USABLE_W, \
    f"Results table too wide: {sum(_COL_WIDTHS):.2f} pt > usable {USABLE_W:.2f} pt"


def _make_header_row(s: dict) -> list:
    h = s["cell_hdr_sm"]
    return [
        Paragraph("#",           h),
        Paragraph("Type",        h),
        Paragraph("Amount",      h),
        Paragraph("Origin Acct", h),
        Paragraph("Old Orig Bal",h),
        Paragraph("New Orig Bal",h),
        Paragraph("Dest Acct",   h),
        Paragraph("Old Dest Bal",h),
        Paragraph("New Dest Bal",h),
        Paragraph("RF Score",    h),
        Paragraph("RF Result",   h),
        Paragraph("Rule Score",  h),
        Paragraph("Rule Result", h),
        Paragraph("Final",       h),
    ]


def _make_data_row(r: dict, s: dict) -> list:
    cs    = s["cell_sm"]
    csb   = s["cell_sm_bold"]
    is_error = r.get("status") == "error"

    if is_error:
        err_msg = str(r.get("error", ""))[:25]
        return [
            Paragraph(str(r.get("row_num", "")), cs),
            Paragraph(_safe(r.get("type")),      cs),
            Paragraph(_fmt_curr(r.get("amount")), cs),
            Paragraph(_safe(r.get("nameorig")),  cs),
            Paragraph(_fmt_curr(r.get("oldbalanceorg")), cs),
            Paragraph("N/A", cs),
            Paragraph(_safe(r.get("namedest")),  cs),
            Paragraph(_fmt_curr(r.get("oldbalancedest")), cs),
            Paragraph("N/A", cs),
            Paragraph("ERR", cs),
            Paragraph("ERROR", cs),
            Paragraph("ERR", cs),
            Paragraph("ERROR", cs),
            Paragraph(f"ERR: {err_msg}", cs),
        ]

    rf_pred   = _safe(r.get("rf_prediction"))
    rule_pred = _safe(r.get("rule_prediction"))
    final     = _safe(r.get("unified_prediction"))

    rf_col   = "#dc2626" if rf_pred   == "UNUSUAL" else "#16a34a"
    rule_col = "#dc2626" if rule_pred == "UNUSUAL" else "#16a34a"
    fin_col  = "#dc2626" if final     == "UNUSUAL" else "#16a34a"

    rf_score   = r.get("rf_risk_score")
    rule_score = r.get("rule_risk_score")

    return [
        Paragraph(str(r.get("row_num", "")), cs),
        Paragraph(_safe(r.get("type")), cs),
        Paragraph(_fmt_curr(r.get("amount")), cs),
        Paragraph(_safe(r.get("nameorig")), cs),
        Paragraph(_fmt_curr(r.get("oldbalanceorg")), cs),
        Paragraph(_fmt_curr(r.get("newbalanceorig")), cs),
        Paragraph(_safe(r.get("namedest")), cs),
        Paragraph(_fmt_curr(r.get("oldbalancedest")), cs),
        Paragraph(_fmt_curr(r.get("newbalancedest")), cs),
        Paragraph(
            f"{rf_score:.1f}" if rf_score is not None else "N/A", cs
        ),
        Paragraph(
            f"<font color='{rf_col}'><b>{rf_pred}</b></font>", csb
        ),
        Paragraph(
            f"{rule_score:.1f}" if rule_score is not None else "N/A", cs
        ),
        Paragraph(
            f"<font color='{rule_col}'><b>{rule_pred}</b></font>", csb
        ),
        Paragraph(
            f"<font color='{fin_col}'><b>{final}</b></font>", csb
        ),
    ]


def _chunk_style(results_slice: list[dict]) -> TableStyle:
    cmds = [
        ("BACKGROUND", (0, 0), (-1, 0), PRIMARY),
        ("BOX",        (0, 0), (-1, -1), 0.5, BORDER_COL),
        ("INNERGRID",  (0, 0), (-1, -1), 0.3, BORDER_COL),
        ("TOPPADDING",    (0, 0), (-1, -1), 2),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 2),
        ("LEFTPADDING",   (0, 0), (-1, -1), 3),
        ("RIGHTPADDING",  (0, 0), (-1, -1), 3),
        ("VALIGN",     (0, 0), (-1, -1), "MIDDLE"),
    ]
    for i, r in enumerate(results_slice, start=1):
        if r.get("status") == "error":
            cmds.append(("BACKGROUND", (0, i), (-1, i), WARNING_BG))
        elif r.get("unified_prediction") == "UNUSUAL":
            cmds.append(("BACKGROUND", (0, i), (-1, i), colors.HexColor("#fef2f2")))
        else:
            cmds.append(("BACKGROUND", (0, i), (-1, i), colors.HexColor("#f0fdf4")))
    return TableStyle(cmds)


# Rows per page (landscape A4 body height ≈ 595 - 110 margins/header/footer ≈ 485 pt;
# each data row ≈ 14 pt → ~34 rows per page, leave headroom → use 30)
_ROWS_PER_PAGE = 30


def _build_results_section(story: list, results: list[dict], styles: dict) -> None:
    s = styles

    story.append(PageBreak())
    story.append(Paragraph("Section B — Complete Transaction Results", s["h1"]))
    story.append(Paragraph(
        f"All {len(results):,} uploaded transactions are listed below. "
        "Rows highlighted in <font color='#dc2626'>red</font> indicate UNUSUAL (suspicious) transactions. "
        "Rows with processing errors are highlighted in yellow.",
        s["body"]
    ))
    story.append(Spacer(1, 6))

    hdr = _make_header_row(s)

    for start in range(0, len(results), _ROWS_PER_PAGE):
        chunk = results[start: start + _ROWS_PER_PAGE]
        table_data = [hdr] + [_make_data_row(r, s) for r in chunk]
        tbl = Table(table_data, colWidths=_COL_WIDTHS, repeatRows=1)
        tbl.setStyle(_chunk_style(chunk))
        story.append(tbl)

        if start + _ROWS_PER_PAGE < len(results):
            story.append(PageBreak())


# ─────────────────────────────────────────────────────────────────────────────
# PUBLIC ENTRY POINT
# ─────────────────────────────────────────────────────────────────────────────

def generate_batch_pdf(
    results: list[dict],
    summary: dict,
    output_path: str | None = None,
) -> bytes:
    """
    Generates the complete two-section PDF report in A4 landscape.

    Args:
        results     : Per-row result dicts from tab5_batch_screening.process_batch().
        summary     : Aggregate summary dict from tab5_batch_screening.build_summary().
        output_path : Optional file path to write the PDF; bytes always returned.

    Returns:
        Raw PDF bytes.
    """
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=PAGE_SIZE,
        leftMargin=L_MARGIN,
        rightMargin=R_MARGIN,
        topMargin=T_MARGIN,
        bottomMargin=B_MARGIN,
        title="FinGuard Batch Transaction Screening Report",
        author="FinGuard Compliance Platform",
    )

    styles = _make_styles()
    story: list = []

    _build_summary_section(story, summary, styles)
    _build_results_section(story, results, styles)

    doc.build(story, canvasmaker=_NumberedCanvas)
    pdf_bytes = buf.getvalue()
    buf.close()

    if output_path:
        with open(output_path, "wb") as f:
            f.write(pdf_bytes)

    return pdf_bytes
