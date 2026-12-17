import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ExternalLink,
  GraduationCap,
  Handshake,
  MapPin,
  Menu,
  Presentation,
  Search,
  User,
  Wrench,
  X,
} from 'lucide-react';
import {
  OFFICIAL_MOVE_ASSETS,
  OFFICIAL_MOVE_SCHOOLS,
  OFFICIAL_MOVE_STORIES,
  type OfficialMoveStory,
} from '../data/officialMoveFront';
import type { CmsContent, CommunityRequest, MoveProgram, MoveProject } from '../types/move';
import { MoveImage } from './MoveImage';

interface PublicPortalProps {
  projects: MoveProject[];
  programs: MoveProgram[];
  cmsContents: CmsContent[];
  testimonials: CommunityRequest[];
  loading: boolean;
  isAuthenticated: boolean;
  onEnterApp: () => void;
  onSignIn: () => void;
}

const STORIES_PER_PAGE = 6;

const MOVE_STAGES = [
  {
    order: '01',
    title: 'Investigation',
    indonesianTitle: 'Investigasi & Observasi',
    icon: Search,
    shortDesc:
      'Siswa turun ke lapangan untuk memetakan masalah nyata, kebutuhan warga, dan kondisi awal mitra.',
    focus:
      'Melakukan survei lokasi, wawancara mitra desa atau UMKM, identifikasi kondisi teknis awal, serta menyusun rencana solusi sesuai kompetensi 5 jurusan (TSM, TKJ, AK, PS, dan MP).',
    deliverable:
      'Proposal proyek MOVE, catatan observasi kondisi awal, analisis kebutuhan mitra, dan indikator keberhasilan layanan.',
    verification:
      'Guru pembimbing menelaah kelayakan teknis, keselamatan kerja (K3), dan kesesuaian kurikulum sebelum proyek dijalankan.',
  },
  {
    order: '02',
    title: 'Action',
    indonesianTitle: 'Aksi Layanan Vokasi',
    icon: Wrench,
    shortDesc:
      'Pelaksanaan pelayanan langsung kepada masyarakat sesuai standar operasional kerja dan bimbingan guru.',
    focus:
      'Menjalankan layanan vokasi secara langsung—seperti tune-up sepeda motor, optimalisasi jaringan, pendampingan pembukuan UMKM, literasi keuangan syariah, hingga digitalisasi arsip desa.',
    deliverable:
      'Jurnal aktivitas harian, dokumentasi foto lapangan sebelum-sesudah, pencatatan kendala beserta solusi, serta jumlah penerima manfaat.',
    verification:
      'Guru pembimbing memantau progres di lapangan, memeriksa kualitas pengerjaan, dan mengesahkan dokumentasi untuk publikasi.',
  },
  {
    order: '03',
    title: 'Reflection',
    indonesianTitle: 'Refleksi Pembelajaran',
    icon: ClipboardCheck,
    shortDesc:
      'Siswa mengevaluasi kontribusi pribadi, capaian keterampilan teknis, sikap profesional, dan rencana perbaikan.',
    focus:
      'Menghubungkan pengalaman praktik di tengah masyarakat dengan materi pelajaran di sekolah, mengidentifikasi kekuatan tim, serta merumuskan perbaikan prosedur kerja ke depan.',
    deliverable:
      'Catatan refleksi individu, evaluasi diri, ringkasan kontribusi tiap anggota tim, dan rekomendasi peningkatan layanan.',
    verification:
      'Guru pembimbing memberikan umpan balik reflektif sekaligus menilai aspek hard skill, soft skill, dan refleksi melalui rubrik 1–4.',
  },
  {
    order: '04',
    title: 'Demonstration',
    indonesianTitle: 'Demonstrasi & Publikasi',
    icon: Presentation,
    shortDesc:
      'Presentasi hasil proyek, pengujian produk atau jasa, serah terima kepada mitra, serta publikasi portofolio.',
    focus:
      'Memaparkan capaian dan dampak proyek di hadapan guru, pimpinan sekolah, dan mitra masyarakat, disertai pengumpulan testimoni kepuasan warga.',
    deliverable:
      'Laporan akhir terverifikasi, berita acara serah terima layanan, portofolio kompetensi PDF siswa, dan publikasi di Cerita MOVE.',
    verification:
      'Sekolah memverifikasi dampak akhir proyek agar tercatat resmi pada Statistik Dampak Terverifikasi dan sertifikat portofolio siswa.',
  },
] as const;

