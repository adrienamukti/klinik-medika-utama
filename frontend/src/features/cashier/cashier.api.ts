import api from '../../lib/api';
import type {ApiResponse} from '../auth/auth.types';
import type {CashierVisit,CashierSummary,CashierPaymentItem,TariffOption} from './cashier.types';
export type PayInput={method:'CASH'|'NO_CHARGE';
 receivedAmount:number;referenceNumber:string|null;payerConfirmed:boolean;expectedTotal:number};
export const cashierApi={
 summary:async():Promise<CashierSummary>=>(await api.get<ApiResponse<CashierSummary>>('/cashier/summary')).data.data,
 invoices:async():Promise<CashierVisit[]>=>(await api.get<ApiResponse<CashierVisit[]>>('/cashier/invoices')).data.data,
 detail:async(id:string):Promise<CashierVisit>=>(await api.get<ApiResponse<CashierVisit>>(`/cashier/invoices/${id}`)).data.data,
 tariffs:async():Promise<TariffOption[]>=>(await api.get<ApiResponse<TariffOption[]>>('/cashier/tariffs')).data.data,
 payments:async():Promise<CashierPaymentItem[]>=>(await api.get<ApiResponse<CashierPaymentItem[]>>('/cashier/payments')).data.data,
 pay:async(id:string,payload:PayInput):Promise<CashierVisit>=>(await api.post<ApiResponse<CashierVisit>>(`/cashier/invoices/${id}/pay`,payload)).data.data,
 receipt:async(id:string):Promise<CashierVisit>=>(await api.get<ApiResponse<CashierVisit>>(`/cashier/receipt/${id}`)).data.data,
  medicalDocument:async(id:string):Promise<MedicalDocumentResponse>=>(await api.get<ApiResponse<MedicalDocumentResponse>>(`/cashier/medical-document/${id}`)).data.data,
};
export type MedicalDocumentResponse={visitId:string;visitNumber:string|null;visitType:'MCU'|'HEALTH_CERTIFICATE';date:string;city:string;clinicName:string;clinicAddress:string;documentNumber:string;purpose:string|null;doctorName:string;
 patient:{fullName:string;medicalRecordNumber:string|null;birthDate:string|null;birthPlace:string|null;gender:string;address:string|null};vitals:{systolicBloodPressure:number|null;diastolicBloodPressure:number|null;pulseBpm:number|null;respiratoryRate:number|null;temperatureCelsius:number|null;weightKg:number|null;heightCm:number|null};document:Record<string,unknown>};
export const rupiah=(n:number)=>`Rp ${new Intl.NumberFormat('id-ID').format(n)}`;
export const tanggal=(iso:string)=>new Intl.DateTimeFormat('id-ID',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Jakarta'}).format(new Date(iso));
export const visitDate=(d:string)=>{const [y,m,day]=d.split('-');return `${day}/${m}/${y}`;};
export const methodLabel:Record<string,string>={CASH:'Tunai',QRIS:'QRIS',TRANSFER:'Transfer',DEBIT:'Kartu debit',NO_CHARGE:'Tanpa tagihan'};
export function visitLabel(v:CashierVisit){if(v.invoice)return 'Lunas';if(v.visitStatus==='AWAITING_PHARMACY')return 'Menunggu Farmasi';
 if(v.visitStatus==='AWAITING_PAYMENT')return 'Menunggu pembayaran';if(v.visitStatus==='PAID')return 'Lunas';return v.visitStatus;}
