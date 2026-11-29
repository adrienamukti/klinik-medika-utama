export interface StaffRole {id:string;name:string;description:string|null}
export interface RoleDetail extends StaffRole {userCount:number;permissions:{code:string;name:string}[]}
export interface StaffUser {
    id:string;fullName:string;email:string;phone:string|null;gender:string|null;
    birthDate:string|null;domicileCity:string|null;joinedAt:string|null;
    strNumber:string|null;isActive:boolean;createdAt:string;updatedAt:string;role:StaffRole;
}
export interface UserInput {
    fullName:string;email:string;phone:string;roleId:string;gender:string;
    birthDate:string;domicileCity:string;joinedAt:string;strNumber:string;
}
export interface AccountCredentials {fullName:string;email:string;role:string;password:string}
export interface CreatedAccountResult {user:StaffUser;credentials:AccountCredentials}
export interface ResetAccountResult {credentials:AccountCredentials}
