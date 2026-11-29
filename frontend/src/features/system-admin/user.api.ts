import axios from 'axios';
import api from '../../lib/api';
import type { ApiResponse } from '../auth/auth.types';
import type { RoleDetail, StaffUser, UserInput, CreatedAccountResult,ResetAccountResult } from './user.types';
export const usersApi={
    list:async()=>(await api.get<ApiResponse<StaffUser[]>>('/users')).data.data,
    roles:async()=>(await api.get<ApiResponse<RoleDetail[]>>('/users/roles')).data.data,
    create:async(input:UserInput)=>(await api.post<ApiResponse<CreatedAccountResult>>('/users',input)).data.data,
    update:async(id:string,input:UserInput)=>(await api.put<ApiResponse<StaffUser>>(`/users/${id}`,input)).data.data,
    setStatus:async(id:string,isActive:boolean)=>(await api.patch<ApiResponse<StaffUser>>(`/users/${id}/status`,{isActive})).data.data,
    resetPassword:async(id:string)=>(await api.patch<ApiResponse<ResetAccountResult>>(`/users/${id}/reset-password`)).data.data,
};
export function errorMessage(error:unknown){
    if(axios.isAxiosError<{message?:string}>(error)){
        if(error.response?.status===401)return 'Sesi tidak valid. Silakan login ulang.';
        return error.response?.data?.message||'Tidak dapat terhubung ke server. Coba lagi.';
    }
    return 'Terjadi kesalahan. Coba lagi.';
}
