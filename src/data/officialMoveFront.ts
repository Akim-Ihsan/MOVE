export interface OfficialMoveStudent {
  nama: string;
  instagram?: string;
}

export interface OfficialMoveStory {
  id: string;
  judul: string;
  tanggalLabel: string;
  lokasi: string;
  pelanggan: string;
  kendaraan: string;
  layanan: string;
  deskripsi: string;
  latitude: number | null;
  longitude: number | null;
  fotoUtama: string;
  foto: string[];
  siswa: OfficialMoveStudent[];
  source?: 'official' | 'firestore';
  departmentCode?: string;
}

export interface OfficialMoveSchool {
  id: string;
  name: string;
  location: string;
  program: string;
  logo: string;
  website: string;
}

export const OFFICIAL_MOVE_ASSETS = {
  logo: '/src/assets/move-official/pengaturan/logo_7ce27f1c6b90d062de9d.png',
  hero: '/src/assets/move-official/pengaturan/hero_69a911217cfe12d0c947.png',
  tentang: '/src/assets/move-official/pengaturan/tentang_5c142611aafc5582ae76.jpg',
} as const;

export const OFFICIAL_MOVE_STORIES: OfficialMoveStory[] = [
  {
    "id": "21",
    "judul": "Service sepeda motor dengan 4 item utama yang di cek (CVT, Oli Mesin, Filter Udara dan Pengereman)",
    "tanggalLabel": "21 September 2026",
    "lokasi": "Desa Uteran RT 22 RW 08 Kec. Geger Kab. Madiun",
    "pelanggan": "Yunian",
    "kendaraan": "Honda Beat",
    "layanan": "Service",
    "deskripsi": "Alat :\r\n-APD (Baju Wearpack, Celemek, Sarung Tangan, Cover Jok, Sarung Handel Setir dan Sepatu Safety)\r\n-1 Set Tools, 1 Set SST, 1 Impact Wrench Cordless\r\n* Bahan :\r\n-Oli Mesin\r\n-Oli Transmisi\r\n-Part Cleaner\r\n-Injector Cleaner\r\n-CVT Grease\r\n-Amplas\r\n* Langkah Kerja :\r\n-Menyiapkan alat dan bahan, serta menggunakan APD\r\n-Melepas, memeriksa, membersihkan dan memasang kembali komponen-komponen CVT sesuai dengan SOP\r\n-Melepas, memeriksa, membersihkan dan memasang kembali filter udara sesuai dengan SOP\r\n-Memeriksa dan mengganti oli mesin sesuai dengan SOP (untuk oli mesin yang dicek adalah kualitas dan kuantitasnya)\r\n-Mengecek sistem pengereman (mengecek keausan kanvas rem depan belakang, menyetel main bebas rem, mengecek kapasitas minyak rem dan memeriksa lampu rem)\r\n-Mencuci sepeda motor sebelum dikembalikan kepada pemilik kendaraan\r\n-Menyampaikan kondisi kendaraan kepada pemilik sepeda motor\r\n* Manfaat :\r\n-Pemilik kendaraan/sepeda motor mengetahui kondisi kendaraannya\r\n* Tantangan dan Solusi :\r\n-Tantangan yang dihadapi lebih kepada mental, melakukan service dihadapan konsumen secara langsung, dilakukan diruang terbuka dan dilihat masyarakat/warga yang berlalu-lalang menimbulkan perasaan yang was-was dan takut melakukan kesalahan.\r\n-Solusi : tetap fokus dan berusaha lebih berhati-hati dalam menservice kendaraan.",
    "latitude": -7.7068381,
    "longitude": 111.5369254,
    "fotoUtama": "/src/assets/move-official/dokumentasi/move_2d26d69da6723dd543668944.webp",
    "foto": [
      "/src/assets/move-official/dokumentasi/move_2d26d69da6723dd543668944.webp",
      "/src/assets/move-official/dokumentasi/move_90f7647e24afd73815662397.webp"
    ],
    "siswa": [
      {
        "nama": "AHMAD FAHIM FAUZI",
        "instagram": "https://www.instagram.com/___p44him/"
      }
    ]
  },
  {
    "id": "20",
    "judul": "Service sepeda motor dengan 4 item utama yang di cek (CVT, Oli Mesin, Filter Udara dan Pengereman)",
    "tanggalLabel": "21 September 2026",
    "lokasi": "Desa Purworejo RT 25 RW 03 Kec. Geger Kab. Madiun",
    "pelanggan": "Rofiq",
    "kendaraan": "Honda Vario",
    "layanan": "Service",
    "deskripsi": "Alat :\r\n-APD (Baju Wearpack, Celemek, Sarung Tangan, Cover Jok, Sarung Handel Setir dan Sepatu Safety)\r\n-1 Set Tools, 1 Set SST, 1 Impact Wrench Cordless\r\n* Bahan :\r\n-Oli Mesin\r\n-Oli Transmisi\r\n-Part Cleaner\r\n-Injector Cleaner\r\n-CVT Grease\r\n-Amplas\r\n* Langkah Kerja :\r\n-Menyiapkan alat dan bahan, serta menggunakan APD\r\n-Melepas, memeriksa, membersihkan dan memasang kembali komponen-komponen CVT sesuai dengan SOP\r\n-Melepas, memeriksa, membersihkan dan memasang kembali filter udara sesuai dengan SOP\r\n-Memeriksa dan mengganti oli mesin sesuai dengan SOP (untuk oli mesin yang dicek adalah kualitas dan kuantitasnya)\r\n-Mengecek sistem pengereman (mengecek keausan kanvas rem depan belakang, menyetel main bebas rem, mengecek kapasitas minyak rem dan memeriksa lampu rem)\r\n-Mencuci sepeda motor sebelum dikembalikan kepada pemilik kendaraan\r\n-Menyampaikan kondisi kendaraan kepada pemilik sepeda motor\r\n* Manfaat :\r\n-Pemilik kendaraan/sepeda motor mengetahui kondisi kendaraannya\r\n* Tantangan dan Solusi :\r\n-Tantangan yang dihadapi lebih kepada mental, melakukan service dihadapan konsumen secara langsung, dilakukan diruang terbuka dan dilihat masyarakat/warga yang berlalu-lalang menimbulkan perasaan yang was-was dan takut melakukan kesalahan.\r\n-Solusi : tetap fokus dan berusaha lebih berhati-hati dalam menservice kendaraan.",
    "latitude": -7.7238205,
    "longitude": 111.537085,
    "fotoUtama": "/src/assets/move-official/dokumentasi/move_1fabdc153add9668cf5ac086.webp",
    "foto": [
      "/src/assets/move-official/dokumentasi/move_1fabdc153add9668cf5ac086.webp",
      "/src/assets/move-official/dokumentasi/move_f346626cff55950e763ce219.webp"
    ],
    "siswa": [
      {
        "nama": "FIKRI ACHMAD A",
        "instagram": "https://www.instagram.com/57fikriab/"
      }
    ]
  },
  {
    "id": "19",
    "judul": "Service sepeda motor dengan 4 item utama yang di cek (CVT, Oli Mesin, Filter Udara dan Pengereman)",
    "tanggalLabel": "21 September 2026",
    "lokasi": "Desa Ketawang RT 15 RW 05 Kec. Dolopo Kab. Madiun",
    "pelanggan": "puji lestari",
    "kendaraan": "Honda Beat",
    "layanan": "Service",
    "deskripsi": "Alat :\r\n-APD (Baju Wearpack, Celemek, Sarung Tangan, Cover Jok, Sarung Handel Setir dan Sepatu Safety)\r\n-1 Set Tools, 1 Set SST, 1 Impact Wrench Cordless\r\n* Bahan :\r\n-Oli Mesin\r\n-Oli Transmisi\r\n-Part Cleaner\r\n-Injector Cleaner\r\n-CVT Grease\r\n-Amplas\r\n* Langkah Kerja :\r\n-Menyiapkan alat dan bahan, serta menggunakan APD\r\n-Melepas, memeriksa, membersihkan dan memasang kembali komponen-komponen CVT sesuai dengan SOP\r\n-Melepas, memeriksa, membersihkan dan memasang kembali filter udara sesuai dengan SOP\r\n-Memeriksa dan mengganti oli mesin sesuai dengan SOP (untuk oli mesin yang dicek adalah kualitas dan kuantitasnya)\r\n-Mengecek sistem pengereman (mengecek keausan kanvas rem depan belakang, menyetel main bebas rem, mengecek kapasitas minyak rem dan memeriksa lampu rem)\r\n-Mencuci sepeda motor sebelum dikembalikan kepada pemilik kendaraan\r\n-Menyampaikan kondisi kendaraan kepada pemilik sepeda motor\r\n* Manfaat :\r\n-Pemilik kendaraan/sepeda motor mengetahui kondisi kendaraannya\r\n* Tantangan dan Solusi :\r\n-Tantangan yang dihadapi lebih kepada mental, melakukan service dihadapan konsumen secara langsung, dilakukan diruang terbuka dan dilihat masyarakat/warga yang berlalu-lalang menimbulkan perasaan yang was-was dan takut melakukan kesalahan.\r\n-Solusi : tetap fokus dan berusaha lebih berhati-hati dalam menservice kendaraan.",
    "latitude": -7.7539066,
    "longitude": 111.5169463,
    "fotoUtama": "/src/assets/move-official/dokumentasi/move_6522e8f9043e60b217a361a8.webp",
    "foto": [
      "/src/assets/move-official/dokumentasi/move_6522e8f9043e60b217a361a8.webp",
      "/src/assets/move-official/dokumentasi/move_324f4eca18362854e9feb20e.webp"
    ],
    "siswa": [
      {
        "nama": "ZAKIA SAPUTRA",
        "instagram": "https://www.instagram.com/j4k1.0/"
      }
    ]
  },
  {
    "id": "14",
    "judul": "Service sepeda motor dengan 4 item utama yang di cek (CVT, Oli Mesin, Filter Udara dan Pengereman)",
    "tanggalLabel": "21 September 2026",
    "lokasi": "Desa Bangunsari RT 28 RW 06 Kec. Dolopo Kab. Madiun",
    "pelanggan": "Yuliati",
    "kendaraan": "Honda Vario 160",
    "layanan": "Service",
    "deskripsi": "Alat :\r\n-APD (Baju Wearpack, Celemek, Sarung Tangan, Cover Jok, Sarung Handel Setir dan Sepatu Safety)\r\n-1 Set Tools, 1 Set SST, 1 Impact Wrench Cordless\r\n* Bahan :\r\n-Oli Mesin\r\n-Oli Transmisi\r\n-Part Cleaner\r\n-Injector Cleaner\r\n-CVT Grease\r\n-Amplas\r\n* Langkah Kerja :\r\n-Menyiapkan alat dan bahan, serta menggunakan APD\r\n-Melepas, memeriksa, membersihkan dan memasang kembali komponen-komponen CVT sesuai dengan SOP\r\n-Melepas, memeriksa, membersihkan dan memasang kembali filter udara sesuai dengan SOP\r\n-Memeriksa dan mengganti oli mesin sesuai dengan SOP (untuk oli mesin yang dicek adalah kualitas dan kuantitasnya)\r\n-Mengecek sistem pengereman (mengecek keausan kanvas rem depan belakang, menyetel main bebas rem, mengecek kapasitas minyak rem dan memeriksa lampu rem)\r\n-Mencuci sepeda motor sebelum dikembalikan kepada pemilik kendaraan\r\n-Menyampaikan kondisi kendaraan kepada pemilik sepeda motor\r\n* Manfaat :\r\n-Pemilik kendaraan/sepeda motor mengetahui kondisi kendaraannya\r\n* Tantangan dan Solusi :\r\n-Tantangan yang dihadapi lebih kepada mental, melakukan service dihadapan konsumen secara langsung, dilakukan diruang terbuka dan dilihat masyarakat/warga yang berlalu-lalang menimbulkan perasaan yang was-was dan takut melakukan kesalahan.\r\n-Solusi : tetap fokus dan berusaha lebih berhati-hati dalam menservice kendaraan.",
    "latitude": -7.7575706,
    "longitude": 111.5297033,
    "fotoUtama": "/src/assets/move-official/dokumentasi/move_71af8bc87aba8168761a3e36.jpg",
    "foto": [
      "/src/assets/move-official/dokumentasi/move_71af8bc87aba8168761a3e36.jpg",
      "/src/assets/move-official/dokumentasi/move_fb73294287514d2120899b74.jpg"
    ],
    "siswa": [
      {
        "nama": "ALWI AFDILAH",
        "instagram": "https://www.instagram.com/alwwajhha_/"
      }
    ]
  },
  {
    "id": "13",
    "judul": "Service sepeda motor dengan 4 item utama yang di cek (CVT, Oli Mesin, Filter Udara dan Pengereman)",
    "tanggalLabel": "21 September 2026",
    "lokasi": "Desa Bodag RT 25 RW 05 Kec. Kare Kab. Madiun",
    "pelanggan": "Agus Suprapto",
    "kendaraan": "Honda Beat",
    "layanan": "Service",
    "deskripsi": "Alat :\r\n-APD (Baju Wearpack, Celemek, Sarung Tangan, Cover Jok, Sarung Handel Setir dan Sepatu Safety)\r\n-1 Set Tools, 1 Set SST, 1 Impact Wrench Cordless\r\n* Bahan :\r\n-Oli Mesin\r\n-Oli Transmisi\r\n-Part Cleaner\r\n-Injector Cleaner\r\n-CVT Grease\r\n-Amplas\r\n* Langkah Kerja :\r\n-Menyiapkan alat dan bahan, serta menggunakan APD\r\n-Melepas, memeriksa, membersihkan dan memasang kembali komponen-komponen CVT sesuai dengan SOP\r\n-Melepas, memeriksa, membersihkan dan memasang kembali filter udara sesuai dengan SOP\r\n-Memeriksa dan mengganti oli mesin sesuai dengan SOP (untuk oli mesin yang dicek adalah kualitas dan kuantitasnya)\r\n-Mengecek sistem pengereman (mengecek keausan kanvas rem depan belakang, menyetel main bebas rem, mengecek kapasitas minyak rem dan memeriksa lampu rem)\r\n-Mencuci sepeda motor sebelum dikembalikan kepada pemilik kendaraan\r\n-Menyampaikan kondisi kendaraan kepada pemilik sepeda motor\r\n* Manfaat :\r\n-Pemilik kendaraan/sepeda motor mengetahui kondisi kendaraannya\r\n* Tantangan dan Solusi :\r\n-Tantangan yang dihadapi lebih kepada mental, melakukan service dihadapan konsumen secara langsung, dilakukan diruang terbuka dan dilihat masyarakat/warga yang berlalu-lalang menimbulkan perasaan yang was-was dan takut melakukan kesalahan.\r\n-Solusi : tetap fokus dan berusaha lebih berhati-hati dalam menservice kendaraan.",
    "latitude": -7.7295934,
    "longitude": 111.6384129,
    "fotoUtama": "/src/assets/move-official/dokumentasi/move_720026162e67b350865361ab.jpg",
    "foto": [
      "/src/assets/move-official/dokumentasi/move_720026162e67b350865361ab.jpg",
      "/src/assets/move-official/dokumentasi/move_457592432f383e25c95804cf.jpg"
    ],
    "siswa": [
      {
        "nama": "RIZKY ADITYA PRATAMA",
        "instagram": "https://www.instagram.com/kajiee_59/"
      }
    ]
  },
  {
    "id": "15",
    "judul": "Service sepeda motor dengan 4 item utama yang di cek (CVT, Oli Mesin, Filter Udara dan Pengereman)",
    "tanggalLabel": "18 September 2026",
    "lokasi": "Desa Sukorejo RT 17 RW 04 Kec. Kebonsari Kab. Madiun",
    "pelanggan": "Edi S",
    "kendaraan": "Honda Scoopy",
    "layanan": "Service",
    "deskripsi": "Alat :\r\n-APD (Baju Wearpack, Celemek, Sarung Tangan, Cover Jok, Sarung Handel Setir dan Sepatu Safety)\r\n-1 Set Tools, 1 Set SST, 1 Impact Wrench Cordless\r\n* Bahan :\r\n-Oli Mesin\r\n-Oli Transmisi\r\n-Part Cleaner\r\n-Injector Cleaner\r\n-CVT Grease\r\n-Amplas\r\n* Langkah Kerja :\r\n-Menyiapkan alat dan bahan, serta menggunakan APD\r\n-Melepas, memeriksa, membersihkan dan memasang kembali komponen-komponen CVT sesuai dengan SOP\r\n-Melepas, memeriksa, membersihkan dan memasang kembali filter udara sesuai dengan SOP\r\n-Memeriksa dan mengganti oli mesin sesuai dengan SOP (untuk oli mesin yang dicek adalah kualitas dan kuantitasnya)\r\n-Mengecek sistem pengereman (mengecek keausan kanvas rem depan belakang, menyetel main bebas rem, mengecek kapasitas minyak rem dan memeriksa lampu rem)\r\n-Mencuci sepeda motor sebelum dikembalikan kepada pemilik kendaraan\r\n-Menyampaikan kondisi kendaraan kepada pemilik sepeda motor\r\n* Manfaat :\r\n-Pemilik kendaraan/sepeda motor mengetahui kondisi kendaraannya\r\n* Tantangan dan Solusi :\r\n-Tantangan yang dihadapi lebih kepada mental, melakukan service dihadapan konsumen secara langsung, dilakukan diruang terbuka dan dilihat masyarakat/warga yang berlalu-lalang menimbulkan perasaan yang was-was dan takut melakukan kesalahan.\r\n-Solusi : tetap fokus dan berusaha lebih berhati-hati dalam menservice kendaraan.",
    "latitude": -7.7627938,
    "longitude": 111.5023121,
    "fotoUtama": "/src/assets/move-official/dokumentasi/move_3abc2d25553ac8a3571136f0.jpg",
    "foto": [
      "/src/assets/move-official/dokumentasi/move_3abc2d25553ac8a3571136f0.jpg",
      "/src/assets/move-official/dokumentasi/move_c87af6bb3245b28ff1097b84.jpg"
    ],
    "siswa": [
      {
        "nama": "MIQOLA RENDRA P.",
        "instagram": "https://www.instagram.com/miqo_rndr2/"
      }
    ]
  },
  {
    "id": "18",
    "judul": "Service sepeda motor dengan 4 item utama yang di cek (CVT, Oli Mesin, Filter Udara dan Pengereman)",
    "tanggalLabel": "14 September 2026",
    "lokasi": "Desa Dagangan RT 03 RW 02 Kec. Dagangan Kab. Madiun",
    "pelanggan": "hendra.o.w",
    "kendaraan": "Honda Vario",
    "layanan": "Service",
    "deskripsi": "Alat :\r\n-APD (Baju Wearpack, Celemek, Sarung Tangan, Cover Jok, Sarung Handel Setir dan Sepatu Safety)\r\n-1 Set Tools, 1 Set SST, 1 Impact Wrench Cordless\r\n* Bahan :\r\n-Oli Mesin\r\n-Oli Transmisi\r\n-Part Cleaner\r\n-Injector Cleaner\r\n-CVT Grease\r\n-Amplas\r\n* Langkah Kerja :\r\n-Menyiapkan alat dan bahan, serta menggunakan APD\r\n-Melepas, memeriksa, membersihkan dan memasang kembali komponen-komponen CVT sesuai dengan SOP\r\n-Melepas, memeriksa, membersihkan dan memasang kembali filter udara sesuai dengan SOP\r\n-Memeriksa dan mengganti oli mesin sesuai dengan SOP (untuk oli mesin yang dicek adalah kualitas dan kuantitasnya)\r\n-Mengecek sistem pengereman (mengecek keausan kanvas rem depan belakang, menyetel main bebas rem, mengecek kapasitas minyak rem dan memeriksa lampu rem)\r\n-Mencuci sepeda motor sebelum dikembalikan kepada pemilik kendaraan\r\n-Menyampaikan kondisi kendaraan kepada pemilik sepeda motor\r\n* Manfaat :\r\n-Pemilik kendaraan/sepeda motor mengetahui kondisi kendaraannya\r\n* Tantangan dan Solusi :\r\n-Tantangan yang dihadapi lebih kepada mental, melakukan service dihadapan konsumen secara langsung, dilakukan diruang terbuka dan dilihat masyarakat/warga yang berlalu-lalang menimbulkan perasaan yang was-was dan takut melakukan kesalahan.\r\n-Solusi : tetap fokus dan berusaha lebih berhati-hati dalam menservice kendaraan.",
    "latitude": -7.7099568,
    "longitude": 111.5545873,
    "fotoUtama": "/src/assets/move-official/dokumentasi/move_f5d09f5780d8b3985fc8bc6d.webp",
    "foto": [
      "/src/assets/move-official/dokumentasi/move_f5d09f5780d8b3985fc8bc6d.webp",
      "/src/assets/move-official/dokumentasi/move_63c8cdc45880a1d869ccbc30.webp"
    ],
    "siswa": [
      {
        "nama": "LELIPUR AGENG PRAYOGO",
        "instagram": "https://www.instagram.com/lelipoer_/"
      }
    ]
  },
  {
    "id": "17",
    "judul": "Service sepeda motor dengan 4 item utama yang di cek (CVT, Oli Mesin, Filter Udara dan Pengereman)",
    "tanggalLabel": "14 September 2026",
    "lokasi": "Desa segulung Rt16 Rw06 Kec.Dagangan  Kab. Madiun",
    "pelanggan": "Cahyatni",
    "kendaraan": "Honda Beat",
    "layanan": "Service",
    "deskripsi": "Alat :\r\n-APD (Baju Wearpack, Celemek, Sarung Tangan, Cover Jok, Sarung Handel Setir dan Sepatu Safety)\r\n-1 Set Tools, 1 Set SST, 1 Impact Wrench Cordless\r\n* Bahan :\r\n-Oli Mesin\r\n-Oli Transmisi\r\n-Part Cleaner\r\n-Injector Cleaner\r\n-CVT Grease\r\n-Amplas\r\n* Langkah Kerja :\r\n-Menyiapkan alat dan bahan, serta menggunakan APD\r\n-Melepas, memeriksa, membersihkan dan memasang kembali komponen-komponen CVT sesuai dengan SOP\r\n-Melepas, memeriksa, membersihkan dan memasang kembali filter udara sesuai dengan SOP\r\n-Memeriksa dan mengganti oli mesin sesuai dengan SOP (untuk oli mesin yang dicek adalah kualitas dan kuantitasnya)\r\n-Mengecek sistem pengereman (mengecek keausan kanvas rem depan belakang, menyetel main bebas rem, mengecek kapasitas minyak rem dan memeriksa lampu rem)\r\n-Mencuci sepeda motor sebelum dikembalikan kepada pemilik kendaraan\r\n-Menyampaikan kondisi kendaraan kepada pemilik sepeda motor\r\n* Manfaat :\r\n-Pemilik kendaraan/sepeda motor mengetahui kondisi kendaraannya\r\n* Tantangan dan Solusi :\r\n-Tantangan yang dihadapi lebih kepada mental, melakukan service dihadapan konsumen secara langsung, dilakukan diruang terbuka dan dilihat masyarakat/warga yang berlalu-lalang menimbulkan perasaan yang was-was dan takut melakukan kesalahan.\r\n-Solusi : tetap fokus dan berusaha lebih berhati-hati dalam menservice kendaraan.",
    "latitude": -7.73981,
    "longitude": 111.6001256,
    "fotoUtama": "/src/assets/move-official/dokumentasi/move_0174ebe158e08bc8fabb7115.webp",
    "foto": [
      "/src/assets/move-official/dokumentasi/move_0174ebe158e08bc8fabb7115.webp",
      "/src/assets/move-official/dokumentasi/move_3e536e636799b9fe5a25940f.webp"
    ],
    "siswa": [
      {
        "nama": "SEPTIAN ANUGRAH RAMADHAN SAPUTRA",
        "instagram": "https://www.instagram.com/tiannn0321/"
      }
    ]
  },
  {
    "id": "16",
    "judul": "Service sepeda motor dengan 4 item utama yang di cek (CVT, Oli Mesin, Filter Udara dan Pengereman)",
    "tanggalLabel": "14 September 2026",
    "lokasi": "Desa Banjarsari Kulon RT 31 RW 12 Kec. Dagangan Kab. Madiun",
    "pelanggan": "Sekar Ning Wulandari",
    "kendaraan": "Honda Beat",
    "layanan": "Service",
    "deskripsi": "Alat :\r\n-APD (Baju Wearpack, Celemek, Sarung Tangan, Cover Jok, Sarung Handel Setir dan Sepatu Safety)\r\n-1 Set Tools, 1 Set SST, 1 Impact Wrench Cordless\r\n* Bahan :\r\n-Oli Mesin\r\n-Oli Transmisi\r\n-Part Cleaner\r\n-Injector Cleaner\r\n-CVT Grease\r\n-Amplas\r\n* Langkah Kerja :\r\n-Menyiapkan alat dan bahan, serta menggunakan APD\r\n-Melepas, memeriksa, membersihkan dan memasang kembali komponen-komponen CVT sesuai dengan SOP\r\n-Melepas, memeriksa, membersihkan dan memasang kembali filter udara sesuai dengan SOP\r\n-Memeriksa dan mengganti oli mesin sesuai dengan SOP (untuk oli mesin yang dicek adalah kualitas dan kuantitasnya)\r\n-Mengecek sistem pengereman (mengecek keausan kanvas rem depan belakang, menyetel main bebas rem, mengecek kapasitas minyak rem dan memeriksa lampu rem)\r\n-Mencuci sepeda motor sebelum dikembalikan kepada pemilik kendaraan\r\n-Menyampaikan kondisi kendaraan kepada pemilik sepeda motor\r\n* Manfaat :\r\n-Pemilik kendaraan/sepeda motor mengetahui kondisi kendaraannya\r\n* Tantangan dan Solusi :\r\n-Tantangan yang dihadapi lebih kepada mental, melakukan service dihadapan konsumen secara langsung, dilakukan diruang terbuka dan dilihat masyarakat/warga yang berlalu-lalang menimbulkan perasaan yang was-was dan takut melakukan kesalahan.\r\n-Solusi : tetap fokus dan berusaha lebih berhati-hatiy dalam menservice kendaraan.",
    "latitude": -7.696284,
    "longitude": 111.5517771,
    "fotoUtama": "/src/assets/move-official/dokumentasi/move_2e8a9a643206028591e16517.jpg",
    "foto": [
      "/src/assets/move-official/dokumentasi/move_2e8a9a643206028591e16517.jpg",
      "/src/assets/move-official/dokumentasi/move_7365f0cb077db0161ebe671c.jpg"
    ],
    "siswa": [
      {
        "nama": "DIMAS BASITH YAHYA",
        "instagram": "https://www.instagram.com/ymzya/"
      }
    ]
  }
];

