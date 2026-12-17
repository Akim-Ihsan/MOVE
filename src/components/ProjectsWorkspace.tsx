import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Plus,
  Search,
  Users,
} from 'lucide-react';
import {
  GENERATED_ASSETS,
  MovePhase,
  PHASE_META,
  PROJECT_STATUS_META,
  ProjectStatus,
  SMKN1_GEGER_DEPARTMENTS,
  UserRole,
  getDepartmentPreset,
  type MasterItem,
  type MoveProgram,
  type MoveProject,
  type PhaseRecord,
  type ProjectJournal,
  type ProjectMember,
  type UserProfile,
} from '../types/move';
import {
  addJournalEntry,
  addProjectMember,
  compressImageFile,
  createProject,
  fetchProjectDetails,
  moderateJournalEntry,
  updateProjectStatusAndImpact,
  upsertPhaseRecord,
  verifyPhaseRecord,
} from '../lib/moveService';
import { getRolePermissions } from '../lib/rbac';
import { MoveImage } from './MoveImage';

interface ProjectsWorkspaceProps {
  profile: UserProfile;
  effectiveRole: UserRole;
  projects: MoveProject[];
  programs: MoveProgram[];
  masterItems: MasterItem[];
  selectedProjectId: string | null;
  onSelectProject: (id: string | null) => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

const PHASE_LIST: MovePhase[] = [
  MovePhase.INVESTIGATION,
  MovePhase.ACTION,
  MovePhase.REFLECTION,
  MovePhase.DEMONSTRATION,
];

const PHASE_STATUS_LABEL: Record<string, string> = {
  pending: 'Belum diisi',
  draft: 'Draft',
  submitted: 'Menunggu verifikasi',
  revision: 'Perlu revisi',
  verified: 'Terverifikasi',
};

export function ProjectsWorkspace({
  profile,
  effectiveRole,
  projects,
  programs,
  masterItems,
  selectedProjectId,
  onSelectProject,
  onRefresh,
  onNotify,
}: ProjectsWorkspaceProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [showCreate, setShowCreate] = useState(false);
  const [saving, setSaving] = useState(false);

  // Selected project detail state
  const [detailTab, setDetailTab] = useState<'overview' | 'phases' | 'journals' | 'members'>('phases');
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [members, setMembers] = useState<ProjectMember[]>([]);
  const [phases, setPhases] = useState<PhaseRecord[]>([]);
  const [journals, setJournals] = useState<ProjectJournal[]>([]);

  // Active phase editing
  const [activePhase, setActivePhase] = useState<MovePhase>(MovePhase.INVESTIGATION);
  const [phaseSummary, setPhaseSummary] = useState('');
  const [phaseDetails, setPhaseDetails] = useState('');
  const [phaseFindings, setPhaseFindings] = useState('');
  const [phaseEvidence, setPhaseEvidence] = useState('');
  const [phaseFeedback, setPhaseFeedback] = useState('');

  // New project form state (strictly tailored to SMKN 1 Geger 5 departments)
  const [deptFilter, setDeptFilter] = useState<string>('ALL');
  const initialPreset = getDepartmentPreset(
    SMKN1_GEGER_DEPARTMENTS.some((d) => d.code === profile.departmentCode)
      ? profile.departmentCode
      : 'TSM'
  );
  const [formDept, setFormDept] = useState<string>(initialPreset.code);
  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState<string>(initialPreset.serviceCategories[0]);
  const [formProgramId, setFormProgramId] = useState(programs[0]?.id || 'umum');
  const [formClass, setFormClass] = useState<string>(initialPreset.classes[2]);
  const [formSemester, setFormSemester] = useState<'Ganjil' | 'Genap'>('Ganjil');
  const [formSupervisor, setFormSupervisor] = useState('Budi Santoso, S.Pd.');
  const [formPartner, setFormPartner] = useState('');
  const [formLocation, setFormLocation] = useState('');
  const [formStartDate, setFormStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [formEndDate, setFormEndDate] = useState('2027-01-30');
  const [formProblem, setFormProblem] = useState('');
  const [formSolution, setFormSolution] = useState('');
  const [formTarget, setFormTarget] = useState('');
  const [formIndicator, setFormIndicator] = useState('');

  const activeDeptPreset = getDepartmentPreset(formDept);

  const handleFormDeptChange = (nextDept: string) => {
    setFormDept(nextDept);
    const preset = getDepartmentPreset(nextDept);
    setFormClass(preset.classes[2]);
    setFormCategory(preset.serviceCategories[0]);
    const matchingProgram = programs.find((pr) => pr.departmentCode === nextDept);
    if (matchingProgram) {
      setFormProgramId(matchingProgram.id);
    }
  };

  // New journal form state
  const [jDate, setJDate] = useState(new Date().toISOString().slice(0, 10));
  const [jTitle, setJTitle] = useState('');
  const [jLocation, setJLocation] = useState('');
  const [jParticipants, setJParticipants] = useState('');
  const [jResult, setJResult] = useState('');
  const [jObstacles, setJObstacles] = useState('');
  const [jSolution, setJSolution] = useState('');
  const [jFollowUp, setJFollowUp] = useState('');
  const [jDocCategory, setJDocCategory] = useState('Pelaksanaan Action');
  const [jDocCaption, setJDocCaption] = useState('');
  const [jPhotoPreview, setJPhotoPreview] = useState('');
  const [compressing, setCompressing] = useState(false);

  // Member add state
  const [mName, setMName] = useState('');
  const [mNis, setMNis] = useState('');
  const [mClass, setMClass] = useState('XI TSM 1');
  const [mRole, setMRole] = useState('Anggota Teknis');
  const [mContribution, setMContribution] = useState('');

  // Status & impact update state
  const [editStatus, setEditStatus] = useState<ProjectStatus>(ProjectStatus.IN_PROGRESS);
  const [editBeneficiaries, setEditBeneficiaries] = useState(0);
  const [editServices, setEditServices] = useState(0);
  const [editProducts, setEditProducts] = useState(0);
  const [editSatisfaction, setEditSatisfaction] = useState(4.5);
  const [editSustainable, setEditSustainable] = useState(false);

  const selectedProject = projects.find((p) => p.id === selectedProjectId) || null;
  const perms = getRolePermissions(effectiveRole);
  const canVerify = perms.canVerifyProject;
  const canCreate = perms.canCreateProject;
  const canEditWork = perms.canEditProjectWork;

  useEffect(() => {
    if (!canCreate && showCreate) {
      setShowCreate(false);
    }
  }, [canCreate, showCreate]);

  const loadSelectedDetails = async (proj: MoveProject) => {
    setLoadingDetail(true);
    try {
      const details = await fetchProjectDetails(proj.id, profile, proj);
      setMembers(details.members);
      setPhases(details.phases);
      setJournals(details.journals);
      setEditStatus(proj.status);
      setEditBeneficiaries(proj.beneficiariesCount);
      setEditServices(proj.servicesCount);
      setEditProducts(proj.productsCount);
      setEditSatisfaction(proj.satisfactionScore || 4.5);
      setEditSustainable(proj.isSustainable);
    } finally {
      setLoadingDetail(false);
    }
  };

  useEffect(() => {
    if (selectedProject) {
      void loadSelectedDetails(selectedProject);
    }
  }, [selectedProject?.id]);

  useEffect(() => {
    const rec = phases.find((p) => p.phase === activePhase);
    setPhaseSummary(rec?.summary || '');
    setPhaseDetails(rec?.details || '');
    setPhaseFindings(rec?.findings || '');
    setPhaseEvidence(rec?.evidenceNote || '');
    setPhaseFeedback(rec?.teacherFeedback || '');
  }, [activePhase, phases]);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formPartner.trim() || !formProblem.trim()) return;
    setSaving(true);
    try {
      const coverMap: Record<string, string> = {
        TSM: GENERATED_ASSETS.automotive,
        TKJ: GENERATED_ASSETS.digitalUmkm,
        AK: GENERATED_ASSETS.digitalUmkm,
        PS: GENERATED_ASSETS.digitalUmkm,
        MP: GENERATED_ASSETS.hero,
      };
      const newId = await createProject(profile, {
        title: formTitle,
        category: formCategory,
        programId: formProgramId || programs[0]?.id || 'umum',
        departmentCode: formDept,
        className: formClass,
        academicYear: '2026/2027',
        semester: formSemester,
        supervisorName: formSupervisor,
        partnerName: formPartner,
        location: formLocation,
        startDate: formStartDate,
        endDate: formEndDate,
        problemStatement: formProblem,
        proposedSolution: formSolution,
        targetOutput: formTarget,
        successIndicator: formIndicator,
        coverImage: coverMap[formDept] || GENERATED_ASSETS.hero,
      });
      await onRefresh();
      setShowCreate(false);
      setFormTitle('');
      setFormPartner('');
      setFormProblem('');
      setFormSolution('');
      onNotify('Proposal proyek MOVE berhasil diajukan ke database.');
      onSelectProject(newId);
    } finally {
      setSaving(false);
    }
  };

