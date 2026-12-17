import { UserRole } from '../types/move';

export type WorkspaceTabId = 'dashboard' | 'projects' | 'assessment' | 'operations' | 'blueprint';
export type OperationsSubTabId = 'partner' | 'programs' | 'cms' | 'master' | 'users';

export interface RolePermissions {
  allowedTabs: WorkspaceTabId[];
  navLabels: Record<WorkspaceTabId, { label: string; shortLabel: string }>;
  allowedOperationsTabs: OperationsSubTabId[];
  canExportExecutiveReports: boolean;
  canViewAuditLogs: boolean;
  canSeedSchoolData: boolean;
  canCreateProject: boolean;
  canEditProjectWork: boolean; // submit phases, add members, add journals
  canVerifyProject: boolean; // verify phases, approve journals, verify status/impact
  canGradeAssessment: boolean;
  canViewAllUsers: boolean;
  canManageUserRoles: boolean;
  canManagePrograms: boolean;
  canManageCms: boolean;
  canManageMasterData: boolean;
  canReviewPartnerRequests: boolean;
  canSubmitPartnerRequest: boolean;
  summaryText: string;
}

export function getRolePermissions(role: UserRole): RolePermissions {
  switch (role) {
    case UserRole.SUPER_ADMIN:
      return {
        allowedTabs: ['dashboard', 'projects', 'assessment', 'operations', 'blueprint'],
        navLabels: {
          dashboard: { label: 'Dashboard & Dampak', shortLabel: 'Dashboard' },
          projects: { label: 'Proyek & 4 Fase', shortLabel: 'Proyek' },
          assessment: { label: 'Asesmen & Portofolio', shortLabel: 'Asesmen' },
          operations: { label: 'Mitra, CMS & Master', shortLabel: 'Kelola' },
          blueprint: { label: 'Arsitektur & SQL', shortLabel: 'Blueprint' },
        },
        allowedOperationsTabs: ['partner', 'programs', 'cms', 'master', 'users'],
        canExportExecutiveReports: true,
        canViewAuditLogs: true,
        canSeedSchoolData: true,
        canCreateProject: true,
        canEditProjectWork: true,
        canVerifyProject: true,
        canGradeAssessment: true,
        canViewAllUsers: true,
        canManageUserRoles: true,
        canManagePrograms: true,
        canManageCms: true,
        canManageMasterData: true,
        canReviewPartnerRequests: true,
        canSubmitPartnerRequest: true,
        summaryText: 'Akses penuh seluruh sistem, manajemen peran pengguna, master data, CMS, dan arsitektur SQL.',
      };

    case UserRole.ADMIN_SEKOLAH:
      return {
        allowedTabs: ['dashboard', 'projects', 'assessment', 'operations', 'blueprint'],
        navLabels: {
          dashboard: { label: 'Dashboard Admin', shortLabel: 'Dashboard' },
          projects: { label: 'Proyek & 4 Fase', shortLabel: 'Proyek' },
          assessment: { label: 'Asesmen & Portofolio', shortLabel: 'Asesmen' },
          operations: { label: 'Mitra, CMS & Master', shortLabel: 'Kelola' },
          blueprint: { label: 'Arsitektur & SQL', shortLabel: 'Blueprint' },
        },
        allowedOperationsTabs: ['partner', 'programs', 'cms', 'master', 'users'],
        canExportExecutiveReports: true,
        canViewAuditLogs: true,
        canSeedSchoolData: true,
        canCreateProject: true,
        canEditProjectWork: true,
        canVerifyProject: true,
        canGradeAssessment: true,
        canViewAllUsers: true,
        canManageUserRoles: true,
        canManagePrograms: true,
        canManageCms: true,
        canManageMasterData: true,
        canReviewPartnerRequests: true,
        canSubmitPartnerRequest: true,
        summaryText: 'Pengelolaan operasional sekolah, data master 5 jurusan, CMS publik, akun pengguna, dan verifikasi.',
      };

    case UserRole.KEPALA_SEKOLAH:
      return {
        allowedTabs: ['dashboard', 'projects', 'assessment', 'operations'],
        navLabels: {
          dashboard: { label: 'Dashboard Pimpinan', shortLabel: 'Dashboard' },
          projects: { label: 'Monitoring Proyek', shortLabel: 'Proyek' },
          assessment: { label: 'Rekap Portofolio', shortLabel: 'Portofolio' },
          operations: { label: 'Program, Mitra & CMS', shortLabel: 'Kelola' },
          blueprint: { label: 'Arsitektur & SQL', shortLabel: 'Blueprint' },
        },
        allowedOperationsTabs: ['partner', 'programs', 'cms', 'users'],
        canExportExecutiveReports: true,
        canViewAuditLogs: true,
        canSeedSchoolData: false,
        canCreateProject: false,
        canEditProjectWork: false,
        canVerifyProject: true,
        canGradeAssessment: false,
        canViewAllUsers: true,
        canManageUserRoles: false,
        canManagePrograms: true,
        canManageCms: true,
        canManageMasterData: false,
        canReviewPartnerRequests: true,
        canSubmitPartnerRequest: false,
        summaryText: 'Pemantauan eksekutif dampak MOVE, log audit, persetujuan proyek/program, dan laporan PDF/CSV.',
      };

    case UserRole.WAKA_KURIKULUM:
      return {
        allowedTabs: ['dashboard', 'projects', 'assessment', 'operations'],
        navLabels: {
          dashboard: { label: 'Dashboard Kurikulum', shortLabel: 'Dashboard' },
          projects: { label: 'Supervisi Proyek', shortLabel: 'Proyek' },
          assessment: { label: 'Asesmen & Portofolio', shortLabel: 'Asesmen' },
          operations: { label: 'Program & CMS', shortLabel: 'Kelola' },
          blueprint: { label: 'Arsitektur & SQL', shortLabel: 'Blueprint' },
        },
        allowedOperationsTabs: ['partner', 'programs', 'cms', 'users'],
        canExportExecutiveReports: true,
        canViewAuditLogs: true,
        canSeedSchoolData: false,
        canCreateProject: false,
        canEditProjectWork: false,
        canVerifyProject: true,
        canGradeAssessment: true,
        canViewAllUsers: true,
        canManageUserRoles: false,
        canManagePrograms: true,
        canManageCms: true,
        canManageMasterData: false,
        canReviewPartnerRequests: true,
        canSubmitPartnerRequest: false,
        summaryText: 'Supervisi kurikulum 4 fase MOVE, validasi rubrik penilaian kompetensi, dan pengelolaan program induk.',
      };

    case UserRole.GURU_PEMBIMBING:
      return {
        allowedTabs: ['dashboard', 'projects', 'assessment', 'operations'],
        navLabels: {
          dashboard: { label: 'Dashboard Guru', shortLabel: 'Dashboard' },
          projects: { label: 'Bimbingan Proyek', shortLabel: 'Proyek' },
          assessment: { label: 'Asesmen Rubrik', shortLabel: 'Asesmen' },
          operations: { label: 'Mitra & Profil', shortLabel: 'Kelola' },
          blueprint: { label: 'Arsitektur & SQL', shortLabel: 'Blueprint' },
        },
        allowedOperationsTabs: ['partner', 'programs', 'users'],
        canExportExecutiveReports: true,
        canViewAuditLogs: false,
        canSeedSchoolData: false,
        canCreateProject: true,
        canEditProjectWork: true,
        canVerifyProject: true,
        canGradeAssessment: true,
        canViewAllUsers: false,
        canManageUserRoles: false,
        canManagePrograms: false,
        canManageCms: false,
        canManageMasterData: false,
        canReviewPartnerRequests: true,
        canSubmitPartnerRequest: false,
        summaryText: 'Membimbing siswa, memverifikasi 4 fase & jurnal lapangan, serta mengisi rubrik asesmen kompetensi.',
      };

    case UserRole.SISWA:
      return {
        allowedTabs: ['dashboard', 'projects', 'assessment', 'operations'],
        navLabels: {
          dashboard: { label: 'Dashboard Siswa', shortLabel: 'Dashboard' },
          projects: { label: 'Proyek & Jurnal', shortLabel: 'Proyek' },
          assessment: { label: 'Portofolio Saya', shortLabel: 'Portofolio' },
          operations: { label: 'Program & Profil', shortLabel: 'Profil' },
          blueprint: { label: 'Arsitektur & SQL', shortLabel: 'Blueprint' },
        },
        allowedOperationsTabs: ['programs', 'users'],
        canExportExecutiveReports: false,
        canViewAuditLogs: false,
        canSeedSchoolData: false,
        canCreateProject: true,
        canEditProjectWork: true,
        canVerifyProject: false,
        canGradeAssessment: false,
        canViewAllUsers: false,
        canManageUserRoles: false,
        canManagePrograms: false,
        canManageCms: false,
        canManageMasterData: false,
        canReviewPartnerRequests: false,
        canSubmitPartnerRequest: false,
        summaryText: 'Mengajukan proposal proyek, mengisi 4 fase MOVE & jurnal dokumentasi, serta mengunduh portofolio & sertifikat.',
      };

    case UserRole.MITRA:
      return {
        allowedTabs: ['dashboard', 'projects', 'operations'],
        navLabels: {
          dashboard: { label: 'Dashboard Mitra', shortLabel: 'Dashboard' },
          projects: { label: 'Karya Terverifikasi', shortLabel: 'Showcase' },
          assessment: { label: 'Portofolio', shortLabel: 'Portofolio' },
          operations: { label: 'Pengajuan Layanan', shortLabel: 'Layanan' },
          blueprint: { label: 'Arsitektur & SQL', shortLabel: 'Blueprint' },
        },
        allowedOperationsTabs: ['partner', 'users'],
        canExportExecutiveReports: false,
        canViewAuditLogs: false,
        canSeedSchoolData: false,
        canCreateProject: false,
        canEditProjectWork: false,
        canVerifyProject: false,
        canGradeAssessment: false,
        canViewAllUsers: false,
        canManageUserRoles: false,
        canManagePrograms: false,
        canManageCms: false,
        canManageMasterData: false,
        canReviewPartnerRequests: false,
        canSubmitPartnerRequest: true,
        summaryText: 'Mengajukan kebutuhan layanan masyarakat ke 5 jurusan SMKN 1 Geger serta memberikan rating & testimoni.',
      };
  }
}