export const OFFICIAL_MOVE_SCHOOLS: OfficialMoveSchool[] = [
  {
    "id": "smk-pgri-1-ngawi",
    "name": "SMK PGRI 1 Ngawi",
    "location": "Kab. Ngawi",
    "program": "Program MOVE",
    "logo": "/src/assets/move-official/sekolah/sekolah_e67f772d22f8b02e0016.png",
    "website": "https://smkn1geger.sch.id/move"
  },
  {
    "id": "smkn-1-geger",
    "name": "SMKN 1 GEGER",
    "location": "Kab. Madiun",
    "program": "Program MOVE",
    "logo": "/src/assets/move-official/sekolah/sekolah_1818b0bb8185fb45d0c1.png",
    "website": "https://smkn1geger.sch.id/layanan-masyarakat-move/"
  },
  {
    "id": "smkn-1-kebonsari",
    "name": "SMKN 1 Kebonsari",
    "location": "Kab. Madiun",
    "program": "Program MOVE",
    "logo": "/src/assets/move-official/sekolah/sekolah_a79a934c94dc5ed97863.png",
    "website": "https://smkn1geger.sch.id/move"
  },
  {
    "id": "smkn-1-madiun",
    "name": "SMKN 1 Madiun",
    "location": "Kota Madiun",
    "program": "Program MOVE",
    "logo": "/src/assets/move-official/sekolah/sekolah_74ee63a10aba74ab1aa6.jpg",
    "website": "https://smkn1geger.sch.id/move"
  },
  {
    "id": "smkn-1-wonoasri",
    "name": "SMKN 1 Wonoasri",
    "location": "Kab. Madiun",
    "program": "Program MOVE",
    "logo": "/src/assets/move-official/sekolah/sekolah_0f79edaf556daade40c6.jpg",
    "website": "https://smkn1geger.sch.id/move"
  }
];
