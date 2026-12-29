import{j as e}from"./vendor-motion-Bb8gz8ye.js";import{r,b as qt,L as ft}from"./vendor-react-CMAviUTP.js";import{G as Ot}from"./GlassCard-BtBO8yCx.js";import{S as Ht}from"./StatusBadge-D4b3PQTL.js";import{D as Yt}from"./DualDatePicker-B7gfzsG9.js";import{D as Gt}from"./DualCalendarToggle-BhbXYL6z.js";import{a as je,k as D,g as Pt,p as Ie,f as Me,i as be,E as bt,t as W,h as de,j as g,S as Wt,o as Kt,c as ge,I as Zt,T as Qt,J as Jt}from"./index-WpsRcDwg.js";import{b as ce,Y as Xt,_ as Vt,av as es,C as Ee,w as St,aw as Tt,X as K,W as jt,ax as ts,I as yt,c as Ce,r as ss,Z as as,j as ns,a as is,k as vt,ay as Ae,y as Nt,a3 as Fe,F as wt,az as rs}from"./vendor-icons-Kko1LL91.js";import{f as fe}from"./financeService-95byzTUA.js";import{P as kt}from"./finance-DeZ0WxTN.js";const Be=({label:t,value:d,calendarMode:x,onChange:f,onValidationError:l,testId:m})=>{const{language:v,formatDate:N}=je(),n=/^\d{4}-\d{2}-\d{2}$/.test(d)?d:Pt(),y=Ie(n),A=Me(y.year,y.month,y.day),[F,R]=r.useState(String(A.year)),[T,w]=r.useState(A.month),[B,h]=r.useState(String(A.day));r.useEffect(()=>{const i=Ie(n),u=Me(i.year,i.month,i.day);R(String(u.year)),w(u.month),h(String(u.day))},[n]);const z=(i,u,C)=>{const k=Number.parseInt(i,10),I=Number.parseInt(C,10);if(!Number.isInteger(k)||k<1900||k>2200){l==null||l("Invalid Ethiopian year (1900–2200).");return}if(!Number.isInteger(u)||u<1||u>13){l==null||l("Invalid Ethiopian month (1–13).");return}const M=be(k,u);if(!Number.isInteger(I)||I<1||I>M){l==null||l(`Invalid day for ${bt[v][u-1]} ${k} (1–${M}).`);return}l==null||l(null),f(W(de(k,u,I)))};return x==="gregorian"?e.jsxs("div",{className:"space-y-1 min-w-0",children:[e.jsx("label",{className:"block text-[11px] font-semibold uppercase tracking-wider text-zinc-300",children:t}),e.jsx("input",{type:"date",value:n,"data-testid":m,onChange:i=>{const u=i.target.value;if(!/^\d{4}-\d{2}-\d{2}$/.test(u)){l==null||l("Please enter a valid date.");return}l==null||l(null),f(u)},className:"studio-input cal-date-input text-xs sm:text-sm py-2 min-h-[42px] tabular-nums"})]}):e.jsxs("div",{className:"space-y-1 min-w-0",children:[e.jsxs("div",{className:"flex items-center justify-between gap-2",children:[e.jsx("label",{className:"text-[11px] font-semibold uppercase tracking-wider text-zinc-300",children:t}),e.jsx("span",{className:"text-[10px] text-zinc-400 truncate",children:N(n,"gregorian")})]}),e.jsxs("div",{className:"flex items-center gap-1.5",children:[e.jsx("input",{type:"number",inputMode:"numeric",min:1,max:be(Number.parseInt(F,10)||A.year,T),value:B,"aria-label":`${t} day`,onChange:i=>{h(i.target.value),z(F,T,i.target.value)},className:"studio-input text-xs sm:text-sm py-2 px-2 min-h-[42px] w-[58px] text-center tabular-nums",placeholder:"DD"}),e.jsx("select",{value:T,"aria-label":`${t} month`,onChange:i=>{const u=Number(i.target.value);w(u);const C=be(Number.parseInt(F,10)||A.year,u),k=String(Math.min(Number.parseInt(B,10)||1,C));h(k),z(F,u,k)},className:"studio-input text-xs sm:text-sm py-2 px-2 min-h-[42px] flex-1 min-w-[96px]",children:bt[v].map((i,u)=>e.jsx("option",{value:u+1,children:i},i))}),e.jsx("input",{type:"number",inputMode:"numeric",min:1900,max:2200,value:F,"aria-label":`${t} year`,onChange:i=>{R(i.target.value),z(i.target.value,T,B)},className:"studio-input text-xs sm:text-sm py-2 px-2 min-h-[42px] w-[72px] text-center tabular-nums",placeholder:"YYYY"}),e.jsxs("label",{title:"Open calendar popup",className:"relative h-[42px] w-[40px] shrink-0 rounded-xl border border-rose-500/40 bg-white/[0.05] hover:border-rose-400/70 flex items-center justify-center text-rose-300 cursor-pointer overflow-hidden",children:[e.jsx(ce,{className:"h-4 w-4 pointer-events-none"}),e.jsx("input",{type:"date",value:n,"data-testid":m,"aria-label":`${t} calendar popup`,onChange:i=>{/^\d{4}-\d{2}-\d{2}$/.test(i.target.value)&&(l==null||l(null),f(i.target.value))},className:"absolute inset-0 opacity-0 cursor-pointer w-full h-full"})]})]})]})},ls=({calendarMode:t,onCalendarModeChange:d,selectionMode:x,onSelectionModeChange:f,appliedPreset:l,appliedFrom:m,appliedTo:v,draftFrom:N,draftTo:n,draftType:y,onDraftChange:A,onDraftTypeChange:F,onApplyPreset:R,onApplyCustom:T,onResetToToday:w,loading:B=!1})=>{const{t:h,formatDate:z}=je(),[i,u]=r.useState(!1),[C,k]=r.useState(null),I=l==="today"?h("common.today"):l==="week"?h("dateFilter.thisWeek","This Week"):l==="month"?h("dateFilter.thisMonth","This Month"):h(l==="year"?"fin.thisYear":l==="all"?"fin.allTime":"fin.dateRange"),M=l==="all"?h("fin.allTime"):m&&v&&m===v?z(m,t):m&&v?`${z(m,t)} – ${z(v,t)}`:h("common.today"),V=()=>{if(x==="range"&&N&&n&&N>n){k("Start date cannot be after end date.");return}C||(k(null),T(),u(!1))};return e.jsxs("div",{"data-testid":"payments-top-date-filter",className:"glass-panel rounded-2xl border border-rose-500/45 shadow-[0_0_24px_rgba(225,29,72,0.16)] p-3.5 sm:p-4",children:[e.jsxs("button",{type:"button","data-testid":"mobile-date-filter-toggle","aria-expanded":i,onClick:()=>u(b=>!b),className:"lg:hidden w-full flex items-center justify-between gap-2 text-left",children:[e.jsxs("div",{className:"flex items-center gap-2.5 min-w-0",children:[e.jsx("div",{className:"h-8 w-8 rounded-lg dash-icon-green border flex items-center justify-center shrink-0",children:e.jsx(ce,{className:"h-4 w-4"})}),e.jsxs("div",{className:"min-w-0",children:[e.jsx("div",{className:"text-xs font-bold text-white truncate",children:h("filter.panelTitle")}),e.jsxs("div",{className:"text-[11px] cal-text-green truncate font-medium",children:[I," • ",h(t==="ethiopian"?"calendar.ethiopian":"calendar.gregorian")," • ",M]})]})]}),e.jsx("div",{className:"h-8 w-8 rounded-lg border border-white/15 bg-white/[0.06] text-zinc-200 flex items-center justify-center shrink-0",children:i?e.jsx(Xt,{className:"h-4 w-4"}):e.jsx(Vt,{className:"h-4 w-4"})})]}),e.jsxs("div",{className:D("space-y-3",i?"block pt-3 lg:pt-0":"hidden lg:block"),children:[e.jsxs("div",{className:"flex flex-wrap items-center justify-between gap-2.5",children:[e.jsxs("div",{className:"flex flex-wrap items-center gap-2",children:[e.jsx("div",{className:"inline-flex rounded-xl border border-rose-500/40 studio-surface-subtle p-0.5 gap-0.5",children:["single","range"].map(b=>e.jsx("button",{type:"button","data-testid":`date-mode-${b}`,onClick:()=>{k(null),f(b),b==="single"&&N&&A({from:N,to:N})},className:D("rounded-lg px-3 py-1.5 text-xs font-bold transition-all min-h-[32px]",x===b?"dash-badge-green border":"text-zinc-300 hover:text-white border border-transparent"),children:h(b==="single"?"fin.singleDate":"fin.dateRange")},b))}),e.jsxs("select",{value:y,onChange:b=>F(b.target.value),"aria-label":"Date filter scope",className:"studio-input text-xs py-1.5 min-h-[36px] w-auto",children:[e.jsx("option",{value:"payment",children:h("fin.filterByPaymentDate")}),e.jsx("option",{value:"schedule",children:h("fin.filterByScheduleDate")})]})]}),e.jsx(Gt,{value:t,onChange:d})]}),e.jsx("div",{className:"flex flex-wrap items-center gap-1.5",children:[{id:"today",label:h("common.today")},{id:"week",label:h("dateFilter.thisWeek","This Week")},{id:"month",label:h("dateFilter.thisMonth","This Month")},{id:"year",label:h("fin.thisYear")},{id:"all",label:h("fin.allTime")}].map(b=>e.jsx("button",{type:"button","data-testid":`payments-preset-${b.id}`,onClick:()=>{k(null),R(b.id),u(!1)},className:D("rounded-xl px-3 py-1.5 text-xs font-semibold border transition-all min-h-[32px]",l===b.id?"dash-badge-green":"studio-surface-subtle text-zinc-200 hover:border-rose-400/50"),children:b.label},b.id))}),e.jsxs("div",{className:"flex flex-col xl:flex-row xl:items-end justify-between gap-3 pt-1 border-t border-white/10",children:[x==="single"?e.jsx("div",{className:"w-full xl:max-w-md",children:e.jsx(Be,{label:h("fin.singleDate"),value:N,calendarMode:t,testId:"payments-single-date-input",onValidationError:k,onChange:b=>A({from:b,to:b})})}):e.jsxs("div",{className:"grid grid-cols-1 md:grid-cols-2 gap-3 flex-1 min-w-0",children:[e.jsx(Be,{label:h("fin.startDate"),value:N,calendarMode:t,testId:"payments-start-date-input",onValidationError:k,onChange:b=>{A({from:b,to:n}),n&&b>n&&k("Start date cannot be after end date.")}}),e.jsx(Be,{label:h("fin.endDate"),value:n,calendarMode:t,testId:"payments-end-date-input",onValidationError:k,onChange:b=>{A({from:N,to:b}),N&&N>b&&k("Start date cannot be after end date.")}})]}),e.jsxs("div",{className:"flex items-center gap-2 shrink-0",children:[e.jsxs("button",{type:"button","data-testid":"payments-reset-filter-btn",onClick:()=>{k(null),w(),u(!1)},className:"studio-btn-ghost text-xs px-3.5 py-2 min-h-[42px]",children:[e.jsx(es,{className:"h-3.5 w-3.5"}),e.jsx("span",{children:h("fin.resetFilter")})]}),e.jsxs("button",{type:"button","data-testid":"payments-apply-filter-btn",disabled:B||!!C,onClick:V,className:"rounded-xl bg-[#00FF66] text-[#04140b] font-extrabold text-xs px-4 py-2 min-h-[42px] hover:bg-[#33ff85] shadow-[0_0_18px_rgba(0,255,102,0.34)] inline-flex items-center gap-1.5 disabled:opacity-50",children:[e.jsx(Ee,{className:"h-3.5 w-3.5"}),e.jsx("span",{children:h("fin.applyFilter")})]})]})]}),C&&e.jsxs("div",{className:"rounded-xl border border-[#FF1744]/55 bg-[#3B000B]/65 px-3 py-2 text-xs text-rose-200 flex items-center gap-2",children:[e.jsx(St,{className:"h-4 w-4 shrink-0"}),e.jsx("span",{children:C})]}),e.jsxs("div",{className:"text-[11px] text-zinc-400",children:[e.jsxs("strong",{className:"cal-text-green",children:[h("fin.selectedRange"),":"]})," ",e.jsx("span",{className:"text-zinc-200 font-medium",children:M})]})]})]})},os=({payment:t,onClose:d})=>{const{t:x,formatDate:f,brandStrings:l}=je();if(r.useEffect(()=>{if(!t)return;const v=document.body.style.overflow;document.body.style.overflow="hidden";const N=n=>{n.key==="Escape"&&(n.preventDefault(),n.stopPropagation(),d())};return window.addEventListener("keydown",N,!0),()=>{document.body.style.overflow=v,window.removeEventListener("keydown",N,!0)}},[t,d]),!t)return null;const m=e.jsx("div",{"data-testid":"receipt-preview-overlay",role:"dialog","aria-modal":"true","aria-label":`${x("receipt.previewTitle")} ${t.receiptNumber}`,onClick:d,className:"fixed inset-0 z-[10050] flex items-center justify-center p-3 sm:p-5 bg-black/78 backdrop-blur-sm overflow-y-auto cursor-pointer print:bg-white print:p-0 print:static print:overflow-visible",children:e.jsxs("div",{"data-testid":"receipt-preview-card",onClick:v=>v.stopPropagation(),className:"relative w-full max-w-2xl max-h-[92dvh] flex flex-col bg-white text-zinc-900 rounded-2xl shadow-[0_28px_80px_rgba(0,0,0,0.65)] overflow-hidden cursor-default print:shadow-none print:rounded-none print:max-w-none print:max-h-none",children:[e.jsxs("div",{className:"print:hidden flex items-center justify-between px-4 sm:px-5 py-3 bg-[#0f1320] text-white border-b border-rose-500/40 shrink-0",children:[e.jsxs("span",{className:"font-display text-xs sm:text-sm font-bold truncate pr-2",children:[x("receipt.previewTitle")," — ",t.receiptNumber]}),e.jsxs("div",{className:"flex items-center gap-2 shrink-0",children:[e.jsxs("button",{type:"button","data-testid":"receipt-print-btn",onClick:()=>window.print(),className:"inline-flex items-center gap-1.5 rounded-lg bg-[#00FF66] px-3.5 py-2 text-xs font-extrabold text-[#04140b] hover:bg-[#33ff85] cursor-pointer",children:[e.jsx(Tt,{className:"h-3.5 w-3.5"}),e.jsx("span",{children:x("receipt.print")})]}),e.jsx("button",{type:"button","data-testid":"receipt-close-btn",onClick:d,className:"h-9 w-9 rounded-lg flex items-center justify-center bg-white/10 text-zinc-200 hover:text-white hover:bg-rose-500/30 cursor-pointer","aria-label":"Close",children:e.jsx(K,{className:"h-4 w-4"})})]})]}),e.jsxs("div",{className:"p-5 sm:p-8 space-y-5 overflow-y-auto printable-area",children:[e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b-2 border-zinc-900 pb-4",children:[e.jsxs("div",{className:"flex items-center gap-3",children:[e.jsx("img",{src:"/assets/adi-music-studio-logo.png",alt:"AdiBrass Music Studio",className:"h-12 w-auto object-contain rounded-lg bg-zinc-900 p-1.5 shrink-0 print:bg-zinc-900"}),e.jsxs("div",{children:[e.jsx("h2",{className:"font-display text-xl sm:text-2xl font-bold text-zinc-900 leading-tight",children:l.fullName}),e.jsx("p",{className:"text-xs text-zinc-600 mt-0.5",children:x("receipt.subtitle")})]})]}),e.jsxs("div",{className:"sm:text-right text-xs space-y-0.5 shrink-0",children:[e.jsx("div",{className:"font-mono font-bold text-sm text-rose-700",children:t.receiptNumber}),e.jsxs("div",{className:"text-zinc-600",children:[x("finance.paymentId"),": ",e.jsx("span",{className:"font-mono",children:t.paymentId})]}),e.jsxs("div",{className:"text-zinc-700 font-semibold",children:[x("finance.paymentDate"),": ",f(t.paymentDate)]})]})]}),e.jsxs("div",{className:"grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm bg-zinc-50 rounded-xl p-4 border border-zinc-200",children:[e.jsxs("div",{className:"space-y-0.5",children:[e.jsx("div",{className:"text-[10px] uppercase tracking-wider text-zinc-500 font-bold",children:x("common.artist")}),e.jsx("div",{className:"font-bold text-zinc-900",children:t.artistNameSnapshot}),e.jsx("div",{className:"text-xs font-mono text-zinc-600",children:t.artistId}),e.jsx("div",{className:"text-xs text-zinc-600",children:t.artistPhoneSnapshot})]}),e.jsxs("div",{className:"space-y-0.5",children:[e.jsx("div",{className:"text-[10px] uppercase tracking-wider text-zinc-500 font-bold",children:x("common.project")}),e.jsx("div",{className:"font-bold text-zinc-900",children:t.projectNameSnapshot}),e.jsxs("div",{className:"text-xs font-mono text-zinc-600",children:[t.projectId," • ",t.projectType]}),e.jsxs("div",{className:"text-xs text-zinc-600",children:[x("finance.method"),": ",e.jsx("strong",{children:t.paymentMethod}),t.referenceNumber&&` • Ref: ${t.referenceNumber}`]})]})]}),e.jsx("table",{className:"w-full text-sm border border-zinc-200 rounded-xl overflow-hidden",children:e.jsxs("tbody",{className:"divide-y divide-zinc-200",children:[e.jsxs("tr",{children:[e.jsx("td",{className:"px-4 py-2.5 text-zinc-600",children:x("finance.agreedPrice")}),e.jsx("td",{className:"px-4 py-2.5 text-right font-semibold tabular-nums",children:g(t.agreedProjectPrice)})]}),e.jsxs("tr",{children:[e.jsx("td",{className:"px-4 py-2.5 text-zinc-600",children:x("receipt.previousPaid")}),e.jsx("td",{className:"px-4 py-2.5 text-right font-medium tabular-nums",children:g(t.previousPaidAmount)})]}),e.jsxs("tr",{className:"bg-emerald-50",children:[e.jsx("td",{className:"px-4 py-3 font-bold text-emerald-900",children:x("receipt.currentPayment")}),e.jsx("td",{className:"px-4 py-3 text-right font-extrabold text-lg text-emerald-700 tabular-nums",children:g(t.amount)})]}),e.jsxs("tr",{children:[e.jsx("td",{className:"px-4 py-2.5 text-zinc-600",children:x("receipt.totalPaidAfter")}),e.jsx("td",{className:"px-4 py-2.5 text-right font-semibold tabular-nums",children:g(t.totalPaidAfter)})]}),e.jsxs("tr",{children:[e.jsx("td",{className:"px-4 py-2.5 font-bold text-zinc-800",children:x("finance.remainingBalance")}),e.jsx("td",{className:"px-4 py-2.5 text-right font-extrabold text-zinc-900 tabular-nums",children:g(t.remainingBalanceAfter)})]})]})}),t.notes&&e.jsxs("div",{className:"text-xs text-zinc-600 border-l-2 border-rose-600 pl-3",children:[e.jsxs("strong",{children:[x("common.notes"),":"]})," ",t.notes]}),e.jsxs("div",{className:"pt-8 grid grid-cols-2 gap-8 text-xs text-zinc-600",children:[e.jsx("div",{children:e.jsx("div",{className:"border-t border-zinc-400 pt-2",children:x("receipt.receivedBy")})}),e.jsx("div",{children:e.jsx("div",{className:"border-t border-zinc-400 pt-2",children:x("receipt.authorizedSignature")})})]}),e.jsxs("p",{className:"text-[10px] text-center text-zinc-400 pt-1",children:[x("receipt.footer")," • ",f(t.paymentDate,"ethiopian")," /"," ",f(t.paymentDate,"gregorian")]})]})]})});return typeof document<"u"?qt.createPortal(m,document.body):null};function o(t){return String(t??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function G(t,d){const x=d.map((f,l)=>{const m=18-f;return`<rect x="${l*5}" y="${m}" width="3.2" height="${f}" rx="1.6" fill="${t}" />`}).join("");return`<svg width="${d.length*5}" height="18" viewBox="0 0 ${d.length*5} 18" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${x}</svg>`}function ds(t){const{data:d,title:x,subtitle:f,filterSummary:l,dualDateLabel:m,formatDate:v,formatTime:N,labels:n}=t,y=window.open("","_blank","width=980,height=820");if(!y)return!1;const F=`${window.location.origin}/assets/adi-music-studio-logo.png`,R=new Intl.DateTimeFormat("en-US",{timeZone:Wt,year:"numeric",month:"short",day:"2-digit",hour:"2-digit",minute:"2-digit"}).format(new Date),T=d.summary,w=d.artists.map(i=>{const u=i.scheduledRecordingDate?`<div>${o(v(i.scheduledRecordingDate))}</div>${i.scheduledStartTime?`<div class="sub mono">${o(N(i.scheduledStartTime))}${i.appointmentUrgency==="Urgent"?' • <span class="urg-tag">URGENT</span>':""}</div>`:""}`:'<span class="sub">Schedule Pending</span>',C=i.paymentStatus==="Paid"?"st-paid":i.paymentStatus==="Partially Paid"?"st-partial":i.paymentStatus==="Overpaid"?"st-over":"st-unpaid";return`
        <tr>
          <td>
            <div class="artist-name">${o(i.fullName)}</div>
            <div class="sub mono">${o(i.artistId)}</div>
          </td>
          <td class="mono nowrap">${o(i.phoneNumber)}</td>
          <td>${o(i.preferredGenre||"—")}</td>
          <td class="nowrap">${u}</td>
          <td class="num">${o(g(i.totalAgreedPayment))}</td>
          <td class="num green">${o(g(i.totalReceived))}</td>
          <td class="num ${i.remainingBalance>0?"red":"sub"}">${o(g(i.remainingBalance))}</td>
          <td><span class="badge ${C}">${o(i.paymentStatus)}</span></td>
        </tr>`}).join(""),B=d.artists.flatMap(i=>(i.filteredPayments||i.payments||[]).map(u=>({artistName:i.fullName,paymentDate:u.paymentDate,amount:u.amount,paymentMethod:u.paymentMethod,referenceNumber:u.referenceNumber||u.receiptNumber||"—",remainingAfter:i.remainingBalance}))).sort((i,u)=>u.paymentDate.localeCompare(i.paymentDate)).slice(0,60),h=B.map(i=>`
      <tr>
        <td><strong>${o(i.artistName)}</strong></td>
        <td class="nowrap">${o(v(i.paymentDate))}</td>
        <td class="num green">${o(g(i.amount))}</td>
        <td>${o(i.paymentMethod)}</td>
        <td class="mono">${o(i.referenceNumber)}</td>
        <td class="num ${i.remainingAfter>0?"red":"sub"}">${o(g(i.remainingAfter))}</td>
      </tr>`).join(""),z=`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>AdiBrass Music Studio — ${o(x)}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 10mm 11mm 14mm 11mm;
      @bottom-left {
        content: "AdiBrass Music Studio • ${o(l).slice(0,65)}";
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
        <img id="studio-logo" src="${o(F)}" alt="AdiBrass Music Studio" />
        <div class="brand-copy">
          <h1>AdiBrass Music Studio</h1>
          <div class="report-title">${o(x)}</div>
          <div class="report-sub">${o(f||"Official Financial & Artist Settlement Summary")}</div>
        </div>
      </div>
      <div class="hero-meta">
        <div><strong>${o(n.generatedAt)}:</strong> ${o(R)}</div>
        ${m?`<div>${o(m)}</div>`:""}
        <div class="hero-pill">${o(l)}</div>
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
        <div class="lbl">${o(n.totalIncome)}</div>
        <div class="val">${o(g(T.totalIncomeReceived))}</div>
      </div>
      ${G("#00a646",[8,15,11,17])}
    </div>
    <div class="kpi kpi-red">
      <div>
        <div class="lbl">${o(n.totalRemaining)}</div>
        <div class="val">${o(g(T.totalRemainingBalance))}</div>
      </div>
      ${G("#d90429",[10,17,13,9])}
    </div>
    <div class="kpi kpi-orange">
      <div>
        <div class="lbl">${o(n.totalAgreed)}</div>
        <div class="val">${o(g(T.totalAgreedPayments))}</div>
      </div>
      ${G("#ea580c",[7,12,16,10])}
    </div>
    <div class="kpi kpi-teal">
      <div>
        <div class="lbl">${o(n.fullyPaid)}</div>
        <div class="val">${T.fullyPaidArtists}</div>
      </div>
      ${G("#0d9488",[6,14,10,12])}
    </div>
    <div class="kpi kpi-purple">
      <div>
        <div class="lbl">${o(n.partiallyPaid)}</div>
        <div class="val">${T.partiallyPaidArtists}</div>
      </div>
      ${G("#7c3aed",[12,8,15,9])}
    </div>
    <div class="kpi kpi-red">
      <div>
        <div class="lbl">${o(n.unpaid)}</div>
        <div class="val">${T.unpaidArtists}</div>
      </div>
      ${G("#e11d48",[14,9,16,11])}
    </div>
  </section>

  <div class="section-head">
    <h2>Artist Payment Status</h2>
    <span>${d.artists.length} record(s)</span>
  </div>
  <table>
    <thead>
      <tr>
        <th>${o(n.artistName)}</th>
        <th>${o(n.phone)}</th>
        <th>${o(n.genre||"Genre")}</th>
        <th>${o(n.scheduleDate)}</th>
        <th class="num">${o(n.agreed)}</th>
        <th class="num">${o(n.received)}</th>
        <th class="num">${o(n.remaining)}</th>
        <th>${o(n.status)}</th>
      </tr>
    </thead>
    <tbody>
      ${w||'<tr><td colspan="8" style="text-align:center;padding:18px;color:#64748b;">No matching artist records.</td></tr>'}
    </tbody>
  </table>

  ${B.length>0?`<div class="tx-block">
          <div class="section-head">
            <h2>${o(n.transactionsTitle||"Payment Transaction History")}</h2>
            <span>${B.length} transaction(s)</span>
          </div>
          <table>
            <thead>
              <tr>
                <th>${o(n.artistName)}</th>
                <th>${o(n.txDate||"Date")}</th>
                <th class="num">${o(n.txAmount||"Amount")}</th>
                <th>${o(n.txMethod||"Method")}</th>
                <th>${o(n.txRef||"Reference")}</th>
                <th class="num">${o(n.txUpdatedBalance||"Updated Balance")}</th>
              </tr>
            </thead>
            <tbody>${h}</tbody>
          </table>
        </div>`:""}

  <footer class="report-footer">
    <div><strong>AdiBrass Music Studio</strong> • ${o(l)}</div>
    <div style="display:flex;align-items:center;gap:8px;">
      ${G("#e11d48",[5,11,8,13,6,10])}
      <span>${o(R)}</span>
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
  <\/script>
</body>
</html>`;return y.document.open(),y.document.write(z),y.document.close(),!0}const zt="adi_payments_filter_v2";function cs(){try{const t=window.sessionStorage.getItem(zt);if(!t)return null;const d=JSON.parse(t);return{preset:["all","today","week","month","year","custom"].includes(d.preset)?d.preset:"today",selectionMode:d.selectionMode==="range"?"range":"single",dateFrom:typeof d.dateFrom=="string"?d.dateFrom:"",dateTo:typeof d.dateTo=="string"?d.dateTo:"",dateFilterType:d.dateFilterType==="schedule"?"schedule":"payment"}}catch{return null}}function xs(t,d,x){if(t==="all")return{dateFrom:"",dateTo:""};if(t==="today")return{dateFrom:x,dateTo:x};if(t==="week")return{dateFrom:Zt(x,-6),dateTo:x};const f=Ie(x);if(d==="ethiopian"){const l=Me(f.year,f.month,f.day);if(t==="month"){const m=W(de(l.year,l.month,1)),v=be(l.year,l.month),N=W(de(l.year,l.month,v));return{dateFrom:m,dateTo:N}}if(t==="year"){const m=W(de(l.year,1,1)),v=Qt(l.year)?6:5,N=W(de(l.year,13,v));return{dateFrom:m,dateTo:N}}}else{if(t==="month"){const l=Jt(f.year,f.month);return{dateFrom:W({year:f.year,month:f.month,day:1}),dateTo:W({year:f.year,month:f.month,day:l})}}if(t==="year")return{dateFrom:`${f.year}-01-01`,dateTo:`${f.year}-12-31`}}return{dateFrom:"",dateTo:""}}function Re(){return`pay-${Date.now()}-${Math.random().toString(36).slice(2,12)}`}const Ns=()=>{const{t,formatDate:d,formatTime:x,calendarMode:f}=je(),{showSuccess:l}=Kt(),m=Pt(),[v,N]=r.useState(f);r.useEffect(()=>{N(f)},[f]);const n=r.useMemo(()=>cs(),[]),[y,A]=r.useState(null),[F,R]=r.useState(!0),[T,w]=r.useState(null),[B,h]=r.useState(null),[z,i]=r.useState((n==null?void 0:n.selectionMode)||"single"),[u,C]=r.useState((n==null?void 0:n.preset)||"today"),[k,I]=r.useState((n==null?void 0:n.dateFrom)??m),[M,V]=r.useState((n==null?void 0:n.dateTo)??m),[b,ye]=r.useState((n==null?void 0:n.dateFilterType)||"payment"),[q,xe]=r.useState((n==null?void 0:n.dateFrom)||m),[ee,me]=r.useState((n==null?void 0:n.dateTo)||m),[te,_e]=r.useState((n==null?void 0:n.dateFilterType)||"payment"),[O,ve]=r.useState(""),[H,Ne]=r.useState(""),[pe,$t]=r.useState("remaining"),[Le,Ue]=r.useState("desc"),we=(s,a,c,$,L)=>{try{window.sessionStorage.setItem(zt,JSON.stringify({preset:s,selectionMode:a,dateFrom:c,dateTo:$,dateFilterType:L}))}catch{}},Dt=s=>{const a=xs(s,v,m),c=s==="today"?"single":s==="all"?z:"range";i(c),C(s),I(a.dateFrom),V(a.dateTo),ye(te),xe(a.dateFrom||m),me(a.dateTo||m),we(s,c,a.dateFrom,a.dateTo,te)},Ct=()=>{const s=z==="single"||q<=ee?q:ee,a=z==="single"?q:q<=ee?ee:q;w(null),C(s===m&&a===m?"today":"custom"),I(s),V(a),ye(te),xe(s),me(a),we(s===m&&a===m?"today":"custom",z,s,a,te)},qe=()=>{ve(""),Ne(""),i("single"),C("today"),I(m),V(m),ye("payment"),xe(m),me(m),_e("payment"),w(null),we("today","single",m,m,"payment")},[P,E]=r.useState(null),[U,se]=r.useState(null),[_,Z]=r.useState(null),[he,ke]=r.useState(null),[ue,Oe]=r.useState(""),[He,Pe]=r.useState(""),[Ye,Se]=r.useState(""),[Q,ae]=r.useState(null),[Ge,We]=r.useState(""),[Ke,Ze]=r.useState(""),[Qe,Je]=r.useState("Cash"),[At,Ft]=r.useState(""),[Xe,Ve]=r.useState(""),[ne,et]=r.useState(""),[tt,Te]=r.useState(""),[st,at]=r.useState(m),[nt,it]=r.useState("Cash"),[rt,lt]=r.useState(""),[ot,dt]=r.useState(""),[Bt,ct]=r.useState(Re),[ie,J]=r.useState(!1),S=r.useMemo(()=>({dateFrom:k,dateTo:M}),[k,M]),re=r.useCallback(async()=>{R(!0),w(null);try{const s=await fe.getArtistsLedger({search:O.trim()||void 0,dateFrom:S.dateFrom||void 0,dateTo:S.dateTo||void 0,dateFilterType:b,status:H||void 0});A(s),E(a=>a&&s.artists.find(c=>c.artistId===a.artistId)||null),se(a=>a&&s.artists.find(c=>c.artistId===a.artistId)||null)}catch(s){w(s instanceof ge?s.message:"Unable to load financial ledger.")}finally{R(!1)}},[O,S.dateFrom,S.dateTo,b,H]);r.useEffect(()=>{const s=window.setTimeout(()=>{re()},200);return()=>window.clearTimeout(s)},[re]),r.useEffect(()=>{const s=a=>{if(a.key==="Escape"){if(he)return;E(null),se(null),Z(null),ae(null)}};return window.addEventListener("keydown",s),()=>window.removeEventListener("keydown",s)},[he]);const le=r.useMemo(()=>{const s=[...(y==null?void 0:y.artists)||[]];return s.sort((a,c)=>{let $=0;return pe==="name"?$=a.fullName.localeCompare(c.fullName):pe==="remaining"?$=a.remainingBalance-c.remainingBalance:$=(a.scheduledRecordingDate||"9999-99-99").localeCompare(c.scheduledRecordingDate||"9999-99-99"),Le==="asc"?$:-$}),s},[y==null?void 0:y.artists,pe,Le]),ze=s=>{pe===s?Ue(a=>a==="asc"?"desc":"asc"):($t(s),Ue(s==="name"?"asc":"desc"))},Rt=qe,$e=s=>{se(s);const a=s.projects[0];Oe((a==null?void 0:a.projectId)||""),Pe(a?String(a.totalProjectPrice):""),Se(""),ae(null),w(null),h(null)},xt=s=>{Z(s);const a=s.projects.find(c=>c.remainingBalance>0)||s.projects[0];et((a==null?void 0:a.projectId)||""),Te(a&&a.remainingBalance>0?String(a.remainingBalance):""),at(m),it("Cash"),lt(""),dt(""),ct(Re()),w(null)},It=s=>{ae(s),We(String(s.amount)),Ze(s.paymentDate),Je(s.paymentMethod),Ft(s.referenceNumber||""),Ve("")},Mt=async s=>{if(s.preventDefault(),!ue)return;const a=Number(He);if(!Number.isFinite(a)||a<=0){w("Total agreed payment must be greater than zero.");return}J(!0),w(null);try{const c=await fe.updateProjectPricing(ue,{totalProjectPrice:a,reason:Ye.trim()||"Agreed total payment updated by admin"});h(c.message),Se(""),await re(),window.dispatchEvent(new Event("adibrass:appointments-updated")),window.dispatchEvent(new Event("adibrass:payments-updated"))}catch(c){w(c instanceof ge?c.message:"Unable to update agreed payment.")}finally{J(!1)}},Et=async s=>{if(s.preventDefault(),!Q)return;const a=Number(Ge);if(!Number.isFinite(a)||a<=0){w("Payment amount must be greater than zero.");return}J(!0),w(null);try{const c=await fe.updatePayment(Q.paymentId,{amount:a,paymentDate:Ke,paymentMethod:Qe,referenceNumber:At.trim(),notes:Q.notes||"",reason:Xe.trim()||"Admin payment adjustment"});h(c.message),ae(null),await re(),window.dispatchEvent(new Event("adibrass:appointments-updated")),window.dispatchEvent(new Event("adibrass:payments-updated"))}catch(c){w(c instanceof ge?c.message:"Unable to update payment.")}finally{J(!1)}},_t=async s=>{if(s.preventDefault(),!_||!ne)return;const a=Number(tt);if(!Number.isFinite(a)||a<=0){w("Payment amount must be greater than zero.");return}J(!0),w(null);try{const c=await fe.createPayment({artistId:_.artistId,projectId:ne,amount:a,paymentDate:st,paymentMethod:nt,referenceNumber:rt.trim(),notes:ot.trim(),idempotencyKey:Bt});h(c.message),l("success.paymentRecorded",c.payment.receiptNumber),ke(c.payment),Z(null),ct(Re()),await re(),window.dispatchEvent(new Event("adibrass:appointments-updated")),window.dispatchEvent(new Event("adibrass:payments-updated"))}catch(c){w(c instanceof ge?c.message:"Unable to record payment.")}finally{J(!1)}},Lt=()=>{if(!y)return;const a=[t(v==="ethiopian"?"fin.ethiopianCal":"fin.gregorianCal")];O.trim()&&a.push(`Search: "${O.trim()}"`),S.dateFrom||S.dateTo?a.push(`${t(b==="schedule"?"fin.filterByScheduleDate":"fin.filterByPaymentDate")}: ${S.dateFrom?d(S.dateFrom,v):"…"} – ${S.dateTo?d(S.dateTo,v):"…"}`):a.push(t("fin.allTime")),H&&a.push(`Status: ${H}`);const c=S.dateFrom&&S.dateTo?`${t("calendar.ethiopian")}: ${d(S.dateFrom,"ethiopian")} – ${d(S.dateTo,"ethiopian")}  |  ${t("calendar.gregorian")}: ${d(S.dateFrom,"gregorian")} – ${d(S.dateTo,"gregorian")}`:`${t("calendar.ethiopian")}: ${d(m,"ethiopian")}  |  ${t("calendar.gregorian")}: ${d(m,"gregorian")}`;ds({data:{...y,artists:le},title:t("fin.reportTitle"),subtitle:t("fin.reportSubtitle"),filterSummary:a.join(" • "),dualDateLabel:c,formatDate:L=>d(L,v),formatTime:x,labels:{totalIncome:t("fin.totalIncome"),totalRemaining:t("fin.totalRemaining"),totalAgreed:t("fin.totalAgreed"),fullyPaid:t("fin.fullyPaidArtists"),partiallyPaid:t("fin.partiallyPaidArtists"),unpaid:t("fin.unpaidArtists"),artistName:t("common.artist"),phone:t("common.phone"),genre:t("dash.genre"),scheduleDate:t("fin.scheduledDate"),agreed:t("fin.agreedPayment"),received:t("fin.totalReceived"),remaining:t("fin.remainingBalance"),status:t("common.status"),generatedAt:t("fin.generatedAt"),transactionsTitle:t("fin.transactionsTitle"),txDate:t("fin.filterByPaymentDate"),txAmount:t("fin.totalReceived"),txMethod:t("fin.txMethod"),txRef:t("fin.txRef"),txUpdatedBalance:t("fin.txUpdatedBalance")}})||w("Popup blocked. Please allow popups to export the A4 PDF report.")},j=y==null?void 0:y.summary,Ut=S.dateFrom||S.dateTo||O.trim()||H,mt=s=>s==="Paid"?e.jsxs("span",{className:"inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold dash-badge-green",children:[e.jsx(Ee,{className:"h-3 w-3 shrink-0"}),e.jsx("span",{children:t("status.Paid")})]}):s==="Partially Paid"?e.jsxs("span",{className:"inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold border border-orange-400/60 bg-orange-500/20 text-orange-300",children:[e.jsx(Ce,{className:"h-3 w-3 shrink-0"}),e.jsx("span",{children:t("status.Partially Paid")})]}):s==="Overpaid"?e.jsx("span",{className:"inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold border border-purple-400/60 bg-purple-500/20 text-purple-200",children:e.jsx("span",{children:t("fin.status.Overpaid")})}):e.jsxs("span",{className:"inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold dash-badge-red",children:[e.jsx(yt,{className:"h-3 w-3 shrink-0"}),e.jsx("span",{children:t("status.Unpaid")})]}),pt=_==null?void 0:_.projects.find(s=>s.projectId===ne);return e.jsxs("div",{className:"space-y-5",children:[e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-center justify-between gap-3",children:[e.jsxs("div",{children:[e.jsxs("h2",{className:"font-display text-xl sm:text-2xl font-bold text-white flex items-center gap-2",children:[e.jsx(jt,{className:"h-6 w-6 cal-text-green"}),e.jsx("span",{children:t("nav.payments")})]}),e.jsxs("p",{className:"mt-0.5 text-xs sm:text-sm text-zinc-400",children:[t("fin.artistLedger")," • ETB"]})]}),e.jsxs("div",{className:"flex flex-wrap items-center gap-2",children:[e.jsx(ft,{to:"/expenses",className:"studio-btn-ghost text-xs min-h-[40px]",children:t("payments.expensesNav")}),e.jsx(ft,{to:"/financial-reports",className:"studio-btn-ghost text-xs min-h-[40px]",children:t("payments.reportsNav")}),e.jsxs("button",{type:"button",onClick:Lt,disabled:!y,"data-testid":"export-pdf-btn",className:"studio-btn-primary text-xs min-h-[40px]",children:[e.jsx(ts,{className:"h-4 w-4"}),e.jsx("span",{children:t("fin.exportPdf")})]})]})]}),e.jsx(ls,{calendarMode:v,onCalendarModeChange:N,selectionMode:z,onSelectionModeChange:i,appliedPreset:u,appliedFrom:k,appliedTo:M,appliedType:b,draftFrom:q,draftTo:ee,draftType:te,onDraftChange:({from:s,to:a})=>{xe(s),me(a)},onDraftTypeChange:_e,onApplyPreset:Dt,onApplyCustom:Ct,onResetToToday:qe,loading:F}),B&&e.jsxs("div",{className:"rounded-xl border border-[#00FF66]/45 bg-[#003B20]/65 px-4 py-2.5 text-xs sm:text-sm text-[#b7ffcf] flex items-center justify-between gap-2",children:[e.jsx("span",{children:B}),e.jsx("button",{type:"button",onClick:()=>h(null),className:"text-xs underline",children:t("common.clear")})]}),T&&e.jsxs("div",{className:"rounded-xl border border-[#FF1744]/55 bg-[#3B000B]/65 px-4 py-2.5 text-xs sm:text-sm text-rose-200 flex items-center justify-between gap-2",children:[e.jsxs("span",{className:"flex items-center gap-2",children:[e.jsx(St,{className:"h-4 w-4 shrink-0"}),T]}),e.jsx("button",{type:"button",onClick:()=>w(null),className:"text-xs underline",children:e.jsx(K,{className:"h-4 w-4"})})]}),(()=>{var ht,ut;const s=((ht=y==null?void 0:y.series)==null?void 0:ht.dailySeries)||[],a=((ut=y==null?void 0:y.series)==null?void 0:ut.trend7Days)||[],c=Math.max(1,...s.map(p=>p.income)),$=Math.max(1,...a.map(p=>p.income)),L=(p,Y=[8,15,11,16])=>e.jsx("div",{className:"relative z-10 flex items-end gap-[2.5px] h-4 shrink-0","aria-hidden":"true",children:Y.map((De,X)=>e.jsx("span",{style:{height:`${De}px`,animationDelay:`${X*.11}s`},className:D("eq-bar w-[3px] rounded-full",p)},X))}),oe=(p,Y)=>e.jsxs("svg",{"aria-hidden":"true",viewBox:"0 0 400 72",preserveAspectRatio:"none",className:"pointer-events-none absolute bottom-0 left-0 h-14 w-[200%] opacity-85 music-wave-track",children:[e.jsx("path",{d:"M0 46 Q 25 18, 50 46 T 100 46 T 150 46 T 200 46 T 250 46 T 300 46 T 350 46 T 400 46 V72 H0 Z",fill:p}),e.jsx("path",{d:"M0 46 Q 25 18, 50 46 T 100 46 T 150 46 T 200 46 T 250 46 T 300 46 T 350 46 T 400 46",fill:"none",stroke:Y,strokeWidth:"2"})]});return e.jsxs(e.Fragment,{children:[e.jsxs("div",{className:"grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5",children:[e.jsxs("div",{"data-testid":"payments-total-income",className:"relative overflow-hidden rounded-2xl border p-5 dash-signal-normal flex items-center justify-between gap-3 transition-transform duration-300 hover:-translate-y-0.5",children:[e.jsx("div",{"aria-hidden":"true",className:"pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-[#00FF66]/20 blur-2xl music-beat-halo"}),oe("rgba(0,255,102,0.2)","rgba(0,255,102,0.75)"),e.jsx("span",{"aria-hidden":"true",className:"pointer-events-none absolute right-14 top-4 h-1.5 w-1.5 rounded-full dash-eq-green music-particle"}),e.jsxs("div",{className:"relative z-10 min-w-0",children:[e.jsx("span",{className:"text-[11px] uppercase tracking-wider text-zinc-200/90 block",children:t("fin.totalIncome")}),e.jsx("div",{className:"mt-1 font-display text-2xl sm:text-3xl font-bold cal-text-green tabular-nums",children:g((j==null?void 0:j.totalIncomeReceived)??0)})]}),e.jsxs("div",{className:"relative z-10 flex flex-col items-end gap-2 shrink-0",children:[e.jsx("div",{className:"h-10 w-10 rounded-xl dash-icon-green border flex items-center justify-center",children:e.jsx(jt,{className:"h-5 w-5"})}),L("dash-eq-green",[9,15,11,16])]})]}),e.jsxs("div",{"data-testid":"payments-total-remaining",className:"relative overflow-hidden rounded-2xl border p-5 dash-signal-urgent flex items-center justify-between gap-3 transition-transform duration-300 hover:-translate-y-0.5",children:[e.jsx("div",{"aria-hidden":"true",className:"pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-[#FF1744]/24 blur-2xl music-beat-halo"}),oe("rgba(255,23,68,0.22)","rgba(255,23,68,0.8)"),e.jsx("span",{"aria-hidden":"true",className:"pointer-events-none absolute right-14 top-4 h-1.5 w-1.5 rounded-full dash-eq-red music-particle"}),e.jsxs("div",{className:"relative z-10 min-w-0",children:[e.jsx("span",{className:"text-[11px] uppercase tracking-wider text-zinc-200/90 block",children:t("fin.totalRemaining")}),e.jsx("div",{className:"mt-1 font-display text-2xl sm:text-3xl font-bold cal-text-red tabular-nums",children:g((j==null?void 0:j.totalRemainingBalance)??0)}),e.jsxs("span",{className:"text-[11px] text-rose-200",children:[t("fin.outstandingArtists"),": ",e.jsx("strong",{children:(j==null?void 0:j.outstandingArtists)??0})]})]}),e.jsxs("div",{className:"relative z-10 flex flex-col items-end gap-2 shrink-0",children:[e.jsx("div",{className:"h-10 w-10 rounded-xl dash-icon-red border flex items-center justify-center",children:e.jsx(yt,{className:"h-5 w-5"})}),L("dash-eq-red",[12,16,9,15])]})]}),e.jsxs("div",{"data-testid":"payments-total-agreed",className:"relative overflow-hidden rounded-2xl border p-5 studio-card-orange flex items-center justify-between gap-3 transition-transform duration-300 hover:-translate-y-0.5",children:[e.jsx("div",{"aria-hidden":"true",className:"pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-orange-400/22 blur-2xl music-beat-halo"}),oe("rgba(249,115,22,0.22)","rgba(251,146,60,0.78)"),e.jsx("span",{"aria-hidden":"true",className:"pointer-events-none absolute right-14 top-4 h-1.5 w-1.5 rounded-full bg-orange-400 music-particle"}),e.jsxs("div",{className:"relative z-10 min-w-0",children:[e.jsx("span",{className:"text-[11px] uppercase tracking-wider text-zinc-200/90 block",children:t("fin.totalAgreed")}),e.jsx("div",{className:"mt-1 font-display text-2xl sm:text-3xl font-bold text-orange-300 tabular-nums",children:g((j==null?void 0:j.totalAgreedPayments)??0)})]}),e.jsxs("div",{className:"relative z-10 flex flex-col items-end gap-2 shrink-0",children:[e.jsx("div",{className:"h-10 w-10 rounded-xl bg-orange-500/20 border border-orange-400/45 text-orange-300 flex items-center justify-center",children:e.jsx(Ce,{className:"h-5 w-5"})}),L("bg-orange-400 shadow-[0_0_8px_rgba(251,146,60,0.85)]",[7,14,10,15])]})]})]}),e.jsx("div",{className:"grid grid-cols-1 sm:grid-cols-3 gap-3.5",children:[{label:t("dash.incomeToday"),val:(j==null?void 0:j.todayIncome)??0,cls:"studio-card-emerald",text:"cal-text-green",fill:"rgba(0,255,102,0.2)",stroke:"rgba(0,255,102,0.72)",bar:"bg-gradient-to-t from-[#003B20] to-[#00FF66]",eq:"dash-eq-green",Icon:ss,pts:s.map(p=>p.income),max:c},{label:t("dash.incomeWeek"),val:(j==null?void 0:j.weekIncome)??0,cls:"studio-card-orange",text:"text-orange-300",fill:"rgba(249,115,22,0.2)",stroke:"rgba(251,146,60,0.72)",bar:"bg-gradient-to-t from-orange-600/85 to-amber-400",eq:"bg-orange-400 shadow-[0_0_8px_rgba(251,146,60,0.85)]",Icon:Ce,pts:a.map(p=>p.income),max:$},{label:t("dash.incomeMonth"),val:(j==null?void 0:j.monthIncome)??0,cls:"studio-card-rose",text:"cal-text-red",fill:"rgba(255,23,68,0.22)",stroke:"rgba(255,23,68,0.76)",bar:"bg-gradient-to-t from-[#3B000B] to-[#FF1744]",eq:"dash-eq-red",Icon:as,pts:a.map(p=>p.income),max:$}].map(p=>{const Y=p.Icon,De=p.pts.length?p.pts:[0,0,0,0,0,0,0];return e.jsxs("div",{className:D("relative overflow-hidden rounded-2xl border p-4 flex flex-col gap-2.5 transition-transform duration-300 hover:-translate-y-0.5",p.cls),children:[oe(p.fill,p.stroke),e.jsxs("div",{className:"relative z-10 flex items-start justify-between gap-2",children:[e.jsxs("div",{children:[e.jsx("span",{className:"text-[10px] uppercase tracking-wider text-zinc-200/85",children:p.label}),e.jsx("div",{className:D("font-display text-2xl font-bold tabular-nums",p.text),children:g(p.val)})]}),e.jsxs("div",{className:"flex items-center gap-2 shrink-0",children:[L(p.eq,[7,13,9]),e.jsx(Y,{className:D("h-4 w-4",p.text)})]})]}),e.jsx("div",{className:"relative z-10 flex items-end gap-1 h-8",children:De.map((X,gt)=>e.jsx("span",{style:{height:`${X>0?Math.max(24,Math.round(X/p.max*100)):14}%`,animationDelay:`${gt*.1}s`},className:D("flex-1 rounded-t-sm",X>0?D(p.bar,"eq-bar"):"bg-white/[0.1]")},gt))})]},p.label)})}),e.jsx("div",{className:"grid grid-cols-3 gap-3",children:[{key:"Paid",label:t("fin.fullyPaidArtists"),val:(j==null?void 0:j.fullyPaidArtists)??0,cls:"studio-card-emerald",text:"cal-text-green",eq:"dash-eq-green",ring:"ring-[#00FF66]",fill:"rgba(0,255,102,0.18)",stroke:"rgba(0,255,102,0.65)"},{key:"Partially Paid",label:t("fin.partiallyPaidArtists"),val:(j==null?void 0:j.partiallyPaidArtists)??0,cls:"studio-card-orange",text:"text-orange-300",eq:"bg-orange-400 shadow-[0_0_8px_rgba(251,146,60,0.8)]",ring:"ring-orange-400",fill:"rgba(249,115,22,0.18)",stroke:"rgba(251,146,60,0.65)"},{key:"Unpaid",label:t("fin.unpaidArtists"),val:(j==null?void 0:j.unpaidArtists)??0,cls:"studio-card-rose",text:"cal-text-red",eq:"dash-eq-red",ring:"ring-[#FF1744]",fill:"rgba(255,23,68,0.2)",stroke:"rgba(255,23,68,0.7)"}].map(p=>e.jsxs("button",{type:"button",onClick:()=>Ne(Y=>Y===p.key?"":p.key),className:D("relative overflow-hidden rounded-2xl border p-3.5 text-left flex items-center justify-between gap-2 transition-all duration-300 hover:-translate-y-0.5",p.cls,H===p.key&&D("ring-2",p.ring)),children:[oe(p.fill,p.stroke),e.jsxs("div",{className:"relative z-10 min-w-0",children:[e.jsx("span",{className:"text-[10px] uppercase tracking-wider text-zinc-200/85 block truncate",children:p.label}),e.jsx("div",{className:D("mt-0.5 font-display text-2xl sm:text-3xl font-bold tabular-nums",p.text),children:p.val})]}),L(p.eq,[6,13,9])]},p.key))})]})})(),e.jsxs("div",{className:"flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center",children:[e.jsxs("div",{className:"global-search-shell flex-1 min-w-0 flex items-center gap-2 px-3.5 h-[44px]",children:[e.jsx(ns,{className:"pointer-events-none h-4 w-4 text-rose-400 shrink-0"}),e.jsx("input",{type:"text",value:O,"data-testid":"payments-search-input",onChange:s=>ve(s.target.value),placeholder:t("fin.searchArtistPlaceholder"),"aria-label":t("search.artistLabel"),className:"w-full bg-transparent text-sm text-white placeholder:text-zinc-400 outline-none border-none"}),O&&e.jsx("button",{type:"button",onClick:()=>ve(""),"aria-label":t("search.clearSearch"),title:t("search.clearSearch"),className:"h-7 w-7 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10 shrink-0",children:e.jsx(K,{className:"h-3.5 w-3.5"})}),e.jsx("span",{className:"global-search-line","aria-hidden":"true"})]}),e.jsxs("select",{value:H,onChange:s=>Ne(s.target.value),"aria-label":"Payment status filter",className:"studio-input text-xs min-h-[44px] w-auto",children:[e.jsx("option",{value:"",children:t("common.all","All")}),e.jsx("option",{value:"Unpaid",children:t("status.Unpaid")}),e.jsx("option",{value:"Partially Paid",children:t("status.Partially Paid")}),e.jsx("option",{value:"Paid",children:t("status.Paid")}),e.jsx("option",{value:"Overpaid",children:t("fin.status.Overpaid")})]}),Ut&&e.jsxs("button",{type:"button",onClick:Rt,className:"inline-flex items-center justify-center gap-1 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200 min-h-[44px]",children:[e.jsx(K,{className:"h-3.5 w-3.5"}),e.jsx("span",{children:t("filter.resetToday")})]})]}),e.jsxs(Ot,{className:"overflow-hidden",children:[e.jsxs("div",{className:"px-4 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-2",children:[e.jsxs("div",{className:"flex items-center gap-2",children:[e.jsx(is,{className:"h-4 w-4 cal-text-green"}),e.jsxs("h3",{className:"font-display text-sm sm:text-base font-bold text-white",children:[t("fin.artistLedger")," (",le.length,")"]}),F&&e.jsx(vt,{className:"h-3.5 w-3.5 animate-spin cal-text-green"})]}),e.jsxs("div",{className:"flex items-center gap-1.5 text-[11px]",children:[e.jsxs("button",{type:"button",onClick:()=>ze("name"),className:"studio-btn-ghost px-2 py-1 min-h-[30px] text-[11px]",children:[e.jsx(Ae,{className:"h-3 w-3"}),e.jsx("span",{children:t("common.artist")})]}),e.jsxs("button",{type:"button",onClick:()=>ze("remaining"),className:"studio-btn-ghost px-2 py-1 min-h-[30px] text-[11px]",children:[e.jsx(Ae,{className:"h-3 w-3"}),e.jsx("span",{children:t("fin.remainingBalance")})]}),e.jsxs("button",{type:"button",onClick:()=>ze("schedule"),className:"studio-btn-ghost px-2 py-1 min-h-[30px] text-[11px]",children:[e.jsx(Ae,{className:"h-3 w-3"}),e.jsx("span",{children:t("fin.scheduledDate")})]})]})]}),le.length===0?e.jsx("div",{className:"p-10 text-center text-sm text-zinc-400",children:t(F?"common.loading":"fin.noFinancialRecords")}):e.jsxs(e.Fragment,{children:[e.jsx("div",{className:"hidden lg:block overflow-x-auto",children:e.jsxs("table",{className:"w-full text-left text-xs",children:[e.jsx("thead",{className:"border-b border-white/10 studio-surface-subtle text-[10px] uppercase tracking-wider text-zinc-400",children:e.jsxs("tr",{children:[e.jsx("th",{className:"py-2.5 px-3",children:t("common.artist")}),e.jsx("th",{className:"py-2.5 px-2.5",children:t("common.phone")}),e.jsx("th",{className:"py-2.5 px-2.5",children:t("dash.genre")}),e.jsx("th",{className:"py-2.5 px-2.5",children:t("dash.recordingType")}),e.jsx("th",{className:"py-2.5 px-2.5",children:t("fin.firstSampleDate")}),e.jsx("th",{className:"py-2.5 px-2.5",children:t("fin.scheduledDate")}),e.jsx("th",{className:"py-2.5 px-2.5 text-right",children:t("fin.agreedPayment")}),e.jsx("th",{className:"py-2.5 px-2.5 text-right",children:t("fin.totalReceived")}),e.jsx("th",{className:"py-2.5 px-2.5 text-right",children:t("fin.remainingBalance")}),e.jsx("th",{className:"py-2.5 px-2.5",children:t("common.status")}),e.jsx("th",{className:"py-2.5 px-2.5",children:t("fin.lastPaymentDate")}),e.jsx("th",{className:"py-2.5 px-3 text-right",children:t("common.actions")})]})}),e.jsx("tbody",{className:"divide-y divide-white/10",children:le.map(s=>e.jsxs("tr",{className:"hover:bg-white/[0.03] transition-colors",children:[e.jsxs("td",{className:"py-3 px-3",children:[e.jsx("button",{type:"button",onClick:()=>E(s),className:"text-left font-bold text-white hover:underline block",children:s.fullName}),e.jsx("span",{className:"text-[10px] font-mono text-zinc-400",children:s.artistId})]}),e.jsx("td",{className:"py-3 px-2.5 font-mono text-zinc-300 whitespace-nowrap",children:s.phoneNumber}),e.jsx("td",{className:"py-3 px-2.5 text-zinc-300",children:s.preferredGenre||"—"}),e.jsx("td",{className:"py-3 px-2.5 text-zinc-300",children:s.recordingType}),e.jsx("td",{className:"py-3 px-2.5 text-zinc-300 whitespace-nowrap",children:s.firstSampleDate?d(s.firstSampleDate):"—"}),e.jsx("td",{className:"py-3 px-2.5 whitespace-nowrap",children:s.scheduledRecordingDate?e.jsxs("div",{className:"space-y-0.5",children:[e.jsxs("div",{className:"font-semibold text-white flex items-center gap-1",children:[e.jsx(ce,{className:"h-3 w-3 cal-text-green shrink-0"}),d(s.scheduledRecordingDate)]}),e.jsxs("div",{className:"text-[10px] flex items-center gap-1.5 text-zinc-400",children:[e.jsx("span",{className:"font-mono",children:s.scheduledStartTime?x(s.scheduledStartTime):""}),s.appointmentUrgency==="Urgent"&&e.jsxs("span",{className:"font-bold cal-text-red",children:["• ",t("status.Urgent")]})]})]}):e.jsx("span",{className:"text-zinc-500",children:"—"})}),e.jsx("td",{className:"py-3 px-2.5 text-right font-mono font-semibold text-white whitespace-nowrap tabular-nums",children:g(s.totalAgreedPayment)}),e.jsx("td",{className:"py-3 px-2.5 text-right font-mono font-bold cal-text-green whitespace-nowrap tabular-nums",children:g(s.totalReceived)}),e.jsx("td",{className:D("py-3 px-2.5 text-right font-mono font-bold whitespace-nowrap tabular-nums",s.remainingBalance>0?"cal-text-red":"text-zinc-400"),children:g(s.remainingBalance)}),e.jsx("td",{className:"py-3 px-2.5 whitespace-nowrap",children:mt(s.paymentStatus)}),e.jsx("td",{className:"py-3 px-2.5 text-zinc-300 whitespace-nowrap",children:s.lastPaymentDate?d(s.lastPaymentDate):"—"}),e.jsx("td",{className:"py-3 px-3 text-right whitespace-nowrap",children:e.jsxs("div",{className:"inline-flex items-center gap-1",children:[e.jsx("button",{type:"button",onClick:()=>E(s),title:t("common.view"),className:"h-8 w-8 rounded-lg border border-white/15 bg-white/[0.05] text-zinc-200 hover:border-white/35 flex items-center justify-center",children:e.jsx(Nt,{className:"h-3.5 w-3.5"})}),e.jsx("button",{type:"button",onClick:()=>$e(s),title:t("fin.editPayment"),className:"h-8 w-8 rounded-lg border border-orange-400/45 bg-orange-500/15 text-orange-300 hover:bg-orange-500/25 flex items-center justify-center",children:e.jsx(Fe,{className:"h-3.5 w-3.5"})}),e.jsx("button",{type:"button",onClick:()=>xt(s),title:t("fin.recordPayment"),className:"h-8 w-8 rounded-lg dash-badge-green flex items-center justify-center",children:e.jsx(wt,{className:"h-3.5 w-3.5"})})]})})]},s.artistId))})]})}),e.jsx("div",{className:"lg:hidden divide-y divide-white/10",children:le.map(s=>e.jsxs("div",{className:"p-4 space-y-2.5",children:[e.jsxs("div",{className:"flex items-start justify-between gap-2",children:[e.jsxs("div",{className:"min-w-0",children:[e.jsx("button",{type:"button",onClick:()=>E(s),className:"font-display text-base font-bold text-white truncate block text-left",children:s.fullName}),e.jsx("div",{className:"text-xs font-mono text-zinc-400",children:s.phoneNumber})]}),mt(s.paymentStatus)]}),e.jsxs("div",{className:"grid grid-cols-3 gap-2 text-[11px] rounded-xl border border-white/10 studio-surface-subtle p-2.5",children:[e.jsxs("div",{children:[e.jsx("span",{className:"text-zinc-400 block",children:t("fin.agreedPayment")}),e.jsx("strong",{className:"font-mono text-white tabular-nums",children:g(s.totalAgreedPayment)})]}),e.jsxs("div",{children:[e.jsx("span",{className:"text-zinc-400 block",children:t("fin.totalReceived")}),e.jsx("strong",{className:"font-mono cal-text-green tabular-nums",children:g(s.totalReceived)})]}),e.jsxs("div",{children:[e.jsx("span",{className:"text-zinc-400 block",children:t("fin.remainingBalance")}),e.jsx("strong",{className:D("font-mono tabular-nums",s.remainingBalance>0?"cal-text-red":"text-zinc-400"),children:g(s.remainingBalance)})]})]}),e.jsxs("div",{className:"text-[11px] text-zinc-300 flex flex-wrap gap-x-3 gap-y-1",children:[s.scheduledRecordingDate&&e.jsxs("span",{children:[e.jsx(ce,{className:"inline h-3 w-3 cal-text-green mr-1"}),d(s.scheduledRecordingDate)," ",s.scheduledStartTime?x(s.scheduledStartTime):""]}),s.preferredGenre&&e.jsx("span",{children:s.preferredGenre}),e.jsx("span",{children:s.recordingType})]}),e.jsxs("div",{className:"flex flex-wrap gap-2",children:[e.jsxs("button",{type:"button",onClick:()=>E(s),className:"flex-1 studio-btn-ghost text-xs py-2 min-h-[38px]",children:[e.jsx(Nt,{className:"h-3.5 w-3.5"}),e.jsx("span",{children:t("common.view")})]}),e.jsxs("button",{type:"button",onClick:()=>$e(s),className:"flex-1 rounded-xl border border-orange-400/45 bg-orange-500/15 text-orange-300 text-xs font-semibold py-2 min-h-[38px] inline-flex items-center justify-center gap-1",children:[e.jsx(Fe,{className:"h-3.5 w-3.5"}),e.jsx("span",{children:t("fin.editPayment")})]}),e.jsxs("button",{type:"button",onClick:()=>xt(s),className:"flex-1 rounded-xl dash-badge-green text-xs font-bold py-2 min-h-[38px] inline-flex items-center justify-center gap-1",children:[e.jsx(wt,{className:"h-3.5 w-3.5"}),e.jsx("span",{children:t("fin.recordPayment")})]})]})]},s.artistId))})]})]}),P&&e.jsx("div",{className:"fixed inset-0 z-[9000] flex items-center justify-center p-3 sm:p-6 bg-black/68 backdrop-blur-sm",onClick:()=>E(null),children:e.jsxs("div",{onClick:s=>s.stopPropagation(),className:"glass-popup-surface cal-popover-surface w-full max-w-3xl max-h-[88dvh] rounded-2xl border border-white/20 shadow-2xl flex flex-col overflow-hidden",children:[e.jsxs("div",{className:"px-5 py-4 border-b border-white/10 flex items-center justify-between gap-2 shrink-0",children:[e.jsxs("div",{children:[e.jsx("h3",{className:"font-display text-lg font-bold text-white",children:P.fullName}),e.jsxs("p",{className:"text-xs font-mono text-zinc-400",children:[P.artistId," • ",P.phoneNumber]})]}),e.jsx("button",{type:"button",onClick:()=>E(null),className:"h-9 w-9 rounded-xl bg-white/10 border border-white/20 text-white flex items-center justify-center",children:e.jsx(K,{className:"h-4 w-4"})})]}),e.jsxs("div",{className:"p-5 overflow-y-auto space-y-5",children:[e.jsxs("div",{className:"grid grid-cols-3 gap-2.5",children:[e.jsxs("div",{className:"rounded-xl border border-white/10 studio-surface-subtle p-3",children:[e.jsx("span",{className:"text-[10px] uppercase text-zinc-400 block",children:t("fin.agreedPayment")}),e.jsx("div",{className:"font-mono font-bold text-white tabular-nums",children:g(P.totalAgreedPayment)})]}),e.jsxs("div",{className:"rounded-xl border p-3 dash-signal-normal",children:[e.jsx("span",{className:"text-[10px] uppercase text-zinc-300 block",children:t("fin.totalReceived")}),e.jsx("div",{className:"font-mono font-bold cal-text-green tabular-nums",children:g(P.totalReceived)})]}),e.jsxs("div",{className:"rounded-xl border p-3 dash-signal-urgent",children:[e.jsx("span",{className:"text-[10px] uppercase text-zinc-300 block",children:t("fin.remainingBalance")}),e.jsx("div",{className:"font-mono font-bold cal-text-red tabular-nums",children:g(P.remainingBalance)})]})]}),e.jsxs("div",{className:"space-y-2",children:[e.jsxs("div",{className:"flex items-center justify-between gap-2",children:[e.jsxs("h4",{className:"font-display text-sm font-bold text-white flex items-center gap-1.5",children:[e.jsx(rs,{className:"h-4 w-4 cal-text-green"}),e.jsxs("span",{children:[t("fin.paymentHistory")," (",P.payments.length,")"]})]}),e.jsx("button",{type:"button",onClick:()=>{const s=P;E(null),$e(s)},className:"text-xs font-semibold text-orange-300 hover:underline",children:t("fin.editPayment")})]}),P.payments.length===0?e.jsx("p",{className:"text-xs text-zinc-400",children:t("dash.noPaymentsYet")}):e.jsx("div",{className:"space-y-2",children:P.payments.map(s=>e.jsxs("div",{className:"rounded-xl border border-white/10 studio-surface-subtle p-3 space-y-1.5",children:[e.jsxs("div",{className:"flex flex-wrap items-center justify-between gap-2",children:[e.jsxs("div",{children:[e.jsx("span",{className:"font-mono text-sm font-bold cal-text-green tabular-nums",children:g(s.amount)}),e.jsxs("span",{className:"ml-2 text-[11px] text-zinc-400",children:[d(s.paymentDate)," • ",s.paymentMethod," • ",s.receiptNumber]})]}),e.jsxs("button",{type:"button",onClick:()=>{ke({...s,idempotencyKey:"",artistObjectId:"",artistId:P.artistId,artistNameSnapshot:P.fullName,artistPhoneSnapshot:P.phoneNumber,projectObjectId:"",projectType:"Single",agreedProjectPrice:P.totalAgreedPayment,previousPaidAmount:0,previousBalance:0,totalPaidAfter:P.totalReceived,remainingBalanceAfter:P.remainingBalance})},className:"inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.06] px-2 py-1 text-[11px] text-zinc-200",children:[e.jsx(Tt,{className:"h-3 w-3"}),e.jsx("span",{children:"Receipt"})]})]}),s.editHistory&&s.editHistory.length>0&&e.jsx("div",{className:"text-[10px] text-amber-300 border-t border-white/10 pt-1 space-y-0.5",children:s.editHistory.map((a,c)=>e.jsxs("div",{children:[e.jsxs("strong",{children:[t("fin.editAudit"),":"]})," ",g(a.previousAmount)," → ",g(a.newAmount),a.reason?` (${a.reason})`:""," • ",a.editedBy]},c))})]},s.paymentId))})]}),e.jsxs("div",{className:"space-y-2",children:[e.jsxs("h4",{className:"font-display text-sm font-bold text-white flex items-center gap-1.5",children:[e.jsx(ce,{className:"h-4 w-4 text-cyan-300"}),e.jsxs("span",{children:[t("fin.scheduleHistory")," (",P.appointments.length,")"]})]}),P.appointments.length===0?e.jsx("p",{className:"text-xs text-zinc-400",children:t("calendar.noSessions")}):e.jsx("div",{className:"space-y-1.5",children:P.appointments.map(s=>e.jsxs("div",{className:D("rounded-xl border px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs",s.priority==="Urgent"?"dash-signal-urgent":"dash-signal-normal"),children:[e.jsxs("div",{children:[e.jsx("strong",{className:"text-white",children:d(s.appointmentDate)}),e.jsxs("span",{className:"ml-2 font-mono text-zinc-200",children:[x(s.startTime)," – ",x(s.endTime)]}),e.jsx("span",{className:"ml-2 text-zinc-300",children:s.projectNameSnapshot})]}),e.jsx(Ht,{value:s.appointmentStatus})]},s.appointmentId))})]})]})]})}),U&&e.jsx("div",{className:"fixed inset-0 z-[9000] flex items-center justify-center p-3 sm:p-6 bg-black/68 backdrop-blur-sm",onClick:()=>se(null),children:e.jsxs("div",{onClick:s=>s.stopPropagation(),className:"glass-popup-surface cal-popover-surface w-full max-w-2xl max-h-[88dvh] rounded-2xl border border-orange-400/40 shadow-2xl flex flex-col overflow-hidden",children:[e.jsxs("div",{className:"px-5 py-4 border-b border-white/10 flex items-center justify-between gap-2 shrink-0",children:[e.jsxs("div",{children:[e.jsxs("h3",{className:"font-display text-lg font-bold text-white",children:[t("fin.editPayment")," — ",U.fullName]}),e.jsxs("p",{className:"text-xs text-zinc-400",children:[t("fin.remainingBalance"),":"," ",e.jsx("strong",{className:U.remainingBalance>0?"cal-text-red":"cal-text-green",children:g(U.remainingBalance)})]})]}),e.jsx("button",{type:"button",onClick:()=>se(null),className:"h-9 w-9 rounded-xl bg-white/10 border border-white/20 text-white flex items-center justify-center",children:e.jsx(K,{className:"h-4 w-4"})})]}),e.jsxs("div",{className:"p-5 overflow-y-auto space-y-5",children:[e.jsxs("form",{onSubmit:Mt,className:"space-y-3 rounded-xl border border-orange-400/35 p-4 studio-surface-subtle",children:[e.jsx("h4",{className:"font-display text-sm font-bold text-orange-300",children:t("fin.editAgreedTotal")}),e.jsxs("div",{className:"grid grid-cols-1 sm:grid-cols-2 gap-3",children:[e.jsxs("div",{children:[e.jsx("label",{className:"block text-[11px] text-zinc-300 mb-1",children:t("common.project")}),e.jsx("select",{value:ue,onChange:s=>{const a=s.target.value;Oe(a);const c=U.projects.find($=>$.projectId===a);Pe(c?String(c.totalProjectPrice):"")},className:"studio-input text-xs min-h-[40px]",children:U.projects.map(s=>e.jsxs("option",{value:s.projectId,children:[s.projectName," (",g(s.totalProjectPrice),")"]},s.projectId))})]}),e.jsxs("div",{children:[e.jsxs("label",{className:"block text-[11px] text-zinc-300 mb-1",children:[t("fin.agreedPayment")," (ETB)"]}),e.jsx("input",{type:"number",step:"0.01",min:"0.01",required:!0,value:He,onChange:s=>Pe(s.target.value),className:"studio-input text-xs min-h-[40px]"})]})]}),e.jsx("input",{type:"text",value:Ye,onChange:s=>Se(s.target.value),placeholder:t("fin.adjustmentReason"),className:"studio-input text-xs min-h-[38px]"}),e.jsxs("button",{type:"submit",disabled:ie||!ue,className:"studio-btn-primary text-xs px-4 py-2 min-h-[38px]",children:[ie?e.jsx(vt,{className:"h-3.5 w-3.5 animate-spin"}):e.jsx(Ee,{className:"h-3.5 w-3.5"}),e.jsx("span",{children:t("common.save")})]})]}),e.jsxs("div",{className:"space-y-2.5",children:[e.jsx("h4",{className:"font-display text-sm font-bold text-white",children:t("fin.paymentHistory")}),U.payments.length===0?e.jsx("p",{className:"text-xs text-zinc-400",children:t("dash.noPaymentsYet")}):e.jsx("div",{className:"space-y-2",children:U.payments.map(s=>e.jsxs("div",{className:"rounded-xl border border-white/10 studio-surface-subtle p-3 space-y-2",children:[e.jsxs("div",{className:"flex flex-wrap items-center justify-between gap-2 text-xs",children:[e.jsxs("div",{children:[e.jsx("strong",{className:"font-mono cal-text-green",children:g(s.amount)}),e.jsxs("span",{className:"ml-2 text-zinc-400",children:[d(s.paymentDate)," • ",s.paymentMethod," • ",s.receiptNumber]})]}),e.jsxs("button",{type:"button",onClick:()=>It(s),className:"inline-flex items-center gap-1 rounded-lg border border-orange-400/45 bg-orange-500/15 px-2.5 py-1 text-[11px] font-semibold text-orange-300",children:[e.jsx(Fe,{className:"h-3 w-3"}),e.jsx("span",{children:t("common.edit")})]})]}),(Q==null?void 0:Q.paymentId)===s.paymentId&&e.jsxs("form",{onSubmit:Et,className:"border-t border-white/10 pt-3 space-y-2.5",children:[e.jsxs("div",{className:"grid grid-cols-1 sm:grid-cols-3 gap-2",children:[e.jsx("input",{type:"number",step:"0.01",min:"0.01",required:!0,value:Ge,onChange:a=>We(a.target.value),className:"studio-input text-xs min-h-[38px]",placeholder:"Amount (ETB)"}),e.jsx("input",{type:"date",required:!0,value:Ke,onChange:a=>Ze(a.target.value),className:"studio-input cal-date-input text-xs min-h-[38px]"}),e.jsx("select",{value:Qe,onChange:a=>Je(a.target.value),className:"studio-input text-xs min-h-[38px]",children:kt.map(a=>e.jsx("option",{value:a,children:a},a))})]}),e.jsx("input",{type:"text",value:Xe,onChange:a=>Ve(a.target.value),placeholder:t("fin.adjustmentReason"),className:"studio-input text-xs min-h-[38px]"}),e.jsxs("div",{className:"flex items-center gap-2",children:[e.jsx("button",{type:"submit",disabled:ie,className:"rounded-xl dash-badge-green px-3.5 py-1.5 text-xs font-bold min-h-[36px]",children:t("common.save")}),e.jsx("button",{type:"button",onClick:()=>ae(null),className:"studio-btn-ghost px-3 py-1.5 text-xs min-h-[36px]",children:t("common.cancel")})]})]})]},s.paymentId))})]})]})]})}),_&&e.jsx("div",{className:"fixed inset-0 z-[9000] flex items-center justify-center p-3 sm:p-6 bg-black/68 backdrop-blur-sm",onClick:()=>Z(null),children:e.jsxs("div",{onClick:s=>s.stopPropagation(),className:"glass-popup-surface cal-popover-surface w-full max-w-lg max-h-[88dvh] rounded-2xl border border-[#00FF66]/45 shadow-2xl flex flex-col overflow-hidden",children:[e.jsxs("div",{className:"px-5 py-4 border-b border-white/10 flex items-center justify-between gap-2",children:[e.jsxs("h3",{className:"font-display text-lg font-bold text-white",children:[t("fin.recordPayment")," — ",_.fullName]}),e.jsx("button",{type:"button",onClick:()=>Z(null),className:"h-9 w-9 rounded-xl bg-white/10 border border-white/20 text-white flex items-center justify-center",children:e.jsx(K,{className:"h-4 w-4"})})]}),e.jsxs("form",{onSubmit:_t,className:"p-5 overflow-y-auto space-y-3.5",children:[e.jsxs("div",{children:[e.jsx("label",{className:"block text-[11px] text-zinc-300 mb-1",children:t("common.project")}),e.jsx("select",{value:ne,onChange:s=>{const a=s.target.value;et(a);const c=_.projects.find($=>$.projectId===a);c&&Te(String(c.remainingBalance))},className:"studio-input text-xs min-h-[42px]",children:_.projects.map(s=>e.jsxs("option",{value:s.projectId,children:[s.projectName," — ",t("fin.remainingBalance"),": ",g(s.remainingBalance)]},s.projectId))})]}),pt&&e.jsxs("div",{className:"rounded-xl border p-3 text-xs flex justify-between dash-signal-normal",children:[e.jsxs("span",{children:[t("fin.remainingBalance"),":"]}),e.jsx("strong",{className:"font-mono cal-text-green",children:g(pt.remainingBalance)})]}),e.jsxs("div",{className:"grid grid-cols-1 sm:grid-cols-2 gap-3",children:[e.jsxs("div",{children:[e.jsx("label",{className:"block text-[11px] text-zinc-300 mb-1",children:"Amount (ETB)"}),e.jsx("input",{type:"number",step:"0.01",min:"0.01",required:!0,value:tt,onChange:s=>Te(s.target.value),className:"studio-input text-sm min-h-[42px]"})]}),e.jsxs("div",{children:[e.jsx("label",{className:"block text-[11px] text-zinc-300 mb-1",children:"Method"}),e.jsx("select",{value:nt,onChange:s=>it(s.target.value),className:"studio-input text-sm min-h-[42px]",children:kt.map(s=>e.jsx("option",{value:s,children:s},s))})]})]}),e.jsx(Yt,{label:t("fin.filterByPaymentDate"),value:st,onChange:at}),e.jsx("input",{type:"text",value:rt,onChange:s=>lt(s.target.value),placeholder:"Reference number (optional)",className:"studio-input text-xs min-h-[40px]"}),e.jsx("textarea",{rows:2,value:ot,onChange:s=>dt(s.target.value),placeholder:"Notes (optional)",className:"studio-input text-xs"}),e.jsxs("div",{className:"flex gap-2 pt-2",children:[e.jsx("button",{type:"submit",disabled:ie||!ne,className:"flex-1 rounded-xl bg-[#00FF66] text-[#04140b] font-extrabold text-sm py-2.5 min-h-[44px] hover:bg-[#33ff85] disabled:opacity-50",children:t(ie?"common.loading":"fin.recordPayment")}),e.jsx("button",{type:"button",onClick:()=>Z(null),className:"studio-btn-ghost px-4 text-sm min-h-[44px]",children:t("common.cancel")})]})]})]})}),he&&e.jsx(os,{payment:he,onClose:()=>ke(null)})]})};export{Ns as PaymentsPage};
