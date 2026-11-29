import {io} from 'socket.io-client';
export function backendOrigin(){
    const configured=import.meta.env.VITE_API_URL||'http://127.0.0.1:5000/api/v1';
    return new URL(configured,window.location.origin).origin;
}
export function createQueueSocket(){
    return io(backendOrigin(),{transports:['websocket','polling'],reconnection:true});
}
