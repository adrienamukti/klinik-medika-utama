import api from '../../lib/api';
import type {ApiResponse} from '../auth/auth.types';
import type {AllocationInput,Medicine,MedicineInput,PharmacyOrder,PharmacySummary} from './pharmacy.types';
export const pharmacyApi={
 summary:async():Promise<PharmacySummary>=>(await api.get<ApiResponse<PharmacySummary>>('/pharmacy/summary')).data.data,
 medicines:async(q='',active=false):Promise<Medicine[]>=>(await api.get<ApiResponse<Medicine[]>>('/pharmacy/medicines',{params:{q,active}})).data.data,
 createMedicine:async(payload:MedicineInput&{initialStock:number}):Promise<Medicine>=>(await api.post<ApiResponse<Medicine>>('/pharmacy/medicines',payload)).data.data,
 updateMedicine:async(id:string,payload:MedicineInput):Promise<Medicine>=>(await api.put<ApiResponse<Medicine>>(`/pharmacy/medicines/${id}`,payload)).data.data,
 medicineStatus:async(id:string,isActive:boolean):Promise<Medicine>=>(await api.patch<ApiResponse<Medicine>>(`/pharmacy/medicines/${id}/status`,{isActive})).data.data,
 adjust:async(id:string,quantity:number,notes:string):Promise<Medicine>=>(await api.post<ApiResponse<Medicine>>(`/pharmacy/medicines/${id}/adjust-stock`,{quantity,notes})).data.data,
 orders:async():Promise<PharmacyOrder[]>=>(await api.get<ApiResponse<PharmacyOrder[]>>('/pharmacy/orders')).data.data,
 order:async(id:string):Promise<PharmacyOrder>=>(await api.get<ApiResponse<PharmacyOrder>>(`/pharmacy/orders/${id}`)).data.data,
 verify:async(id:string,items:AllocationInput[]):Promise<PharmacyOrder>=>(await api.post<ApiResponse<PharmacyOrder>>(`/pharmacy/orders/${id}/verify`,{items})).data.data,
 ready:async(id:string,prepared:{labelsPrepared:boolean;outsidePrepared:boolean}):Promise<PharmacyOrder>=>(await api.post<ApiResponse<PharmacyOrder>>(`/pharmacy/orders/${id}/ready`,prepared)).data.data,
 dispense:async(id:string):Promise<PharmacyOrder>=>(await api.post<ApiResponse<PharmacyOrder>>(`/pharmacy/orders/${id}/dispense`)).data.data,
};
export const rupiah=(value:number)=>`Rp ${new Intl.NumberFormat('id-ID').format(value)}`;
export const amountText=(value:number)=>new Intl.NumberFormat('id-ID',{maximumFractionDigits:2}).format(value);
const labels:Record<string,string>={PENDING:'Menunggu verifikasi',VERIFIED:'Sudah diverifikasi',READY:'Siap diserahkan',DISPENSED:'Sudah diserahkan'};
export const statusName=(status:string)=>labels[status]||status;
