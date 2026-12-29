import type { ArtistsLedgerData } from '../types/finance';
import { formatETB } from './money';
import { STUDIO_TIMEZONE } from './timezone';

function esc(value: string | number | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function miniEqSvg(color: string, heights: number[]): string {
  const bars = heights
    .map((h, i) => {
      const y = 18 - h;
      return `<rect x="${i * 5}" y="${y}" width="3.2" height="${h}" rx="1.6" fill="${color}" />`;
    })
    .join('');
  return `<svg width="${heights.length * 5}" height="18" viewBox="0 0 ${heights.length * 5} 18" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${bars}</svg>`;
}

export interface PdfExportOptions {
  data: ArtistsLedgerData;
  title: string;
  subtitle?: string;
  filterSummary: string;
  dualDateLabel?: string;
  formatDate: (dateStr: string) => string;
  formatTime: (timeStr: string) => string;
  labels: {
    totalIncome: string;
    totalRemaining: string;
    totalAgreed: string;
    fullyPaid: string;
    partiallyPaid: string;
    unpaid: string;
    artistName: string;
    phone: string;
    genre?: string;
    scheduleDate: string;
    agreed: string;
    received: string;
    remaining: string;
    status: string;
    generatedAt: string;
    transactionsTitle?: string;
    txDate?: string;
    txAmount?: string;
    txMethod?: string;
    txRef?: string;
    txUpdatedBalance?: string;
  };
}

export function exportPaymentsLedgerPdf(opts: PdfExportOptions): boolean {
  const { data, title, subtitle, filterSummary, dualDateLabel, formatDate, formatTime, labels } = opts;
  const win = window.open('', '_blank', 'width=980,height=820');
  if (!win) {
    return false;
  }

  const origin = window.location.origin;
  const logoUrl = `${origin}/assets/adi-music-studio-logo.png`;
  const generatedStr = new Intl.DateTimeFormat('en-US', {
    timeZone: STUDIO_TIMEZONE,
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());

  const s = data.summary;

  const artistRowsHtml = data.artists
    .map((a) => {
      const schedText = a.scheduledRecordingDate
        ? `<div>${esc(formatDate(a.scheduledRecordingDate))}</div>${
            a.scheduledStartTime
              ? `<div class="sub mono">${esc(formatTime(a.scheduledStartTime))}${a.appointmentUrgency === 'Urgent' ? ' • <span class="urg-tag">URGENT</span>' : ''}</div>`
              : ''
          }`
        : '<span class="sub">Schedule Pending</span>';

      const statusCls =
        a.paymentStatus === 'Paid'
          ? 'st-paid'
          : a.paymentStatus === 'Partially Paid'
          ? 'st-partial'
          : a.paymentStatus === 'Overpaid'
          ? 'st-over'
          : 'st-unpaid';

      return `
        <tr>
          <td>
            <div class="artist-name">${esc(a.fullName)}</div>
            <div class="sub mono">${esc(a.artistId)}</div>
          </td>
          <td class="mono nowrap">${esc(a.phoneNumber)}</td>
          <td>${esc(a.preferredGenre || '—')}</td>
          <td class="nowrap">${schedText}</td>
          <td class="num">${esc(formatETB(a.totalAgreedPayment))}</td>
          <td class="num green">${esc(formatETB(a.totalReceived))}</td>
          <td class="num ${a.remainingBalance > 0 ? 'red' : 'sub'}">${esc(formatETB(a.remainingBalance))}</td>
          <td><span class="badge ${statusCls}">${esc(a.paymentStatus)}</span></td>
        </tr>`;
    })
    .join('');

  // Flatten filtered artists' valid payment transactions (respects applied date range!)
  const txList = data.artists
    .flatMap((a) =>
      (a.filteredPayments || a.payments || []).map((p) => ({
        artistName: a.fullName,
        paymentDate: p.paymentDate,
        amount: p.amount,
        paymentMethod: p.paymentMethod,
        referenceNumber: p.referenceNumber || p.receiptNumber || '—',
        remainingAfter: a.remainingBalance,
      }))
    )
    .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate))
    .slice(0, 60);

  const txRowsHtml = txList
    .map(
      (tx) => `
      <tr>
        <td><strong>${esc(tx.artistName)}</strong></td>
        <td class="nowrap">${esc(formatDate(tx.paymentDate))}</td>
        <td class="num green">${esc(formatETB(tx.amount))}</td>
        <td>${esc(tx.paymentMethod)}</td>
        <td class="mono">${esc(tx.referenceNumber)}</td>
        <td class="num ${tx.remainingAfter > 0 ? 'red' : 'sub'}">${esc(formatETB(tx.remainingAfter))}</td>
      </tr>`
    )
    .join('');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>AdiBrass Music Studio — ${esc(title)}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 10mm 11mm 14mm 11mm;
      @bottom-left {
        content: "AdiBrass Music Studio • ${esc(filterSummary).slice(0, 65)}";
        font-size: 7.5px;
        color: #64748b;
      }
      @bottom-right {
        content: "Page " counter(page) " of " counter(pages);
        font-size: 7.5px;
        font-weight: 700;
        color: #0f172a;
      }
    }
    * { box-sizing: border-box; }
    body {
      font-family: 'Plus Jakarta Sans', 'Noto Sans Ethiopic', 'Segoe UI', Arial, sans-serif;
      color: #0f172a;
      margin: 0;
      padding: 0;
      background: #ffffff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    /* Elegant Dark Navy / Charcoal Studio Header Banner */
    .hero {
      background: linear-gradient(135deg, #0b0e18 0%, #161b2e 65%, #2a0d1d 100%);
      color: #ffffff;
      border-radius: 12px;
      padding: 16px 18px;
      margin-bottom: 14px;
      position: relative;
      overflow: hidden;
      border-bottom: 3px solid #e11d48;
    }
    .hero-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 14px;
      position: relative;
      z-index: 2;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .brand img {
      height: 48px;
      width: auto;
      max-width: 145px;
      object-fit: contain;
    }
    .brand-copy h1 {
      margin: 0;
      font-size: 16px;
      font-weight: 800;
      letter-spacing: -0.01em;
      color: #ffffff;
    }
    .brand-copy .report-title {
      margin: 2px 0 0;
      font-size: 12px;
      font-weight: 700;
      color: #00ff66;
    }
    .brand-copy .report-sub {
      margin: 2px 0 0;
      font-size: 9px;
      color: #cbd5e1;
    }
    .hero-meta {
      text-align: right;
      font-size: 8.5px;
      color: #e2e8f0;
      line-height: 1.55;
      white-space: nowrap;
    }
    .hero-pill {
      display: inline-block;
      margin-top: 3px;
      padding: 2px 8px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.12);
      border: 1px solid rgba(255, 255, 255, 0.22);
      font-size: 8px;
      color: #f8fafc;
    }
    .hero-wave {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      height: 22px;
      opacity: 0.24;
      z-index: 1;
    }

    /* Section Headings */
    .section-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin: 12px 0 7px;
      padding-bottom: 4px;
      border-bottom: 1.5px solid #e2e8f0;
    }
    .section-head h2 {
      margin: 0;
      font-size: 11px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #0f172a;
    }
    .section-head span {
      font-size: 8.5px;
      color: #64748b;
    }

    /* 6 Premium Rounded Summary Cards */
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
      margin-bottom: 12px;
    }
    .kpi {
      border-radius: 10px;
      padding: 9px 11px;
      border: 1px solid #cbd5e1;
      background: #f8fafc;
      border-left: 4px solid #334155;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 6px;
      break-inside: avoid;
    }
    .kpi-green { background: #effef4; border-color: #86efac; border-left-color: #00a646; }
    .kpi-red { background: #fff1f3; border-color: #fda4af; border-left-color: #d90429; }
    .kpi-orange { background: #fff7ed; border-color: #fdba74; border-left-color: #ea580c; }
    .kpi-teal { background: #f0fdfa; border-color: #5eead4; border-left-color: #0d9488; }
    .kpi-purple { background: #faf5ff; border-color: #d8b4fe; border-left-color: #7c3aed; }
    .kpi .lbl {
      font-size: 8px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #475569;
      margin-bottom: 3px;
    }
    .kpi .val {
      font-size: 13.5px;
      font-weight: 800;
      color: #0f172a;
      font-variant-numeric: tabular-nums;
      line-height: 1.1;
    }
    .kpi-green .val { color: #006b2d; }
    .kpi-red .val { color: #b00020; }
    .kpi-orange .val { color: #c2410c; }

    /* Clean Multi-Page Financial Tables */
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 8.5px;
      table-layout: auto;
      margin-bottom: 10px;
    }
    thead { display: table-header-group; }
    tr { page-break-inside: avoid; break-inside: avoid; }
    th {
      background: #0f172a;
      color: #ffffff;
      text-align: left;
      padding: 6px 6px;
      font-weight: 700;
      font-size: 7.5px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    th.num, td.num {
      text-align: right;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    td {
      padding: 6px 6px;
      border-bottom: 1px solid #e2e8f0;
      vertical-align: top;
      color: #1e293b;
    }
    tbody tr:nth-child(even) { background: #f8fafc; }
    .artist-name { font-weight: 700; color: #0f172a; font-size: 9px; }
    .sub { color: #64748b; font-size: 7.5px; margin-top: 1px; }
    .mono { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 7.8px; }
    .nowrap { white-space: nowrap; }
    .green { color: #007a30; font-weight: 700; }
    .red { color: #c8102e; font-weight: 700; }
    .urg-tag { color: #d90429; font-weight: 800; }
    .badge {
      display: inline-block;
      padding: 2px 6px;
      border-radius: 999px;
      font-size: 7.5px;
      font-weight: 800;
      white-space: nowrap;
    }
    .st-paid { background: #dcfce7; color: #14532d; border: 1px solid #16a34a; }
    .st-partial { background: #ffedd5; color: #9a3412; border: 1px solid #ea580c; }
    .st-unpaid { background: #ffe4e6; color: #9f1239; border: 1px solid #e11d48; }
    .st-over { background: #f3e8ff; color: #5b21b6; border: 1px solid #9333ea; }

    .report-footer {
      margin-top: 12px;
      padding-top: 8px;
      border-top: 1px solid #cbd5e1;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 7.8px;
      color: #64748b;
    }
    .tx-block { page-break-inside: auto; margin-top: 10px; }
  </style>
</head>
<body>
  <header class="hero">
    <div class="hero-top">
      <div class="brand">
        <img id="studio-logo" src="${esc(logoUrl)}" alt="AdiBrass Music Studio" />
        <div class="brand-copy">
          <h1>AdiBrass Music Studio</h1>
          <div class="report-title">${esc(title)}</div>
          <div class="report-sub">${esc(subtitle || 'Official Financial & Artist Settlement Summary')}</div>
        </div>
      </div>
      <div class="hero-meta">
        <div><strong>${esc(labels.generatedAt)}:</strong> ${esc(generatedStr)}</div>
        ${dualDateLabel ? `<div>${esc(dualDateLabel)}</div>` : ''}
        <div class="hero-pill">${esc(filterSummary)}</div>
      </div>
    </div>
    <svg class="hero-wave" viewBox="0 0 800 30" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M0 18 Q 50 2, 100 18 T 200 18 T 300 18 T 400 18 T 500 18 T 600 18 T 700 18 T 800 18 V30 H0 Z" fill="#00FF66" />
      <path d="M0 22 Q 50 8, 100 22 T 200 22 T 300 22 T 400 22 T 500 22 T 600 22 T 700 22 T 800 22" fill="none" stroke="#FF1744" stroke-width="1.5" />
    </svg>
  </header>

  <div class="section-head">
    <h2>Financial Summary</h2>
    <span>ETB • Verified Database Totals</span>
  </div>
  <section class="kpi-grid">
    <div class="kpi kpi-green">
      <div>
        <div class="lbl">${esc(labels.totalIncome)}</div>
        <div class="val">${esc(formatETB(s.totalIncomeReceived))}</div>
      </div>
      ${miniEqSvg('#00a646', [8, 15, 11, 17])}
    </div>
    <div class="kpi kpi-red">
      <div>
        <div class="lbl">${esc(labels.totalRemaining)}</div>
        <div class="val">${esc(formatETB(s.totalRemainingBalance))}</div>
      </div>
      ${miniEqSvg('#d90429', [10, 17, 13, 9])}
    </div>
    <div class="kpi kpi-orange">
      <div>
        <div class="lbl">${esc(labels.totalAgreed)}</div>
        <div class="val">${esc(formatETB(s.totalAgreedPayments))}</div>
      </div>
      ${miniEqSvg('#ea580c', [7, 12, 16, 10])}
    </div>
    <div class="kpi kpi-teal">
      <div>
        <div class="lbl">${esc(labels.fullyPaid)}</div>
        <div class="val">${s.fullyPaidArtists}</div>
      </div>
      ${miniEqSvg('#0d9488', [6, 14, 10, 12])}
    </div>
    <div class="kpi kpi-purple">
      <div>
        <div class="lbl">${esc(labels.partiallyPaid)}</div>
        <div class="val">${s.partiallyPaidArtists}</div>
      </div>
      ${miniEqSvg('#7c3aed', [12, 8, 15, 9])}
    </div>
    <div class="kpi kpi-red">
      <div>
        <div class="lbl">${esc(labels.unpaid)}</div>
        <div class="val">${s.unpaidArtists}</div>
      </div>
      ${miniEqSvg('#e11d48', [14, 9, 16, 11])}
    </div>
  </section>

  <div class="section-head">
    <h2>Artist Payment Status</h2>
    <span>${data.artists.length} record(s)</span>
  </div>
  <table>
    <thead>
      <tr>
        <th>${esc(labels.artistName)}</th>
        <th>${esc(labels.phone)}</th>
        <th>${esc(labels.genre || 'Genre')}</th>
        <th>${esc(labels.scheduleDate)}</th>
        <th class="num">${esc(labels.agreed)}</th>
        <th class="num">${esc(labels.received)}</th>
        <th class="num">${esc(labels.remaining)}</th>
        <th>${esc(labels.status)}</th>
      </tr>
    </thead>
    <tbody>
      ${artistRowsHtml || `<tr><td colspan="8" style="text-align:center;padding:18px;color:#64748b;">No matching artist records.</td></tr>`}
    </tbody>
  </table>

  ${
    txList.length > 0
      ? `<div class="tx-block">
          <div class="section-head">
            <h2>${esc(labels.transactionsTitle || 'Payment Transaction History')}</h2>
            <span>${txList.length} transaction(s)</span>
          </div>
          <table>
            <thead>
              <tr>
                <th>${esc(labels.artistName)}</th>
                <th>${esc(labels.txDate || 'Date')}</th>
                <th class="num">${esc(labels.txAmount || 'Amount')}</th>
                <th>${esc(labels.txMethod || 'Method')}</th>
                <th>${esc(labels.txRef || 'Reference')}</th>
                <th class="num">${esc(labels.txUpdatedBalance || 'Updated Balance')}</th>
              </tr>
            </thead>
            <tbody>${txRowsHtml}</tbody>
          </table>
        </div>`
      : ''
  }

  <footer class="report-footer">
    <div><strong>AdiBrass Music Studio</strong> • ${esc(filterSummary)}</div>
    <div style="display:flex;align-items:center;gap:8px;">
      ${miniEqSvg('#e11d48', [5, 11, 8, 13, 6, 10])}
      <span>${esc(generatedStr)}</span>
    </div>
  </footer>

  <script>
    (function() {
      var printed = false;
      function triggerPrint() {
        if (printed) return;
        printed = true;
        window.focus();
        window.print();
      }
      var img = document.getElementById('studio-logo');
      if (img && !img.complete) {
        img.addEventListener('load', function() { setTimeout(triggerPrint, 120); });
        img.addEventListener('error', function() { setTimeout(triggerPrint, 120); });
        setTimeout(triggerPrint, 1600);
      } else {
        setTimeout(triggerPrint, 220);
      }
    })();
  </script>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
  return true;
}
