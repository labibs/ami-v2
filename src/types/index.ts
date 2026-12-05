export type HakAkses = 'Admin' | 'Auditor' | 'Auditee';

export interface User {
  id: number;
  name: string;
  email: string;
  pw?: string | null;
  password?: string;
  hak_akses: HakAkses;
  ketua_grup?: string;
  grup_id?: number;
  audity_id?: number;
  avatar?: string;
  active: 'Ya' | 'Tidak';
  audity?: Audity;
  fakultas?: Fakultas;
  created_at?: string;
}

export interface Fakultas {
  id: number;
  name: string;
  description?: string;
  dekan?: string;
  active: 'Ya' | 'Tidak';
  avatar?: string;
  created_at?: string;
}

export interface Kategori {
  id: number;
  name: string;
  description?: string;
  active: 'Ya' | 'Tidak';
  created_at?: string;
}

export interface Audity {
  id: number;
  name: string;
  institusi_id: number;
  kategori_id: number;
  inisial: string;
  deskripsi?: string;
  kaprodi?: string;
  active: 'Ya' | 'Tidak';
  fakultas?: Fakultas;
  kategori?: Kategori;
  created_at?: string;
}

export interface Siklus {
  id: number;
  tahun: number | string;
  name?: string;
  nama?: string;
  description?: string;
  keterangan?: string;
  gambar?: string | null;
  active: 'Ya' | 'Tidak';
  created_at?: string;
}

export interface Standar {
  id: number;
  kode: string;
  name: string;
  bobot?: number;
  deskripsi?: string;
  active: 'Ya' | 'Tidak';
  created_at?: string;
}

export interface Indikator {
  id: number;
  no_urut?: number | null;
  kode: string;
  standard_id: number;
  standar_id?: number;
  indikator: string;
  nama?: string;
  rujukan_paps?: string | null;
  rujukan_papt?: string | null;
  dokumen?: string | null;
  audity?: string | null;
  pemangku_kepentingan?: string | null;
  standar?: Standar;
  target_nilai?: number;
  kriteria?: string;
  active: 'Ya' | 'Tidak';
  created_at?: string;
}

export interface Target {
  id: number;
  indikator_id: number;
  tahun: string | number;
  value?: string;
  satuan?: string | null;
  active?: 'Ya' | 'Tidak' | null;
  siklus_id?: number;
  target?: string;
  indikator?: Indikator;
  siklus?: Siklus;
  created_at?: string;
}

export interface Modul {
  id: number;
  kategori_id: number;
  indikator_id: number;
  no_urut?: number | null;
  standar_id?: number;
  name?: string;
  active: 'Ya' | 'Tidak';
  kategori?: Kategori;
  indikator?: Indikator;
  standar?: Standar;
  created_at?: string;
}

export interface Pengukuran {
  id: number;
  modul_id: number;
  pengukuran: string;
  capaian_manual?: 'Ya' | 'Tidak' | string | null;
  hak_akses?: string | null;
  active: 'Ya' | 'Tidak';
  modul?: Modul;
  indikator_id?: number;
  skor?: number;
  deskripsi?: string;
  capaian?: string;
  indikator?: Indikator;
  created_at?: string;
}

export interface Capaian {
  id: number;
  modul_id: number;
  kinerja: string;
  ukuran: number | string;
  satuan?: string | null;
  input_manual?: string | null;
  active?: 'Ya' | 'Tidak' | null;
  created_at?: string;
}

export interface PengukuranGrouped {
  modul_id: number;
  kategori_id: number;
  indikator_id: number;
  kategori?: Kategori;
  indikator?: Indikator;
  active: 'Ya' | 'Tidak';
  capaian_manual: 'Ya' | 'Tidak';
  hak_akses: string;
  pengukurans: Pengukuran[];
  capaians: Capaian[];
}

export interface Perencanaan {
  id: number;
  siklus_id: number;
  audity_id: number;
  kategori_id?: (string | number)[] | string | null;
  kategori_names?: string[];
  tahun?: number | string;
  auditor1?: number | null;
  auditor2?: number | null;
  pengisian_borang?: string | null;
  pengisian_borang1?: string | null;
  desk_evaluasi?: string | null;
  desk_evaluasi1?: string | null;
  pelaksanaan?: string | null;
  pelaksanaan1?: string | null;
  remidial?: string | null;
  remidial1?: string | null;
  active: 'Ya' | 'Tidak';
  status?: string | null;
  status_visitasi?: string | null;
  siklus?: Siklus;
  audity?: Audity;
  ketua_auditor?: User;
  anggota_auditor?: User;
  created_at?: string;
}

export interface Pengisian {
  id: number;
  perencanaan_id: number;
  modul_id?: number;
  pengukuran_id?: number;
  target_id?: number | null;
  capaian_id?: number | null;
  indikator_id: number;
  skor_auditee?: number;
  skor_auditor?: number;
  bukti_link?: string;
  catatan_auditee?: string;
  catatan_auditor1?: string | null;
  catatan_auditor2?: string | null;
  catatan_auditor?: string;
  kts_obs?: 'OK' | 'OBS' | 'KTS' | string | null;
  catatan_lapangan?: string | null;
  rekomendasi?: string | null;
  dokumen?: string | null;
  bukti?: string | null;
  kinerja?: string | null;
  ukuran?: number | string | null;
  satuan?: string | null;
  status: 'Draft' | 'Submitted' | 'Verified' | 'Revisi' | 'Tercapai' | 'Tidak Tercapai' | string;
  perencanaan?: Perencanaan;
  indikator?: Indikator;
  modul?: Modul;
  target?: Target;
  capaian?: Capaian;
}

export interface Visitasi {
  id: number;
  perencanaan_id: number;
  indikator_id: number;
  skor_visitasi: number;
  temuan_kts_obs?: 'KTS Mayor' | 'KTS Minor' | 'OBS' | 'Sesuai';
  catatan_lapangan?: string;
  rekomendasi?: string;
  tgl_selesai_rtm?: string;
  status: 'Open' | 'Closed';
  perencanaan?: Perencanaan;
  indikator?: Indikator;
}

export interface DashboardStats {
  totalAuditee: number;
  totalSiklus: number;
  totalStandar: number;
  totalInstrumen: number;
  capaianMutu: number;
  loginActivities: { name: string; count: number }[];
  capaianPerUnit: { name: string; score: number }[];
  siklusList: Siklus[];
  selectedSiklusId: number;
}

export interface MonitoringProgress {
  id: number;
  audity_id: number;
  audity_name: string;
  fakultas: string;
  siklus_id: number;
  siklus: string;
  tahun: number | string;
  total_instrumen: number;
  sudah_diisi: number;
  belum_diisi: number;
  tercapai: number;
  tidak_tercapai: number;
  progress: number;
  nilai_capaian?: number | null;
  jumlah_nilai?: number;
  cakupan_nilai?: number;
  status: string;
}

export interface LoginActivity {
  user_id: number;
  name: string;
  email?: string;
  hak_akses?: string;
  auditee?: string | null;
  count: number;
  last_login?: string | null;
}
