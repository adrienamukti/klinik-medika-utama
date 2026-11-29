import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Plus, Save, Trash2 } from 'lucide-react';
import ConfirmDialog from '../../components/ConfirmDialog';
import { doctorApi, rupiah } from './doctor.api';
import type {ExaminationTariff} from './doctor.api';
import { emptyExamination } from './doctor.types';
import type {
  ExaminationPayload, ExaminationDetail, ProcedureOption,
  PrescriptionInput, HistoricalRecord, Vitals, MedicalRecord,
} from './doctor.types';
import { icd10Suggestions } from './diagnosis-suggestions';
import { errorMessage } from '../system-admin/user.api';

const vitalNames: Record<keyof Vitals, string> = {
  systolicBloodPressure: 'Tekanan sistolik (mmHg)',
  diastolicBloodPressure: 'Tekanan diastolik (mmHg)',
  pulseBpm: 'Nadi (/menit)',
  respiratoryRate: 'Frekuensi napas (/menit)',
  oxygenSaturation: 'SpO₂ (%)',
  temperatureCelsius: 'Suhu (°C)',
  weightKg: 'Berat badan (kg)',
  heightCm: 'Tinggi badan (cm)',
};
const vitalKeys = Object.keys(vitalNames) as (keyof Vitals)[];
const dosageForms = ['Tablet', 'Kapsul', 'Sirup', 'Suspensi', 'Salep', 'Krim', 'Gel', 'Tetes', 'Puyer', 'Sachet', 'Injeksi', 'Inhaler', 'Lainnya'];
const units = ['strip', 'botol', 'tube', 'sachet', 'bungkus', 'ampul', 'vial', 'inhaler', 'lembar', 'pot'];
const packageUnit=(form:string)=>['Tablet','Kapsul'].includes(form)?'strip':['Sirup','Suspensi','Tetes'].includes(form)?'botol':['Salep','Krim','Gel'].includes(form)?'tube':form==='Puyer'?'bungkus':form==='Sachet'?'sachet':form==='Inhaler'?'inhaler':null;
const routes = ['Oral', 'Topikal', 'Tetes mata', 'Tetes telinga', 'Nasal', 'Inhalasi', 'Injeksi', 'Rektal', 'Lainnya'];
const emptyMedicine = (): PrescriptionInput => ({
  medicineName: '', strength: null, dosageForm: null, dosage: '',
  route: '', frequency: '', durationDays: null, quantity: 1,
  unit: '', instructions: null,
});

// Draft lama (sebelum patch) masih bisa dibuka.
// Draft baru dipulihkan dari JSON sehingga semua baris yang belum lengkap tetap ada.
function formFromRecord(record: MedicalRecord): ExaminationPayload {
  if (record.draftPayload && record.status === 'DRAFT') {
    return {
      ...emptyExamination(),
      ...record.draftPayload,
      vitals: { ...emptyExamination().vitals, ...record.draftPayload.vitals },
      diagnoses: record.draftPayload.diagnoses || [],
      procedures: record.draftPayload.procedures || [],
      prescriptions: record.draftPayload.prescriptions || [],
    };
  }
  return {
    ...emptyExamination(),
    certificate:record.medicalDocumentPayload?.type==='HEALTH_CERTIFICATE'?{
      colorVision:(record.medicalDocumentPayload.colorVision as 'NORMAL'|'ABNORMAL'|'NOT_EXAMINED')??'NOT_EXAMINED',physicalExam:String(record.medicalDocumentPayload.physicalExam??''),conclusion:String(record.medicalDocumentPayload.conclusion??''),remarks:record.medicalDocumentPayload.remarks?String(record.medicalDocumentPayload.remarks):null}:emptyExamination().certificate,
    mcu:record.medicalDocumentPayload?.type==='MCU'?{physicalExam:String(record.medicalDocumentPayload.physicalExam??''),investigations:String(record.medicalDocumentPayload.investigations??''),conclusion:String(record.medicalDocumentPayload.conclusion??''),recommendations:String(record.medicalDocumentPayload.recommendations??'')}:emptyExamination().mcu,
    subjective: record.subjective,
    objective: record.objective,
    assessment: record.assessment,
    plan: record.plan,
    allergyStatus: record.allergyStatus || 'UNKNOWN',
    allergyDetails: record.allergyDetails || null,
    medicalHistory: record.medicalHistory || null,
    currentMedications: record.currentMedications || null,
    vitals: { ...emptyExamination().vitals, ...record.vitals },
    diagnoses: record.diagnoses.map(d => ({ name: d.name, code: d.code, isPrimary: d.isPrimary })),
    procedures: record.procedures.map(d => ({ medicalServiceId: d.medicalServiceId, quantity: d.quantity })),
    prescriptions: record.prescriptions.map(d => ({
      medicineName: d.medicineName, strength: d.strength ?? null,
      dosageForm: d.dosageForm ?? null, dosage: d.dosage, route: d.route,
      frequency: d.frequency, durationDays: d.durationDays, quantity: d.quantity,
      unit: d.unit, instructions: d.instructions,
    })),
  };
}

