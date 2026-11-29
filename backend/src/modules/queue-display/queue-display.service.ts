import prisma from '../../config/database.ts';
import {clinicToday,parseDate} from '../registration/registration.utils.ts';

export async function queueDisplaySnapshot(){
    const date=clinicToday();
    const [polyclinics,visits,lastCall]=await Promise.all([
        prisma.polyclinic.findMany({where:{isActive:true},select:{id:true,name:true},orderBy:{name:'asc'}}),
        prisma.visit.findMany({
            where:{visitDate:parseDate(date)},
            select:{id:true,polyclinicId:true,queueNumber:true,queueStatus:true,callAttempts:true,calledAt:true,createdAt:true,
                polyclinic:{select:{name:true}},room:{select:{name:true}}},
            orderBy:[{createdAt:'asc'},{id:'asc'}],
        }),
        prisma.queueCallEvent.findFirst({where:{visit:{visitDate:parseDate(date)}},orderBy:{id:'desc'},select:{id:true}}),
    ]);
    return {
        date,generatedAt:new Date().toISOString(),lastCallId:lastCall?.id.toString()??'0',
        called:visits.filter(v=>v.queueStatus==='CALLED').map(v=>({
            queueNumber:v.queueNumber,polyclinicName:v.polyclinic.name,roomName:v.room.name,
            callAttempts:v.callAttempts,calledAt:v.calledAt?.toISOString()??null,
        })),
        inExam:visits.filter(v=>v.queueStatus==='IN_EXAM').map(v=>({
            queueNumber:v.queueNumber,polyclinicName:v.polyclinic.name,roomName:v.room.name,
        })),
        polyclinics:polyclinics.map(p=>{
            const list=visits.filter(v=>v.polyclinicId===p.id);
            return {id:p.id.toString(),name:p.name,
                waitingCount:list.filter(v=>v.queueStatus==='WAITING').length,
                skippedCount:list.filter(v=>v.queueStatus==='SKIPPED').length,
                completedCount:list.filter(v=>v.queueStatus==='EXAM_DONE').length,
                upcoming:list.filter(v=>v.queueStatus==='WAITING').slice(0,8).map(v=>v.queueNumber),
            };
        }),
    };
}
