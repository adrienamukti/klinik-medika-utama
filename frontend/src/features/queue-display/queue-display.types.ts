export interface QueueCallEvent {
    id:string;queueNumber:string;polyclinicName:string;roomName:string;attempt:number;createdAt:string;
}
export interface QueueSnapshot {
    date:string;generatedAt:string;lastCallId:string;
    called:{queueNumber:string;polyclinicName:string;roomName:string;callAttempts:number;calledAt:string|null}[];
    inExam:{queueNumber:string;polyclinicName:string;roomName:string}[];
    polyclinics:{id:string;name:string;waitingCount:number;skippedCount:number;completedCount:number;upcoming:string[]}[];
}
