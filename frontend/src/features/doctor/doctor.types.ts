export type Vitals = {
  systolicBloodPressure: number | null;
  diastolicBloodPressure: number | null;
  pulseBpm: number | null;
  respiratoryRate: number | null;
  oxygenSaturation: number | null;
  temperatureCelsius: number | null;
  weightKg: number | null;
  heightCm: number | null;
};
export type AllergyStatus = 'UNKNOWN' | 'NONE_KNOWN' | 'KNOWN';
export type DiagnosisInput = { name: string; code: string | null; isPrimary: boolean };
export type ProcedureInput = { medicalServiceId: string; quantity: number };
export type PrescriptionInput = {
  medicineName: string;
  strength: string | null;
  dosageForm: string | null;
  dosage: string;
  route: string;
  frequency: string;
  durationDays: number | null;
  quantity: number;
  unit: string;
  instructions: string | null;
};
export interface ExaminationPayload {
  subjective: string;
  objective: string;
  assessment: string;
  plan: string;
  allergyStatus: AllergyStatus;
  allergyDetails: string | null;
  medicalHistory: string | null;
  currentMedications: string | null;
  vitals: Vitals;
  diagnoses: DiagnosisInput[];
  procedures: ProcedureInput[];
  prescriptions: PrescriptionInput[];
  examinationTariffId?:string|null;
  medicationDecision?:'PRESCRIBED'|'NOT_REQUIRED'|null;
  medicationReason?:string|null;
  certificate?:{colorVision:'NORMAL'|'ABNORMAL'|'NOT_EXAMINED';physicalExam:string;conclusion:string;remarks:string|null}|null;
  mcu?:{physicalExam:string;investigations:string;conclusion:string;recommendations:string}|null;
}
export type RecordProcedure = {
  id: string;
  medicalServiceId: string;
  code: string;
  name: string;
  unitPrice: number;
  quantity: number;
};
export type MedicalRecord = Omit<ExaminationPayload, 'procedures'> & {
  id: string;
  visitId: string;
  patientId: string;
  doctorId: string;
  status: 'DRAFT' | 'COMPLETED';
  completedAt: string | null;
  updatedAt: string;
  draftPayload: ExaminationPayload | null;
  medicalDocumentPayload?:Record<string,unknown>|null;
  examinationTariffId?:string|null;
  examinationNameSnapshot?:string|null;
  examinationPriceSnapshot?:number|null;
  procedures: RecordProcedure[];
};
export type ExaminationDetail = {
  visit: {
    id: string; visitNumber: string | null; queueNumber: string;
    queueStatus: string; visitStatus: string; visitDate: string;
    complaint: string; payerType: string;visitType:'SICK'|'EMERGENCY'|'MCU'|'HEALTH_CERTIFICATE';visitPurpose:string|null;serviceTariffName:string|null;serviceIncludesConsultation:boolean;
    patient: { id: string; medicalRecordNumber: string | null; fullName: string; birthDate: string | null; gender: string;address:string|null };
    polyclinic: string; room: string;
  };
  record: MedicalRecord | null;
};
export type ProcedureOption = { id: string; code: string; name: string; amount: number };
export type RecordListItem = {
  id: string; visitId: string; patient: string; medicalRecordNumber: string | null;
  visitNumber: string | null; queueNumber: string; date: string;
  polyclinic: string; completedAt: string;
};
export type HistoricalRecord = MedicalRecord & { visitDate: string; visitNumber: string | null };
export const emptyVitals = (): Vitals => ({
  systolicBloodPressure: null, diastolicBloodPressure: null, pulseBpm: null,
  respiratoryRate: null, oxygenSaturation: null, temperatureCelsius: null,
  weightKg: null, heightCm: null,
});
export const emptyExamination = (): ExaminationPayload => ({
  subjective: '', objective: '', assessment: '', plan: '',
  allergyStatus: 'UNKNOWN', allergyDetails: null,
  medicalHistory: null, currentMedications: null,
  vitals: emptyVitals(), diagnoses: [], procedures: [], prescriptions: [], examinationTariffId:null,medicationDecision:null,medicationReason:null,certificate:{colorVision:'NOT_EXAMINED',physicalExam:'',conclusion:'',remarks:null},mcu:{physicalExam:'',investigations:'',conclusion:'',recommendations:''},
});
