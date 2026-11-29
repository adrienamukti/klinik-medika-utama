import 'dotenv/config';
import {createServer} from 'node:http';
import app from './app.ts';
import prisma from './config/database.ts';
import {configureQueueRealtime} from './realtime/queue-realtime.ts';

const httpServer=createServer(app);
const realtime=configureQueueRealtime(httpServer);
const port=Number(process.env.PORT||5000);
// Lokal saat pengembangan. Untuk TV melalui LAN perlu konfigurasi host dan firewall tersendiri.
const host=process.env.HOST||'127.0.0.1';

async function start(){
    try{
        await prisma.$connect();
        await realtime.start();
        httpServer.listen(port,host,()=>{
            console.log(`API & Socket.IO Klinik Medika Utama: http://${host}:${port}`);
        });
    }catch(err){console.error('Gagal menjalankan backend:',err);process.exitCode=1;await realtime.stop();await prisma.$disconnect();}
}
let stopping=false;
async function shutdown(){
    if(stopping)return;stopping=true;
    try{
        await realtime.stop();
        await new Promise<void>(resolve=>httpServer.close(()=>resolve()));
        await prisma.$disconnect();
    }finally{process.exit(0);}
}
process.on('SIGINT',()=>void shutdown());
process.on('SIGTERM',()=>void shutdown());
void start();
