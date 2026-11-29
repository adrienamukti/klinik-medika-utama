import {displayDate} from './registration.api';
import type {Visit,VisitType} from './registration.types';

/**
 * Cetak tiket antrean dari data kunjungan yang sudah dikembalikan server.
 * Tidak membuat antrean baru dan tidak menampilkan data medis sensitif.
 */
const visitTypeLabel:Record<VisitType,string>={
  SICK:'Kunjungan Sakit',
  EMERGENCY:'Gawat Darurat',
  MCU:'Medical Check Up',
  HEALTH_CERTIFICATE:'Surat Keterangan Sehat',
};

function escapeHtml(value:string|number|null|undefined):string {
  const special:Record<string,string>={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
  return String(value??'—').replace(/[&<>"']/g,char=>special[char]);
}

export function printRegistrationTicket(visit:Visit):void {
  if(visit.queueStatus==='CANCELLED'||visit.visitStatus==='CANCELLED') {
    throw new Error('Tiket antrean yang dibatalkan tidak dapat dicetak.');
  }
  const html=`<!doctype html><html lang="id"><head><meta charset="utf-8"/>
    <title>Tiket Antrean ${escapeHtml(visit.queueNumber)}</title>
    <style>
      @page { size:80mm 125mm; margin:0; }
      * { box-sizing:border-box; }
      html,body { margin:0; padding:0; background:#fff; color:#111; }
      body { font-family:Arial,Helvetica,sans-serif; font-size:11px; line-height:1.35; }
      .ticket { width:80mm; padding:5mm 4mm; }
      .center { text-align:center; }
      .clinic { font-weight:800; font-size:15px; letter-spacing:.5px; }
      .address { font-size:10px; margin-top:3px; }
      .divider { border:0; border-top:1px dashed #555; margin:10px 0; }
      .number { font-weight:900; font-size:40px; letter-spacing:1px; line-height:1.15; margin:4px 0; }
      .small { font-size:10px; }
      .label { color:#444; font-size:10px; }
      .field { margin:7px 0; overflow-wrap:anywhere; }
      .value { font-size:12px; font-weight:700; }
      .row { display:flex; justify-content:space-between; gap:8px; }
      .foot { font-size:10px; text-align:center; line-height:1.5; }
      @media screen { body { width:80mm; } }
    </style></head><body><main class="ticket">
      <header class="center"><div class="clinic">KLINIK MEDIKA UTAMA</div>
        <div class="address">Jl. Kopo Sayati, Bandung</div></header>
      <hr class="divider"/>
      <div class="center"><div class="small"><strong>TIKET ANTREAN PEMERIKSAAN</strong></div>
        <div class="number">${escapeHtml(visit.queueNumber)}</div>
        <div class="small">${escapeHtml(displayDate(visit.visitDate))}</div></div>
      <hr class="divider"/>
      <div class="field"><div class="label">Nama Pasien</div><div class="value">${escapeHtml(visit.patient.fullName)}</div></div>
      <div class="row">
        <div class="field"><div class="label">No. RM</div><div class="value">${escapeHtml(visit.patient.medicalRecordNumber)}</div></div>
        <div class="field"><div class="label">No. Kunjungan</div><div class="value">${escapeHtml(visit.visitNumber)}</div></div>
      </div>
      <div class="field"><div class="label">Jenis Kunjungan</div><div class="value">${escapeHtml(visitTypeLabel[visit.visitType]??'Kunjungan')}</div></div>
      <div class="field"><div class="label">Poliklinik</div><div class="value">${escapeHtml(visit.polyclinic.name)}</div></div>
      <div class="field"><div class="label">Ruang Tujuan</div><div class="value">${escapeHtml(visit.room.name)}</div></div>
      <div class="field"><div class="label">Dokter Pemeriksa</div><div class="value">${escapeHtml(visit.doctor.fullName)}</div></div>
      <hr class="divider"/>
      <footer class="foot"><strong>Harap simpan tiket ini.</strong><br/>
        Perhatikan nomor antrean pada Smart TV dan pengumuman suara.<br/>
        <span class="small">Tiket ini bukan bukti pembayaran.</span></footer>
    </main></body></html>`;

  // Frame cetak terisolasi: tidak mengganggu layout aplikasi maupun antrean.
  const frame=document.createElement('iframe');
  frame.title='Preview Cetak Tiket Antrean';
  frame.setAttribute('aria-hidden','true');
  frame.style.cssText='position:fixed;left:-10000px;top:0;width:80mm;height:125mm;border:0;';
  let cleaned=false;
  let cleanupTimer:number|undefined;
  const cleanup=()=>{
    if(cleaned)return;
    cleaned=true;
    if(cleanupTimer!==undefined)window.clearTimeout(cleanupTimer);
    frame.remove();
  };
  frame.addEventListener('load',()=>{
    try{
      const printWindow=frame.contentWindow;
      if(!printWindow){cleanup();return;}
      printWindow.addEventListener('afterprint',cleanup,{once:true});
      printWindow.focus();
      printWindow.print();
    }catch{cleanup();}
  },{once:true});
  frame.srcdoc=html;
  document.body.appendChild(frame);
  cleanupTimer=window.setTimeout(cleanup,60000);
}