function toSafeHttpUrl(raw?: string): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function formatStoryDate(iso?: string): string {
  if (!iso) return 'Terverifikasi MOVE';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

function parseDescriptionBlocks(raw: string): Array<{ type: 'heading' | 'bullet' | 'text'; content: string }> {
  const lines = raw
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  return lines.map((line) => {
    const cleanedHeading = line.replace(/^\*+\s*/, '');
    if (
      line.startsWith('*') ||
      /^(Alat|Bahan|Langkah Kerja|Manfaat|Tantangan dan Solusi|Ringkasan|Solusi)\s*:/i.test(cleanedHeading)
    ) {
      return { type: 'heading', content: cleanedHeading.replace(/:$/, '') };
    }
    if (line.startsWith('-')) {
      return { type: 'bullet', content: line.replace(/^-+\s*/, '') };
    }
    return { type: 'text', content: line };
  });
}

export function PublicPortal({
  projects,
  programs,
  cmsContents,
  testimonials,
  loading,
  isAuthenticated,
  onEnterApp,
  onSignIn,
}: PublicPortalProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedStageIndex, setSelectedStageIndex] = useState(0);
  const [selectedStory, setSelectedStory] = useState<OfficialMoveStory | null>(null);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [showBackToTop, setShowBackToTop] = useState(false);

  // Merge verified/published Firestore projects cleanly with the official MOVE stories
  const verifiedFirestoreProjects = useMemo(
    () => projects.filter((p) => p.status === 'verified' || p.status === 'published'),
    [projects]
  );

  const allStories = useMemo<OfficialMoveStory[]>(() => {
    const mappedFirestore: OfficialMoveStory[] = verifiedFirestoreProjects.map((p) => {
      const photos = p.coverImage ? [p.coverImage] : [OFFICIAL_MOVE_ASSETS.hero];
      const studentNames = [
        { nama: p.leaderName || 'Tim Siswa MOVE' },
        ...(p.supervisorName ? [{ nama: `Pembimbing: ${p.supervisorName}` }] : []),
      ];

      const detailLines = [
        p.problemStatement ? `* Permasalahan :\n-${p.problemStatement}` : '',
        p.proposedSolution ? `* Solusi & Langkah Kerja :\n-${p.proposedSolution}` : '',
        p.beneficiariesCount
          ? `* Manfaat :\n-Memberikan dampak langsung bagi ${p.beneficiariesCount} penerima manfaat di ${p.location || p.partnerName}.`
          : '',
      ]
        .filter(Boolean)
        .join('\n');

      return {
        id: `fs-${p.id}`,
        judul: p.title,
        tanggalLabel: formatStoryDate(p.endDate || p.startDate),
        lokasi: p.location || p.partnerName || 'Kab. Madiun',
        pelanggan: p.partnerName || 'Masyarakat',
        kendaraan: `${p.departmentCode} · ${p.className}`,
        layanan: p.category || p.projectNumber || 'Layanan Vokasi',
        deskripsi: detailLines || p.proposedSolution,
        latitude: null,
        longitude: null,
        fotoUtama: photos[0],
        foto: photos,
        siswa: studentNames,
        source: 'firestore',
        departmentCode: p.departmentCode,
      };
    });

    return [...OFFICIAL_MOVE_STORIES, ...mappedFirestore];
  }, [verifiedFirestoreProjects]);

  // Statistik Dampak Terverifikasi (initial 4-column Impact Tracker metrics)
  const impactStats = useMemo(() => {
    const officialCount = OFFICIAL_MOVE_STORIES.length;
    const totalBeneficiaries =
      officialCount +
      verifiedFirestoreProjects.reduce((sum, p) => sum + (p.beneficiariesCount || 0), 0);
    const totalServices =
      officialCount +
      verifiedFirestoreProjects.reduce((sum, p) => sum + (p.servicesCount || 0), 0);
    const totalProducts = verifiedFirestoreProjects.reduce(
      (sum, p) => sum + (p.productsCount || 0),
      0
    );
    const ratedProjects = verifiedFirestoreProjects.filter((p) => (p.satisfactionScore || 0) > 0);
    const avgSatisfaction =
      ratedProjects.length > 0
        ? ratedProjects.reduce((sum, p) => sum + p.satisfactionScore, 0) / ratedProjects.length
        : 0;

    return {
      verifiedCount: officialCount + verifiedFirestoreProjects.length,
      totalBeneficiaries,
      totalServices,
      totalProducts,
      activePrograms: Math.max(programs.length, 1),
      avgSatisfaction,
    };
  }, [verifiedFirestoreProjects, programs.length]);

  const totalPages = Math.max(1, Math.ceil(allStories.length / STORIES_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedStories = useMemo(() => {
    const start = (safePage - 1) * STORIES_PER_PAGE;
    return allStories.slice(start, start + STORIES_PER_PAGE);
  }, [allStories, safePage]);

  // Back-to-top scroll listener
  useEffect(() => {
    const onScroll = () => setShowBackToTop(window.scrollY > 450);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Modal Escape key + body scroll lock
  useEffect(() => {
    if (!selectedStory) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedStory(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selectedStory]);

  const openStoryModal = (story: OfficialMoveStory) => {
    setSelectedStory(story);
    setActivePhotoIndex(0);
  };

  const handlePageChange = (page: number) => {
    const bounded = Math.max(1, Math.min(totalPages, page));
    setCurrentPage(bounded);
    const section = document.getElementById('kegiatan');
    if (section) {
      section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const modalPhotos = selectedStory
    ? selectedStory.foto.length > 0
      ? selectedStory.foto
      : [selectedStory.fotoUtama]
    : [];
  const activeModalPhoto = modalPhotos[activePhotoIndex] || selectedStory?.fotoUtama || OFFICIAL_MOVE_ASSETS.hero;
  const parsedDescription = selectedStory ? parseDescriptionBlocks(selectedStory.deskripsi) : [];

  return (
    <div className="min-h-screen bg-white text-[#202124]">
      {/* Fixed Frosted Navigation matching smkn1geger.sch.id/move */}
      <header className="sticky top-0 z-40 bg-white/92 backdrop-blur-md">
        <div className="max-w-[1160px] mx-auto px-5 sm:px-6 h-[74px] flex items-center justify-between gap-8">
          {/* Zone 1: Official MOVE Brand Logo */}
          <a
            href="#beranda"
            className="flex items-center gap-2.5 shrink-0 focus:outline-none"
            aria-label="MOVE — Melayani Komunitas Via Edukasi"
          >
            <MoveImage
              src={OFFICIAL_MOVE_ASSETS.logo}
              alt="MOVE"
              className="h-9 sm:h-10 w-auto object-contain"
              fallbackLabel="MOVE"
            />
          </a>

          {/* Zone 2: Clean Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-8 text-[15px] font-medium text-[#4B5563]">
            <a href="#tentang" className="hover:text-[#D97706] transition-colors whitespace-nowrap shrink-0">
              Tentang
            </a>
            <a href="#tahapan" className="hover:text-[#D97706] transition-colors whitespace-nowrap shrink-0">
              Tahapan
            </a>
            <a href="#kegiatan" className="hover:text-[#D97706] transition-colors whitespace-nowrap shrink-0">
              Kegiatan
            </a>
            <a href="#terdekat" className="hover:text-[#D97706] transition-colors whitespace-nowrap shrink-0">
              MOVE Terdekat
            </a>
          </nav>

          {/* Zone 3: Single Primary Action + Mobile Menu Trigger */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={isAuthenticated ? onEnterApp : onSignIn}
              className="min-h-[42px] px-5 py-2.5 rounded-full bg-[#202124] hover:bg-[#D97706] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isAuthenticated ? 'Buka Workspace' : 'Masuk Aplikasi'}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden w-10 h-10 rounded-full border border-[#E8E8E8] bg-white flex items-center justify-center text-[#202124] hover:border-[#F59E0B] transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Signature 2px subtle amber gradient bottom border */}
        <div
          aria-hidden="true"
          className="h-[2px] w-full bg-gradient-to-r from-transparent via-[#F59E0B]/70 to-transparent"
        />

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-white border-b border-[#E8E8E8] shadow-lg">
            <nav className="max-w-[1160px] mx-auto px-5 py-4 flex flex-col gap-1 text-[15px] font-medium text-[#202124]">
              <a
                href="#tentang"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-xl hover:bg-[#FFF7E6] hover:text-[#D97706] transition-colors"
              >
                Tentang
              </a>
              <a
                href="#tahapan"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-xl hover:bg-[#FFF7E6] hover:text-[#D97706] transition-colors"
              >
                4 Tahapan MOVE
              </a>
              <a
                href="#kegiatan"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-xl hover:bg-[#FFF7E6] hover:text-[#D97706] transition-colors"
              >
                Kegiatan
              </a>
              <a
                href="#terdekat"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-xl hover:bg-[#FFF7E6] hover:text-[#D97706] transition-colors"
              >
                MOVE Terdekat
              </a>
            </nav>
          </div>
        )}
      </header>

      <main id="beranda">
        {/* HERO SECTION */}
        <section className="relative overflow-hidden bg-white">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 82% 20%, rgba(245, 158, 11, 0.11), transparent 48%), radial-gradient(circle at 12% 82%, rgba(251, 191, 36, 0.06), transparent 44%)',
            }}
          />
          <div className="relative max-w-[1160px] mx-auto px-5 sm:px-6 pt-12 pb-16 sm:pt-16 sm:pb-24 lg:pt-20 lg:pb-24">
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.05fr] gap-12 lg:gap-14 items-center">
              {/* Left Editorial Copy */}
              <div>
                <div className="inline-flex items-center gap-3 text-xs sm:text-[13px] font-bold uppercase tracking-[0.14em] text-[#D97706] mb-5">
                  <span className="w-7 h-[2.5px] rounded-full bg-[#F59E0B]" aria-hidden="true" />
                  <span>Melayani Komunitas Via Edukasi</span>
                </div>

                <h1 className="text-[2.9rem] sm:text-[3.75rem] lg:text-[4.35rem] font-extrabold tracking-[-0.04em] leading-[1.03] text-[#202124] mb-6">
                  <span className="block">Belajar.</span>
                  <span className="block text-[#F59E0B] relative w-fit">
                    Melayani.
                    <span
                      aria-hidden="true"
                      className="block h-[4px] w-full rounded-full bg-[#F59E0B]/25 -mt-1"
                    />
                  </span>
                  <span className="block">Berdampak.</span>
                </h1>

                <p className="text-base sm:text-[17px] text-[#5F6368] leading-[1.75] max-w-[500px] mb-8">
                  MOVE menghadirkan pengalaman belajar nyata melalui pelayanan masyarakat. Murid
                  menerapkan kompetensi, berbagi keterampilan, dan tumbuh bersama komunitas.
                </p>

                <div className="flex flex-wrap items-center gap-3.5">
                  <a
                    href="#kegiatan"
                    className="min-h-[48px] inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#202124] hover:bg-[#111214] text-white text-sm font-semibold shadow-sm transition-all hover:-translate-y-0.5 whitespace-nowrap"
                  >
                    <span>Jelajahi Kegiatan</span>
                    <ArrowDown className="w-4 h-4" />
                  </a>
                  <a
                    href="#tentang"
                    className="min-h-[48px] inline-flex items-center px-6 py-3 rounded-full bg-white border border-[#E2E4E8] hover:border-[#F59E0B] hover:text-[#D97706] text-[#202124] text-sm font-semibold transition-all whitespace-nowrap"
                  >
                    Tentang MOVE
                  </a>
                </div>
              </div>

              {/* Right Official Hero Photo */}
              <div className="relative animate-move-float">
                <div className="relative rounded-[30px] overflow-hidden border border-[#ECECEC] bg-[#FAFAFA] aspect-[4/3] shadow-[0_24px_60px_-20px_rgba(32,33,36,0.18)]">
                  <MoveImage
                    src={OFFICIAL_MOVE_ASSETS.hero}
                    alt="Murid • Kompetensi • Masyarakat"
                    className="w-full h-full object-cover"
                    fallbackLabel="MOVE SMKN 1 Geger"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/55 to-transparent pointer-events-none" />
                  <div className="absolute left-5 bottom-5 bg-white/94 backdrop-blur-md text-[#202124] text-xs sm:text-[13px] font-semibold px-4 py-2 rounded-full shadow-sm border border-white/80">
                    Murid • Kompetensi • Masyarakat
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* TENTANG MOVE */}
        <section id="tentang" className="py-16 sm:py-24 bg-white border-t border-[#F0F0F0]">
          <div className="max-w-[1160px] mx-auto px-5 sm:px-6">
            <div className="max-w-2xl mb-10">
              <div className="text-xs font-bold uppercase tracking-[0.16em] text-[#D97706] mb-3">
                Tentang MOVE
              </div>
              <h2 className="text-3xl sm:text-[2.35rem] font-extrabold tracking-[-0.03em] leading-[1.16] text-[#202124]">
                Kompetensi untuk turun langsung ke masyarakat.
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-7 items-stretch">
              {/* Main About Card */}
              <div className="bg-[#FAFAFA] border border-[#E8E8E8] rounded-[26px] p-7 sm:p-9 flex flex-col justify-between">
                <div className="space-y-4 text-[15px] sm:text-base text-[#4B5563] leading-[1.8]">
                  <p>
                    <strong className="text-[#202124]">MOVE (Melayani kOmunitas Via Edukasi)</strong> adalah
                    program pembelajaran berbasis pelayanan masyarakat. Melalui kegiatan service sepeda
                    motor, murid belajar menghadapi kebutuhan nyata sekaligus memberikan manfaat bagi
                    komunitas. Program ini mengintegrasikan kolaborasi multipihak, pembelajaran vokasional
                    yang kontekstual, orientasi pada capaian dan asesmen autentik, serta evaluasi dan
                    umpan balik berkelanjutan.
                  </p>
                  <p>
                    Dengan demikian, murid tidak hanya belajar memperbaiki kendaraan, tetapi juga
                    mengembangkan keterampilan teknis, komunikasi, kerja sama, tanggung jawab, pemecahan
                    masalah, dan sikap profesional melalui pengalaman langsung di lingkungan masyarakat.
                  </p>
                </div>

                {/* 3 Pillars */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-8">
                  {[
                    {
                      icon: GraduationCap,
                      title: 'Belajar',
                      desc: 'Menerapkan kompetensi dalam situasi nyata.',
                    },
                    {
                      icon: Wrench,
                      title: 'Melayani',
                      desc: 'Keahlian murid memberi manfaat.',
                    },
                    {
                      icon: Handshake,
                      title: 'Berdampak',
                      desc: 'Pengalaman tumbuh menjadi kontribusi.',
                    },
                  ].map(({ icon: Icon, title, desc }) => (
                    <div
                      key={title}
                      className="bg-white border border-[#EAEAEA] rounded-2xl p-4 sm:p-5 flex flex-col gap-2"
                    >
                      <div className="w-10 h-10 rounded-xl bg-[#FFF7E6] text-[#D97706] flex items-center justify-center mb-1">
                        <Icon className="w-5 h-5" />
                      </div>
                      <strong className="text-[15px] font-bold text-[#202124]">{title}</strong>
                      <small className="text-xs sm:text-[13px] text-[#6B7280] leading-relaxed">
                        {desc}
                      </small>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right Square Photo Card */}
              <div className="bg-[#FAFAFA] border border-[#E8E8E8] rounded-[26px] p-3.5 flex">
                <div className="w-full rounded-[20px] overflow-hidden bg-[#F1F1F1] min-h-[300px]">
                  <MoveImage
                    src={OFFICIAL_MOVE_ASSETS.tentang}
                    alt="Foto Tentang MOVE"
                    className="w-full h-full object-cover"
                    fallbackLabel="Foto Tentang MOVE"
                  />
                </div>
              </div>
            </div>

            {/* Centered Quote Block */}
            <div className="mt-8 bg-white border border-[#E8E8E8] rounded-[26px] px-7 py-10 sm:px-12 sm:py-12 text-center">
              <div
                aria-hidden="true"
                className="text-5xl sm:text-6xl font-serif leading-none text-[#F59E0B] mb-2 select-none"
              >
                &ldquo;
              </div>
              <p className="text-lg sm:text-2xl font-bold tracking-[-0.02em] text-[#202124] max-w-3xl mx-auto leading-snug">
                Setiap service bukan hanya tentang memperbaiki kendaraan, tetapi tentang belajar
                memberi solusi.
              </p>
            </div>
          </div>
        </section>

        {/* 4 TAHAPAN SIKLUS MOVE (#tahapan) */}
        <section id="tahapan" className="py-16 sm:py-24 bg-white border-t border-[#F0F0F0]">
          <div className="max-w-[1160px] mx-auto px-5 sm:px-6">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
              <div className="max-w-2xl">
                <div className="text-xs font-bold uppercase tracking-[0.16em] text-[#D97706] mb-3">
                  Siklus Pembelajaran MOVE
                </div>
                <h2 className="text-3xl sm:text-[2.35rem] font-extrabold tracking-[-0.03em] leading-[1.15] text-[#202124] mb-3 [text-wrap:balance]">
                  4 Tahapan MOVE dari observasi hingga berdampak.
                </h2>
                <p className="text-sm sm:text-base text-[#5F6368] leading-relaxed">
                  Setiap proyek pelayanan masyarakat di SMKN 1 Geger dijalankan secara terstruktur
                  melalui empat tahapan yang terukur dan diverifikasi guru pembimbing.
                </p>
              </div>
              <p className="text-xs text-[#6B7280] shrink-0">
                Pilih tahap untuk melihat fokus kegiatan dan luaran siswa
              </p>
            </div>

            {/* 4 Stage Selector Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {MOVE_STAGES.map((stage, idx) => {
                const Icon = stage.icon;
                const isActive = idx === selectedStageIndex;
                return (
                  <button
                    key={stage.order}
                    type="button"
                    onClick={() => setSelectedStageIndex(idx)}
                    aria-pressed={isActive}
                    className={`text-left rounded-[24px] p-6 border transition-all duration-200 flex flex-col justify-between cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706] ${
                      isActive
                        ? 'bg-[#202124] border-[#202124] text-white shadow-[0_18px_38px_-20px_rgba(32,33,36,0.45)]'
                        : 'bg-[#FAFAFA] border-[#E8E8E8] text-[#202124] hover:border-[#F59E0B] hover:bg-white'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-3 mb-5">
                        <span
                          className={`text-2xl font-extrabold font-mono-num tracking-tight ${
                            isActive ? 'text-[#F59E0B]' : 'text-[#D97706]'
                          }`}
                        >
                          {stage.order}
                        </span>
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                            isActive
                              ? 'bg-white/10 text-[#F59E0B]'
                              : 'bg-[#FFF7E6] text-[#D97706]'
                          }`}
                        >
                          <Icon className="w-5 h-5" />
                        </div>
                      </div>

                      <h3
                        className={`text-lg font-extrabold tracking-tight mb-1 ${
                          isActive ? 'text-white' : 'text-[#202124]'
                        }`}
                      >
                        {stage.title}
                      </h3>
                      <p
                        className={`text-xs font-semibold mb-3 ${
                          isActive ? 'text-[#FCD34D]' : 'text-[#D97706]'
                        }`}
                      >
                        {stage.indonesianTitle}
                      </p>
                      <p
                        className={`text-[13px] leading-relaxed ${
                          isActive ? 'text-white/80' : 'text-[#5F6368]'
                        }`}
                      >
                        {stage.shortDesc}
                      </p>
                    </div>

                    <div
                      className={`mt-5 pt-3.5 border-t text-xs font-semibold flex items-center justify-between ${
                        isActive
                          ? 'border-white/15 text-[#FCD34D]'
                          : 'border-[#EAEAEA] text-[#6B7280]'
                      }`}
                    >
                      <span>{isActive ? 'Sedang ditampilkan' : 'Lihat rincian'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Stage Detail Strip */}
            {(() => {
              const activeStage = MOVE_STAGES[selectedStageIndex];
              return (
                <div className="mt-6 bg-[#FAFAFA] border border-[#E8E8E8] rounded-[24px] p-6 sm:p-8">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 mb-6 border-b border-[#EAEAEA]">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <span className="text-sm font-extrabold font-mono-num text-[#D97706]">
                        Tahap {activeStage.order}
                      </span>
                      <h3 className="text-xl font-extrabold tracking-tight text-[#202124]">
                        {activeStage.title}
                      </h3>
                      <span className="text-sm text-[#6B7280]" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-sm font-medium text-[#5F6368]">
                        {activeStage.indonesianTitle}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={isAuthenticated ? onEnterApp : onSignIn}
                      className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#D97706] hover:text-[#B45309] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>{isAuthenticated ? 'Kelola Tahapan di Workspace' : 'Masuk untuk Jalankan Proyek'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#6B7280] mb-2">
                        Fokus Kegiatan
                      </p>
                      <p className="text-sm text-[#202124] leading-relaxed">{activeStage.focus}</p>
                    </div>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#6B7280] mb-2">
                        Bukti &amp; Luaran Siswa
                      </p>
                      <p className="text-sm text-[#202124] leading-relaxed">
                        {activeStage.deliverable}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#6B7280] mb-2">
                        Peran Guru &amp; Verifikasi
                      </p>
                      <p className="text-sm text-[#202124] leading-relaxed">
                        {activeStage.verification}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        </section>

        {/* STATISTIK DAMPAK TERVERIFIKASI (Original 4-Column Verified Impact Tracker Strip) */}
        <section className="bg-[#FAFAFA] border-y border-[#E8E8E8] py-12 sm:py-16">
          <div className="max-w-[1160px] mx-auto px-5 sm:px-6">
            <div className="bg-white border border-[#E8E4F3] rounded-2xl p-6 sm:p-8 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-5 mb-6 border-b border-[#EFEBF8]">
                <div>
                  <h2 className="text-base font-bold text-[#171326]">Statistik Dampak Terverifikasi</h2>
                  <p className="text-xs text-[#57506B]">
                    Hanya menghitung proyek dan kegiatan yang telah melalui verifikasi guru pembimbing dan sekolah.
                  </p>
                </div>
                <span className="text-xs font-mono-num font-semibold text-[#5B21B6]">
                  {loading ? 'Memuat data...' : `${impactStats.verifiedCount} proyek terverifikasi`}
                </span>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
                <div>
                  <p className="text-xs text-[#57506B] mb-1">Penerima Manfaat</p>
                  <p className="text-2xl sm:text-3xl font-extrabold text-[#171326] font-mono-num">
                    {impactStats.totalBeneficiaries.toLocaleString('id-ID')}
                  </p>
                  <p className="text-xs text-[#6B6380] mt-1">Warga &amp; pelaku UMKM Madiun</p>
                </div>
                <div>
                  <p className="text-xs text-[#57506B] mb-1">Layanan &amp; Produk</p>
                  <p className="text-2xl sm:text-3xl font-extrabold text-[#171326] font-mono-num">
                    {impactStats.totalServices + impactStats.totalProducts}
                  </p>
                  <p className="text-xs text-[#6B6380] mt-1">
                    {impactStats.totalServices} layanan · {impactStats.totalProducts} produk teruji
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#57506B] mb-1">Program MOVE Aktif</p>
                  <p className="text-2xl sm:text-3xl font-extrabold text-[#171326] font-mono-num">
                    {impactStats.activePrograms}
                  </p>
                  <p className="text-xs text-[#6B6380] mt-1">Lintas kompetensi keahlian</p>
                </div>
                <div>
                  <p className="text-xs text-[#57506B] mb-1">Kepuasan Masyarakat</p>
                  <p className="text-2xl sm:text-3xl font-extrabold text-[#5B21B6] font-mono-num">
                    {impactStats.avgSatisfaction > 0 ? `${impactStats.avgSatisfaction.toFixed(1)} / 5.0` : '—'}
                  </p>
                  <p className="text-xs text-[#6B6380] mt-1">Indeks evaluasi mitra desa</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* CERITA MOVE (#kegiatan) */}
        <section id="kegiatan" className="py-16 sm:py-24 bg-white">
          <div className="max-w-[1160px] mx-auto px-5 sm:px-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div className="max-w-2xl">
                <div className="text-xs font-bold uppercase tracking-[0.16em] text-[#D97706] mb-3">
                  Cerita MOVE
                </div>
                <h2 className="text-3xl sm:text-[2.35rem] font-extrabold tracking-[-0.03em] leading-[1.15] text-[#202124] mb-3">
                  Jejak service kami.
                </h2>
                <p className="text-sm sm:text-base text-[#6B7280] leading-relaxed">
                  Setiap kegiatan menyimpan cerita, pengalaman, dan kontribusi siswa di tengah
                  masyarakat.
                </p>
              </div>
              <p className="text-xs font-mono-num text-[#6B7280]">
                Menampilkan {paginatedStories.length} dari {allStories.length} kegiatan
              </p>
            </div>

            {/* Activity Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {paginatedStories.map((story) => (
                <article
                  key={story.id}
                  className="group bg-white border border-[#E8E8E8] hover:border-[#F59E0B]/70 rounded-[24px] overflow-hidden flex flex-col transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_-20px_rgba(32,33,36,0.18)]"
                >
                  <button
                    type="button"
                    onClick={() => openStoryModal(story)}
                    className="text-left flex-1 flex flex-col cursor-pointer focus:outline-none"
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden bg-[#F5F5F5] relative">
                      <MoveImage
                        src={story.fotoUtama}
                        alt={story.judul}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                      />
                      <span className="absolute top-3.5 left-3.5 bg-white/92 backdrop-blur-sm text-[#202124] text-xs font-semibold px-3 py-1 rounded-full border border-black/5">
                        {story.kendaraan}
                      </span>
                    </div>

                    <div className="p-6 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center gap-2 text-xs text-[#6B7280] mb-2.5">
                          <Calendar className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                          <span>{story.tanggalLabel}</span>
                        </div>
                        <h3 className="text-[16px] font-bold text-[#202124] leading-snug line-clamp-2 mb-3 group-hover:text-[#D97706] transition-colors">
                          {story.judul}
                        </h3>
                        <p className="flex items-start gap-1.5 text-xs sm:text-[13px] text-[#6B7280] line-clamp-2">
                          <MapPin className="w-3.5 h-3.5 text-[#9CA3AF] mt-0.5 shrink-0" />
                          <span>{story.lokasi}</span>
                        </p>
                      </div>

                      <div className="mt-5 pt-4 border-t border-[#F1F1F1] flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[#4B5563] truncate max-w-[60%]">
                          {story.siswa[0]?.nama || story.pelanggan}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-[#D97706] whitespace-nowrap">
                          <span>Lihat cerita</span>
                          <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                        </span>
                      </div>
                    </div>
                  </button>
                </article>
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <nav
                aria-label="Navigasi halaman cerita MOVE"
                className="mt-10 flex items-center justify-center gap-2"
              >
                <button
                  type="button"
                  onClick={() => handlePageChange(safePage - 1)}
                  disabled={safePage <= 1}
                  aria-label="Halaman sebelumnya"
                  className="w-10 h-10 rounded-full border border-[#E5E7EB] bg-white flex items-center justify-center text-[#202124] hover:border-[#F59E0B] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((page) => (
                  <button
                    key={page}
                    type="button"
                    onClick={() => handlePageChange(page)}
                    aria-current={page === safePage ? 'page' : undefined}
                    className={`w-10 h-10 rounded-full text-sm font-bold font-mono-num transition-colors cursor-pointer ${
                      page === safePage
                        ? 'bg-[#202124] text-white'
                        : 'bg-white border border-[#E5E7EB] text-[#4B5563] hover:border-[#F59E0B] hover:text-[#D97706]'
                    }`}
                  >
                    {page}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => handlePageChange(safePage + 1)}
                  disabled={safePage >= totalPages}
                  aria-label="Halaman berikutnya"
                  className="w-10 h-10 rounded-full border border-[#E5E7EB] bg-white flex items-center justify-center text-[#202124] hover:border-[#F59E0B] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </nav>
            )}
          </div>
        </section>

        {/* OPTIONAL LIVE CMS / TESTIMONIAL STRIP (Only renders when Firestore has published CMS or testimonials) */}
        {(cmsContents.length > 0 || testimonials.length > 0) && (
          <section className="py-14 bg-white border-t border-[#F0F0F0]">
            <div className="max-w-[1160px] mx-auto px-5 sm:px-6 space-y-12">
              {cmsContents.length > 0 && (
                <div>
                  <div className="mb-7">
                    <div className="text-xs font-bold uppercase tracking-[0.16em] text-[#D97706] mb-2">
                      Publikasi Sekolah
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.03em] text-[#202124]">
                      Berita &amp; Prestasi Terbaru.
                    </h2>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {cmsContents.slice(0, 3).map((item) => (
                      <article
                        key={item.id}
                        className="bg-[#FAFAFA] border border-[#E8E8E8] rounded-[22px] overflow-hidden flex flex-col"
                      >
                        <div className="aspect-[16/9] bg-[#F1F1F1]">
                          <MoveImage
                            src={item.imageUrl}
                            alt={item.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="p-5 flex-1 flex flex-col justify-between">
                          <div>
                            <p className="text-xs font-semibold text-[#D97706] mb-1.5">
                              {item.category} · {item.eventDate}
                            </p>
                            <h3 className="text-base font-bold text-[#202124] mb-2 leading-snug">
                              {item.title}
                            </h3>
                            <p className="text-sm text-[#6B7280] line-clamp-3">{item.excerpt}</p>
                          </div>
                          <p className="text-xs text-[#9CA3AF] mt-4 pt-3 border-t border-[#EAEAEA]">
                            Oleh {item.authorName}
                          </p>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              )}

              {testimonials.length > 0 && (
                <div>
                  <div className="mb-6">
                    <div className="text-xs font-bold uppercase tracking-[0.16em] text-[#D97706] mb-2">
                      Suara Masyarakat
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.03em] text-[#202124]">
                      Testimoni Mitra &amp; Warga.
                    </h2>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {testimonials.slice(0, 4).map((t) => (
                      <blockquote
                        key={t.id}
                        className="bg-[#FAFAFA] border border-[#E8E8E8] rounded-[22px] p-6 flex flex-col justify-between"
                      >
                        <p className="text-sm sm:text-base text-[#202124] leading-relaxed mb-4">
                          &ldquo;{t.testimonial}&rdquo;
                        </p>
                        <footer className="flex items-center justify-between text-xs text-[#6B7280] pt-3 border-t border-[#EAEAEA]">
                          <span>
                            <strong className="text-[#202124]">{t.partnerName}</strong> · {t.location}
                          </span>
                          <span className="font-mono-num font-bold text-[#D97706]">
                            {t.rating.toFixed(1)} / 5.0
                          </span>
                        </footer>
                      </blockquote>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* MOVE TERDEKAT (#terdekat) */}
        <section id="terdekat" className="py-16 sm:py-24 bg-[#FAFAFA] border-t border-[#E8E8E8]">
          <div className="max-w-[1160px] mx-auto px-5 sm:px-6">
            <div className="max-w-2xl mb-10">
              <div className="text-xs font-bold uppercase tracking-[0.16em] text-[#D97706] mb-3">
                MOVE Terdekat
              </div>
              <h2 className="text-3xl sm:text-[2.35rem] font-extrabold tracking-[-0.03em] leading-[1.15] text-[#202124] mb-3">
                Temukan MOVE di sekitarmu.
              </h2>
              <p className="text-sm sm:text-base text-[#6B7280]">
                Sekolah-sekolah lain yang menghadirkan program MOVE.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {OFFICIAL_MOVE_SCHOOLS.map((school) => {
                const safeWebsite = toSafeHttpUrl(school.website);
                return (
                  <article
                    key={school.id}
                    className="bg-white border border-[#E8E8E8] hover:border-[#F59E0B]/70 rounded-[24px] p-6 flex flex-col justify-between transition-all hover:-translate-y-0.5 hover:shadow-sm"
                  >
                    <div>
                      <div className="w-16 h-16 rounded-2xl border border-[#EFEFEF] bg-[#FAFAFA] p-2 flex items-center justify-center overflow-hidden mb-5">
                        <MoveImage
                          src={school.logo}
                          alt={school.name}
                          className="w-full h-full object-contain"
                          fallbackLabel={school.name}
                        />
                      </div>
                      <h3 className="text-lg font-bold text-[#202124] mb-2">{school.name}</h3>
                      <p className="flex items-center gap-2 text-sm text-[#6B7280] mb-1.5">
                        <MapPin className="w-4 h-4 text-[#D97706] shrink-0" />
                        <span>{school.location}</span>
                      </p>
                      <p className="flex items-center gap-2 text-sm text-[#6B7280]">
                        <Wrench className="w-4 h-4 text-[#6B7280] shrink-0" />
                        <span>{school.program}</span>
                      </p>
                    </div>

                    {safeWebsite && (
                      <a
                        href={safeWebsite}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-6 pt-4 border-t border-[#F1F1F1] inline-flex items-center gap-1.5 text-sm font-bold text-[#202124] hover:text-[#D97706] transition-colors"
                      >
                        <span>Kunjungi Website</span>
                        <ArrowRight className="w-4 h-4" />
                      </a>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER matching smkn1geger.sch.id/move */}
      <footer className="bg-white border-t border-[#E8E8E8]">
        <div className="max-w-[1160px] mx-auto px-5 sm:px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <MoveImage
              src={OFFICIAL_MOVE_ASSETS.logo}
              alt="MOVE"
              className="h-9 w-auto object-contain mb-2"
              fallbackLabel="MOVE"
            />
            <p className="text-sm text-[#6B7280]">Melayani kOmunitas Via Edukasi</p>
          </div>

          <div className="flex flex-col sm:items-end gap-2 text-sm text-[#6B7280]">
            <span>© 2026 • Team IT x TSM SMKN 1 Geger</span>
            <button
              type="button"
              onClick={isAuthenticated ? onEnterApp : onSignIn}
              className="text-xs font-semibold text-[#D97706] hover:text-[#B45309] transition-colors cursor-pointer"
            >
              {isAuthenticated ? 'Masuk ke Aplikasi Manajemen MOVE →' : 'Login Aplikasi Manajemen (move.smkn1geger.sch.id) →'}
            </button>
          </div>
        </div>
      </footer>

      {/* BACK TO TOP BUTTON */}
      <button
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        aria-label="Kembali ke atas"
        className={`fixed right-5 bottom-5 z-30 w-11 h-11 rounded-full bg-[#202124] hover:bg-[#D97706] text-white shadow-lg flex items-center justify-center transition-all cursor-pointer ${
          showBackToTop ? 'opacity-100 translate-y-0 pointer-events-auto' : 'opacity-0 translate-y-3 pointer-events-none'
        }`}
      >
        <ArrowUp className="w-5 h-5" />
      </button>

      {/* STORY DETAIL MODAL */}
      {selectedStory && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="move-story-modal-title"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedStory(null);
          }}
        >
          <div className="relative bg-white rounded-[28px] w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-2xl border border-[#E8E8E8]">
            <button
              type="button"
              onClick={() => setSelectedStory(null)}
              aria-label="Tutup detail cerita"
              className="sticky top-4 float-right mr-4 mt-4 z-10 w-10 h-10 rounded-full bg-white/95 border border-[#E5E7EB] hover:border-[#202124] text-[#202124] flex items-center justify-center shadow-sm cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="p-6 sm:p-8 pt-6">
              {/* Main Gallery Photo */}
              <div className="rounded-[20px] overflow-hidden bg-[#F5F5F5] aspect-[16/10] w-full mb-3">
                <MoveImage
                  key={activeModalPhoto}
                  src={activeModalPhoto}
                  alt={selectedStory.judul}
                  className="w-full h-full object-cover"
                />
              </div>

              {/* Thumbnail Strip */}
              {modalPhotos.length > 1 && (
                <div className="flex items-center gap-2.5 overflow-x-auto pb-2 mb-6">
                  {modalPhotos.map((photo, idx) => (
                    <button
                      key={`${photo}-${idx}`}
                      type="button"
                      onClick={() => setActivePhotoIndex(idx)}
                      className={`w-20 h-14 rounded-xl overflow-hidden border-2 shrink-0 transition-all cursor-pointer ${
                        idx === activePhotoIndex
                          ? 'border-[#F59E0B] ring-2 ring-[#F59E0B]/30'
                          : 'border-transparent opacity-70 hover:opacity-100'
                      }`}
                    >
                      <MoveImage
                        src={photo}
                        alt={`Dokumentasi ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}

              {/* Header */}
              <div className="text-xs font-bold uppercase tracking-[0.16em] text-[#D97706] mb-2">
                Kegiatan MOVE
              </div>
              <h3
                id="move-story-modal-title"
                className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#202124] leading-snug mb-3"
              >
                {selectedStory.judul}
              </h3>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-[#6B7280] mb-6">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#D97706]" />
                  <span>{selectedStory.lokasi}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-[#D97706]" />
                  <span>{selectedStory.tanggalLabel}</span>
                </span>
              </div>

              {/* Info Grid: Pelanggan / Kendaraan / Layanan */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mb-6">
                <div className="bg-[#FAFAFA] border border-[#ECECEC] rounded-2xl p-4">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280] mb-1">
                    Pelanggan
                  </div>
                  <div className="text-sm font-bold text-[#202124]">{selectedStory.pelanggan}</div>
                </div>
                <div className="bg-[#FAFAFA] border border-[#ECECEC] rounded-2xl p-4">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280] mb-1">
                    Kendaraan
                  </div>
                  <div className="text-sm font-bold text-[#202124]">{selectedStory.kendaraan}</div>
                </div>
                <div className="bg-[#FAFAFA] border border-[#ECECEC] rounded-2xl p-4">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280] mb-1">
                    Layanan
                  </div>
                  <div className="text-sm font-bold text-[#202124]">{selectedStory.layanan}</div>
                </div>
              </div>

              {/* Siswa yang menangani */}
              {selectedStory.siswa.length > 0 && (
                <div className="mb-6">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#6B7280] mb-2.5">
                    Siswa yang menangani
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    {selectedStory.siswa.map((student, idx) => {
                      const safeIg = toSafeHttpUrl(student.instagram);
                      return safeIg ? (
                        <a
                          key={`${student.nama}-${idx}`}
                          href={safeIg}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FFF7E6] border border-[#FDE68A] text-[#92400E] hover:bg-[#FEF3C7] text-xs font-bold transition-colors"
                        >
                          <User className="w-3.5 h-3.5" />
                          <span>{student.nama}</span>
                          <ExternalLink className="w-3 h-3 opacity-75" />
                        </a>
                      ) : (
                        <span
                          key={`${student.nama}-${idx}`}
                          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FAFAFA] border border-[#E8E8E8] text-[#202124] text-xs font-bold"
                        >
                          <User className="w-3.5 h-3.5 text-[#D97706]" />
                          <span>{student.nama}</span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Formatted Description */}
              {parsedDescription.length > 0 && (
                <div className="bg-[#FAFAFA] border border-[#ECECEC] rounded-2xl p-5 sm:p-6 space-y-2.5 mb-7">
                  {parsedDescription.map((block, idx) => {
                    if (block.type === 'heading') {
                      return (
                        <h4
                          key={idx}
                          className={`text-xs font-extrabold uppercase tracking-wider text-[#D97706] ${
                            idx > 0 ? 'pt-3' : ''
                          }`}
                        >
                          {block.content}
                        </h4>
                      );
                    }
                    if (block.type === 'bullet') {
                      return (
                        <p key={idx} className="text-sm text-[#374151] leading-relaxed pl-4 relative">
                          <span
                            aria-hidden="true"
                            className="absolute left-0 top-2 w-1.5 h-1.5 rounded-full bg-[#F59E0B]"
                          />
                          {block.content}
                        </p>
                      );
                    }
                    return (
                      <p key={idx} className="text-sm text-[#374151] leading-relaxed">
                        {block.content}
                      </p>
                    );
                  })}
                </div>
              )}

              {/* Modal Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#EFEFEF]">
                {selectedStory.latitude !== null && selectedStory.longitude !== null ? (
                  <a
                    href={`https://www.google.com/maps?q=${selectedStory.latitude},${selectedStory.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#202124] hover:bg-[#D97706] text-white text-sm font-semibold transition-colors"
                  >
                    <MapPin className="w-4 h-4" />
                    <span>Buka Lokasi</span>
                  </a>
                ) : (
                  <div />
                )}

                <button
                  type="button"
                  onClick={() => setSelectedStory(null)}
                  className="min-h-[44px] px-5 py-2.5 rounded-full border border-[#E2E4E8] hover:border-[#202124] text-[#202124] text-sm font-semibold transition-colors cursor-pointer"
                >
                  Tutup Detail
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
