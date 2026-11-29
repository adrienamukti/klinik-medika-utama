import api from '../../lib/api';
import type {ApiResponse} from '../auth/auth.types';
import type {PatientCandidate,Patient,PatientPayload,DoctorOption,Visit,Summary,DoctorQueueData,PayerType,VisitType,ServiceTariff} from './registration.types';
export const clinicDate=()=>{
 const parts=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
 const get=(type:string)=>parts.find(p=>p.type===type)?.value||'';
 return `${get('year')}-${get('month')}-${get('day')}`;
};
export const displayDate=(v:string)=>new Intl.DateTimeFormat('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(v+'T00:00:00Z'));
export const timeOf=(iso:string|null)=>iso?new Intl.DateTimeFormat('id-ID',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Jakarta'}).format(new Date(iso)):'—';
export const registrationApi={
 patients:async(q='',by='name'):Promise<PatientCandidate[]> =>(await api.get<ApiResponse<PatientCandidate[]>>('/patients',{params:q?{q,by}:{}})).data.data,
 patient:async(id:string):Promise<Patient>=>(await api.get<ApiResponse<Patient>>(`/patients/${id}`)).data.data,
 createPatient:async(body:PatientPayload):Promise<Patient>=>(await api.post<ApiResponse<Patient>>('/patients',body)).data.data,
 updatePatient:async(id:string,body:PatientPayload):Promise<Patient>=>(await api.put<ApiResponse<Patient>>(`/patients/${id}`,body)).data.data,
 options:async(date=clinicDate()):Promise<DoctorOption[]> =>(await api.get<ApiResponse<DoctorOption[]>>('/visits/doctor-options',{params:{date}})).data.data,
 visits:async(date=clinicDate(),polyclinicId?:string,doctorId?:string):Promise<Visit[]> =>(await api.get<ApiResponse<Visit[]>>('/visits',{params:{date,...(polyclinicId?{polyclinicId}:{}),...(doctorId?{doctorId}:{})}})).data.data,
 summary:async(date=clinicDate()):Promise<Summary>=>(await api.get<ApiResponse<Summary>>('/visits/overview',{params:{date}})).data.data,
  serviceTariffs:async():Promise<ServiceTariff[]> =>(await api.get<ApiResponse<ServiceTariff[]>>('/visits/service-tariffs')).data.data,
  updateVisit:async(id:string,body:{visitType:VisitType;visitPurpose:string|null;complaint:string;serviceTariffId:string|null}):Promise<Visit>=>(await api.put<ApiResponse<Visit>>(`/visits/${id}`,body)).data.data,
  cancelVisit:async(id:string,reason:string):Promise<Visit>=>(await api.post<ApiResponse<Visit>>(`/visits/${id}/cancel`,{reason})).data.data,
  createVisit:async(body:{patientId:string;scheduleId:string;complaint:string;visitType:VisitType;visitPurpose:string|null;serviceTariffId:string|null;payerType:PayerType;payerNumber:string|null;insuranceName:string|null}):Promise<Visit>=>(await api.post<ApiResponse<Visit>>('/visits',body)).data.data,
 doctorQueue:async():Promise<DoctorQueueData>=>(await api.get<ApiResponse<DoctorQueueData>>('/doctor-queue')).data.data,
 doctorReady:async(isReady:boolean)=>api.post('/doctor-queue/ready',{isReady}),
 doctorPause:async(isPaused:boolean)=>api.post('/doctor-queue/pause',{isPaused}),
 doctorAction:async(id:string,action:'start'|'repeat'|'skip'|'retry')=>api.post(`/doctor-queue/${id}/${action}`),
 doctorNext:async()=>api.post('/doctor-queue/next'),
};
