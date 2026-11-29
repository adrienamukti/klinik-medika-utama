import api from '../../lib/api';
import type {ApiResponse} from '../auth/auth.types';
import type {ExaminationDetail,ExaminationPayload,MedicalRecord,ProcedureOption,RecordListItem,HistoricalRecord} from './doctor.types';
export type ExaminationTariff={id:string;name:string;amount:number;isDefault:boolean;applicableVisitType:string|null};
export const doctorApi={
 examinationTariffs:async():Promise<ExaminationTariff[]>=>(await api.get<ApiResponse<ExaminationTariff[]>>('/examinations/examination-tariffs')).data.data,
 detail:async(id:string):Promise<ExaminationDetail>=>(await api.get<ApiResponse<ExaminationDetail>>(`/examinations/${id}`)).data.data,
 catalog:async():Promise<ProcedureOption[]>=>(await api.get<ApiResponse<ProcedureOption[]>>('/examinations/catalog')).data.data,
 draft:async(id:string,body:ExaminationPayload):Promise<MedicalRecord>=>(await api.put<ApiResponse<MedicalRecord>>(`/examinations/${id}/draft`,body)).data.data,
 complete:async(id:string):Promise<{record:MedicalRecord;nextCalled:{id:string;queueNumber:string}|null;nextStage:string}>=>(await api.post<ApiResponse<{record:MedicalRecord;nextCalled:{id:string;queueNumber:string}|null;nextStage:string}>>(`/examinations/${id}/complete`)).data.data,
 records:async():Promise<RecordListItem[]>=>(await api.get<ApiResponse<RecordListItem[]>>('/examinations/records')).data.data,
 history:async(patientId:string):Promise<HistoricalRecord[]>=>(await api.get<ApiResponse<HistoricalRecord[]>>(`/examinations/history/${patientId}`)).data.data,
};
export const rupiah=(v:number)=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(v);
