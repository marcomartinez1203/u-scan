export interface AcademicSelection {
  programId: string;
  entryPeriodId: string;
}
export interface StudentProfile {
  binding: 'pending' | 'linked';
  academic: (AcademicSelection & { programName: string; periodCode: string }) | null;
}
export interface AcademicCatalogs {
  programs: { id: string; name: string; code: string }[];
  periods: { id: string; code: string }[];
}
