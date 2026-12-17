import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  deleteDoc,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  GENERATED_ASSETS,
  MovePhase,
  ProjectStatus,
  UserRole,
  scoreToPredicate,
  type AuditLog,
  type CmsContent,
  type CommunityRequest,
  type MasterItem,
  type MoveProgram,
  type MoveProject,
  type PhaseRecord,
  type PhaseRecordStatus,
  type PhaseStatus,
  type ProjectAssessment,
  type ProjectJournal,
  type ProjectMember,
  type UserProfile,
} from '../types/move';

const BOOTSTRAP_ADMIN_EMAIL = 'ihsan.nurkhakim@gmail.com';

function slugId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export async function logAudit(
  actor: { uid: string; displayName: string; role: string },
  action: string,
  targetCollection: string,
  targetId: string,
  summary: string
): Promise<void> {
  const id = slugId('log');
  try {
    await setDoc(doc(db, 'audit_logs', id), {
      actorUid: actor.uid,
      actorName: actor.displayName.slice(0, 120),
      actorRole: actor.role.slice(0, 40),
      action: action.slice(0, 80),
      targetCollection: targetCollection.slice(0, 64),
      targetId: targetId.slice(0, 128),
      summary: summary.slice(0, 300),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    // Non-blocking for audit secondary write, log structured context
    console.error('Audit log error:', err);
  }
}

export async function ensureUserProfile(firebaseUser: User): Promise<UserProfile> {
  const path = `users/${firebaseUser.uid}`;
  try {
    const userRef = doc(db, 'users', firebaseUser.uid);
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      return { id: snap.id, ...(snap.data() as Omit<UserProfile, 'id'>) };
    }
    const isBootstrap =
      firebaseUser.emailVerified && firebaseUser.email === BOOTSTRAP_ADMIN_EMAIL;
    const role = isBootstrap ? UserRole.SUPER_ADMIN : UserRole.SISWA;
    const displayName = (firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Pengguna MOVE').slice(0, 120);
    const payload = {
      uid: firebaseUser.uid,
      displayName,
      role,
      departmentCode: isBootstrap ? 'ALL' : 'TSM',
      className: isBootstrap ? 'Manajemen' : 'XI TSM 1',
      nisNip: isBootstrap ? 'ADM-001' : '',
      status: 'active' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(userRef, payload);

    // Store isolated PII in private subcollection
    const privateRef = doc(db, 'users', firebaseUser.uid, 'private', 'info');
    await setDoc(privateRef, {
      uid: firebaseUser.uid,
      email: (firebaseUser.email || '').slice(0, 160),
      phone: '',
      address: 'Kabupaten Madiun, Jawa Timur',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return { id: firebaseUser.uid, ...payload };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateOwnProfile(
  uid: string,
  updates: { displayName: string; departmentCode: string; className: string; nisNip: string }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: updates.displayName.trim().slice(0, 120),
      departmentCode: updates.departmentCode.trim().slice(0, 32),
      className: updates.className.trim().slice(0, 32),
      nisNip: updates.nisNip.trim().slice(0, 40),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function adminUpdateUserRole(
  actor: UserProfile,
  targetUid: string,
  newRole: UserRole
): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      role: newRole,
      updatedAt: serverTimestamp(),
    });
    if (newRole === UserRole.SUPER_ADMIN || newRole === UserRole.ADMIN_SEKOLAH) {
      await setDoc(doc(db, 'admins', targetUid), {
        uid: targetUid,
        level: newRole,
        grantedBy: actor.uid,
        createdAt: serverTimestamp(),
      });
    }
    await logAudit(actor, 'UPDATE_USER_ROLE', 'users', targetUid, `Ubah peran menjadi ${newRole}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ==================== PUBLIC & STAFF FETCHERS ====================

async function safeList<T>(path: string, q: ReturnType<typeof query>): Promise<T[]> {
  try {
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as T);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

const LEGACY_DEPT_IDS = new Set([
  'mst_department_tkro',
  'mst_department_tbsm',
  'mst_department_titl',
  'mst_department_pplg',
  'mst_department_tjkt',
  'mst_department_akl',
  'mst_category_listrik',
  'mst_category_digital',
]);

function normalizeLegacyImage(url: string, fallback: string): string {
  if (!url) return fallback;
  if (url.includes('showcase_electrical_install')) return GENERATED_ASSETS.automotive;
  if (url.includes('hero_move_vocational')) return GENERATED_ASSETS.hero;
  if (url.includes('showcase_automotive_service')) return GENERATED_ASSETS.automotive;
  return url;
}

function normalizeCmsItem(item: CmsContent): CmsContent {
  if (item.id === 'cms_news_01' && /6\s+Kompetensi/i.test(item.title)) {
    return {
      ...item,
      title: 'SMKN 1 Geger Luncurkan Ekosistem MOVE Terintegrasi untuk 5 Kompetensi Keahlian',
      excerpt:
        'Seluruh siswa jurusan TSM, TKJ, Akuntansi, Perbankan Syariah, dan Manajemen Perkantoran kini terhubung dalam pembelajaran vokasi berbasis pelayanan masyarakat.',
      body: 'Program MOVE SMKN 1 Geger menghubungkan proyek kejuruan dari 5 kompetensi keahlian (TSM, TKJ, AK, PS, dan MP) dengan kebutuhan nyata masyarakat Kabupaten Madiun melalui empat fase terstruktur: Investigation, Action, Reflection, dan Demonstration.',
      imageUrl: GENERATED_ASSETS.hero,
    };
  }
  if (item.id === 'cms_ach_01' && /listrik|electrical/i.test(`${item.excerpt} ${item.imageUrl}`)) {
    return {
      ...item,
      title: 'Juara 1 Inovasi Pembelajaran Vokasi Berdampak Tingkat Provinsi Jawa Timur',
      excerpt:
        'Kolaborasi bengkel keliling TSM, layanan jaringan TKJ, serta pendampingan UMKM Akuntansi, Perbankan Syariah, dan Manajemen Perkantoran mengantarkan SMKN 1 Geger meraih penghargaan praktik baik SMK.',
      imageUrl: GENERATED_ASSETS.automotive,
    };
  }
  if (item.id === 'cms_res_01') {
    return {
      ...item,
      excerpt:
        'Buku saku pelaksanaan MOVE bagi guru pembimbing, siswa 5 jurusan (TSM, TKJ, AK, PS, MP), dan mitra masyarakat.',
      imageUrl: normalizeLegacyImage(item.imageUrl, GENERATED_ASSETS.digitalUmkm),
    };
  }
  return {
    ...item,
    imageUrl: normalizeLegacyImage(item.imageUrl, GENERATED_ASSETS.hero),
  };
}

function normalizeProject(p: MoveProject): MoveProject {
  if (p.id === 'proj_move_2026_02' && (p.departmentCode === 'TITL' || /listrik/i.test(p.title))) {
    return {
      ...p,
      title: 'Pendampingan Pembukuan Kas & Laporan Keuangan UMKM Anyaman Jatisari',
      category: 'Akuntansi & Perbankan Syariah',
      departmentCode: 'AK',
      className: 'XI AK 2',
      partnerName: 'Paguyuban Pengrajin Anyaman Desa Jatisari',
      location: 'Sentra Kerajinan Desa Jatisari, Madiun',
      problemStatement:
        'Pelaku UMKM belum memisahkan kas rumah tangga dan usaha serta belum menghitung harga pokok produksi secara sistematis.',
      proposedSolution:
        'Menyusun template pembukuan kas harian, perhitungan HPP, dan pelatihan pencatatan arus kas sederhana bagi 24 perajin.',
      coverImage: GENERATED_ASSETS.digitalUmkm,
    };
  }
  if (p.id === 'proj_move_2026_03' && p.departmentCode === 'PPLG') {
    return {
      ...p,
      title: 'Digitalisasi Arsip Surat & Tata Kelola Layanan Balai Desa Geger',
      category: 'Administrasi & Arsip Desa',
      departmentCode: 'MP',
      className: 'XII MP 1',
      partnerName: 'Pemerintah Desa Geger, Kec. Geger',
      location: 'Kantor Balai Desa Geger, Madiun',
      coverImage: GENERATED_ASSETS.hero,
    };
  }
  const deptMap: Record<string, string> = {
    TBSM: 'TSM',
    TKRO: 'TSM',
    TJKT: 'TKJ',
    AKL: 'AK',
    PPLG: 'MP',
    TITL: 'PS',
  };
  const mappedDept = deptMap[p.departmentCode] || p.departmentCode;
  const mappedClass = p.className
    .replace(/\bTBSM\b/g, 'TSM')
    .replace(/\bTJKT\b/g, 'TKJ')
    .replace(/\bPPLG\b/g, 'MP')
    .replace(/\bTITL\b/g, 'AK')
    .replace(/\bAKL\b/g, 'AK');
  return {
    ...p,
    departmentCode: mappedDept,
    className: mappedClass,
    coverImage: normalizeLegacyImage(p.coverImage, GENERATED_ASSETS.hero),
  };
}

function normalizeProgram(pr: MoveProgram): MoveProgram {
  if (pr.id === 'prog_terang_aman' || pr.departmentCode === 'TITL') {
    return {
      ...pr,
      code: 'MOVE-TKJ-2026',
      name: 'Klinik Jaringan Wi-Fi & Perawatan Lab Komputer Desa',
      objective:
        'Meningkatkan keandalan infrastruktur jaringan dan perangkat komputer di sekolah dasar serta balai desa.',
      description:
        'Siswa TKJ melaksanakan perapian kabel LAN, konfigurasi router Wi-Fi aman, dan perawatan komputer layanan publik.',
      departmentCode: 'TKJ',
    };
  }
  if (pr.id === 'prog_umkm_digital' || pr.departmentCode === 'PPLG') {
    return {
      ...pr,
      code: 'MOVE-BISMAN-2026',
      name: 'Pendampingan Pembukuan UMKM, Literasi Syariah & Arsip Desa',
      description:
        'Kolaborasi lintas jurusan Akuntansi (AK), Perbankan Syariah (PS), dan Manajemen Perkantoran (MP) untuk penguatan tata kelola ekonomi dan administrasi desa.',
      departmentCode: 'AK',
    };
  }
  if (pr.departmentCode === 'TBSM') {
    return { ...pr, code: 'MOVE-TSM-2026', departmentCode: 'TSM' };
  }
  return pr;
}

function normalizeMasterItems(items: MasterItem[]): MasterItem[] {
  const hasLegacyDepts = items.some((i) => LEGACY_DEPT_IDS.has(i.id));
  if (!hasLegacyDepts) return items;
  const cleaned = items.filter((i) => !LEGACY_DEPT_IDS.has(i.id));
  const officialDepts: MasterItem[] = [
    { id: 'mst_department_tsm', entityType: 'department', code: 'TSM', name: 'Teknik Sepeda Motor', meta: 'Bengkel keliling, tune-up berkala & keselamatan berkendara warga', active: true, createdBy: 'system' },
    { id: 'mst_department_tkj', entityType: 'department', code: 'TKJ', name: 'Teknik Komputer Jaringan', meta: 'Instalasi jaringan Wi-Fi desa, perawatan komputer & layanan IT', active: true, createdBy: 'system' },
    { id: 'mst_department_ak', entityType: 'department', code: 'AK', name: 'Akuntansi', meta: 'Pendampingan pembukuan kas, laporan keuangan UMKM & BUMDes', active: true, createdBy: 'system' },
    { id: 'mst_department_ps', entityType: 'department', code: 'PS', name: 'Perbankan Syariah', meta: 'Edukasi literasi keuangan syariah, tabungan & pengelolaan dana koperasi', active: true, createdBy: 'system' },
    { id: 'mst_department_mp', entityType: 'department', code: 'MP', name: 'Manajemen Perkantoran', meta: 'Digitalisasi arsip desa, tata persuratan & layanan administrasi publik', active: true, createdBy: 'system' },
  ];
  const existingIds = new Set(cleaned.map((i) => i.id));
  return [...officialDepts.filter((d) => !existingIds.has(d.id)), ...cleaned];
}

export async function fetchPublicCatalog(): Promise<{
  projects: MoveProject[];
  programs: MoveProgram[];
  cmsContents: CmsContent[];
  masterItems: MasterItem[];
  testimonials: CommunityRequest[];
}> {
  const [publishedProjs, verifiedProjs, programs, cmsContents, masterItems, completedReqs] =
    await Promise.all([
      safeList<MoveProject>(
        'projects',
        query(collection(db, 'projects'), where('status', '==', 'published'), limit(30))
      ),
      safeList<MoveProject>(
        'projects',
        query(collection(db, 'projects'), where('status', '==', 'verified'), limit(30))
      ),
      safeList<MoveProgram>(
        'programs',
        query(collection(db, 'programs'), where('status', '==', 'active'), limit(30))
      ),
      safeList<CmsContent>(
        'cms_contents',
        query(collection(db, 'cms_contents'), where('published', '==', true), limit(40))
      ),
      safeList<MasterItem>(
        'master_items',
        query(collection(db, 'master_items'), where('active', '==', true), limit(80))
      ),
      safeList<CommunityRequest>(
        'community_requests',
        query(collection(db, 'community_requests'), where('status', '==', 'completed'), limit(20))
      ),
    ]);

  const projectMap = new Map<string, MoveProject>();
  for (const p of [...publishedProjs, ...verifiedProjs]) {
    projectMap.set(p.id, normalizeProject(p));
  }

  return {
    projects: Array.from(projectMap.values()),
    programs: programs.map(normalizeProgram),
    cmsContents: cmsContents.map(normalizeCmsItem),
    masterItems: normalizeMasterItems(masterItems),
    testimonials: completedReqs.filter((r) => r.rating > 0),
  };
}

export async function fetchWorkspaceData(profile: UserProfile): Promise<{
  projects: MoveProject[];
  programs: MoveProgram[];
  masterItems: MasterItem[];
  cmsContents: CmsContent[];
  requests: CommunityRequest[];
  users: UserProfile[];
  auditLogs: AuditLog[];
}> {
  const isStaff = [
    UserRole.SUPER_ADMIN,
    UserRole.ADMIN_SEKOLAH,
    UserRole.KEPALA_SEKOLAH,
    UserRole.WAKA_KURIKULUM,
    UserRole.GURU_PEMBIMBING,
  ].includes(profile.role);

  const isLeadership = [
    UserRole.SUPER_ADMIN,
    UserRole.ADMIN_SEKOLAH,
    UserRole.KEPALA_SEKOLAH,
    UserRole.WAKA_KURIKULUM,
  ].includes(profile.role);

  const projectsPromise: Promise<MoveProject[]> = isStaff
    ? safeList<MoveProject>('projects', query(collection(db, 'projects'), limit(80)))
    : Promise.all([
        safeList<MoveProject>(
          'projects',
          query(collection(db, 'projects'), where('leaderUid', '==', profile.uid), limit(30))
        ),
        safeList<MoveProject>(
          'projects',
          query(collection(db, 'projects'), where('memberUids', 'array-contains', profile.uid), limit(30))
        ),
        safeList<MoveProject>(
          'projects',
          query(collection(db, 'projects'), where('status', '==', 'published'), limit(20))
        ),
        safeList<MoveProject>(
          'projects',
          query(collection(db, 'projects'), where('status', '==', 'verified'), limit(20))
        ),
      ]).then((lists) => {
        const map = new Map<string, MoveProject>();
        for (const list of lists) {
          for (const p of list) map.set(p.id, p);
        }
        return Array.from(map.values());
      });

  const programsPromise = isStaff
    ? safeList<MoveProgram>('programs', query(collection(db, 'programs'), limit(50)))
    : safeList<MoveProgram>(
        'programs',
        query(collection(db, 'programs'), where('status', '==', 'active'), limit(30))
      );

  const masterPromise = isStaff
    ? safeList<MasterItem>('master_items', query(collection(db, 'master_items'), limit(120)))
    : safeList<MasterItem>(
        'master_items',
        query(collection(db, 'master_items'), where('active', '==', true), limit(80))
      );

  const cmsPromise = isStaff
    ? safeList<CmsContent>('cms_contents', query(collection(db, 'cms_contents'), limit(60)))
    : safeList<CmsContent>(
        'cms_contents',
        query(collection(db, 'cms_contents'), where('published', '==', true), limit(40))
      );

  const requestsPromise = isStaff
    ? safeList<CommunityRequest>('community_requests', query(collection(db, 'community_requests'), limit(60)))
    : safeList<CommunityRequest>(
        'community_requests',
        query(collection(db, 'community_requests'), where('requesterUid', '==', profile.uid), limit(30))
      );

  const usersPromise = isStaff
    ? safeList<UserProfile>('users', query(collection(db, 'users'), limit(100)))
    : Promise.resolve([profile]);

  const auditPromise = isLeadership
    ? safeList<AuditLog>(
        'audit_logs',
        query(collection(db, 'audit_logs'), orderBy('createdAt', 'desc'), limit(50))
      )
    : Promise.resolve([]);

  const [projects, programs, masterItems, cmsContents, requests, users, auditLogs] =
    await Promise.all([
      projectsPromise,
      programsPromise,
      masterPromise,
      cmsPromise,
      requestsPromise,
      usersPromise,
      auditPromise,
    ]);

  return {
    projects: projects.map(normalizeProject),
    programs: programs.map(normalizeProgram),
    masterItems: normalizeMasterItems(masterItems),
    cmsContents: cmsContents.map(normalizeCmsItem),
    requests,
    users,
    auditLogs,
  };
}

export async function fetchProjectDetails(
  projectId: string,
  viewer?: UserProfile,
  project?: MoveProject
): Promise<{
  members: ProjectMember[];
  phases: PhaseRecord[];
  journals: ProjectJournal[];
  assessments: ProjectAssessment[];
}> {
  const isStaff = viewer
    ? [
        UserRole.SUPER_ADMIN,
        UserRole.ADMIN_SEKOLAH,
        UserRole.KEPALA_SEKOLAH,
        UserRole.WAKA_KURIKULUM,
        UserRole.GURU_PEMBIMBING,
      ].includes(viewer.role)
    : false;
  const isMember = Boolean(
    viewer &&
      project &&
      (project.leaderUid === viewer.uid ||
        project.supervisorUid === viewer.uid ||
        project.memberUids.includes(viewer.uid))
  );
  const fullAccess = isStaff || isMember;

  try {
    const [mSnap, pSnap, jSnap, aSnap] = await Promise.all([
      fullAccess
        ? getDocs(query(collection(db, 'projects', projectId, 'members'), limit(20)))
        : Promise.resolve(null),
      getDocs(query(collection(db, 'projects', projectId, 'phase_records'), limit(20))),
      fullAccess
        ? getDocs(query(collection(db, 'projects', projectId, 'journals'), limit(50)))
        : getDocs(
            query(
              collection(db, 'projects', projectId, 'journals'),
              where('privacy', '==', 'public_approved'),
              limit(30)
            )
          ),
      isStaff
        ? getDocs(query(collection(db, 'projects', projectId, 'assessments'), limit(30)))
        : viewer
        ? getDocs(
            query(
              collection(db, 'projects', projectId, 'assessments'),
              where('studentUid', '==', viewer.uid),
              limit(5)
            )
          )
        : Promise.resolve(null),
    ]);
    return {
      members: mSnap ? mSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProjectMember, 'id'>) })) : [],
      phases: pSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PhaseRecord, 'id'>) })),
      journals: jSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProjectJournal, 'id'>) })),
      assessments: aSnap
        ? aSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProjectAssessment, 'id'>) }))
        : [],
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `projects/${projectId}/details`);
  }
}

export async function fetchStudentPortfolioAssessments(
  projects: MoveProject[],
  studentUid: string,
  isStaff: boolean
): Promise<ProjectAssessment[]> {
  const results: ProjectAssessment[] = [];
  for (const proj of projects.slice(0, 20)) {
    try {
      const q = isStaff
        ? query(collection(db, 'projects', proj.id, 'assessments'), limit(20))
        : query(collection(db, 'projects', proj.id, 'assessments'), where('studentUid', '==', studentUid), limit(5));
      const snap = await getDocs(q);
      for (const d of snap.docs) {
        results.push({ id: d.id, ...(d.data() as Omit<ProjectAssessment, 'id'>) });
      }
    } catch {
      // Skip projects without read access
    }
  }
  return results;
}

// ==================== CRUD MUTATIONS ====================

export async function createMasterItem(
  actor: UserProfile,
  input: Omit<MasterItem, 'id' | 'createdBy'>
): Promise<string> {
  const id = slugId(input.entityType);
  try {
    await setDoc(doc(db, 'master_items', id), {
      entityType: input.entityType,
      code: input.code.trim().slice(0, 40),
      name: input.name.trim().slice(0, 140),
      meta: input.meta.trim().slice(0, 240),
      active: input.active,
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAudit(actor, 'CREATE_MASTER', 'master_items', id, `Tambah master ${input.entityType}: ${input.name}`);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `master_items/${id}`);
  }
}

export async function deleteMasterItem(actor: UserProfile, id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'master_items', id));
    await logAudit(actor, 'DELETE_MASTER', 'master_items', id, `Hapus item master data ${id}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `master_items/${id}`);
  }
}

export async function createProgram(
  actor: UserProfile,
  input: Omit<MoveProgram, 'id' | 'createdBy'>
): Promise<string> {
  const id = slugId('prog');
  try {
    await setDoc(doc(db, 'programs', id), {
      code: input.code.trim().slice(0, 40),
      name: input.name.trim().slice(0, 160),
      objective: input.objective.trim().slice(0, 600),
      targetAudience: input.targetAudience.trim().slice(0, 200),
      description: input.description.trim().slice(0, 1200),
      picName: input.picName.trim().slice(0, 120),
      departmentCode: input.departmentCode.trim().slice(0, 32),
      period: input.period.trim().slice(0, 64),
      successIndicator: input.successIndicator.trim().slice(0, 400),
      status: input.status,
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAudit(actor, 'CREATE_PROGRAM', 'programs', id, `Buat program MOVE ${input.code} - ${input.name}`);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `programs/${id}`);
  }
}

export async function createProject(
  actor: UserProfile,
  input: {
    title: string;
    category: string;
    programId: string;
    departmentCode: string;
    className: string;
    academicYear: string;
    semester: 'Ganjil' | 'Genap';
    supervisorName: string;
    partnerName: string;
    location: string;
    startDate: string;
    endDate: string;
    problemStatement: string;
    proposedSolution: string;
    targetOutput: string;
    successIndicator: string;
    coverImage: string;
  }
): Promise<string> {
  const id = slugId('proj');
  const projectNumber = `MOVE-${new Date().getFullYear()}-${String(Math.floor(100 + Math.random() * 900))}`;
  try {
    await setDoc(doc(db, 'projects', id), {
      projectNumber,
      title: input.title.trim().slice(0, 180),
      category: input.category.trim().slice(0, 80),
      programId: input.programId.slice(0, 128),
      departmentCode: input.departmentCode.slice(0, 32),
      className: input.className.slice(0, 32),
      academicYear: input.academicYear.slice(0, 32),
      semester: input.semester,
      leaderUid: actor.uid,
      leaderName: actor.displayName.slice(0, 120),
      supervisorUid: '',
      supervisorName: input.supervisorName.trim().slice(0, 120),
      partnerName: input.partnerName.trim().slice(0, 160),
      location: input.location.trim().slice(0, 180),
      startDate: input.startDate.slice(0, 20),
      endDate: input.endDate.slice(0, 20),
      problemStatement: input.problemStatement.trim().slice(0, 1000),
      proposedSolution: input.proposedSolution.trim().slice(0, 1000),
      targetOutput: input.targetOutput.trim().slice(0, 600),
      successIndicator: input.successIndicator.trim().slice(0, 600),
      beneficiariesCount: 0,
      servicesCount: 0,
      productsCount: 0,
      satisfactionScore: 0,
      isSustainable: false,
      status: ProjectStatus.SUBMITTED,
      coverImage: input.coverImage.slice(0, 300),
      memberUids: [actor.uid],
      investigationStatus: 'pending',
      actionStatus: 'pending',
      reflectionStatus: 'pending',
      demonstrationStatus: 'pending',
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'projects', id, 'members', slugId('mem')), {
      projectId: id,
      uid: actor.uid,
      name: actor.displayName.slice(0, 120),
      nis: actor.nisNip.slice(0, 40),
      className: input.className.slice(0, 32),
      roleInTeam: 'Ketua Tim',
      contributionSummary: 'Pengusul proyek dan koordinator pelaksanaan.',
      addedBy: actor.uid,
      createdAt: serverTimestamp(),
    });
    await logAudit(actor, 'CREATE_PROJECT', 'projects', id, `Ajukan proyek ${projectNumber}: ${input.title}`);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `projects/${id}`);
  }
}

export async function updateProjectStatusAndImpact(
  actor: UserProfile,
  projectId: string,
  updates: {
    status: ProjectStatus;
    beneficiariesCount?: number;
    servicesCount?: number;
    productsCount?: number;
    satisfactionScore?: number;
    isSustainable?: boolean;
  }
): Promise<void> {
  const path = `projects/${projectId}`;
  try {
    const payload: Record<string, unknown> = {
      status: updates.status,
      updatedAt: serverTimestamp(),
    };
    if (typeof updates.beneficiariesCount === 'number') payload.beneficiariesCount = updates.beneficiariesCount;
    if (typeof updates.servicesCount === 'number') payload.servicesCount = updates.servicesCount;
    if (typeof updates.productsCount === 'number') payload.productsCount = updates.productsCount;
    if (typeof updates.satisfactionScore === 'number') payload.satisfactionScore = updates.satisfactionScore;
    if (typeof updates.isSustainable === 'boolean') payload.isSustainable = updates.isSustainable;

    await updateDoc(doc(db, 'projects', projectId), payload);
    await logAudit(actor, 'UPDATE_PROJECT_STATUS', 'projects', projectId, `Status proyek diperbarui ke ${updates.status}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function addProjectMember(
  actor: UserProfile,
  projectId: string,
  member: { name: string; nis: string; className: string; roleInTeam: string; contributionSummary: string }
): Promise<string> {
  const id = slugId('mem');
  const memberUid = slugId('stu');
  try {
    await setDoc(doc(db, 'projects', projectId, 'members', id), {
      projectId,
      uid: memberUid,
      name: member.name.trim().slice(0, 120),
      nis: member.nis.trim().slice(0, 40),
      className: member.className.trim().slice(0, 32),
      roleInTeam: member.roleInTeam.trim().slice(0, 80),
      contributionSummary: member.contributionSummary.trim().slice(0, 600),
      addedBy: actor.uid,
      createdAt: serverTimestamp(),
    });
    await logAudit(actor, 'ADD_MEMBER', `projects/${projectId}/members`, id, `Tambah anggota ${member.name}`);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `projects/${projectId}/members/${id}`);
  }
}

export async function upsertPhaseRecord(
  actor: UserProfile,
  projectId: string,
  phase: MovePhase,
  existingRecord: PhaseRecord | undefined,
  input: { summary: string; details: string; findings: string; evidenceNote: string }
): Promise<void> {
  const phaseId = existingRecord?.id || `phase_${phase}`;
  const path = `projects/${projectId}/phase_records/${phaseId}`;
  const phaseField = `${phase}Status` as
    | 'investigationStatus'
    | 'actionStatus'
    | 'reflectionStatus'
    | 'demonstrationStatus';
  try {
    if (existingRecord) {
      await updateDoc(doc(db, 'projects', projectId, 'phase_records', phaseId), {
        summary: input.summary.trim().slice(0, 800),
        details: input.details.trim().slice(0, 2000),
        findings: input.findings.trim().slice(0, 1000),
        evidenceNote: input.evidenceNote.trim().slice(0, 500),
        status: 'submitted' as PhaseRecordStatus,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'projects', projectId, 'phase_records', phaseId), {
        projectId,
        phase,
        summary: input.summary.trim().slice(0, 800),
        details: input.details.trim().slice(0, 2000),
        findings: input.findings.trim().slice(0, 1000),
        evidenceNote: input.evidenceNote.trim().slice(0, 500),
        status: 'submitted' as PhaseRecordStatus,
        teacherFeedback: '',
        verifiedBy: '',
        authorUid: actor.uid,
        authorName: actor.displayName.slice(0, 120),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await updateDoc(doc(db, 'projects', projectId), {
      [phaseField]: 'submitted' as PhaseStatus,
      updatedAt: serverTimestamp(),
    });
    await logAudit(actor, 'SUBMIT_PHASE', path, phaseId, `Kirim laporan fase ${phase}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function verifyPhaseRecord(
  actor: UserProfile,
  projectId: string,
  phaseRecord: PhaseRecord,
  decision: 'verified' | 'revision',
  teacherFeedback: string
): Promise<void> {
  const path = `projects/${projectId}/phase_records/${phaseRecord.id}`;
  const phaseField = `${phaseRecord.phase}Status`;
  try {
    await updateDoc(doc(db, 'projects', projectId, 'phase_records', phaseRecord.id), {
      status: decision,
      teacherFeedback: teacherFeedback.trim().slice(0, 600),
      verifiedBy: decision === 'verified' ? actor.displayName.slice(0, 120) : '',
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'projects', projectId), {
      [phaseField]: decision,
      updatedAt: serverTimestamp(),
    });
    await logAudit(actor, 'VERIFY_PHASE', path, phaseRecord.id, `Fase ${phaseRecord.phase}: ${decision}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function addJournalEntry(
  actor: UserProfile,
  projectId: string,
  input: {
    date: string;
    activityTitle: string;
    location: string;
    participantsText: string;
    result: string;
    obstacles: string;
    solution: string;
    followUp: string;
    docCategory: string;
    docCaption: string;
    photoPreview: string;
  }
): Promise<string> {
  const id = slugId('jrn');
  const path = `projects/${projectId}/journals/${id}`;
  try {
    await setDoc(doc(db, 'projects', projectId, 'journals', id), {
      projectId,
      date: input.date.slice(0, 20),
      activityTitle: input.activityTitle.trim().slice(0, 160),
      location: input.location.trim().slice(0, 160),
      participantsText: input.participantsText.trim().slice(0, 240),
      result: input.result.trim().slice(0, 1000),
      obstacles: input.obstacles.trim().slice(0, 600),
      solution: input.solution.trim().slice(0, 600),
      followUp: input.followUp.trim().slice(0, 600),
      docCategory: input.docCategory.slice(0, 60),
      docCaption: input.docCaption.trim().slice(0, 240),
      photoPreview: input.photoPreview.slice(0, 215000),
      privacy: 'internal',
      verificationStatus: 'pending',
      teacherFeedback: '',
      authorUid: actor.uid,
      authorName: actor.displayName.slice(0, 120),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAudit(actor, 'CREATE_JOURNAL', path, id, `Catat jurnal: ${input.activityTitle}`);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function moderateJournalEntry(
  actor: UserProfile,
  projectId: string,
  journalId: string,
  decision: 'approved' | 'revision',
  privacy: 'internal' | 'public_approved',
  teacherFeedback: string
): Promise<void> {
  const path = `projects/${projectId}/journals/${journalId}`;
  try {
    await updateDoc(doc(db, 'projects', projectId, 'journals', journalId), {
      verificationStatus: decision,
      privacy: decision === 'approved' ? privacy : 'internal',
      teacherFeedback: teacherFeedback.trim().slice(0, 600),
      updatedAt: serverTimestamp(),
    });
    await logAudit(actor, 'MODERATE_JOURNAL', path, journalId, `Moderasi jurnal: ${decision} (${privacy})`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveIndividualAssessment(
  actor: UserProfile,
  project: MoveProject,
  student: { uid: string; name: string; nis: string },
  scores: {
    hardTechnical: number;
    hardTools: number;
    hardQuality: number;
    hardProblemSolving: number;
    softCommunication: number;
    softTeamwork: number;
    softDiscipline: number;
    softResponsibility: number;
    softCreativity: number;
    softInitiative: number;
    softEthics: number;
    refReflection: number;
    refSelfEval: number;
    refComprehension: number;
    refImprovement: number;
    notes: string;
  }
): Promise<string> {
  const hardAvg = Number(
    ((scores.hardTechnical + scores.hardTools + scores.hardQuality + scores.hardProblemSolving) / 4).toFixed(2)
  );
  const softAvg = Number(
    (
      (scores.softCommunication +
        scores.softTeamwork +
        scores.softDiscipline +
        scores.softResponsibility +
        scores.softCreativity +
        scores.softInitiative +
        scores.softEthics) /
      7
    ).toFixed(2)
  );
  const reflectiveAvg = Number(
    ((scores.refReflection + scores.refSelfEval + scores.refComprehension + scores.refImprovement) / 4).toFixed(2)
  );
  const finalScore = Number((hardAvg * 0.4 + softAvg * 0.35 + reflectiveAvg * 0.25).toFixed(2));
  const predicate = scoreToPredicate(finalScore);
  const id = `ass_${student.uid.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const path = `projects/${project.id}/assessments/${id}`;
  const certificateCode = `CERT-MOVE-${project.departmentCode}-${new Date().getFullYear()}-${String(
    Math.floor(1000 + Math.random() * 9000)
  )}`;

  try {
    await setDoc(doc(db, 'projects', project.id, 'assessments', id), {
      projectId: project.id,
      projectTitle: project.title.slice(0, 180),
      departmentCode: project.departmentCode.slice(0, 32),
      studentUid: student.uid.slice(0, 128),
      studentName: student.name.slice(0, 120),
      nis: student.nis.slice(0, 40),
      assessorUid: actor.uid,
      assessorName: actor.displayName.slice(0, 120),
      ...scores,
      notes: scores.notes.trim().slice(0, 800),
      hardAvg,
      softAvg,
      reflectiveAvg,
      finalScore,
      predicate,
      certificateCode,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAudit(
      actor,
      'SAVE_ASSESSMENT',
      path,
      id,
      `Nilai individual ${student.name}: ${finalScore} (${predicate})`
    );
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function createCommunityRequest(
  actor: UserProfile,
  input: {
    partnerName: string;
    organizationType: string;
    departmentCode: string;
    serviceCategory: string;
    location: string;
    description: string;
    urgency: 'normal' | 'prioritas';
  }
): Promise<string> {
  const id = slugId('req');
  try {
    await setDoc(doc(db, 'community_requests', id), {
      requesterUid: actor.uid,
      partnerName: input.partnerName.trim().slice(0, 140),
      organizationType: input.organizationType.trim().slice(0, 80),
      departmentCode: input.departmentCode.slice(0, 32),
      serviceCategory: input.serviceCategory.trim().slice(0, 100),
      location: input.location.trim().slice(0, 180),
      description: input.description.trim().slice(0, 1000),
      urgency: input.urgency,
      status: 'pending',
      rating: 0,
      testimonial: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAudit(actor, 'CREATE_PARTNER_REQUEST', 'community_requests', id, `Pengajuan mitra: ${input.partnerName}`);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `community_requests/${id}`);
  }
}

export async function updateCommunityRequestStatus(
  actor: UserProfile,
  requestId: string,
  status: CommunityRequest['status']
): Promise<void> {
  try {
    await updateDoc(doc(db, 'community_requests', requestId), {
      status,
      updatedAt: serverTimestamp(),
    });
    await logAudit(actor, 'UPDATE_REQUEST_STATUS', 'community_requests', requestId, `Status pengajuan mitra -> ${status}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `community_requests/${requestId}`);
  }
}

export async function submitPartnerFeedback(
  actor: UserProfile,
  requestId: string,
  rating: number,
  testimonial: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'community_requests', requestId), {
      rating: Math.max(1, Math.min(5, rating)),
      testimonial: testimonial.trim().slice(0, 600),
      updatedAt: serverTimestamp(),
    });
    await logAudit(actor, 'SUBMIT_TESTIMONIAL', 'community_requests', requestId, `Penilaian mitra ${rating}/5`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `community_requests/${requestId}`);
  }
}

export async function createCmsContent(
  actor: UserProfile,
  input: Omit<CmsContent, 'id' | 'createdBy'>
): Promise<string> {
  const id = slugId('cms');
  try {
    await setDoc(doc(db, 'cms_contents', id), {
      contentType: input.contentType,
      title: input.title.trim().slice(0, 180),
      excerpt: input.excerpt.trim().slice(0, 400),
      body: input.body.trim().slice(0, 3000),
      category: input.category.trim().slice(0, 80),
      imageUrl: input.imageUrl.trim().slice(0, 300),
      authorName: input.authorName.trim().slice(0, 120),
      eventDate: input.eventDate.slice(0, 20),
      published: input.published,
      featured: input.featured,
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAudit(actor, 'CREATE_CMS', 'cms_contents', id, `Publikasi CMS (${input.contentType}): ${input.title}`);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `cms_contents/${id}`);
  }
}

export async function toggleCmsPublished(
  actor: UserProfile,
  contentId: string,
  published: boolean
): Promise<void> {
  try {
    await updateDoc(doc(db, 'cms_contents', contentId), {
      published,
      updatedAt: serverTimestamp(),
    });
    await logAudit(actor, 'TOGGLE_CMS_PUBLISH', 'cms_contents', contentId, `CMS published=${published}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `cms_contents/${contentId}`);
  }
}

// ==================== CLIENT IMAGE COMPRESSION (MOBILE CAMERA / GALLERY) ====================

export function compressImageFile(file: File, maxWidth = 640, quality = 0.65): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak valid.'));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas tidak tersedia.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

// ==================== ADMIN EXPLICIT INITIAL SCHOOL DATA SEEDER ====================
// Guarded strictly by explicit admin button click (never runs on mount/empty snapshot)

export async function seedInitialSchoolData(actor: UserProfile): Promise<void> {
  // Remove obsolete placeholder department/category IDs if seeded from an earlier version
  const legacyMasterIds = [
    'mst_department_tkro',
    'mst_department_tbsm',
    'mst_department_titl',
    'mst_department_pplg',
    'mst_department_tjkt',
    'mst_department_akl',
    'mst_category_listrik',
    'mst_category_digital',
  ];
  for (const legacyId of legacyMasterIds) {
    try {
      await deleteDoc(doc(db, 'master_items', legacyId));
    } catch {
      // Ignore if document does not exist
    }
  }
  for (const legacyProgId of ['prog_terang_aman', 'prog_umkm_digital']) {
    try {
      await deleteDoc(doc(db, 'programs', legacyProgId));
    } catch {
      // Ignore if document does not exist
    }
  }

  const departments: Array<Omit<MasterItem, 'id' | 'createdBy'>> = [
    { entityType: 'department', code: 'TSM', name: 'Teknik Sepeda Motor', meta: 'Bengkel keliling, tune-up berkala & keselamatan berkendara warga', active: true },
    { entityType: 'department', code: 'TKJ', name: 'Teknik Komputer Jaringan', meta: 'Instalasi jaringan Wi-Fi desa, perawatan komputer & layanan IT', active: true },
    { entityType: 'department', code: 'AK', name: 'Akuntansi', meta: 'Pendampingan pembukuan kas, laporan keuangan UMKM & BUMDes', active: true },
    { entityType: 'department', code: 'PS', name: 'Perbankan Syariah', meta: 'Edukasi literasi keuangan syariah, tabungan & pengelolaan dana koperasi', active: true },
    { entityType: 'department', code: 'MP', name: 'Manajemen Perkantoran', meta: 'Digitalisasi arsip desa, tata persuratan & layanan administrasi publik', active: true },
    { entityType: 'academic_year', code: '2026-2027', name: 'Tahun Pelajaran 2026/2027', meta: 'Periode aktif kurikulum merdeka vokasi', active: true },
    { entityType: 'semester', code: 'GANJIL', name: 'Semester Ganjil', meta: 'Juli – Desember 2026', active: true },
    { entityType: 'category', code: 'SERVIS', name: 'Servis Sepeda Motor', meta: 'Layanan bengkel keliling masyarakat (TSM)', active: true },
    { entityType: 'category', code: 'JARINGAN', name: 'Jaringan & Komputer', meta: 'Instalasi Wi-Fi & perawatan PC sekolah/desa (TKJ)', active: true },
    { entityType: 'category', code: 'KEUANGAN', name: 'Akuntansi & Perbankan Syariah', meta: 'Pembukuan UMKM & literasi keuangan syariah (AK & PS)', active: true },
    { entityType: 'category', code: 'ARSIP', name: 'Administrasi & Arsip Desa', meta: 'Digitalisasi arsip & tata kelola kantor desa (MP)', active: true },
  ];

  for (const item of departments) {
    const id = `mst_${item.entityType}_${item.code.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;
    await setDoc(doc(db, 'master_items', id), {
      ...item,
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const programs: Array<{ id: string } & Omit<MoveProgram, 'id' | 'createdBy'>> = [
    {
      id: 'prog_bengkel_desa',
      code: 'MOVE-TSM-2026',
      name: 'Bengkel Vokasi Keliling Desa Geger',
      objective: 'Memberikan layanan tune-up dan edukasi perawatan sepeda motor gratis bagi petani dan warga Kecamatan Geger.',
      targetAudience: 'Warga Desa Geger, Sareng, Uteran, dan Jatisari',
      description: 'Siswa kelas XI dan XII TSM melaksanakan pemeriksaan 4 item utama (CVT, oli mesin, filter udara, pengereman) langsung di lingkungan masyarakat.',
      picName: 'Budi Santoso, S.Pd.',
      departmentCode: 'TSM',
      period: 'Semester Ganjil 2026/2027',
      successIndicator: 'Minimal 120 unit kendaraan terlayani dengan indeks kepuasan >= 4.5/5.',
      status: 'active',
    },
    {
      id: 'prog_jaringan_desa',
      code: 'MOVE-TKJ-2026',
      name: 'Klinik Jaringan Wi-Fi & Perawatan Lab Komputer Desa',
      objective: 'Meningkatkan keandalan infrastruktur jaringan dan perangkat komputer di sekolah dasar serta balai desa.',
      targetAudience: 'SD Negeri, Balai Desa, dan Perpustakaan Desa Kabupaten Madiun',
      description: 'Siswa TKJ melaksanakan perapian kabel LAN, konfigurasi router Wi-Fi aman, dan perawatan komputer layanan publik.',
      picName: 'Eko Prasetyo, S.T.',
      departmentCode: 'TKJ',
      period: 'Semester Ganjil 2026/2027',
      successIndicator: '15 fasilitas publik memiliki koneksi jaringan stabil dan perangkat siap pakai.',
      status: 'active',
    },
    {
      id: 'prog_umkm_syariah_arsip',
      code: 'MOVE-BISMAN-2026',
      name: 'Pendampingan Pembukuan UMKM, Literasi Syariah & Arsip Desa',
      objective: 'Membantu pelaku UMKM, koperasi, dan kantor desa memiliki laporan keuangan rapi, tata kelola syariah, serta arsip digital.',
      targetAudience: 'Pelaku UMKM, Koperasi Desa, dan Perangkat Desa Kecamatan Geger',
      description: 'Kolaborasi lintas jurusan Akuntansi (AK), Perbankan Syariah (PS), dan Manajemen Perkantoran (MP) untuk penguatan tata kelola ekonomi dan administrasi desa.',
      picName: 'Rina Kusumawati, S.Pd.',
      departmentCode: 'AK',
      period: 'Tahun Pelajaran 2026/2027',
      successIndicator: '25 UMKM dan kantor desa menerapkan pembukuan kas serta arsip digital tertib.',
      status: 'active',
    },
  ];

  for (const prog of programs) {
    const { id, ...rest } = prog;
    await setDoc(doc(db, 'programs', id), {
      ...rest,
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const projects: Array<{ id: string } & Omit<MoveProject, 'id' | 'createdBy' | 'leaderUid' | 'memberUids'>> = [
    {
      id: 'proj_move_2026_01',
      projectNumber: 'MOVE-2026-001',
      title: 'Servis Gratis & Edukasi Keselamatan Motor Warga Desa Sareng',
      category: 'Servis Sepeda Motor',
      programId: 'prog_bengkel_desa',
      departmentCode: 'TSM',
      className: 'XII TSM 1',
      academicYear: '2026/2027',
      semester: 'Ganjil',
      leaderName: 'Dimas Pratama Putra',
      supervisorUid: actor.uid,
      supervisorName: 'Budi Santoso, S.Pd.',
      partnerName: 'Pemerintah Desa Sareng, Kec. Geger',
      location: 'Balai Desa Sareng, Kabupaten Madiun',
      startDate: '2026-09-10',
      endDate: '2026-10-28',
      problemStatement: 'Banyak kendaraan operasional petani dan warga belum pernah diservis berkala sehingga boros bahan bakar dan rem kurang pakem.',
      proposedSolution: 'Membuka posko servis berkala 2 hari penuh mencakup pemeriksaan CVT, ganti oli mesin, pembersihan filter udara, dan penyetelan pengereman.',
      targetOutput: '85 sepeda motor warga terlayani sesuai SOP bengkel standar industri.',
      successIndicator: '100% unit lolos uji jalan dan kartu perawatan diserahkan kepada pemilik.',
      beneficiariesCount: 88,
      servicesCount: 88,
      productsCount: 4,
      satisfactionScore: 4.9,
      isSustainable: true,
      status: ProjectStatus.PUBLISHED,
      coverImage: GENERATED_ASSETS.automotive,
      investigationStatus: 'verified',
      actionStatus: 'verified',
      reflectionStatus: 'verified',
      demonstrationStatus: 'verified',
    },
    {
      id: 'proj_move_2026_02',
      projectNumber: 'MOVE-2026-002',
      title: 'Pendampingan Pembukuan Kas & Laporan Keuangan UMKM Anyaman Jatisari',
      category: 'Akuntansi & Perbankan Syariah',
      programId: 'prog_umkm_syariah_arsip',
      departmentCode: 'AK',
      className: 'XI AK 2',
      academicYear: '2026/2027',
      semester: 'Ganjil',
      leaderName: 'Siti Aisyah Rahmawati',
      supervisorUid: actor.uid,
      supervisorName: 'Rina Kusumawati, S.Pd.',
      partnerName: 'Paguyuban Pengrajin Anyaman Desa Jatisari',
      location: 'Sentra Kerajinan Desa Jatisari, Madiun',
      startDate: '2026-10-02',
      endDate: '2026-11-20',
      problemStatement: 'Pelaku UMKM belum memisahkan kas rumah tangga dan usaha serta belum menghitung harga pokok produksi secara sistematis.',
      proposedSolution: 'Menyusun template pembukuan kas harian, perhitungan HPP, dan pelatihan pencatatan arus kas sederhana bagi 24 perajin.',
      targetOutput: '24 buku kas usaha aktif dan laporan laba rugi bulanan UMKM.',
      successIndicator: 'Minimal 85% pelaku UMKM mampu menyusun laporan kas bulanan secara mandiri.',
      beneficiariesCount: 34,
      servicesCount: 24,
      productsCount: 5,
      satisfactionScore: 4.9,
      isSustainable: true,
      status: ProjectStatus.VERIFIED,
      coverImage: GENERATED_ASSETS.digitalUmkm,
      investigationStatus: 'verified',
      actionStatus: 'verified',
      reflectionStatus: 'verified',
      demonstrationStatus: 'verified',
    },
    {
      id: 'proj_move_2026_03',
      projectNumber: 'MOVE-2026-003',
      title: 'Digitalisasi Arsip Surat & Tata Kelola Layanan Balai Desa Geger',
      category: 'Administrasi & Arsip Desa',
      programId: 'prog_umkm_syariah_arsip',
      departmentCode: 'MP',
      className: 'XII MP 1',
      academicYear: '2026/2027',
      semester: 'Ganjil',
      leaderName: 'Andika Bagus Saputra',
      supervisorUid: actor.uid,
      supervisorName: 'Dra. Sri Wahyuni',
      partnerName: 'Pemerintah Desa Geger, Kec. Geger',
      location: 'Kantor Balai Desa Geger, Madiun',
      startDate: '2026-10-15',
      endDate: '2026-12-12',
      problemStatement: 'Dokumen surat masuk, surat keluar, dan berkas kependudukan masih tersimpan manual sehingga pencarian arsip membutuhkan waktu lama.',
      proposedSolution: 'Menata ulang indeks arsip fisik dan membangun sistem pengarsipan digital terklasifikasi beserta SOP tata persuratan desa.',
      targetOutput: '500 dokumen terindeks digital dan 1 buku panduan kearsipan perangkat desa.',
      successIndicator: 'Waktu pencarian arsip berkurang dari 20 menit menjadi di bawah 2 menit.',
      beneficiariesCount: 210,
      servicesCount: 18,
      productsCount: 3,
      satisfactionScore: 4.8,
      isSustainable: true,
      status: ProjectStatus.PUBLISHED,
      coverImage: GENERATED_ASSETS.hero,
      investigationStatus: 'verified',
      actionStatus: 'verified',
      reflectionStatus: 'verified',
      demonstrationStatus: 'verified',
    },
    {
      id: 'proj_move_2026_04',
      projectNumber: 'MOVE-2026-004',
      title: 'Optimalisasi Jaringan Wi-Fi & Perawatan Lab Komputer SDN 2 Geger',
      category: 'Jaringan & Komputer',
      programId: 'prog_jaringan_desa',
      departmentCode: 'TKJ',
      className: 'XI TKJ 1',
      academicYear: '2026/2027',
      semester: 'Ganjil',
      leaderName: 'Fajar Nugroho',
      supervisorUid: actor.uid,
      supervisorName: 'Eko Prasetyo, S.T.',
      partnerName: 'SD Negeri 2 Geger',
      location: 'SDN 2 Geger, Kabupaten Madiun',
      startDate: '2026-11-18',
      endDate: '2026-12-22',
      problemStatement: 'Koneksi internet ruang guru dan 15 unit komputer ANBK sering terputus akibat konfigurasi router dan kabel UTP yang aus.',
      proposedSolution: 'Crimping ulang 15 jalur kabel LAN, konfigurasi VLAN terpisah untuk ruang ANBK, dan pembersihan sistem operasi.',
      targetOutput: '15 unit PC siap ANBK dengan stabilitas jaringan 99%.',
      successIndicator: 'Uji ping stabil < 15ms dan panduan troubleshooting diserahkan ke operator sekolah.',
      beneficiariesCount: 145,
      servicesCount: 15,
      productsCount: 1,
      satisfactionScore: 4.7,
      isSustainable: false,
      status: ProjectStatus.IN_PROGRESS,
      coverImage: GENERATED_ASSETS.electrical,
      investigationStatus: 'verified',
      actionStatus: 'submitted',
      reflectionStatus: 'pending',
      demonstrationStatus: 'pending',
    },
  ];

  for (const p of projects) {
    const { id, ...rest } = p;
    await setDoc(doc(db, 'projects', id), {
      ...rest,
      leaderUid: actor.uid,
      memberUids: [actor.uid],
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // Seed subcollections for project 01 so detail view, 4 phases, journals & assessments work immediately
  await setDoc(doc(db, 'projects', 'proj_move_2026_01', 'members', 'mem_dimas'), {
    projectId: 'proj_move_2026_01',
    uid: actor.uid,
    name: 'Dimas Pratama Putra',
    nis: '2410881',
    className: 'XII TSM 1',
    roleInTeam: 'Ketua Tim & Lead Mekanik',
    contributionSummary: 'Koordinasi perizinan desa, kalibrasi injeksi 32 unit, dan penyusunan laporan akhir.',
    addedBy: actor.uid,
    createdAt: serverTimestamp(),
  });
  await setDoc(doc(db, 'projects', 'proj_move_2026_01', 'members', 'mem_nadia'), {
    projectId: 'proj_move_2026_01',
    uid: 'stu_nadia_2410882',
    name: 'Nadia Putri Lestari',
    nis: '2410882',
    className: 'XII TSM 1',
    roleInTeam: 'Quality Control & Administrasi Servis',
    contributionSummary: 'Pencatatan kartu servis warga, pengecekan rem dan lampu, serta survei kepuasan.',
    addedBy: actor.uid,
    createdAt: serverTimestamp(),
  });

  await setDoc(doc(db, 'projects', 'proj_move_2026_01', 'phase_records', 'phase_investigation'), {
    projectId: 'proj_move_2026_01',
    phase: MovePhase.INVESTIGATION,
    summary: 'Survei 42 kepala keluarga di Desa Sareng menunjukkan 68% sepeda motor belum diservis lebih dari 6 bulan.',
    details: 'Tim melakukan observasi lapangan bersama perangkat desa dan mencatat keluhan utama: tarikan berat, rem blong ringan, serta lampu belakang mati.',
    findings: 'Dibutuhkan posko servis keliling akhir pekan dengan 4 stall kerja dan stok suku cadang dasar (busi, kampas rem, oli).',
    evidenceNote: 'Berita acara survei desa & daftar inventaris peralatan bengkel terlampir.',
    status: 'verified',
    teacherFeedback: 'Analisis kebutuhan sangat tajam dan sesuai SOP keselamatan bengkel.',
    verifiedBy: 'Budi Santoso, S.Pd.',
    authorUid: actor.uid,
    authorName: 'Dimas Pratama Putra',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await setDoc(doc(db, 'projects', 'proj_move_2026_01', 'phase_records', 'phase_action'), {
    projectId: 'proj_move_2026_01',
    phase: MovePhase.ACTION,
    summary: 'Pelaksanaan servis gratis selama 2 hari melayani total 88 unit motor milik warga Desa Sareng.',
    details: 'Seluruh peserta bekerja dalam 4 pos: registrasi, tune-up mesin, pemeriksaan pengereman/kelistrikan, dan uji kelayakan akhir.',
    findings: 'Ditemukan 19 unit dengan kampas rem di bawah batas aman yang langsung diganti bersama pemilik.',
    evidenceNote: '88 lembar kartu servis terverifikasi dan dokumentasi foto lapangan.',
    status: 'verified',
    teacherFeedback: 'Pelaksanaan disiplin, area kerja rapi, dan etika pelayanan terhadap warga sangat baik.',
    verifiedBy: 'Budi Santoso, S.Pd.',
    authorUid: actor.uid,
    authorName: 'Dimas Pratama Putra',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await setDoc(doc(db, 'projects', 'proj_move_2026_01', 'journals', 'jrn_sareng_01'), {
    projectId: 'proj_move_2026_01',
    date: '2026-10-18',
    activityTitle: 'Pelaksanaan Hari Pertama Posko Servis Gratis Desa Sareng',
    location: 'Halaman Balai Desa Sareng',
    participantsText: 'Dimas Pratama, Nadia Putri, Raka Mahendra, Gilang Ramadhan',
    result: '46 unit sepeda motor warga selesai ditune-up dan dinyatakan layak jalan.',
    obstacles: 'Antrean warga sempat membludak pukul 09.30 WIB.',
    solution: 'Diterapkan sistem nomor antrean per sesi dan pembagian jadwal blok RT.',
    followUp: 'Menyiapkan tambahan 1 set kunci torsi dan kompresor cadangan untuk hari kedua.',
    docCategory: 'Pelaksanaan Action',
    docCaption: 'Tim XII TSM 1 melakukan pemeriksaan sistem bahan bakar bersama warga Desa Sareng.',
    photoPreview: GENERATED_ASSETS.automotive,
    privacy: 'public_approved',
    verificationStatus: 'approved',
    teacherFeedback: 'Dokumentasi jelas dan alur antrean berhasil diatasi dengan inisiatif tim.',
    authorUid: actor.uid,
    authorName: 'Dimas Pratama Putra',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await setDoc(doc(db, 'projects', 'proj_move_2026_01', 'assessments', `ass_${actor.uid}`), {
    projectId: 'proj_move_2026_01',
    projectTitle: 'Servis Gratis & Edukasi Keselamatan Motor Warga Desa Sareng',
    departmentCode: 'TSM',
    studentUid: actor.uid,
    studentName: actor.displayName,
    nis: '2410881',
    assessorUid: actor.uid,
    assessorName: 'Budi Santoso, S.Pd.',
    hardTechnical: 4,
    hardTools: 4,
    hardQuality: 4,
    hardProblemSolving: 3,
    softCommunication: 4,
    softTeamwork: 4,
    softDiscipline: 4,
    softResponsibility: 4,
    softCreativity: 3,
    softInitiative: 4,
    softEthics: 4,
    refReflection: 4,
    refSelfEval: 3,
    refComprehension: 4,
    refImprovement: 4,
    hardAvg: 3.75,
    softAvg: 3.86,
    reflectiveAvg: 3.75,
    finalScore: 3.79,
    predicate: 'Sangat Berkembang',
    notes: 'Menunjukkan penguasaan SOP servis injeksi sangat baik serta komunikasi sopan dan solutif kepada masyarakat desa.',
    certificateCode: 'CERT-MOVE-TSM-2026-8841',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Seed Community Requests
  await setDoc(doc(db, 'community_requests', 'req_desa_sareng'), {
    requesterUid: actor.uid,
    partnerName: 'Pemerintah Desa Sareng',
    organizationType: 'Pemerintah Desa',
    departmentCode: 'TSM',
    serviceCategory: 'Servis Sepeda Motor',
    location: 'Desa Sareng, Kec. Geger, Madiun',
    description: 'Permohonan kegiatan servis motor berkala bagi warga dan petani menjelang musim panen.',
    urgency: 'normal',
    status: 'completed',
    rating: 5,
    testimonial: 'Layanan siswa SMKN 1 Geger sangat rapi, ramah, dan membantu petani menghemat biaya perawatan motor. Kami berharap program MOVE kembali hadir semester depan.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await setDoc(doc(db, 'community_requests', 'req_umkm_keripik'), {
    requesterUid: actor.uid,
    partnerName: 'Koperasi Syariah & UMKM Keripik Tempe Geger',
    organizationType: 'UMKM Lokal',
    departmentCode: 'PS',
    serviceCategory: 'Akuntansi & Perbankan Syariah',
    location: 'Desa Pagotan, Kec. Geger, Madiun',
    description: 'Membutuhkan pendampingan pembukuan kas harian, manajemen pembiayaan syariah, dan penataan arsip anggota koperasi.',
    urgency: 'prioritas',
    status: 'pending',
    rating: 0,
    testimonial: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Seed CMS Contents
  const cmsItems: Array<{ id: string } & Omit<CmsContent, 'id' | 'createdBy'>> = [
    {
      id: 'cms_news_01',
      contentType: 'news',
      title: 'SMKN 1 Geger Luncurkan Ekosistem MOVE Terintegrasi untuk 5 Kompetensi Keahlian',
      excerpt: 'Seluruh siswa jurusan TSM, TKJ, Akuntansi, Perbankan Syariah, dan Manajemen Perkantoran kini terhubung dalam pembelajaran vokasi berbasis pelayanan masyarakat.',
      body: 'Program MOVE SMKN 1 Geger menghubungkan proyek kejuruan dari 5 kompetensi keahlian (TSM, TKJ, AK, PS, dan MP) dengan kebutuhan nyata masyarakat Kabupaten Madiun melalui empat fase terstruktur: Investigation, Action, Reflection, dan Demonstration.',
      category: 'Berita Sekolah',
      imageUrl: GENERATED_ASSETS.hero,
      authorName: 'Tim Humas SMKN 1 Geger',
      eventDate: '2026-12-10',
      published: true,
      featured: true,
    },
    {
      id: 'cms_ach_01',
      contentType: 'achievement',
      title: 'Juara 1 Inovasi Pembelajaran Vokasi Berdampak Tingkat Provinsi Jawa Timur',
      excerpt: 'Kolaborasi bengkel keliling TSM, layanan jaringan TKJ, serta pendampingan UMKM Akuntansi, Perbankan Syariah, dan Manajemen Perkantoran mengantarkan SMKN 1 Geger meraih penghargaan praktik baik SMK.',
      body: 'Dewan juri mengapresiasi pengukuran dampak berbasis data terverifikasi serta portofolio kompetensi individu siswa yang terhubung langsung dengan rubrik Hard Skill, Soft Skill, dan Reflective Learning.',
      category: 'Prestasi',
      imageUrl: GENERATED_ASSETS.automotive,
      authorName: 'Wakil Kepala Bidang Kurikulum',
      eventDate: '2026-11-24',
      published: true,
      featured: true,
    },
    {
      id: 'cms_res_01',
      contentType: 'resource',
      title: 'Panduan Resmi Siklus MOVE (Investigation – Action – Reflection – Demonstration)',
      excerpt: 'Buku saku pelaksanaan MOVE bagi guru pembimbing, siswa 5 jurusan (TSM, TKJ, AK, PS, MP), dan mitra masyarakat.',
      body: 'Memuat standar operasional prosedur observasi lapangan, format jurnal aktivitas harian, ketentuan keselamatan kerja (K3), etika dokumentasi, serta rubrik penilaian skala 1–4.',
      category: 'Panduan & Berkas MOVE',
      imageUrl: GENERATED_ASSETS.digitalUmkm,
      authorName: 'Tim Pengembang Kurikulum MOVE',
      eventDate: '2026-08-15',
      published: true,
      featured: false,
    },
  ];

  for (const item of cmsItems) {
    const { id, ...rest } = item;
    await setDoc(doc(db, 'cms_contents', id), {
      ...rest,
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  await logAudit(actor, 'SEED_INITIAL_DATA', 'system', 'move_v1', 'Inisialisasi data operasional awal SMKN 1 Geger berhasil');
}
