export type QueueStatus='WAITING'|'CALLED'|'IN_EXAM'|'EXAM_DONE'|'SKIPPED'|'CANCELLED';
export type PayerType='SELF'|'BPJS'|'INSURANCE';
export type VisitType='SICK'|'EMERGENCY'|'MCU'|'HEALTH_CERTIFICATE';
export type ServiceTariff={id:string;name:string;category:string;amount:number;includesConsultation:boolean};
export interface PatientCandidate {id:string;medicalRecordNumber:string|null;fullName:string;birthDate:string|null;birthPlace?:string|null;gender:'MALE'|'FEMALE';phoneMasked:string|null;nikMasked:string|null}
export interface Patient extends Omit<PatientCandidate,'phoneMasked'|'nikMasked'> {nik:string|null;phone:string|null;address:string|null;guardianName:string|null;createdAt:string;updatedAt:string}
export interface PatientPayload {fullName:string;nik:string|null;birthDate:string|null;birthPlace?:string|null;gender:'MALE'|'FEMALE';phone:string|null;address:string|null;guardianName:string|null}
export interface DoctorOption {id:string;dayOfWeek:number;startTime:string;endTime:string;doctor:{id:string;fullName:string};polyclinic:{id:string;name:string};room:{id:string;name:string}}
export interface Visit {
 id:string;visitNumber:string|null;visitDate:string;queueNumber:string;queueStatus:QueueStatus;visitStatus:string;callAttempts:number;complaint:string;visitType:VisitType;visitPurpose:string|null;serviceTariffId:string|null;serviceTariffNameSnapshot:string|null;serviceTariffAmountSnapshot:number|null;cancellationReason:string|null;payerType:PayerType;payerNumber:string|null;insuranceName:string|null;calledAt:string|null;examStartedAt:string|null;examFinishedAt:string|null;createdAt:string;
 patient:{id:string;medicalRecordNumber:string|null;fullName:string;birthDate:string|null;birthPlace?:string|null;gender:string};doctor:{id:string;fullName:string};polyclinic:{id:string;code:string;name:string};room:{id:string;name:string};doctorSchedule:{id:string;dayOfWeek:number;startTime:string;endTime:string};
}
export interface Summary {date:string;total:number;waiting:number;called:number;inExam:number;examDone:number;skipped:number;doctorsReady:number}
export interface DoctorQueueData {control:{isReady:boolean;isPaused:boolean};visits:Visit[]}
