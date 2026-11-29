"""Formal A4 life-certificate layout (ReportLab).

Kept free of database imports so the layout can be rendered and reviewed on its own:
`render(data) -> bytes`, where `data` is a plain dict built by services.certificates.render_pdf.
Security-print styling: guilloche border, micro-text, rosette watermark, signature panel.
Deliberately carries no national emblem and states that it is a demonstration document.
"""
from __future__ import annotations

import io
import math

from reportlab.graphics import renderPDF
from reportlab.graphics.barcode.qr import QrCodeWidget
from reportlab.graphics.shapes import Drawing
from reportlab.lib import colors
from reportlab.lib.enums import TA_JUSTIFY
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph

NAVY = colors.HexColor("#0F2F57")
NAVY2 = colors.HexColor("#1B4F8C")
INK = colors.HexColor("#14181F")
MUTED = colors.HexColor("#5B6474")
LINE = colors.HexColor("#C9D3E0")
PAPER = colors.HexColor("#FFFDF6")
GREEN = colors.HexColor("#138808")
SAFFRON = colors.HexColor("#FF9933")
GUILL = colors.HexColor("#9DB5D3")
GUILL2 = colors.HexColor("#B9D6C2")

W, H = A4


def _microtext_line(c, x0, y0, length, text, angle=0, size=3.1, color=NAVY2):
    c.saveState()
    c.translate(x0, y0)
    c.rotate(angle)
    c.setFont("Helvetica", size)
    c.setFillColor(color)
    unit = c.stringWidth(text, "Helvetica", size)
    n = int(length // unit) + 1
    c.drawString(0, 0, (text * n)[: int(len(text) * length / unit)])
    c.restoreState()


def _wave_band(c, x0, y0, length, horizontal=True, amp=1.6, period=7.0, lines=4, color=GUILL):
    c.saveState()
    c.setStrokeColor(color)
    c.setLineWidth(0.35)
    for k in range(lines):
        ph = k * math.pi / lines
        p = c.beginPath()
        steps = int(length / 0.8)
        for i in range(steps + 1):
            t = i * 0.8
            off = amp * math.sin(2 * math.pi * t / period + ph)
            x, y = (x0 + t, y0 + off) if horizontal else (x0 + off, y0 + t)
            (p.moveTo if i == 0 else p.lineTo)(x, y)
        c.drawPath(p, stroke=1, fill=0)
    c.restoreState()


def _rosette(c, cx, cy, R, r, d, color, width=0.3, turns=None):
    """Hypotrochoid — the classic banknote rosette."""
    c.saveState()
    c.setStrokeColor(color)
    c.setLineWidth(width)
    p = c.beginPath()
    g = math.gcd(int(R), int(r))
    total = 2 * math.pi * (r // g if turns is None else turns)
    steps = 2400
    for i in range(steps + 1):
        t = total * i / steps
        x = (R - r) * math.cos(t) + d * math.cos((R - r) / r * t)
        y = (R - r) * math.sin(t) - d * math.sin((R - r) / r * t)
        (p.moveTo if i == 0 else p.lineTo)(cx + x, cy + y)
    c.drawPath(p, stroke=1, fill=0)
    c.restoreState()


def _seal(c, cx, cy, r):
    c.saveState()
    c.setFillColor(colors.white)
    c.setStrokeColor(NAVY)
    c.setLineWidth(1.4)
    c.circle(cx, cy, r, stroke=1, fill=1)
    c.setLineWidth(0.5)
    c.circle(cx, cy, r - 1.6 * mm, stroke=1, fill=0)
    c.circle(cx, cy, r * 0.58, stroke=1, fill=0)
    # ring text
    text = "PENSION ZINDA HAI  •  VOICE LIFE CERTIFICATE  •  "
    c.setFont("Helvetica-Bold", 5.2)
    c.setFillColor(NAVY)
    rr = r - 3.9 * mm
    n = len(text)
    for i, ch in enumerate(text):
        a = 90 - i * 360 / n
        c.saveState()
        c.translate(cx + rr * math.cos(math.radians(a)), cy + rr * math.sin(math.radians(a)))
        c.rotate(a - 90)
        c.drawCentredString(0, 0, ch)
        c.restoreState()
    # centre: voice bars
    c.setFillColor(NAVY)
    c.circle(cx, cy, r * 0.5, stroke=0, fill=1)
    c.setFillColor(colors.white)
    for i, h in enumerate([0.32, 0.6, 0.85, 0.6, 0.32]):
        bw = r * 0.075
        x = cx + (i - 2) * r * 0.16 - bw / 2
        hh = h * r * 0.7
        c.roundRect(x, cy - hh / 2, bw, hh, bw / 2, stroke=0, fill=1)
    c.restoreState()


def _qr(c, value, x, y, size):
    qr = QrCodeWidget(value)
    qr.barFillColor = NAVY
    b = qr.getBounds()
    d = Drawing(size, size, transform=[size / (b[2] - b[0]), 0, 0, size / (b[3] - b[1]), 0, 0])
    d.add(qr)
    renderPDF.draw(d, c, x, y)


def _check(c, x, y, s, color):
    c.saveState()
    c.setStrokeColor(color)
    c.setLineWidth(s * 0.18)
    c.setLineCap(1)
    c.setLineJoin(1)
    p = c.beginPath()
    p.moveTo(x, y + s * 0.5)
    p.lineTo(x + s * 0.38, y + s * 0.12)
    p.lineTo(x + s, y + s * 0.9)
    c.drawPath(p, stroke=1, fill=0)
    c.restoreState()


def render(d: dict) -> bytes:
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    c.setTitle(f"Life Certificate {d['number']}")
    c.setAuthor("Pension Zinda Hai")
    c.setSubject("Digital life certificate (voice-verified)")

    # Paper
    c.setFillColor(PAPER)
    c.rect(0, 0, W, H, stroke=0, fill=1)

    # Watermark rosettes
    _rosette(c, W / 2, H * 0.47, 60 * mm, 13 * mm, 34 * mm, colors.HexColor("#D9E3EF"), 0.4)
    _rosette(c, W / 2, H * 0.47, 40 * mm, 9 * mm, 22 * mm, colors.HexColor("#E6F0E8"), 0.3)

    # Border system
    m1, m2 = 8 * mm, 13.5 * mm
    c.setStrokeColor(NAVY)
    c.setLineWidth(1.6)
    c.rect(m1, m1, W - 2 * m1, H - 2 * m1)
    c.setLineWidth(0.5)
    c.rect(m2, m2, W - 2 * m2, H - 2 * m2)
    band = (m1 + m2) / 2
    _wave_band(c, m2, band + 0.6 * mm, W - 2 * m2, True)
    _wave_band(c, m2, H - band - 0.6 * mm, W - 2 * m2, True, color=GUILL2)
    _microtext_line(c, m2, band - 1.6 * mm, W - 2 * m2, "PENSION ZINDA HAI • LIFE CERTIFICATE • ")
    _microtext_line(c, m2, H - band - 2.4 * mm, W - 2 * m2, "VOICE VERIFIED • DIGITALLY SIGNED • ")
    _microtext_line(c, band + 0.9 * mm, m2, H - 2 * m2, "JEEVAN PRAMAAN PATRA • ", angle=90)
    _microtext_line(c, W - band - 0.9 * mm, H - m2, H - 2 * m2, "JEEVAN PRAMAAN PATRA • ", angle=-90)
    for (x, y) in [(m1, m1), (W - m1, m1), (m1, H - m1), (W - m1, H - m1)]:
        c.setFillColor(NAVY)
        c.circle(x, y, 1.6 * mm, stroke=0, fill=1)

    # Tricolour rule
    top = H - m2 - 3 * mm
    x0, x1 = m2 + 4 * mm, W - m2 - 4 * mm
    seg = (x1 - x0) / 3
    for i, col in enumerate([SAFFRON, colors.white, GREEN]):
        c.setFillColor(col)
        c.rect(x0 + i * seg, top, seg, 1.6 * mm, stroke=0, fill=1)
    c.setStrokeColor(LINE)
    c.setLineWidth(0.3)
    c.rect(x0, top, x1 - x0, 1.6 * mm, stroke=1, fill=0)

    # Header
    hy = top - 17 * mm
    _seal(c, x0 + 12 * mm, hy, 12 * mm)
    tx = x0 + 28 * mm
    c.setFillColor(NAVY)
    c.setFont("Helvetica-Bold", 15)
    c.drawString(tx, hy + 4.2 * mm, "PENSION ZINDA HAI")
    c.setFont("Helvetica", 9)
    c.setFillColor(INK)
    c.drawString(tx, hy - 0.6 * mm, "Voice Life Certificate Service for Pensioners")
    c.setFillColor(MUTED)
    c.setFont("Helvetica", 7.6)
    c.drawString(tx, hy - 4.8 * mm, d["authority"])

    # Certificate number box
    bw, bh = 54 * mm, 19 * mm
    bx, by = x1 - bw, hy - bh / 2
    c.setFillColor(colors.white)
    c.setStrokeColor(NAVY)
    c.setLineWidth(0.8)
    c.roundRect(bx, by, bw, bh, 2 * mm, stroke=1, fill=1)
    c.setFillColor(NAVY)
    c.roundRect(bx, by + bh - 5.2 * mm, bw, 5.2 * mm, 2 * mm, stroke=0, fill=1)
    c.rect(bx, by + bh - 5.2 * mm, bw, 2.6 * mm, stroke=0, fill=1)
    c.setFillColor(colors.white)
    c.setFont("Helvetica-Bold", 6.6)
    c.drawCentredString(bx + bw / 2, by + bh - 3.7 * mm, "CERTIFICATE NO. / PRAMAAN ID")
    c.setFillColor(INK)
    c.setFont("Courier-Bold", 10.5)
    c.drawCentredString(bx + bw / 2, by + 7.2 * mm, d["number"])
    c.setFont("Helvetica", 7)
    c.setFillColor(MUTED)
    c.drawCentredString(bx + bw / 2, by + 2.6 * mm, f"Issued {d['issued_date']}")

    # Title
    ty = hy - 25 * mm
    c.setFillColor(NAVY)
    c.setFont("Times-Bold", 30)
    c.drawCentredString(W / 2, ty, "LIFE CERTIFICATE")
    c.setFont("Helvetica-Bold", 8.4)
    c.setFillColor(NAVY2)
    c.drawCentredString(W / 2, ty - 6.5 * mm, "J E E V A N   P R A M A A N   P A T R A   •   D I G I T A L   L I F E   C E R T I F I C A T E")
    c.setStrokeColor(NAVY)
    c.setLineWidth(0.6)
    ry = ty - 10.5 * mm
    c.line(W / 2 - 55 * mm, ry, W / 2 - 4 * mm, ry)
    c.line(W / 2 + 4 * mm, ry, W / 2 + 55 * mm, ry)
    p = c.beginPath()
    p.moveTo(W / 2, ry + 2 * mm); p.lineTo(W / 2 + 2 * mm, ry); p.lineTo(W / 2, ry - 2 * mm); p.lineTo(W / 2 - 2 * mm, ry); p.close()
    c.setFillColor(SAFFRON)
    c.drawPath(p, stroke=0, fill=1)

    # Certification paragraph
    style = ParagraphStyle("b", fontName="Times-Roman", fontSize=11.8, leading=17.5, alignment=TA_JUSTIFY, textColor=INK)
    body = (
        f"This is to certify that <b>{d['salutation']} {d['name'].upper()}</b>, holder of Pension Payment Order "
        f"(PPO) No. <b>{d['ppo']}</b>, drawing <b>{d['pension_type'].lower()}</b> through <b>{d['bank']}</b>, "
        f"was verified to be <b>alive</b> on <b>{d['verified_on']}</b> by voice-biometric authentication with a live "
        f"random-digit challenge, for the life-certificate cycle <b>{d['cycle']}</b>. This certificate is valid until "
        f"<b>{d['valid_until']}</b> and has been shared digitally with the Pension Disbursing Agency."
    )
    para = Paragraph(body, style)
    pw = x1 - x0 - 8 * mm
    _, ph = para.wrap(pw, 60 * mm)
    py = ry - 7 * mm - ph
    para.drawOn(c, x0 + 4 * mm, py)

    # Particulars table
    def table(title, rows, top_y):
        tw = x1 - x0
        c.setFillColor(NAVY)
        c.rect(x0, top_y - 6 * mm, tw, 6 * mm, stroke=0, fill=1)
        c.setFillColor(colors.white)
        c.setFont("Helvetica-Bold", 7.8)
        c.drawString(x0 + 3 * mm, top_y - 4.1 * mm, title)
        rh = 8.4 * mm
        y = top_y - 6 * mm
        half = tw / 2
        for i, pair in enumerate(rows):
            y -= rh
            c.setFillColor(colors.white if i % 2 == 0 else colors.HexColor("#F4F7FB"))
            c.rect(x0, y, tw, rh, stroke=0, fill=1)
            for j, (k, v) in enumerate(pair):
                cx = x0 + j * half
                c.setFillColor(MUTED)
                c.setFont("Helvetica", 6.6)
                c.drawString(cx + 3 * mm, y + rh - 3.1 * mm, k.upper())
                c.setFillColor(INK)
                c.setFont("Helvetica-Bold", 9.3)
                c.drawString(cx + 3 * mm, y + 1.9 * mm, str(v)[:48])
        c.setStrokeColor(LINE)
        c.setLineWidth(0.5)
        c.rect(x0, y, tw, top_y - y, stroke=1, fill=0)
        c.line(x0 + half, y, x0 + half, top_y - 6 * mm)
        for i in range(1, len(rows)):
            c.line(x0, top_y - 6 * mm - i * rh, x1, top_y - 6 * mm - i * rh)
        return y

    y = table(
        "PARTICULARS OF THE PENSIONER",
        [
            (("Name of pensioner", d["name"]), ("Date of birth (age)", d["dob"])),
            (("Gender", d["gender"]), ("Type of pension", d["pension_type"])),
            (("PPO number", d["ppo"]), ("Sanctioning authority", d["sanctioning"])),
            (("Pension disbursing agency", d["bank"]), ("Pension account no.", d["account"])),
            (("Registered mobile", d["mobile"]), ("Aadhaar (last 4)", d["aadhaar"])),
        ],
        py - 8 * mm,
    )
    y = table(
        "VERIFICATION DETAILS",
        [
            (("Method of verification", d["method"]), ("Verified on", d["verified_on"])),
            (("Life-certificate cycle", d["cycle"]), ("Valid until", d["valid_until"])),
            (("Reviewed by", d["reviewed_by"]), ("Verification reference", d["session_ref"])),
            (("Shared with disbursing agency", d["shared"]), ("Current status", d["status"])),
        ],
        y - 7 * mm,
    )

    # Bottom: QR + verify text + digital signature panel
    qs = 31 * mm
    qy = y - 10 * mm - qs
    c.setFillColor(colors.white)
    c.setStrokeColor(LINE)
    c.roundRect(x0, qy - 2 * mm, qs + 4 * mm, qs + 4 * mm, 1.5 * mm, stroke=1, fill=1)
    _qr(c, d["verify_url"], x0 + 2 * mm, qy, qs)
    mx = x0 + qs + 9 * mm
    c.setFillColor(NAVY)
    c.setFont("Helvetica-Bold", 9.5)
    c.drawString(mx, qy + qs - 3 * mm, "Verify this certificate")
    c.setFillColor(INK)
    c.setFont("Helvetica", 7.8)
    for i, ln in enumerate([
        "Scan the QR code or open the link below. Banks and",
        "auditors can also check the signature offline with",
        "the published public key.",
    ]):
        c.drawString(mx, qy + qs - 8 * mm - i * 3.8 * mm, ln)
    c.setFont("Courier", 6)
    c.setFillColor(MUTED)
    url = d["verify_url"]
    for i, part in enumerate([url[j:j + 46] for j in range(0, min(len(url), 46 * 4), 46)]):
        c.drawString(mx, qy + 9 * mm - i * 3 * mm, part)

    sw, sh = 60 * mm, qs + 2 * mm
    sx, sy = x1 - sw, qy - 1 * mm
    c.setFillColor(colors.HexColor("#F2FAF4"))
    c.setStrokeColor(GREEN)
    c.setLineWidth(0.8)
    c.setDash(2, 1.5)
    c.roundRect(sx, sy, sw, sh, 2 * mm, stroke=1, fill=1)
    c.setDash()
    _check(c, sx + sw - 19 * mm, sy + sh / 2 - 7 * mm, 14 * mm, colors.HexColor("#7BC98F"))
    c.setFillColor(GREEN)
    c.setFont("Helvetica-Bold", 9.5)
    c.drawString(sx + 3.5 * mm, sy + sh - 6 * mm, "Signature valid")
    c.setFillColor(INK)
    c.setFont("Helvetica", 7)
    lines = [
        "Digitally signed by",
        "PZH Signing Authority (Pilot)",
        f"Date: {d['signed_at']}",
        "Algorithm: Ed25519",
        f"Key ID: {d['kid']}",
    ]
    for i, ln in enumerate(lines):
        c.setFont("Helvetica-Bold" if i == 1 else "Helvetica", 7.2)
        c.drawString(sx + 3.5 * mm, sy + sh - 11.5 * mm - i * 3.9 * mm, ln)

    # Notes + footer
    ny = qy - 9 * mm
    c.setFillColor(MUTED)
    c.setFont("Helvetica", 6.9)
    for i, ln in enumerate([
        "1. This certificate was generated electronically after successful voice-biometric and liveness verification; no physical signature is required.",
        "2. Validity is subject to the rules of the Pension Sanctioning Authority. Re-employment or remarriage must be reported to the disbursing agency.",
        "3. Any alteration invalidates the digital signature. Always confirm authenticity by scanning the QR code.",
    ]):
        c.drawString(x0, ny - i * 3.6 * mm, ln)

    c.setFillColor(NAVY)
    c.rect(m2, m2, W - 2 * m2, 7.5 * mm, stroke=0, fill=1)
    c.setFillColor(colors.white)
    c.setFont("Helvetica-Bold", 7)
    c.drawString(m2 + 4 * mm, m2 + 2.8 * mm, "DEMONSTRATION DOCUMENT • Pension Zinda Hai prototype • Not issued by any Government authority")
    c.setFont("Helvetica", 7)
    c.drawRightString(W - m2 - 4 * mm, m2 + 2.8 * mm, f"Page 1 of 1 • {d['number']}")

    c.showPage()
    c.save()
    return buf.getvalue()
