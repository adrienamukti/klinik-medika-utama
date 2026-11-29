import type {Server as HttpServer} from 'node:http';
import {Server} from 'socket.io';
import prisma from '../config/database.ts';
import {repeatCall} from '../modules/registration/doctor-queue.service.ts';
import {repeatPharmacyCalls} from '../modules/pharmacy/pharmacy-call-repeater.ts';
import {clinicToday,parseDate} from '../modules/registration/registration.utils.ts';

type CallRow={id:bigint;queueNumber:string;polyclinicName:string;roomName:string;attempt:number;createdAt:Date};
function toEvent(row:CallRow){return {
    id:row.id.toString(),queueNumber:row.queueNumber,
    polyclinicName:row.polyclinicName,roomName:row.roomName,
    attempt:row.attempt,createdAt:row.createdAt.toISOString(),
};}

export function configureQueueRealtime(httpServer:HttpServer){
    const io=new Server(httpServer,{
        cors:{origin:process.env.FRONTEND_URL||'http://localhost:5173',methods:['GET','POST']},
    });
    let timer:ReturnType<typeof setInterval>|undefined;
    let busy=false;
    let cursor=0n;
    let visitSignature='';

    io.on('connection',socket=>{
        // Client mendapat snapshot terlebih dahulu, kemudian meminta panggilan sejak snapshot.
        socket.on('queue:subscribe',async(value:unknown)=>{
            try{
                if(typeof value!=='string'||!/^\d{1,20}$/.test(value))return;
                const since=BigInt(value);
                const rows=await prisma.queueCallEvent.findMany({
                    where:{id:{gt:since},visit:{visitDate:parseDate(clinicToday())}},
                    select:{id:true,queueNumber:true,polyclinicName:true,roomName:true,attempt:true,createdAt:true},
                    orderBy:{id:'asc'},take:100,
                });
                for(const row of rows)socket.emit('queue:call',toEvent(row));
                socket.emit('queue:changed');
            }catch(error){console.error('Sinkronisasi antrean gagal:',error);}
        });
    });

    async function tick(){
        if(busy)return;busy=true;
        try{
            const day=parseDate(clinicToday());
            // Kedua sumber panggilan menyimpan event pada tabel yang sama.
            // Browser TV memutar semua event berurutan agar suara tidak bertabrakan.
            const due=new Date(Date.now()-9000);
            const readyDoctors=await prisma.doctorQueueControl.findMany({
                where:{isReady:true,isPaused:false,readyDate:day},select:{doctorId:true},take:150,
            });
            for(const doctor of readyDoctors){
                const called=await prisma.visit.findFirst({
                    where:{doctorId:doctor.doctorId,visitDate:day,queueStatus:'CALLED',callAttempts:{lt:3},calledAt:{lte:due}},
                    select:{id:true},orderBy:{calledAt:'asc'},
                });
                if(!called)continue;
                try{await repeatCall(doctor.doctorId,called.id);}catch(error){console.error('Panggilan ulang Dokter gagal:',error);}
            }
            await repeatPharmacyCalls();
            const [visitState,latest]=await Promise.all([
                prisma.visit.aggregate({where:{visitDate:day},_max:{updatedAt:true},_count:{_all:true}}),
                prisma.queueCallEvent.findMany({
                    where:{id:{gt:cursor},visit:{visitDate:day}},
                    select:{id:true,queueNumber:true,polyclinicName:true,roomName:true,attempt:true,createdAt:true},
                    orderBy:{id:'asc'},take:200,
                }),
            ]);
            const nextSignature=`${clinicToday()}-${visitState._max.updatedAt?.getTime()??0}-${visitState._count._all}`;
            if(nextSignature!==visitSignature){visitSignature=nextSignature;io.emit('queue:changed');}
            for(const row of latest){
                io.emit('queue:call',toEvent(row));
                cursor=row.id;
            }
        }catch(error){console.error('Realtime antrean gagal:',error);}
        finally{busy=false;}
    }

    return {
        async start(){
            // Jangan otomatis memperdengarkan panggilan lama ketika backend baru hidup.
            const last=await prisma.queueCallEvent.findFirst({orderBy:{id:'desc'},select:{id:true}});
            cursor=last?.id??0n;
            timer=setInterval(()=>void tick(),1200);
            await tick();
        },
        async stop(){if(timer)clearInterval(timer);await io.close();},
    };
}