  const handleSavePhase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject || !phaseSummary.trim()) return;
    setSaving(true);
    try {
      const existing = phases.find((p) => p.phase === activePhase);
      await upsertPhaseRecord(profile, selectedProject.id, activePhase, existing, {
        summary: phaseSummary,
        details: phaseDetails,
        findings: phaseFindings,
        evidenceNote: phaseEvidence,
      });
      await Promise.all([onRefresh(), loadSelectedDetails(selectedProject)]);
      onNotify(`Laporan fase ${PHASE_META[activePhase].label} berhasil dikirim.`);
    } finally {
      setSaving(false);
    }
  };

  const handleVerifyPhase = async (decision: 'verified' | 'revision') => {
    if (!selectedProject) return;
    const existing = phases.find((p) => p.phase === activePhase);
    if (!existing) return;
    setSaving(true);
    try {
      await verifyPhaseRecord(profile, selectedProject.id, existing, decision, phaseFeedback);
      await Promise.all([onRefresh(), loadSelectedDetails(selectedProject)]);
      onNotify(
        decision === 'verified'
          ? `Fase ${PHASE_META[activePhase].label} terverifikasi.`
          : `Permintaan revisi fase ${PHASE_META[activePhase].label} dikirim.`
      );
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressing(true);
    try {
      const compressed = await compressImageFile(file, 640, 0.65);
      setJPhotoPreview(compressed);
    } catch {
      onNotify('Gagal memproses foto. Pastikan format JPG/PNG/WebP.');
    } finally {
      setCompressing(false);
    }
  };

  const handleAddJournal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject || !jTitle.trim() || !jResult.trim()) return;
    setSaving(true);
    try {
      await addJournalEntry(profile, selectedProject.id, {
        date: jDate,
        activityTitle: jTitle,
        location: jLocation || selectedProject.location,
        participantsText: jParticipants || profile.displayName,
        result: jResult,
        obstacles: jObstacles,
        solution: jSolution,
        followUp: jFollowUp,
        docCategory: jDocCategory,
        docCaption: jDocCaption || jTitle,
        photoPreview: jPhotoPreview,
      });
      setJTitle('');
      setJResult('');
      setJObstacles('');
      setJSolution('');
      setJFollowUp('');
      setJDocCaption('');
      setJPhotoPreview('');
      await loadSelectedDetails(selectedProject);
      onNotify('Jurnal aktivitas dan dokumentasi berhasil disimpan (menunggu moderasi guru).');
    } finally {
      setSaving(false);
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject || !mName.trim()) return;
    setSaving(true);
    try {
      await addProjectMember(profile, selectedProject.id, {
        name: mName,
        nis: mNis,
        className: mClass,
        roleInTeam: mRole,
        contributionSummary: mContribution,
      });
      setMName('');
      setMNis('');
      setMContribution('');
      await loadSelectedDetails(selectedProject);
      onNotify('Anggota kelompok berhasil ditambahkan.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveStatusAndImpact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject) return;
    setSaving(true);
    try {
      await updateProjectStatusAndImpact(profile, selectedProject.id, {
        status: editStatus,
        beneficiariesCount: Number(editBeneficiaries) || 0,
        servicesCount: Number(editServices) || 0,
        productsCount: Number(editProducts) || 0,
        satisfactionScore: Math.min(5, Math.max(0, Number(editSatisfaction) || 0)),
        isSustainable: editSustainable,
      });
      await onRefresh();
      onNotify('Status proyek & data dampak terverifikasi diperbarui.');
    } finally {
      setSaving(false);
    }
  };

  // ==================== PROJECT DETAIL VIEW ====================
  if (selectedProject) {
    const statusMeta = PROJECT_STATUS_META[selectedProject.status];
    const activePhaseRecord = phases.find((p) => p.phase === activePhase);
    const verifiedPhaseCount = [
      selectedProject.investigationStatus,
      selectedProject.actionStatus,
      selectedProject.reflectionStatus,
      selectedProject.demonstrationStatus,
    ].filter((s) => s === 'verified').length;

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => onSelectProject(null)}
            className="min-h-[40px] inline-flex items-center gap-2 text-sm font-semibold text-[#57506B] hover:text-[#5B21B6] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Daftar Proyek</span>
          </button>
          <div className="flex items-center gap-2 text-xs text-[#57506B]">
            <span className="font-mono-num font-semibold text-[#5B21B6]">{selectedProject.projectNumber}</span>
            <span aria-hidden="true">·</span>
            <span>{selectedProject.departmentCode}</span>
            <span aria-hidden="true">·</span>
            <span className={`font-semibold ${statusMeta?.tone}`}>{statusMeta?.label}</span>
          </div>
        </div>

        {/* Project Summary Header */}
        <div className="bg-white border border-[#E8E4F3] rounded-2xl p-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8">
              <h1 className="text-xl sm:text-2xl font-bold text-[#171326] leading-snug mb-2">
                {selectedProject.title}
              </h1>
              <p className="text-xs text-[#57506B] mb-4">
                Mitra: <strong className="text-[#171326]">{selectedProject.partnerName}</strong> · Lokasi:{' '}
                {selectedProject.location} · Pembimbing: {selectedProject.supervisorName}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-xs font-semibold text-[#5B21B6] mb-1">Permasalahan Masyarakat</p>
                  <p className="text-[#57506B] leading-relaxed">{selectedProject.problemStatement}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#5B21B6] mb-1">Solusi Vokasi</p>
                  <p className="text-[#57506B] leading-relaxed">{selectedProject.proposedSolution}</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-4 space-y-3">
              <div className="aspect-[16/10] rounded-xl overflow-hidden border border-[#E8E4F3]">
                <MoveImage
                  src={selectedProject.coverImage}
                  alt={selectedProject.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-[#57506B]">Progres Verifikasi 4 Fase</span>
                  <span className="font-mono-num font-semibold text-[#5B21B6]">
                    {verifiedPhaseCount}/4 ({verifiedPhaseCount * 25}%)
                  </span>
                </div>
                <div className="h-2 bg-[#EFEBF8] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#5B21B6] transition-all duration-300"
                    style={{ width: `${verifiedPhaseCount * 25}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Sub-navigation tabs */}
          <div className="mt-6 pt-5 border-t border-[#F1EEF9] flex items-center gap-1 p-1 bg-[#F3EFFD] rounded-xl overflow-x-auto">
            {[
              { id: 'phases', label: 'Empat Fase MOVE', icon: ClipboardCheck },
              { id: 'journals', label: `Jurnal & Dokumentasi (${journals.length})`, icon: Camera },
              { id: 'members', label: `Anggota Tim (${members.length})`, icon: Users },
              { id: 'overview', label: 'Status & Dampak', icon: FileText },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setDetailTab(t.id as typeof detailTab)}
                className={`min-h-[40px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  detailTab === t.id
                    ? 'bg-white text-[#171326] shadow-sm'
                    : 'text-[#57506B] hover:text-[#171326]'
                }`}
              >
                <t.icon className="w-3.5 h-3.5 text-[#5B21B6]" />
                <span>{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        {loadingDetail ? (
          <div className="bg-white border border-[#E8E4F3] rounded-2xl p-10 text-center text-sm text-[#57506B]">
            Memuat rincian proyek dari database...
          </div>
        ) : (
          <>
            {/* TAB 1: FOUR MOVE PHASES */}
            {detailTab === 'phases' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-4 space-y-2.5">
                  {PHASE_LIST.map((ph) => {
                    const meta = PHASE_META[ph];
                    const stKey = `${ph}Status` as
                      | 'investigationStatus'
                      | 'actionStatus'
                      | 'reflectionStatus'
                      | 'demonstrationStatus';
                    const phStatus = selectedProject[stKey];
                    const active = activePhase === ph;
                    return (
                      <button
                        key={ph}
                        type="button"
                        onClick={() => setActivePhase(ph)}
                        className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                          active
                            ? 'bg-white border-[#5B21B6] ring-1 ring-[#5B21B6]/20'
                            : 'bg-white border-[#E8E4F3] hover:border-[#C4B5FD]'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-mono-num font-semibold text-[#5B21B6]">
                            Fase {meta.order}
                          </span>
                          <span
                            className={`font-semibold ${
                              phStatus === 'verified'
                                ? 'text-emerald-700'
                                : phStatus === 'revision'
                                ? 'text-amber-700'
                                : 'text-[#57506B]'
                            }`}
                          >
                            {PHASE_STATUS_LABEL[phStatus] || phStatus}
                          </span>
                        </div>
                        <p className="text-sm font-bold text-[#171326]">{meta.label}</p>
                        <p className="text-xs text-[#57506B] mt-1 line-clamp-2">{meta.subtitle}</p>
                      </button>
                    );
                  })}
                </div>

                <div className="lg:col-span-8 bg-white border border-[#E8E4F3] rounded-2xl p-6 space-y-5">
                  <div>
                    <p className="text-xs font-mono-num font-semibold text-[#5B21B6] mb-1">
                      Fase {PHASE_META[activePhase].order} · {PHASE_META[activePhase].label}
                    </p>
                    <h2 className="text-lg font-bold text-[#171326]">
                      Dokumentasi &amp; Verifikasi {PHASE_META[activePhase].label}
                    </h2>
                    <p className="text-xs text-[#57506B] mt-1">{PHASE_META[activePhase].subtitle}</p>
                  </div>

                  {activePhaseRecord?.teacherFeedback && (
                    <div className="bg-[#FAF9FE] border border-[#E2D9F8] rounded-xl p-4 text-xs">
                      <p className="font-semibold text-[#5B21B6] mb-1">
                        Umpan Balik Guru Pembimbing{' '}
                        {activePhaseRecord.verifiedBy ? `(${activePhaseRecord.verifiedBy})` : ''}
                      </p>
                      <p className="text-[#171326] leading-relaxed">{activePhaseRecord.teacherFeedback}</p>
                    </div>
                  )}

                  <form onSubmit={handleSavePhase} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#171326] mb-1.5">
                        Ringkasan Utama Fase {PHASE_META[activePhase].label}
                      </label>
                      <textarea
                        rows={3}
                        required
                        readOnly={!canEditWork}
                        value={phaseSummary}
                        onChange={(e) => setPhaseSummary(e.target.value)}
                        placeholder="Jelaskan hasil observasi, pelaksanaan, refleksi, atau demonstrasi secara ringkas..."
                        className="w-full rounded-xl border border-[#DCD6EE] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#5B21B6] read-only:bg-[#FAF9FE] read-only:text-[#57506B]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#171326] mb-1.5">
                        Uraian Lengkap &amp; Metode Kerja
                      </label>
                      <textarea
                        rows={3}
                        readOnly={!canEditWork}
                        value={phaseDetails}
                        onChange={(e) => setPhaseDetails(e.target.value)}
                        placeholder="Langkah teknis, kompetensi keahlian yang dipakai, dan koordinasi bersama mitra..."
                        className="w-full rounded-xl border border-[#DCD6EE] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#5B21B6] read-only:bg-[#FAF9FE] read-only:text-[#57506B]"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-[#171326] mb-1.5">
                          Temuan / Kendala &amp; Rencana Perbaikan
                        </label>
                        <textarea
                          rows={2}
                          readOnly={!canEditWork}
                          value={phaseFindings}
                          onChange={(e) => setPhaseFindings(e.target.value)}
                          className="w-full rounded-xl border border-[#DCD6EE] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#5B21B6] read-only:bg-[#FAF9FE] read-only:text-[#57506B]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#171326] mb-1.5">
                          Catatan Bukti / Tautan Video / Laporan
                        </label>
                        <textarea
                          rows={2}
                          readOnly={!canEditWork}
                          value={phaseEvidence}
                          onChange={(e) => setPhaseEvidence(e.target.value)}
                          placeholder="Berita acara, link presentasi, atau daftar kartu servis..."
                          className="w-full rounded-xl border border-[#DCD6EE] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#5B21B6] read-only:bg-[#FAF9FE] read-only:text-[#57506B]"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      {canEditWork ? (
                        <button
                          type="submit"
                          disabled={saving}
                          className="min-h-[44px] px-5 py-2.5 bg-[#5B21B6] hover:bg-[#4C1D95] text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {saving ? 'Menyimpan...' : `Simpan & Kirim Fase ${PHASE_META[activePhase].label}`}
                        </button>
                      ) : (
                        <p className="text-xs text-[#6B6380]">
                          Mode lihat saja — pengisian fase dilakukan oleh siswa atau guru pembimbing.
                        </p>
                      )}
                    </div>
                  </form>

                  {canVerify && activePhaseRecord && (
                    <div className="pt-5 border-t border-[#EFEBF8] space-y-3">
                      <h3 className="text-sm font-bold text-[#171326]">
                        Panel Verifikasi Guru Pembimbing
                      </h3>
                      <input
                        type="text"
                        value={phaseFeedback}
                        onChange={(e) => setPhaseFeedback(e.target.value)}
                        placeholder="Tuliskan catatan umpan balik atau poin revisi untuk siswa..."
                        className="w-full min-h-[44px] rounded-xl border border-[#DCD6EE] px-3.5 py-2 text-sm focus:outline-none focus:border-[#5B21B6]"
                      />
                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleVerifyPhase('verified')}
                          className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Verifikasi Fase Ini</span>
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleVerifyPhase('revision')}
                          className="min-h-[42px] px-4 py-2 bg-white border border-amber-400 text-amber-800 hover:bg-amber-50 text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          Minta Revisi
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: ACTIVITY JOURNALS & MOBILE CAMERA DOCUMENTATION */}
            {detailTab === 'journals' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {canEditWork && (
                <form
                  onSubmit={handleAddJournal}
                  className="lg:col-span-5 bg-white border border-[#E8E4F3] rounded-2xl p-6 space-y-4 self-start"
                >
                  <div>
                    <h2 className="text-base font-bold text-[#171326]">
                      Catat Jurnal &amp; Unggah Foto Lapangan
                    </h2>
                    <p className="text-xs text-[#57506B]">
                      Foto dikompresi otomatis dari kamera HP/galeri dan berstatus Internal hingga disetujui guru.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#171326] mb-1">Tanggal</label>
                      <input
                        type="date"
                        required
                        value={jDate}
                        onChange={(e) => setJDate(e.target.value)}
                        className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#171326] mb-1">Kategori</label>
                      <select
                        value={jDocCategory}
                        onChange={(e) => setJDocCategory(e.target.value)}
                        className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm bg-white"
                      >
                        <option>Observasi Awal</option>
                        <option>Pelaksanaan Action</option>
                        <option>Pengujian Produk</option>
                        <option>Serah Terima Mitra</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#171326] mb-1">
                      Judul Aktivitas
                    </label>
                    <input
                      type="text"
                      required
                      value={jTitle}
                      onChange={(e) => setJTitle(e.target.value)}
                      placeholder="Contoh: Tune-up CVT dan cek pengereman 15 motor warga Desa Uteran"
                      className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#171326] mb-1">Lokasi</label>
                      <input
                        type="text"
                        value={jLocation}
                        onChange={(e) => setJLocation(e.target.value)}
                        placeholder={selectedProject.location}
                        className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#171326] mb-1">Anggota Hadir</label>
                      <input
                        type="text"
                        value={jParticipants}
                        onChange={(e) => setJParticipants(e.target.value)}
                        placeholder="Nama anggota tim"
                        className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#171326] mb-1">Hasil Kegiatan</label>
                    <textarea
                      rows={2}
                      required
                      value={jResult}
                      onChange={(e) => setJResult(e.target.value)}
                      className="w-full rounded-lg border border-[#DCD6EE] px-3 py-2 text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#171326] mb-1">Kendala</label>
                      <input
                        type="text"
                        value={jObstacles}
                        onChange={(e) => setJObstacles(e.target.value)}
                        className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#171326] mb-1">Solusi &amp; Tindak Lanjut</label>
                      <input
                        type="text"
                        value={jSolution}
                        onChange={(e) => setJSolution(e.target.value)}
                        className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#171326] mb-1.5">
                      Foto Dokumentasi (Kamera HP / Galeri)
                    </label>
                    <label className="min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 border border-dashed border-[#C4B5FD] bg-[#FAF9FE] hover:bg-[#F3EFFD] rounded-xl text-xs font-semibold text-[#5B21B6] cursor-pointer">
                      <Camera className="w-4 h-4" />
                      <span>
                        {compressing
                          ? 'Mengompresi gambar...'
                          : jPhotoPreview
                          ? 'Ganti Foto Terkompresi'
                          : 'Ambil Foto / Pilih dari Galeri'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={handlePhotoUpload}
                        className="sr-only"
                      />
                    </label>
                    {jPhotoPreview && (
                      <div className="mt-3 space-y-2">
                        <img
                          src={jPhotoPreview}
                          alt="Pratinjau foto dokumentasi"
                          className="w-full h-36 object-cover rounded-xl border border-[#E8E4F3]"
                        />
                        <input
                          type="text"
                          value={jDocCaption}
                          onChange={(e) => setJDocCaption(e.target.value)}
                          placeholder="Keterangan singkat foto..."
                          className="w-full min-h-[40px] rounded-lg border border-[#DCD6EE] px-3 text-xs"
                        />
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={saving || compressing}
                    className="w-full min-h-[44px] bg-[#5B21B6] hover:bg-[#4C1D95] text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {saving ? 'Menyimpan Jurnal...' : 'Simpan Jurnal Aktivitas'}
                  </button>
                </form>
                )}

                <div className={`${canEditWork ? 'lg:col-span-7' : 'lg:col-span-12'} space-y-4`}>
                  {journals.length === 0 ? (
                    <div className="bg-white border border-[#E8E4F3] rounded-2xl p-10 text-center text-sm text-[#57506B]">
                      Belum ada jurnal aktivitas pada proyek ini.
                    </div>
                  ) : (
                    journals.map((j) => (
                      <article
                        key={j.id}
                        className="bg-white border border-[#E8E4F3] rounded-2xl p-5 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#57506B]">
                          <div>
                            <span className="font-mono-num font-semibold text-[#5B21B6]">{j.date}</span>
                            <span aria-hidden="true"> · </span>
                            <span>{j.docCategory}</span>
                            <span aria-hidden="true"> · </span>
                            <span>Oleh {j.authorName}</span>
                          </div>
                          <span
                            className={`font-semibold ${
                              j.verificationStatus === 'approved'
                                ? 'text-emerald-700'
                                : j.verificationStatus === 'revision'
                                ? 'text-amber-700'
                                : 'text-[#57506B]'
                            }`}
                          >
                            {j.verificationStatus === 'approved'
                              ? `Disetujui (${j.privacy === 'public_approved' ? 'Publik' : 'Internal'})`
                              : j.verificationStatus === 'revision'
                              ? 'Perlu Revisi'
                              : 'Menunggu Verifikasi'}
                          </span>
                        </div>

                        <h3 className="text-base font-bold text-[#171326]">{j.activityTitle}</h3>

                        {j.photoPreview && (
                          <div className="rounded-xl overflow-hidden border border-[#E8E4F3] max-h-60">
                            <MoveImage
                              src={j.photoPreview}
                              alt={j.docCaption || j.activityTitle}
                              className="w-full max-h-60 object-cover"
                            />
                          </div>
                        )}

                        <div className="text-sm text-[#57506B] space-y-1.5">
                          <p>
                            <strong className="text-[#171326]">Hasil:</strong> {j.result}
                          </p>
                          {j.obstacles && (
                            <p>
                              <strong className="text-[#171326]">Kendala &amp; Solusi:</strong> {j.obstacles} →{' '}
                              {j.solution || '-'}
                            </p>
                          )}
                          {j.teacherFeedback && (
                            <p className="text-xs text-[#5B21B6] pt-1">
                              Umpan Balik Guru: {j.teacherFeedback}
                            </p>
                          )}
                        </div>

                        {canVerify && (
                          <div className="pt-3 border-t border-[#F1EEF9] flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={async () => {
                                await moderateJournalEntry(
                                  profile,
                                  selectedProject.id,
                                  j.id,
                                  'approved',
                                  'public_approved',
                                  'Dokumentasi terverifikasi dan layak tayang di galeri MOVE.'
                                );
                                await loadSelectedDetails(selectedProject);
                                onNotify('Jurnal disetujui untuk publikasi.');
                              }}
                              className="min-h-[36px] px-3 py-1.5 bg-emerald-700 text-white text-xs font-semibold rounded-lg hover:bg-emerald-800 cursor-pointer"
                            >
                              Setujui &amp; Izinkan Publik
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await moderateJournalEntry(
                                  profile,
                                  selectedProject.id,
                                  j.id,
                                  'approved',
                                  'internal',
                                  'Jurnal diverifikasi untuk arsip internal sekolah.'
                                );
                                await loadSelectedDetails(selectedProject);
                                onNotify('Jurnal disetujui (Internal).');
                              }}
                              className="min-h-[36px] px-3 py-1.5 bg-white border border-[#DCD6EE] text-[#171326] text-xs font-semibold rounded-lg hover:border-[#5B21B6] cursor-pointer"
                            >
                              Setujui (Internal)
                            </button>
                          </div>
                        )}
                      </article>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: TEAM MEMBERS */}
            {detailTab === 'members' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {canEditWork && (
                <form
                  onSubmit={handleAddMember}
                  className="lg:col-span-4 bg-white border border-[#E8E4F3] rounded-2xl p-6 space-y-4 self-start"
                >
                  <h2 className="text-base font-bold text-[#171326]">Tambah Anggota Kelompok</h2>
                  <div>
                    <label className="block text-xs font-semibold text-[#171326] mb-1">Nama Lengkap Siswa</label>
                    <input
                      type="text"
                      required
                      value={mName}
                      onChange={(e) => setMName(e.target.value)}
                      className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#171326] mb-1">NIS</label>
                      <input
                        type="text"
                        value={mNis}
                        onChange={(e) => setMNis(e.target.value)}
                        className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#171326] mb-1">Kelas</label>
                      <input
                        type="text"
                        value={mClass}
                        onChange={(e) => setMClass(e.target.value)}
                        className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#171326] mb-1">Peran dalam Tim</label>
                    <input
                      type="text"
                      value={mRole}
                      onChange={(e) => setMRole(e.target.value)}
                      className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#171326] mb-1">Ringkasan Kontribusi Individual</label>
                    <textarea
                      rows={2}
                      value={mContribution}
                      onChange={(e) => setMContribution(e.target.value)}
                      className="w-full rounded-lg border border-[#DCD6EE] px-3 py-2 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full min-h-[44px] bg-[#5B21B6] hover:bg-[#4C1D95] text-white text-sm font-semibold rounded-xl cursor-pointer"
                  >
                    Tambahkan Anggota
                  </button>
                </form>
                )}

                <div className={`${canEditWork ? 'lg:col-span-8' : 'lg:col-span-12'} bg-white border border-[#E8E4F3] rounded-2xl p-6`}>
                  <h2 className="text-base font-bold text-[#171326] mb-4">
                    Daftar Anggota Kelompok ({members.length})
                  </h2>
                  {members.length === 0 ? (
                    <p className="text-sm text-[#57506B]">Belum ada anggota tambahan tercatat.</p>
                  ) : (
                    <div className="divide-y divide-[#F1EEF9]">
                      {members.map((m) => (
                        <div key={m.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold text-[#171326]">{m.name}</p>
                            <p className="text-xs text-[#57506B]">
                              NIS {m.nis || '-'} · {m.className} · {m.roleInTeam}
                            </p>
                            <p className="text-xs text-[#6B6380] mt-1">{m.contributionSummary}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 4: LIFECYCLE STATUS & IMPACT VERIFICATION */}
            {detailTab === 'overview' && (
              <div className="bg-white border border-[#E8E4F3] rounded-2xl p-6">
                <h2 className="text-base font-bold text-[#171326] mb-1">
                  Pengelolaan 10 Status Siklus Proyek &amp; Pengukuran Dampak
                </h2>
                <p className="text-xs text-[#57506B] mb-5">
                  Statistik dampak hanya masuk ke Impact Tracker publik apabila status proyek berstatus Terverifikasi atau Dipublikasikan.
                </p>

                <form onSubmit={handleSaveStatusAndImpact} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#171326] mb-1">Status Proyek</label>
                    <select
                      disabled={!canVerify}
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as ProjectStatus)}
                      className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm bg-white disabled:bg-[#F8F7FC]"
                    >
                      {Object.values(ProjectStatus).map((st) => (
                        <option key={st} value={st}>
                          {PROJECT_STATUS_META[st].label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#171326] mb-1">Jumlah Penerima Manfaat</label>
                    <input
                      type="number"
                      min={0}
                      disabled={!canVerify}
                      value={editBeneficiaries}
                      onChange={(e) => setEditBeneficiaries(Number(e.target.value))}
                      className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#171326] mb-1">Jumlah Layanan Diberikan</label>
                    <input
                      type="number"
                      min={0}
                      disabled={!canVerify}
                      value={editServices}
                      onChange={(e) => setEditServices(Number(e.target.value))}
                      className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#171326] mb-1">Jumlah Produk Dihasilkan</label>
                    <input
                      type="number"
                      min={0}
                      disabled={!canVerify}
                      value={editProducts}
                      onChange={(e) => setEditProducts(Number(e.target.value))}
                      className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#171326] mb-1">Kepuasan Masyarakat (0–5)</label>
                    <input
                      type="number"
                      step="0.1"
                      min={0}
                      max={5}
                      disabled={!canVerify}
                      value={editSatisfaction}
                      onChange={(e) => setEditSatisfaction(Number(e.target.value))}
                      className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm font-mono-num"
                    />
                  </div>
                  <div className="flex items-end pb-2">
                    <label className="inline-flex items-center gap-2 text-sm text-[#171326] cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={!canVerify}
                        checked={editSustainable}
                        onChange={(e) => setEditSustainable(e.target.checked)}
                        className="w-4 h-4 accent-[#5B21B6]"
                      />
                      <span>Proyek Berkelanjutan</span>
                    </label>
                  </div>

                  {canVerify && (
                    <div className="md:col-span-2 lg:col-span-3 pt-2">
                      <button
                        type="submit"
                        disabled={saving}
                        className="min-h-[44px] px-6 py-2.5 bg-[#5B21B6] hover:bg-[#4C1D95] text-white text-sm font-semibold rounded-xl cursor-pointer"
                      >
                        {saving ? 'Menyimpan...' : 'Simpan Status & Verifikasi Dampak'}
                      </button>
                    </div>
                  )}
                </form>
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  // ==================== PROJECT LIST & PROPOSAL WIZARD ====================
  const visibleProjects =
    effectiveRole === UserRole.MITRA
      ? projects.filter((p) => p.status === ProjectStatus.VERIFIED || p.status === ProjectStatus.PUBLISHED)
      : projects;

  const filteredProjects = visibleProjects.filter((p) => {
    const matchText =
      p.title.toLowerCase().includes(search.toLowerCase()) ||
      p.partnerName.toLowerCase().includes(search.toLowerCase()) ||
      p.departmentCode.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === 'ALL' || p.status === statusFilter;
    const matchDept = deptFilter === 'ALL' || p.departmentCode === deptFilter;
    return matchText && matchStatus && matchDept;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#5B21B6] mb-1">
            {effectiveRole === UserRole.MITRA
              ? 'Showcase Karya Terverifikasi · 5 Jurusan SMKN 1 Geger'
              : 'Manajemen Proyek · Investigation, Action, Reflection & Demonstration'}
          </p>
          <h1 className="text-2xl font-bold text-[#171326] tracking-tight">
            {effectiveRole === UserRole.MITRA ? 'Karya & Layanan Terverifikasi MOVE' : 'Proyek MOVE SMKN 1 Geger'}
          </h1>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#5B21B6] hover:bg-[#4C1D95] text-white text-sm font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{showCreate ? 'Tutup Form Pengajuan' : 'Ajukan Proyek Baru'}</span>
          </button>
        )}
      </div>

      {/* Proposal Wizard Form */}
      {showCreate && canCreate && (
        <form
          onSubmit={handleCreateProject}
          className="bg-white border border-[#E8E4F3] rounded-2xl p-6 space-y-5"
        >
          <div>
            <h2 className="text-base font-bold text-[#171326]">Formulir Pengajuan Proposal Proyek MOVE</h2>
            <p className="text-xs text-[#57506B]">
              Pilih salah satu dari 5 kompetensi keahlian SMKN 1 Geger — pilihan kelas, kategori layanan, dan contoh isian otomatis menyesuaikan jurusan.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">Kompetensi Keahlian (Jurusan)</label>
              <select
                value={formDept}
                onChange={(e) => handleFormDeptChange(e.target.value)}
                className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm bg-white font-medium"
              >
                {SMKN1_GEGER_DEPARTMENTS.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.code} — {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-[#171326] mb-1">Nama Proyek</label>
              <input
                type="text"
                required
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder={activeDeptPreset.sampleTitle}
                className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">Kategori Layanan ({activeDeptPreset.code})</label>
              <select
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value)}
                className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm bg-white"
              >
                {activeDeptPreset.serviceCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">Kelas ({activeDeptPreset.code})</label>
              <select
                value={formClass}
                onChange={(e) => setFormClass(e.target.value)}
                className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm bg-white"
              >
                {activeDeptPreset.classes.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">Semester</label>
              <select
                value={formSemester}
                onChange={(e) => setFormSemester(e.target.value as 'Ganjil' | 'Genap')}
                className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm bg-white"
              >
                <option value="Ganjil">Ganjil</option>
                <option value="Genap">Genap</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">Program Induk</label>
              <select
                value={formProgramId}
                onChange={(e) => setFormProgramId(e.target.value)}
                className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm bg-white"
              >
                {programs.length === 0 ? (
                  <option value="umum">Program MOVE Mandiri</option>
                ) : (
                  programs.map((pr) => (
                    <option key={pr.id} value={pr.id}>
                      {pr.code} — {pr.name}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">Nama Mitra / Masyarakat</label>
              <input
                type="text"
                required
                value={formPartner}
                onChange={(e) => setFormPartner(e.target.value)}
                placeholder={activeDeptPreset.samplePartner}
                className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">Lokasi Kegiatan</label>
              <input
                type="text"
                required
                value={formLocation}
                onChange={(e) => setFormLocation(e.target.value)}
                placeholder="Kecamatan Geger, Kabupaten Madiun"
                className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">Guru Pembimbing</label>
              <input
                type="text"
                required
                value={formSupervisor}
                onChange={(e) => setFormSupervisor(e.target.value)}
                className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">Tanggal Mulai</label>
              <input
                type="date"
                value={formStartDate}
                onChange={(e) => setFormStartDate(e.target.value)}
                className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">Target Selesai</label>
              <input
                type="date"
                value={formEndDate}
                onChange={(e) => setFormEndDate(e.target.value)}
                className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">Identifikasi Permasalahan</label>
              <textarea
                rows={3}
                required
                value={formProblem}
                onChange={(e) => setFormProblem(e.target.value)}
                placeholder={activeDeptPreset.sampleProblem}
                className="w-full rounded-lg border border-[#DCD6EE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">Rancangan Solusi Vokasi</label>
              <textarea
                rows={3}
                required
                value={formSolution}
                onChange={(e) => setFormSolution(e.target.value)}
                placeholder={activeDeptPreset.sampleSolution}
                className="w-full rounded-lg border border-[#DCD6EE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">Target Luaran (Produk / Jasa)</label>
              <input
                type="text"
                value={formTarget}
                onChange={(e) => setFormTarget(e.target.value)}
                placeholder={activeDeptPreset.sampleOutput}
                className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171326] mb-1">Indikator Keberhasilan</label>
              <input
                type="text"
                value={formIndicator}
                onChange={(e) => setFormIndicator(e.target.value)}
                placeholder={activeDeptPreset.sampleIndicator}
                className="w-full min-h-[42px] rounded-lg border border-[#DCD6EE] px-3 text-sm"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="min-h-[42px] px-4 py-2 text-sm font-semibold text-[#57506B] hover:text-[#171326] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-6 py-2.5 bg-[#5B21B6] hover:bg-[#4C1D95] text-white text-sm font-semibold rounded-xl cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Mengajukan...' : 'Kirim Pengajuan Proyek'}
            </button>
          </div>
        </form>
      )}

      {/* Search, Jurusan & Status Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#6B6380] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul proyek, mitra, atau jurusan..."
            className="w-full min-h-[42px] bg-white border border-[#E8E4F3] rounded-xl pl-10 pr-4 text-sm focus:outline-none focus:border-[#5B21B6]"
          />
        </div>
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="min-h-[42px] bg-white border border-[#E8E4F3] rounded-xl px-3.5 text-sm text-[#171326]"
        >
          <option value="ALL">Semua Jurusan (5 Jurusan)</option>
          {SMKN1_GEGER_DEPARTMENTS.map((d) => (
            <option key={d.code} value={d.code}>
              {d.code} — {d.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="min-h-[42px] bg-white border border-[#E8E4F3] rounded-xl px-3.5 text-sm text-[#171326]"
        >
          <option value="ALL">Semua Status ({projects.length})</option>
          {Object.values(ProjectStatus).map((st) => (
            <option key={st} value={st}>
              {PROJECT_STATUS_META[st].label}
            </option>
          ))}
        </select>
      </div>

      {/* Project Cards Grid */}
      {filteredProjects.length === 0 ? (
        <div className="bg-white border border-[#E8E4F3] rounded-2xl p-10 text-center text-sm text-[#57506B]">
          Belum ada proyek yang sesuai filter. Klik &ldquo;Ajukan Proyek Baru&rdquo; untuk memulai.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredProjects.map((proj) => {
            const st = PROJECT_STATUS_META[proj.status];
            const verifiedCount = [
              proj.investigationStatus,
              proj.actionStatus,
              proj.reflectionStatus,
              proj.demonstrationStatus,
            ].filter((s) => s === 'verified').length;

            return (
              <article
                key={proj.id}
                onClick={() => onSelectProject(proj.id)}
                className="bg-white border border-[#E8E4F3] hover:border-[#5B21B6] rounded-2xl overflow-hidden flex flex-col transition-colors cursor-pointer"
              >
                <div className="aspect-[16/9] bg-[#F3EFFD]">
                  <MoveImage
                    src={proj.coverImage}
                    alt={proj.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                      <span className="font-mono-num font-semibold text-[#5B21B6]">
                        {proj.departmentCode} · {proj.className}
                      </span>
                      <span className={`font-semibold ${st?.tone}`}>{st?.label}</span>
                    </div>
                    <h3 className="text-base font-bold text-[#171326] leading-snug mb-1.5">
                      {proj.title}
                    </h3>
                    <p className="text-xs text-[#57506B] line-clamp-2">{proj.partnerName} — {proj.location}</p>
                  </div>

                  <div className="pt-3 border-t border-[#F1EEF9] space-y-2">
                    <div className="flex items-center justify-between text-xs text-[#57506B]">
                      <span>Siklus I-A-R-D</span>
                      <span className="font-mono-num font-semibold text-[#171326]">{verifiedCount}/4 terverifikasi</span>
                    </div>
                    <div className="h-1.5 bg-[#EFEBF8] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#5B21B6]"
                        style={{ width: `${verifiedCount * 25}%` }}
                      />
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
