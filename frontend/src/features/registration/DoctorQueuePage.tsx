import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Clock3,
  PauseCircle,
  PhoneCall,
  RefreshCw,
  SkipForward,
  Stethoscope,
  RotateCcw,
} from 'lucide-react';
import type { AuthUser } from '../auth/auth.types';
import { clinicDate, displayDate, registrationApi } from './registration.api';
import type { DoctorQueueData, Visit } from './registration.types';
import { errorMessage } from '../system-admin/user.api';
import { createQueueSocket } from '../queue-display/queue-socket';

export default function DoctorQueuePage({ user }: { user: AuthUser }) {
  const navigate = useNavigate();
  const [data, setData] = useState<DoctorQueueData | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function load() {
    try {
      setData(await registrationApi.doctorQueue());
      setError('');
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  useEffect(() => {
    const initialLoad = window.setTimeout(() => void load(), 0);
    const t = window.setInterval(() => void load(), 15000);
    const socket = createQueueSocket();
    socket.on('queue:changed', () => void load());
    return () => {
      window.clearTimeout(initialLoad);
      window.clearInterval(t);
      socket.disconnect();
    };
  }, []);

  async function action(fn: () => Promise<unknown>) {
    setBusy(true);
    setError('');
    try {
      await fn();
      await load();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const called = data?.visits.find((v) => v.queueStatus === 'CALLED');
  const inExam = data?.visits.find((v) => v.queueStatus === 'IN_EXAM');
  const waiting = data?.visits.filter((v) => v.queueStatus === 'WAITING') || [];
  const skipped = data?.visits.filter((v) => v.queueStatus === 'SKIPPED') || [];
  const ready = data?.control.isReady || false;
  const paused = data?.control.isPaused || false;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="page-title">Antrean pemeriksaan</h1>
          <p className="mt-1 text-sm text-muted">
            {user.fullName} · {displayDate(clinicDate())}
          </p>
        </div>
        <button
          className="icon-button"
          aria-label="Muat ulang"
          onClick={() => void load()}
        >
          <RefreshCw size={18} />
        </button>
      </header>

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="clinic-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold">Kesiapan pelayanan</p>
            <p className="mt-1 text-xs text-muted">
              {!ready
                ? 'Belum siap — tidak memanggil otomatis'
                : paused
                  ? 'Jeda — pemanggilan berikutnya ditahan'
                  : 'Siap — sistem memanggil pasien berikutnya bila tidak ada pasien aktif'}
            </p>
          </div>
          <div className="flex gap-2">
            {!ready ? (
              <button
                disabled={busy}
                onClick={() => void action(() => registrationApi.doctorReady(true))}
                className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white"
              >
                <CheckCircle2 size={18} /> Siap melayani
              </button>
            ) : (
              <>
                <button
                  disabled={busy}
                  onClick={() => void action(() => registrationApi.doctorPause(!paused))}
                  className="flex items-center gap-2 rounded-xl border border-line bg-white px-4 py-2 text-sm font-semibold"
                >
                  <PauseCircle size={18} />
                  {paused ? 'Lanjutkan' : 'Jeda'}
                </button>
                <button
                  disabled={busy}
                  onClick={() => void action(() => registrationApi.doctorReady(false))}
                  className="rounded-xl border border-line px-4 py-2 text-sm"
                >
                  Akhiri kesiapan
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_.8fr]">
        <div className="space-y-4">
          <div className="clinic-card p-5">
            <h2 className="mb-3 font-semibold">Pasien aktif</h2>
            {inExam ? (
              <PatientLine item={inExam} note="Sedang di ruang periksa" />
            ) : called ? (
              <div className="space-y-3">
                <PatientLine
                  item={called}
                  note={`Pemanggilan ke-${called.callAttempts} dari 3`}
                />
                <div className="flex flex-wrap gap-2">
                <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                    void action(async () => {
                        await registrationApi.doctorAction(called.id, 'start');
                        navigate(`/doctor/examinations/${called.id}`);
                    })
                    }
                    className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white"
                >
                    <Stethoscope size={17} />
                    Mulai Pemeriksaan
                </button>

                <button
                    type="button"
                    disabled={busy || called.callAttempts < 3}
                    onClick={() =>
                    void action(() =>
                        registrationApi.doctorAction(called.id, 'skip')
                    )
                    }
                    className="flex items-center gap-2 rounded-xl border border-line px-4 py-2 text-sm"
                >
                    <SkipForward size={17} />
                    Lewati
                </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  <p className="rounded-xl bg-sky-50 px-3 py-2 text-xs text-primary">
                    Panggilan otomatis setiap 9 detik, maksimal 3 kali.
                  </p>
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-app p-5 text-sm text-muted">
                Belum ada pasien aktif.{' '}
                {ready && !paused
                  ? 'Pasien menunggu akan dipanggil otomatis.'
                  : 'Tekan Siap Melayani untuk mengaktifkan antrean.'}
              </div>
            )}

            {inExam && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-primary/5 p-3">
                <p className="text-xs text-muted">
                  Catat SOAP, diagnosis, tindakan, serta resep sebelum menyelesaikan pemeriksaan.
                </p>
                <Link className="clinic-button" to={`/doctor/examinations/${inExam.id}`}>
                  Buka pemeriksaan
                </Link>
              </div>
            )}
          </div>

          <div className="clinic-card p-5">
            <h2 className="mb-3 font-semibold">Menunggu ({waiting.length})</h2>
            <div className="space-y-2">
              {waiting.length ? (
                waiting.map((v) => <PatientLine key={v.id} item={v} />)
              ) : (
                <p className="text-sm text-muted">Tidak ada pasien menunggu.</p>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="clinic-card p-5">
            <h2 className="mb-3 font-semibold">Ringkasan</h2>
            <div className="space-y-3">
              {[
                ['Menunggu', waiting.length, Clock3],
                ['Dipanggil', called ? 1 : 0, PhoneCall],
                ['Pemeriksaan berlangsung', inExam ? 1 : 0, Stethoscope],
              ].map(([label, val, Icon]) => {
                const I = Icon as typeof Clock3;
                return (
                  <div key={String(label)} className="flex items-center gap-2 text-sm">
                    <I size={17} className="text-primary" />
                    <span className="flex-1">{String(label)}</span>
                    <strong>{Number(val)}</strong>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="clinic-card p-5">
            <h2 className="mb-3 font-semibold">Antrean terlewati ({skipped.length})</h2>
            <div className="space-y-2">
              {skipped.length ? (
                skipped.map((v) => (
                  <div
                    className="flex flex-wrap items-center gap-2 rounded-xl bg-app p-3"
                    key={v.id}
                  >
                    <span className="min-w-0 flex-1 text-sm font-medium">
                      {v.queueNumber} · {v.patient.fullName}
                    </span>
                    <button
                      disabled={busy}
                      onClick={() =>
                        void action(() => registrationApi.doctorAction(v.id, 'retry'))
                      }
                      className="flex items-center gap-1 text-xs font-semibold text-primary"
                    >
                      <RotateCcw size={14} /> Masukkan kembali
                    </button>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted">Tidak ada antrean terlewati.</p>
              )}
            </div>
          </div>
        </div>
      </div>

      <p className="rounded-xl bg-app p-4 text-xs text-muted">
        Pemanggilan langsung ditampilkan dan dibacakan melalui Layar Antrean jika suara telah diaktifkan pada perangkat TV.
      </p>
    </div>
  );
}

function PatientLine({ item, note }: { item: Visit; note?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white p-3">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">
          {item.queueNumber} · {item.patient.fullName}
        </p>
        <p className="mt-1 text-xs text-muted">
          {item.polyclinic.name} · {item.room.name}
          {note ? ` · ${note}` : ''}
        </p>
      </div>
      <span className="text-xs text-muted">RM {item.patient.medicalRecordNumber}</span>
    </div>
  );
}