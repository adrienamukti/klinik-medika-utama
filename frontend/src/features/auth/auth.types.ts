export interface AuthUser {id:string;email:string;fullName:string;role:string;permissions:string[]}
export interface LoginResponse {success:boolean;message:string;data:{token:string;expiresAt:string;user:AuthUser}}
export interface ApiResponse<T> {success:boolean;message?:string;data:T}
