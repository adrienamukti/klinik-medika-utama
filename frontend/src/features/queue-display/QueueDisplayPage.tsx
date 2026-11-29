import {useEffect,useRef,useState} from 'react';
import {ExternalLink,Maximize2,RefreshCw,Volume2,VolumeX} from 'lucide-react';
import {backendOrigin,createQueueSocket} from './queue-socket';
import type {QueueCallEvent,QueueSnapshot} from './queue-display.types';

const apiUrl=()=>`${backendOrigin()}/api/v1/queue-display`;
async function getSnapshot():Promise<QueueSnapshot>{
    const response=await fetch(apiUrl(),{cache:'no-store'});
    if(!response.ok)throw new Error('Tidak dapat memuat data antrean.');
    const body=await response.json() as {success:boolean;data:QueueSnapshot};
    if(!body.success)throw new Error('Data antrean tidak tersedia.');
    return body.data;
}
const formatToday=(date:Date)=>new Intl.DateTimeFormat('id-ID',{timeZone:'Asia/Jakarta',weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(date);
const formatClock=(date:Date)=>new Intl.DateTimeFormat('id-ID',{timeZone:'Asia/Jakarta',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(date);
function readQueueNumber(number:string){
    // "U-001" -> "U, nol nol satu" agar TTS tidak membacanya sebagai bilangan satu.
    const digits:Record<string,string>={'0':'nol','1':'satu','2':'dua','3':'tiga','4':'empat','5':'lima','6':'enam','7':'tujuh','8':'delapan','9':'sembilan'};
    const [prefix,sequence='']=number.split('-');
    return `${prefix}, ${[...sequence].map(ch=>digits[ch]||ch).join(', ')}`;
}
function labelForCall(call:QueueCallEvent){
    return call.polyclinicName==='Farmasi dan Kasir'
      ? `Nomor antrean ${readQueueNumber(call.queueNumber)}. Silakan menuju loket Farmasi dan Kasir.`
      : `Nomor antrean ${readQueueNumber(call.queueNumber)}. Silakan menuju ${call.roomName}, ${call.polyclinicName}.`;
}

export default function QueueDisplayPage(){
    const [snapshot,setSnapshot]=useState<QueueSnapshot|null>(null);
    const [clock,setClock]=useState(()=>new Date());
    const [connected,setConnected]=useState(false);
    const [soundOn,setSoundOn]=useState(false);
    const [soundError,setSoundError]=useState('');
    const [error,setError]=useState('');
    const [lastCall,setLastCall]=useState<QueueCallEvent|null>(null);
    const [presentedAt,setPresentedAt]=useState(0);
    const soundOnRef=useRef(false);
    const lastSeenRef=useRef('0');
    const seenIdsRef=useRef<Set<string>>(new Set());
    const speechQueueRef=useRef<QueueCallEvent[]>([]);
    const speakingRef=useRef(false);

    function speakLine(line:string,onDone:()=>void){
        if(!('speechSynthesis' in window)){setSoundError('Browser tidak mendukung pembacaan suara.');onDone();return;}
        const utterance=new SpeechSynthesisUtterance(line);
        utterance.lang='id-ID';utterance.rate=0.88;utterance.pitch=1;utterance.volume=1;
        const voices=window.speechSynthesis.getVoices();
        const indonesia=voices.find(v=>v.lang.toLowerCase()==='id-id')||voices.find(v=>v.lang.toLowerCase().startsWith('id'));
        if(indonesia)utterance.voice=indonesia;
        utterance.onend=()=>onDone();
        utterance.onerror=()=>{setSoundError('Audio tidak dapat dimainkan. Periksa suara dan izin browser.');onDone();};
        window.speechSynthesis.speak(utterance);
    }
    function playNext(){
        if(speakingRef.current||!soundOnRef.current)return;
        const event=speechQueueRef.current.shift();
        if(!event)return;
        speakingRef.current=true;
        setLastCall(event);setPresentedAt(Date.now());
        speakLine(labelForCall(event),()=>{speakingRef.current=false;playNext();});
    }
    function receiveCall(event:QueueCallEvent){
        if(seenIdsRef.current.has(event.id))return;
        seenIdsRef.current.add(event.id);
        if(BigInt(event.id)>BigInt(lastSeenRef.current))lastSeenRef.current=event.id;
        // Ketika suara aktif, kartu TV mengikuti event yang sedang dibacakan
        // (bukan event terbaru yang masih menunggu antrean audio).
        if(!soundOnRef.current){setLastCall(event);setPresentedAt(Date.now());}
        // Bila suara belum diaktifkan, panggilan lama tidak akan diputar belakangan.
        if(soundOnRef.current){speechQueueRef.current.push(event);playNext();}
    }
    async function refresh(){
        try{const next=await getSnapshot();setSnapshot(next);setError('');}
        catch(e){setError(e instanceof Error?e.message:'Gagal memuat antrean.');}
    }
    function activateSound(){
        if(!('speechSynthesis' in window)){setSoundError('Perangkat ini tidak mendukung pengumuman suara otomatis.');return;}
        setSoundError('');soundOnRef.current=true;setSoundOn(true);
        window.speechSynthesis.cancel();
        speakLine('Suara antrean Klinik Medika Utama aktif.',()=>{speakingRef.current=false;playNext();});
    }
    function disableSound(){
        soundOnRef.current=false;setSoundOn(false);speechQueueRef.current=[];
        if('speechSynthesis' in window)window.speechSynthesis.cancel();
        speakingRef.current=false;
    }
    function testSound(){
        if(!('speechSynthesis' in window))return;
        if(speakingRef.current)return;
        speakLine('Tes suara Klinik Medika Utama. Nomor antrean U, nol nol satu, silakan menuju ruang periksa satu.',()=>{});
    }

    useEffect(()=>{
        let live=true;
        let socket:ReturnType<typeof createQueueSocket>|undefined;
        const timer=window.setInterval(()=>setClock(new Date()),1000);
        const fallback=window.setInterval(()=>{void refresh();},15000);
        const init=async()=>{
            try{
                const first=await getSnapshot();if(!live)return;
                setSnapshot(first);lastSeenRef.current=first.lastCallId;
                socket=createQueueSocket();
                socket.on('connect',()=>{setConnected(true);socket?.emit('queue:subscribe',lastSeenRef.current);});
                socket.on('disconnect',()=>setConnected(false));
                socket.on('queue:changed',()=>{void refresh();});
                socket.on('queue:call',(event:QueueCallEvent)=>{receiveCall(event);void refresh();});
            }catch(e){if(live)setError(e instanceof Error?e.message:'Layar antrean tidak dapat terhubung ke layanan klinik.');}
        };
        void init();
        return()=>{live=false;window.clearInterval(timer);window.clearInterval(fallback);socket?.disconnect();soundOnRef.current=false;if('speechSynthesis' in window)window.speechSynthesis.cancel();};
    },[]);

    return <div className="min-h-dvh bg-[#191d22] text-white">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 px-5 py-5 lg:px-10">
            <div>
                <h1 className="text-2xl font-bold tracking-tight lg:text-3xl">Medika <span className="text-[#79c1cf]">Utama</span></h1>
                <p className="mt-1 text-sm text-slate-400">Klinik Medika Utama · Layar Antrean</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
                <div className="text-right"><p className="text-3xl font-bold tabular-nums lg:text-5xl">{formatClock(clock)}</p><p className="text-xs text-slate-400 lg:text-sm">{formatToday(clock)}</p></div>
                <button type="button" className="rounded-lg border border-white/20 p-2.5 text-slate-200 hover:bg-white/10" title="Layar penuh" aria-label="Layar penuh" onClick={()=>void document.documentElement.requestFullscreen?.()}><Maximize2 size={18}/></button>
            </div>
        </header>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-3 text-xs lg:px-10">
            <p className={connected?'text-emerald-300':'text-amber-300'}>● {connected?'Terhubung secara real-time':'Menghubungkan ke server...'}</p>
            <div className="flex flex-wrap items-center gap-2">
                {!soundOn?<button className="flex items-center gap-2 rounded-lg bg-[#23778a] px-3 py-2 font-semibold text-white" onClick={activateSound}><Volume2 size={16}/> Aktifkan suara</button>:<button className="flex items-center gap-2 rounded-lg border border-white/20 px-3 py-2" onClick={disableSound}><VolumeX size={16}/> Matikan suara</button>}
                <button className="rounded-lg border border-white/20 px-3 py-2" onClick={testSound}>Tes suara</button>
                <button title="Muat ulang data antrean" aria-label="Muat ulang" className="rounded-lg border border-white/20 p-2" onClick={()=>void refresh()}><RefreshCw size={16}/></button>
            </div>
        </div>
        {soundError&&<p role="alert" className="mx-5 mt-3 rounded-lg border border-amber-700/40 bg-amber-900/30 p-3 text-xs text-amber-200 lg:mx-10">{soundError}</p>}
        {error&&<p role="alert" className="mx-5 mt-3 rounded-lg border border-red-700/50 bg-red-950/40 p-3 text-sm text-red-200 lg:mx-10">{error}</p>}
        <main className="mx-auto grid max-w-[1800px] gap-7 px-5 py-7 lg:grid-cols-[1.2fr_1fr] lg:px-10">
            <div className="space-y-7">
                <section className="space-y-3">
                    <h2 className="text-sm font-semibold tracking-widest text-slate-400 lg:text-lg">SEDANG DIPANGGIL</h2>
                    {lastCall?.polyclinicName==='Farmasi dan Kasir'&&clock.getTime()-presentedAt<35000?<div className="rounded-2xl border border-emerald-500 bg-emerald-950/60 px-5 py-6"><p className="text-5xl font-extrabold text-white lg:text-7xl">{lastCall.queueNumber}</p><p className="mt-3 text-lg font-semibold text-emerald-200">LOKET FARMASI & KASIR</p><p className="mt-1 text-base text-slate-100">Silakan menuju loket Farmasi & Kasir · Panggilan {lastCall.attempt} dari 3</p></div>:snapshot?.called.length?<div className="grid gap-3">{snapshot.called.map(c=><div key={c.queueNumber} className="rounded-2xl border border-[#3998aa]/70 bg-[#18333b] px-5 py-6 shadow-[0_0_35px_rgba(51,169,189,.12)] lg:px-7"><p className="text-5xl font-extrabold tracking-tight text-white lg:text-7xl">{c.queueNumber}</p><p className="mt-3 text-lg font-semibold text-[#b3e2ea]">{c.polyclinicName}</p><p className="mt-1 text-base text-slate-200">Menuju {c.roomName}</p><p className="mt-2 text-xs text-slate-400">Pemanggilan {c.callAttempts} dari 3</p></div>)}</div>:<div className="grid min-h-[190px] place-items-center rounded-2xl border border-white/10 bg-white/[.025] p-6 text-center text-lg text-slate-500 lg:text-2xl">Menunggu panggilan berikutnya</div>}
                </section>
                <section className="space-y-3"><h2 className="text-sm font-semibold tracking-widest text-slate-400 lg:text-lg">DI RUANG PERIKSA</h2>
                    <div className="flex flex-wrap gap-3">{snapshot?.inExam.length?snapshot.inExam.map(c=><div key={c.queueNumber} className="rounded-2xl border border-white/10 bg-[#31363d] px-5 py-4"><span className="text-2xl font-bold lg:text-3xl">{c.queueNumber}</span><p className="mt-1 text-sm text-slate-300">{c.polyclinicName} · {c.roomName}</p></div>):<p className="text-slate-500">Belum ada pasien dalam pemeriksaan.</p>}</div>
                </section>
                {lastCall&&<p className="rounded-lg bg-white/5 p-3 text-xs text-slate-300">Panggilan terbaru: <strong className="text-white">{lastCall.queueNumber}</strong> — {lastCall.roomName}</p>}
            </div>
            <section className="space-y-3"><h2 className="text-sm font-semibold tracking-widest text-slate-400 lg:text-lg">ANTREAN BERIKUTNYA</h2>
                {snapshot?.polyclinics.length?snapshot.polyclinics.map(p=><div key={p.id} className="rounded-2xl border border-white/10 bg-white/[.025] p-5"><div className="flex flex-wrap items-start justify-between gap-2"><h3 className="text-lg font-semibold lg:text-xl">{p.name}</h3><span className="text-xs text-slate-400">{p.waitingCount} menunggu · {p.completedCount} selesai</span></div><div className="mt-4 flex flex-wrap gap-2">{p.upcoming.length?p.upcoming.map(num=><span key={num} className="rounded-xl bg-[#343a41] px-4 py-2 text-xl font-bold tracking-tight lg:text-2xl">{num}</span>):<p className="text-sm text-slate-500">Tidak ada antrean menunggu</p>}</div></div>):<div className="rounded-xl border border-white/10 p-5 text-slate-400">Belum ada poli aktif.</div>}
            </section>
        </main>
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-5 py-4 text-xs text-slate-500 lg:px-10"><span>Harap memperhatikan nomor antrean dan ruangan tujuan.</span><span>Suara: {soundOn?'Aktif':'Tidak aktif'} · <ExternalLink size={12} className="inline"/> Gunakan mode layar penuh untuk TV</span></footer>
    </div>;
}