export default function ExaminationPage() {
  const { visitId } = useParams<{ visitId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const fromRecords = location.pathname.startsWith('/doctor/medical-records/');
  const [detail, setDetail] = useState<ExaminationDetail | null>(null);
  const [catalog, setCatalog] = useState<ProcedureOption[]>([]);
  const [examinationTariffs,setExaminationTariffs]=useState<ExaminationTariff[]>([]);
  const [history, setHistory] = useState<HistoricalRecord[]>([]);
  const [form, setForm] = useState<ExaminationPayload>(emptyExamination());
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirmation, setConfirmation] = useState<'complete' | 'discard' | null>(null);
  const [completed, setCompleted] = useState<{nextStage: string; nextCalled: {queueNumber: string} | null} | null>(null);
  const readonly = detail?.record?.status === 'COMPLETED';
  const backTarget = fromRecords || readonly ? '/doctor/medical-records' : '/doctor/queue';

  function returnToList() {
    if (busy) return;
    if (dirty && !readonly) { setConfirmation('discard'); return; }
    navigate(backTarget);
  }

  function requestCompletion() {
    if (!detail || !visitId || busy || readonly) return;
    setError('');
    if (['SICK','EMERGENCY'].includes(detail.visit.visitType) && ![form.subjective, form.objective, form.assessment, form.plan].every(x => x.trim())) {
      setError('Lengkapi seluruh catatan SOAP sebelum menyelesaikan pemeriksaan. Kamu tetap bisa Simpan Draft.');
      return;
    }
    if (['SICK','EMERGENCY'].includes(detail.visit.visitType) && (!form.diagnoses.length || form.diagnoses.filter(d => d.isPrimary).length !== 1)) {
      setError('Tambahkan diagnosis dan pilih tepat satu diagnosis utama. Draft tetap dapat disimpan.');
      return;
    }
    if(['SICK','EMERGENCY'].includes(detail.visit.visitType)&&(!form.medicationDecision||(form.medicationDecision==='NOT_REQUIRED'&&!form.medicationReason?.trim())||(form.medicationDecision==='PRESCRIBED'&&!form.prescriptions.length))){setError('Tentukan pemberian resep. Jika tanpa resep, catat alasannya; jika dengan resep, isi minimal satu obat.');return;}
    if(detail.visit.visitType==='HEALTH_CERTIFICATE'&&(!form.certificate?.physicalExam.trim()||!form.certificate?.conclusion.trim())){setError('Lengkapi hasil pemeriksaan fisik dan kesimpulan Surat Keterangan Sehat.');return;}
    if(detail.visit.visitType==='MCU'&&(!form.mcu?.physicalExam.trim()||!form.mcu?.conclusion.trim()||!form.mcu?.recommendations.trim())){setError('Lengkapi hasil MCU, kesimpulan, dan rekomendasi.');return;}
    setConfirmation('complete');
  }

  useEffect(() => {
    let live = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [data, procedures, tariffs] = await Promise.all([
          doctorApi.detail(visitId || ''), doctorApi.catalog(), doctorApi.examinationTariffs(),
        ]);
        if (!live) return;
        setDetail(data);
        setCatalog(procedures);setExaminationTariffs(tariffs);
        const base=data.record?formFromRecord(data.record):emptyExamination();
        if(!data.record?.draftPayload && !data.record?.examinationTariffId && !data.visit.serviceIncludesConsultation){
          const preferred=tariffs.find(t=>t.isDefault&&t.applicableVisitType===data.visit.visitType)||tariffs.find(t=>t.isDefault&&!t.applicableVisitType);
          base.examinationTariffId=preferred?.id??null;
        }
        if(data.record?.examinationTariffId)base.examinationTariffId=data.record.examinationTariffId;
        setForm(base);
        setDirty(false);
        try {
          const rows = await doctorApi.history(data.visit.patient.id);
          if (live) setHistory(rows.filter(r => r.visitId !== data.visit.id));
        } catch {
          // Riwayat opsional; tidak boleh menghalangi pemeriksaan.
        }
      } catch (e) {
        if (live) setError(errorMessage(e));
      } finally {
        if (live) setLoading(false);
      }
    }
    void load();
    return () => { live = false; };
  }, [visitId]);

  useEffect(() => {
    if (!dirty) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = '';
    }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function change<K extends keyof ExaminationPayload>(key: K, value: ExaminationPayload[K]) {
    setForm(old => ({ ...old, [key]: value }));
    setDirty(true);
    setNotice('');
  }
  function setVital(key: keyof Vitals, value: string) {
    change('vitals', { ...form.vitals, [key]: value === '' ? null : Number(value) });
  }
  function changeDiagnosis(index: number, field: 'name' | 'code' | 'isPrimary', value: string | boolean) {
    const list = form.diagnoses.map((d, i) => {
      if (field === 'isPrimary') return { ...d, isPrimary: value === true ? i === index : (i === index ? false : d.isPrimary) };
      if (i !== index) return d;
      if (field === 'name') {
        const found = icd10Suggestions.find(x => x.name === value);
        return { ...d, name: String(value), code: found?.code ?? null };
      }
      const code = String(value);
      const found = icd10Suggestions.find(x => x.code.toLowerCase() === code.trim().toLowerCase());
      return { ...d, code: code || null, name: found && !d.name.trim() ? found.name : d.name };
    });
    change('diagnoses', list);
  }
  function changeProcedure(index: number, field: 'medicalServiceId' | 'quantity', value: string | number) {
    change('procedures', form.procedures.map((p, i) => i === index ? { ...p, [field]: value } : p));
  }
  function changePrescription(index: number, field: keyof PrescriptionInput, value: string | number | null) {
    change('prescriptions', form.prescriptions.map((p, i) => i === index ? { ...p, [field]: value } : p));
  }

  async function save(complete: boolean) {
    if (!detail || !visitId || busy || readonly) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      // Simpan seluruh isian terlebih dahulu, termasuk draft parsial.
      const saved = await doctorApi.draft(visitId, form);
      setDetail(old => old ? { ...old, record: saved } : old);
      setDirty(false);
      if (!complete) {
        setNotice('Draft pemeriksaan berhasil disimpan.');
        return;
      }
      try {
        const result = await doctorApi.complete(visitId);
        setCompleted({ nextStage: result.nextStage, nextCalled: result.nextCalled });
        setDetail(old => old ? { ...old, record: result.record } : old);
      } catch (e) {
        setError(`Draft sudah tersimpan, tetapi pemeriksaan belum dapat diselesaikan: ${errorMessage(e)}`);
      }
    } catch (e) {
      setError(`Draft gagal disimpan: ${errorMessage(e)}. Perubahan masih ada di formulir.`);
    } finally {
      setConfirmation(null);
      setBusy(false);
    }
  }

  if (loading) return <p className="rounded-xl bg-app p-5 text-sm text-muted">Memuat pemeriksaan...</p>;
  if (!detail) return <div className="space-y-4">
    <p className="notice-error">{error || 'Kunjungan tidak ditemukan.'}</p>
    <button type="button" onClick={returnToList} className="clinic-button-secondary">Kembali</button>
  </div>;

  const { visit } = detail;
  const cost = form.procedures.reduce((sum, p) => {
    const price = catalog.find(x => x.id === p.medicalServiceId)?.amount
      ?? detail.record?.procedures.find(x => x.medicalServiceId === p.medicalServiceId)?.unitPrice ?? 0;
    return sum + price * (p.quantity || 0);
  }, 0);
  const oldMedicines = [...new Set(history.flatMap(h => h.prescriptions.map(x => x.medicineName)))];

  return <div className="space-y-5 pb-24">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <button type="button" onClick={returnToList} className="mb-2 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
          <ArrowLeft size={16}/> {fromRecords || readonly ? 'Kembali ke rekam medis' : 'Kembali ke antrean'}
        </button>
        <h1 className="page-title">{fromRecords || readonly ? 'Detail rekam medis' : 'Pemeriksaan pasien'}</h1>
        <p className="mt-1 text-sm text-muted">
          {visit.queueNumber} · Kunjungan {visit.visitNumber} · {visit.polyclinic} · {visit.room} · {({SICK:'Kunjungan Sakit',EMERGENCY:'Gawat Darurat',MCU:'Medical Check Up',HEALTH_CERTIFICATE:'Surat Keterangan Sehat'} as Record<string,string>)[visit.visitType]}
        </p>
      </div>
      <span className={`rounded-lg px-3 py-2 text-xs font-semibold ${readonly ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
        {readonly ? 'Selesai' : detail.record ? 'Draft tersimpan' : 'Dalam pemeriksaan'}
      </span>
    </header>

    {error && <div className="notice-error" role="alert">{error}</div>}
    {notice && <div role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</div>}

    <section className="clinic-card grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
      <div><p className="text-xs text-muted">Nama pasien</p><p className="mt-1 font-semibold">{visit.patient.fullName}</p></div>
      <div><p className="text-xs text-muted">Nomor RM</p><p className="mt-1 font-semibold">{visit.patient.medicalRecordNumber}</p></div>
      <div><p className="text-xs text-muted">Tanggal lahir</p><p className="mt-1 font-semibold">{visit.patient.birthDate || 'Belum dicatat'}</p></div>
      <div><p className="text-xs text-muted">Keluhan awal pendaftaran</p><p className="mt-1 text-sm font-medium">{visit.complaint}</p></div>
    </section>

    <section className="clinic-card p-5">
      <h2 className="text-lg font-semibold">Riwayat kesehatan dan alergi</h2>
      <p className="mt-1 text-xs text-muted">Status alergi tidak diketahui berbeda dengan tidak ada alergi yang diketahui.</p>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <label className="block">
          <span className="field-label">Status alergi</span>
          <select className="clinic-input" disabled={readonly || busy}
            value={form.allergyStatus} onChange={e => {
              const status = e.target.value as ExaminationPayload['allergyStatus'];
              setForm(old => ({
                ...old,
                allergyStatus: status,
                allergyDetails: status === 'KNOWN' ? old.allergyDetails : null,
              }));
              setDirty(true);
              setNotice('');
            }}>
            <option value="UNKNOWN">Belum diketahui</option>
            <option value="NONE_KNOWN">Tidak ada alergi yang diketahui</option>
            <option value="KNOWN">Ada alergi yang diketahui</option>
          </select>
        </label>
        <label className="block">
          <span className="field-label">Rincian alergi {form.allergyStatus === 'KNOWN' ? '*' : '(opsional)'}</span>
          <input className="clinic-input" disabled={readonly || busy} value={form.allergyDetails || ''}
            onChange={e => change('allergyDetails', e.target.value)}
            placeholder="Zat atau obat penyebab alergi dan reaksinya"/>
        </label>
        <label className="block">
          <span className="field-label">Riwayat penyakit (opsional)</span>
          <textarea className="clinic-input" rows={3} disabled={readonly || busy}
            value={form.medicalHistory || ''} onChange={e => change('medicalHistory', e.target.value)}
            placeholder="Riwayat penyakit yang relevan"/>
        </label>
        <label className="block">
          <span className="field-label">Obat rutin yang digunakan (opsional)</span>
          <textarea className="clinic-input" rows={3} disabled={readonly || busy}
            value={form.currentMedications || ''} onChange={e => change('currentMedications', e.target.value)}
            placeholder="Jika ada, tuliskan nama dan aturan penggunaan"/>
        </label>
      </div>
    </section>

    <section className="clinic-card p-5">
      <h2 className="text-lg font-semibold">Tanda vital (opsional)</h2>
      <p className="mt-1 text-xs text-muted">Isi hanya hasil pengukuran yang benar-benar dilakukan.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {vitalKeys.map(k => <label key={k} className="block">
          <span className="field-label">{vitalNames[k]}</span>
          <input className="clinic-input" disabled={readonly || busy} type="number" min="0"
            step={['temperatureCelsius', 'weightKg', 'heightCm'].includes(k) ? '0.1' : '1'}
            value={form.vitals[k] ?? ''} onChange={e => setVital(k, e.target.value)}/>
        </label>)}
      </div>
    </section>

    <section className="clinic-card p-5 space-y-3">
      <h2 className="text-lg font-semibold">Tarif pemeriksaan</h2>
      {visit.serviceIncludesConsultation?<p className="rounded-xl bg-teal-50 p-3 text-sm text-primary">Pemeriksaan Dokter sudah termasuk dalam paket {visit.serviceTariffName}. Tidak ada biaya konsultasi tambahan.</p>:<label className="block"><span className="field-label">Jenis Pemeriksaan (default: Pemeriksaan Umum)</span><select className="clinic-input" disabled={readonly||busy} value={form.examinationTariffId??''} onChange={e=>change('examinationTariffId',e.target.value||null)}><option value="">Gunakan pemeriksaan default Master Tarif</option>{examinationTariffs.filter(x=>!x.applicableVisitType||x.applicableVisitType===visit.visitType).map(x=><option key={x.id} value={x.id}>{x.name} — {rupiah(x.amount)} {x.isDefault?'(Default)':''}</option>)}</select></label>}
      <p className="text-xs text-muted">Harga disimpan sebagai snapshot saat pemeriksaan diselesaikan; Kasir tidak memilih tarif.</p>
    </section>
    {visit.visitType==='HEALTH_CERTIFICATE'&&<section className="clinic-card space-y-4 p-5"><h2 className="text-lg font-semibold">Pemeriksaan Surat Keterangan Sehat</h2><p className="text-sm text-muted">Identitas diambil dari data pasien. Isi hasil yang benar-benar diperiksa. Kesimpulan ditampilkan pada bagian akhir surat cetak.</p>
      <label className="block"><span className="field-label">Pemeriksaan buta warna</span><select className="clinic-input" disabled={readonly||busy} value={form.certificate?.colorVision??'NOT_EXAMINED'} onChange={e=>change('certificate',{...(form.certificate??{physicalExam:'',conclusion:'',remarks:null}),colorVision:e.target.value as 'NORMAL'|'ABNORMAL'|'NOT_EXAMINED'})}><option value="NOT_EXAMINED">Tidak diperiksa</option><option value="NORMAL">Tidak buta warna</option><option value="ABNORMAL">Terindikasi buta warna / temuan abnormal</option></select></label>
      <label className="block"><span className="field-label">Hasil pemeriksaan fisik *</span><textarea className="clinic-input min-h-24" disabled={readonly||busy} rows={3} value={form.certificate?.physicalExam??''} onChange={e=>change('certificate',{...(form.certificate??{colorVision:'NOT_EXAMINED',conclusion:'',remarks:null}),physicalExam:e.target.value})}/></label>
      <label className="block"><span className="field-label">Catatan tambahan (opsional)</span><textarea className="clinic-input" disabled={readonly||busy} rows={2} value={form.certificate?.remarks??''} onChange={e=>change('certificate',{...(form.certificate??{colorVision:'NOT_EXAMINED',physicalExam:'',conclusion:''}),remarks:e.target.value||null})}/></label>
      <label className="block"><span className="field-label">Kesimpulan Dokter *</span><textarea className="clinic-input min-h-24" disabled={readonly||busy} rows={3} value={form.certificate?.conclusion??''} onChange={e=>change('certificate',{...(form.certificate??{colorVision:'NOT_EXAMINED',physicalExam:'',remarks:null}),conclusion:e.target.value})} placeholder="Kesimpulan berdasarkan pemeriksaan sebenarnya, tidak otomatis sehat"/></label>
    </section>}
    {visit.visitType==='MCU'&&<section className="clinic-card space-y-4 p-5"><h2 className="text-lg font-semibold">Hasil Medical Check Up</h2><p className="text-sm text-muted">Paket: {visit.serviceTariffName??'Belum dipilih'}. Hasil MCU tidak boleh disahkan sebelum seluruh pemeriksaan paket yang diperlukan tersedia.</p>
      {([['physicalExam','Hasil pemeriksaan fisik *'],['investigations','Hasil pemeriksaan penunjang / rujukan'],['conclusion','Kesimpulan MCU *'],['recommendations','Rekomendasi dokter *']] as const).map(([key,label])=><label className="block" key={key}><span className="field-label">{label}</span><textarea className="clinic-input min-h-24" rows={3} disabled={readonly||busy} value={form.mcu?.[key]??''} onChange={e=>change('mcu',{...(form.mcu??{physicalExam:'',investigations:'',conclusion:'',recommendations:''}),[key]:e.target.value})}/></label>)}
    </section>}
    {(['SICK','EMERGENCY'].includes(visit.visitType))&&<>
    <section className="clinic-card p-5">
      <h2 className="text-lg font-semibold">Catatan SOAP</h2>
      <p className="mt-1 text-xs text-muted">Boleh disimpan sebagai draft meskipun belum lengkap.</p>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {([
          ['subjective', 'S — Subjective', 'Keluhan, gejala, sejak kapan, riwayat yang disampaikan pasien.'],
          ['objective', 'O — Objective', 'Hasil pemeriksaan fisik dan temuan objektif.'],
          ['assessment', 'A — Assessment', 'Penilaian dan pertimbangan klinis dokter.'],
          ['plan', 'P — Plan', 'Rencana pengobatan, tindakan, edukasi, atau kontrol.'],
        ] as const).map(([key, label, hint]) => <label className="block" key={key}>
          <span className="field-label">{label} *</span>
          <textarea className="clinic-input min-h-32" disabled={readonly || busy} rows={5}
            maxLength={10000} value={form[key]} placeholder={hint}
            onChange={e => change(key, e.target.value)}/>
        </label>)}
      </div>
    </section>

    <section className="clinic-card p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Diagnosis</h2>
          <p className="mt-1 text-xs text-muted">
            Nama diagnosis wajib diisi. Kode ICD-10 dapat ditambahkan jika tersedia.
          </p>
        </div>
        {!readonly && <button type="button" className="clinic-button-secondary"
          disabled={busy || form.diagnoses.length >= 15}
          onClick={() => change('diagnoses', [...form.diagnoses, { name: '', code: null, isPrimary: form.diagnoses.length === 0 }])}>
          <Plus size={15} className="inline"/> Tambah
        </button>}
      </div>
      <datalist id="diagnosis-name-options">
        {icd10Suggestions.map(d => <option key={d.code} value={d.name}/>)}
      </datalist>
      <datalist id="diagnosis-code-options">
        {icd10Suggestions.map(d => <option key={d.code} value={d.code} label={d.name}/>)}
      </datalist>
      <div className="mt-4 space-y-3">
        {!form.diagnoses.length && <p className="text-sm text-muted">Belum ada diagnosis.</p>}
        {form.diagnoses.map((d, i) => <div key={i}
          className="grid gap-3 rounded-xl border border-line p-3 sm:grid-cols-[1fr_150px_auto_auto] sm:items-end">
          <label>
            <span className="field-label">Nama diagnosis *</span>
            <input className="clinic-input" list="diagnosis-name-options" disabled={readonly || busy}
              maxLength={250} value={d.name} placeholder="Ketik atau cari diagnosis"
              onChange={e => changeDiagnosis(i, 'name', e.target.value)}/>
          </label>
          <label>
            <span className="field-label">Kode ICD-10 (opsional)</span>
            <input className="clinic-input" list="diagnosis-code-options" disabled={readonly || busy}
              maxLength={30} value={d.code || ''} placeholder="Cari kode"
              onChange={e => changeDiagnosis(i, 'code', e.target.value)}/>
          </label>
          <label className="flex items-center gap-2 pb-2 text-xs">
            <input type="checkbox" disabled={readonly || busy} checked={d.isPrimary}
              onChange={e => changeDiagnosis(i, 'isPrimary', e.target.checked)}/> Utama
          </label>
          {!readonly && <button type="button" className="icon-button" disabled={busy}
            aria-label="Hapus diagnosis" onClick={() => change('diagnoses', form.diagnoses.filter((_, j) => j !== i))}>
            <Trash2 size={16}/>
          </button>}
        </div>)}
      </div>
    </section>

    </>}
    <section className="clinic-card p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Tindakan medis</h2>
          <p className="mt-1 text-xs text-muted">Tarif mengikuti Master Tarif, bukan diisi manual oleh dokter.</p>
        </div>
        {!readonly && <button type="button" className="clinic-button-secondary"
          disabled={busy || form.procedures.length >= 30}
          onClick={() => change('procedures', [...form.procedures, { medicalServiceId: '', quantity: 1 }])}>
          <Plus size={15} className="inline"/> Tambah tindakan
        </button>}
      </div>
      <div className="mt-4 space-y-3">
        {!form.procedures.length && <p className="text-sm text-muted">Tidak ada tindakan tambahan.</p>}
        {form.procedures.map((p, i) => {
          const option = catalog.find(x => x.id === p.medicalServiceId);
          const original = detail.record?.procedures.find(x => x.medicalServiceId === p.medicalServiceId);
          return <div key={i}
            className="grid gap-3 rounded-xl border border-line p-3 sm:grid-cols-[minmax(0,1fr)_90px_125px_auto] sm:items-end">
            <label>
              <span className="field-label">Tindakan</span>
              <select className="clinic-input" disabled={readonly || busy} value={p.medicalServiceId}
                onChange={e => changeProcedure(i, 'medicalServiceId', e.target.value)}>
                <option value="">Pilih tindakan</option>
                {catalog.map(x => <option key={x.id} value={x.id}>{x.name} — {rupiah(x.amount)}</option>)}
                {original && !option && <option value={original.medicalServiceId}>{original.name} (snapshot)</option>}
              </select>
            </label>
            <label>
              <span className="field-label">Jumlah</span>
              <input className="clinic-input" type="number" min="1" max="20"
                disabled={readonly || busy} value={p.quantity}
                onChange={e => changeProcedure(i, 'quantity', Number(e.target.value))}/>
            </label>
            <div className="pb-2 text-sm font-semibold text-ink">
              {rupiah((option?.amount ?? original?.unitPrice ?? 0) * (p.quantity || 0))}
            </div>
            {!readonly && <button type="button" className="icon-button" disabled={busy}
              aria-label="Hapus tindakan" onClick={() => change('procedures', form.procedures.filter((_, j) => j !== i))}>
              <Trash2 size={16}/>
            </button>}
          </div>;
        })}
        <p className="text-right text-sm font-semibold">Estimasi total tindakan: {rupiah(cost)}</p>
      </div>
    </section>

    {(['SICK','EMERGENCY'].includes(visit.visitType))&&<section className="clinic-card space-y-3 p-5"><h2 className="text-lg font-semibold">Keputusan pemberian obat *</h2><div className="flex flex-wrap gap-4 text-sm"><label className="flex gap-2"><input type="radio" checked={form.medicationDecision==='PRESCRIBED'} disabled={readonly||busy} onChange={()=>change('medicationDecision','PRESCRIBED')}/> Diberikan resep</label><label className="flex gap-2"><input type="radio" checked={form.medicationDecision==='NOT_REQUIRED'} disabled={readonly||busy} onChange={()=>change('medicationDecision','NOT_REQUIRED')}/> Tidak memerlukan resep</label></div>{form.medicationDecision==='NOT_REQUIRED'&&<label className="block"><span className="field-label">Alasan klinis tanpa resep *</span><textarea className="clinic-input" rows={2} disabled={readonly||busy} value={form.medicationReason??''} onChange={e=>change('medicationReason',e.target.value)}/></label>}</section>}
    {(visit.visitType==='MCU'||visit.visitType==='HEALTH_CERTIFICATE'||form.medicationDecision!=='NOT_REQUIRED')&&<section className="clinic-card p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Resep elektronik</h2>
          <p className="mt-1 text-xs text-muted">
            Tuliskan nama obat dan jumlah sesuai resep. Apoteker akan mencocokkan obat dengan persediaan.
          </p>
        </div>
        {!readonly && <button type="button" className="clinic-button-secondary"
          disabled={busy || form.prescriptions.length >= 30}
          onClick={() => change('prescriptions', [...form.prescriptions, emptyMedicine()])}>
          <Plus size={15} className="inline"/> Tambah obat
        </button>}
      </div>
      <datalist id="medicine-name-options">{oldMedicines.map(name => <option value={name} key={name}/>)}</datalist>
      <datalist id="route-options">{routes.map(name => <option value={name} key={name}/>)}</datalist>
      
      <div className="mt-4 space-y-3">
        {!form.prescriptions.length && <p className="text-sm text-muted">Tidak ada resep obat. Pasien akan menuju Kasir setelah pemeriksaan.</p>}
        {form.prescriptions.map((p, i) => <div key={i} className="rounded-xl border border-line p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm font-semibold">Obat {i + 1}</span>
            {!readonly && <button type="button" className="icon-button" disabled={busy}
              aria-label="Hapus obat" onClick={() => change('prescriptions', form.prescriptions.filter((_, j) => j !== i))}>
              <Trash2 size={16}/>
            </button>}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <label>
              <span className="field-label">Nama obat *</span>
              <input className="clinic-input" disabled={readonly || busy} list="medicine-name-options"
                value={p.medicineName} maxLength={200} placeholder="Ketik nama obat"
                onChange={e => changePrescription(i, 'medicineName', e.target.value)}/>
            </label>
            <label>
              <span className="field-label">Kekuatan / konsentrasi</span>
              <input className="clinic-input" disabled={readonly || busy} maxLength={100}
                value={p.strength || ''} placeholder="Contoh: 500 mg atau 125 mg/5 mL"
                onChange={e => changePrescription(i, 'strength', e.target.value)}/>
            </label>
            <label>
              <span className="field-label">Bentuk sediaan</span>
              <select className="clinic-input" disabled={readonly || busy}
                value={p.dosageForm || ''} onChange={e => {
                  const dosageForm=e.target.value;
                  const unit=packageUnit(dosageForm);
                  change('prescriptions',form.prescriptions.map((rx,j)=>j===i?{...rx,dosageForm:dosageForm||null,unit:unit??rx.unit}:rx));
                }}>
                <option value="">Pilih bentuk (opsional)</option>
                {dosageForms.map(item => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            <label>
              <span className="field-label">Dosis / cara pakai *</span>
              <input className="clinic-input" disabled={readonly || busy}
                value={p.dosage} maxLength={100} placeholder="Contoh: 1 tablet, 5 mL, oles tipis"
                onChange={e => changePrescription(i, 'dosage', e.target.value)}/>
            </label>
            <label>
              <span className="field-label">Frekuensi *</span>
              <input className="clinic-input" disabled={readonly || busy} maxLength={100}
                value={p.frequency} placeholder="Contoh: 2 kali sehari"
                onChange={e => changePrescription(i, 'frequency', e.target.value)}/>
            </label>
            <label>
              <span className="field-label">Rute pemberian *</span>
              <input className="clinic-input" disabled={readonly || busy} list="route-options"
                maxLength={80} value={p.route} placeholder="Contoh: Oral / Topikal"
                onChange={e => changePrescription(i, 'route', e.target.value)}/>
            </label>
            <label>
              <span className="field-label">Durasi (hari)</span>
              <input className="clinic-input" disabled={readonly || busy} type="number"
                min={1} max={365} value={p.durationDays ?? ''} placeholder="Opsional"
                onChange={e => changePrescription(i, 'durationDays', e.target.value === '' ? null : Number(e.target.value))}/>
            </label>
            <label>
              <span className="field-label">Jumlah diresepkan *</span>
              <input className="clinic-input" disabled={readonly || busy} type="number"
                min="1" step="1" value={p.quantity}
                onChange={e => changePrescription(i, 'quantity', Number(e.target.value))}/>
            </label>
            <label>
              <span className="field-label">Satuan jumlah *</span>
              <select className="clinic-input" disabled={readonly || busy || (['Tablet','Kapsul'].includes(p.dosageForm??'') && p.unit.toLowerCase()==='strip')}
                value={p.unit}
                onChange={e => changePrescription(i,'unit',e.target.value)}>
                <option value="">Pilih satuan kemasan</option>
                {p.unit && !units.includes(p.unit.toLowerCase()) && <option value={p.unit}>{p.unit.toUpperCase()} (data lama, perlu koreksi)</option>}
                {units.map(unit=><option key={unit} value={unit}>{unit.toUpperCase()}</option>)}
              </select>
              {['Tablet','Kapsul'].includes(p.dosageForm??'')&&<span className="mt-1 block text-xs text-muted">Jumlah penyerahan menggunakan strip. Isi per strip mengikuti jenis obat dan diperiksa Apoteker. {p.unit.toLowerCase()!=='strip'&&'Data lama: silakan pilih STRIP dan periksa kembali jumlah.'}</span>}
            </label>
            <label className="sm:col-span-2 xl:col-span-3">
              <span className="field-label">Instruksi tambahan</span>
              <textarea className="clinic-input" disabled={readonly || busy} rows={2}
                maxLength={500} value={p.instructions || ''}
                placeholder="Contoh: oles pada area kulit yang diperiksa, gunakan alat takar 5 mL"
                onChange={e => changePrescription(i, 'instructions', e.target.value)}/>
            </label>
          </div>
        </div>)}
      </div>
    </section>

    }
    {history.length > 0 && <section className="clinic-card p-5">
      <h2 className="text-lg font-semibold">Riwayat pemeriksaan pasien</h2>
      <p className="mt-1 text-xs text-muted">Catatan sebelumnya untuk mendukung kesinambungan pemeriksaan.</p>
      <div className="mt-3 space-y-3">
        {history.map(h => <details key={h.id} className="rounded-xl border border-line p-3 text-sm">
          <summary className="cursor-pointer font-semibold">
            {h.visitDate} · {h.diagnoses.map(d => d.name).join(', ') || 'Tidak ada diagnosis'}
          </summary>
          <div className="mt-3 grid gap-2 text-muted">
            <p>S: {h.subjective}</p><p>O: {h.objective}</p>
            <p>A: {h.assessment}</p><p>P: {h.plan}</p>
            {h.prescriptions.length > 0 && <p>Resep: {h.prescriptions.map(x => x.medicineName).join(', ')}</p>}
          </div>
        </details>)}
      </div>
    </section>}

    {!readonly && <footer className="sticky bottom-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white p-4 shadow-lg">
      <span className="text-xs text-muted" aria-live="polite">
        {busy ? 'Menyimpan...' : dirty ? 'Ada perubahan yang belum disimpan.' : detail.record ? 'Draft tersimpan.' : 'Belum ada draft.'}
      </span>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="clinic-button-secondary" disabled={busy}
          onClick={() => setConfirmation('discard')}>Batal</button>
        <button type="button" className="clinic-button-secondary" disabled={busy}
          onClick={() => void save(false)}>
          <Save size={17} className="inline"/> {busy ? 'Menyimpan...' : 'Simpan Draft'}
        </button>
        <button type="button" className="clinic-button" disabled={busy}
          onClick={requestCompletion}>
          <CheckCircle2 size={17} className="inline"/> Selesaikan Pemeriksaan
        </button>
      </div>
    </footer>}
    {readonly && !completed && <div className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-700">
      Pemeriksaan telah selesai dan tidak dapat diedit melalui formulir ini.
    </div>}

    <ConfirmDialog
      open={confirmation === 'complete'}
      title="Selesaikan pemeriksaan?"
      description="Setelah pemeriksaan diselesaikan, rekam medis tidak dapat diubah melalui formulir ini. Pasien akan melanjutkan pelayanan ke Farmasi atau Kasir."
      cancelLabel="Batal"
      confirmLabel="Ya, Selesaikan"
      loading={busy}
      onCancel={() => setConfirmation(null)}
      onConfirm={() => void save(true)}
    />
    <ConfirmDialog
      open={confirmation === 'discard'}
      title="Batalkan perubahan?"
      description={dirty
        ? 'Ada perubahan yang belum disimpan. Jika kembali sekarang, perubahan tersebut akan hilang. Pemeriksaan pasien tidak akan dibatalkan.'
        : 'Kembali dari form pemeriksaan? Data dan status pemeriksaan pasien tidak akan dihapus atau dibatalkan.'}
      cancelLabel="Tetap Mengisi"
      confirmLabel="Ya, Batalkan"
      danger
      onCancel={() => setConfirmation(null)}
      onConfirm={() => { setConfirmation(null); setDirty(false); navigate(backTarget); }}
    />
    {completed && <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/45 p-4">
      <section role="dialog" aria-modal="true" aria-labelledby="examination-completed-title" className="w-full max-w-md rounded-2xl border border-line bg-white p-6 shadow-2xl">
        <div className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700"><CheckCircle2 size={23}/></span>
          <div>
            <h2 id="examination-completed-title" className="text-lg font-bold text-ink">Pemeriksaan berhasil diselesaikan</h2>
            <p className="mt-2 text-sm leading-6 text-muted">Pasien selanjutnya menuju {completed.nextStage === 'PHARMACY' ? 'Farmasi' : 'Kasir'}.
              {completed.nextCalled ? ` Antrean ${completed.nextCalled.queueNumber} telah dipanggil.` : ''}
            </p>
          </div>
        </div>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button className="clinic-button-secondary" type="button" onClick={() => navigate('/doctor/medical-records')}>Lihat Rekam Medis</button>
          <button className="clinic-button" type="button" onClick={() => navigate('/doctor/queue')}>Kembali ke Antrean</button>
        </div>
      </section>
    </div>}
  </div>;
}
