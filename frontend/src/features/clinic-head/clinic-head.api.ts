import api from '../../lib/api';
import type { ApiResponse } from '../auth/auth.types';
import type { ClinicDashboard, ClinicReport, ReportKind } from './clinic-head.types';

export const currency = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value);
export const number = (value: number) => new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(value);
export const display = (value: number, format: 'number' | 'money' | 'percent' = 'number') => format === 'money' ? currency(value) : format === 'percent' ? `${number(value)}%` : number(value);
export const clinicDay = () => {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const val = (name: string) => parts.find(p => p.type === name)?.value ?? '';
  return `${val('year')}-${val('month')}-${val('day')}`;
};
export const thirtyDaysAgo = () => {
  const [y, m, d] = clinicDay().split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d - 29)).toISOString().slice(0, 10);
};
export const formatDay = (day: string) => {
  const date = new Date(`${day}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? day : new Intl.DateTimeFormat('id-ID', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }).format(date);
};
export const clinicHeadApi = {
  dashboard: async (): Promise<ClinicDashboard> => (await api.get<ApiResponse<ClinicDashboard>>('/clinic-head/summary')).data.data,
  report: async (kind: ReportKind, from: string, to: string): Promise<ClinicReport> => (await api.get<ApiResponse<ClinicReport>>(`/clinic-head/reports/${kind}`, { params: { from, to } })).data.data,
};
