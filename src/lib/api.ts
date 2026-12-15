import {
  User,
  Fakultas,
  Kategori,
  Audity,
  Siklus,
  Standar,
  Indikator,
  Target,
  Modul,
  Pengukuran,
  Capaian,
  PengukuranGrouped,
  Perencanaan,
  Pengisian,
  Visitasi,
  DashboardStats,
  MonitoringProgress,
  LoginActivity,
} from '@/types';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';

class ApiClient {
  private getHeaders(): HeadersInit {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };

    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('ami_token');
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
    }

    return headers;
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

    try {
      const res = await fetch(url, {
        ...options,
        headers: {
          ...this.getHeaders(),
          ...(options.headers || {}),
        },
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.message || `Request failed with status ${res.status}`);
      }

      return await res.json();
    } catch (err: any) {
      console.warn(`[API] Error contacting ${url}:`, err.message);
      throw err;
    }
  }

  private extractArray<T>(res: any, fallback: T[]): T[] {
    if (Array.isArray(res)) return res;
    if (res && Array.isArray(res.data)) return res.data;
    return fallback;
  }

  getCached<T>(key: string): T | null {
    if (typeof window === 'undefined') return null;
    try {
      const raw = localStorage.getItem(`ami_cache_${key}`);
      if (!raw) return null;
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  setCache<T>(key: string, data: T): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(`ami_cache_${key}`, JSON.stringify(data));
    } catch {
      // ignore quota exceeded
    }
  }

  invalidateCache(...keys: string[]): void {
    if (typeof window === 'undefined') return;
    try {
      keys.forEach((k) => localStorage.removeItem(`ami_cache_${k}`));
    } catch {
      // ignore
    }
  }

  // ==========================================
  // AUTHENTICATION (Verifikasi ke backend users)
  // ==========================================
  async login(credentials: { email: string; password: string }): Promise<{ user: User; token: string }> {
    try {
      const res = await this.request<{ user: User; token: string; message?: string }>('/login', {
        method: 'POST',
        body: JSON.stringify(credentials),
      });

      if (res && res.token && typeof window !== 'undefined') {
        localStorage.setItem('ami_token', res.token);
        localStorage.setItem('ami_user', JSON.stringify(res.user));
      }
      return res;
    } catch (err: any) {
      if (
        err.message &&
        (err.message.includes('Failed to fetch') ||
          err.message.includes('NetworkError') ||
          err.message.includes('fetch failed'))
      ) {
        throw new Error(
          'Tidak dapat terhubung ke server Laravel (http://localhost:8000). Pastikan backend sedang aktif dengan menjalankan: php artisan serve'
        );
      }
      throw err;
    }
  }

  async logout(): Promise<void> {
    try {
      await this.request('/logout', { method: 'POST' });
    } catch {
      // ignore
    } finally {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('ami_token');
        localStorage.removeItem('ami_user');
      }
    }
  }

  getCurrentUser(): User | null {
    if (typeof window === 'undefined') return null;
    const userStr = localStorage.getItem('ami_user');
    if (!userStr) return null;
    try {
      return JSON.parse(userStr);
    } catch {
      return null;
    }
  }

  isAuthenticated(): boolean {
    if (typeof window === 'undefined') return false;
    return !!localStorage.getItem('ami_token');
  }

  // ==========================================
  // DASHBOARD
  // ==========================================
  async getDashboard(siklusId?: number): Promise<DashboardStats> {
    const fallback: DashboardStats = {
      totalAuditee: 14,
      totalSiklus: 5,
      totalStandar: 9,
      totalInstrumen: 84,
      capaianMutu: 87.5,
      selectedSiklusId: siklusId || 5,
      siklusList: [
        { id: 5, tahun: 2024, nama: 'Siklus AMI 2024', active: 'Ya' },
        { id: 4, tahun: 2023, nama: 'Siklus AMI 2023', active: 'Tidak' },
        { id: 3, tahun: 2022, nama: 'Siklus AMI 2022', active: 'Tidak' },
        { id: 2, tahun: 2021, nama: 'Siklus AMI 2021', active: 'Tidak' },
      ],
      loginActivities: [
        { name: 'Admin AMI - Admin', count: 48 },
        { name: 'Dr. H. Ahmad - Auditor', count: 26 },
        { name: 'Siti Aminah, M.Kom - Auditor', count: 19 },
        { name: 'Prodi Informatika - Auditee', count: 32 },
        { name: 'Prodi Sistem Informasi - Auditee', count: 28 },
        { name: 'LPPM - Auditee', count: 15 },
      ],
      capaianPerUnit: [
        { name: 'IF - FTIK', score: 92 },
        { name: 'SI - FTIK', score: 88 },
        { name: 'PGMI - FKIP', score: 85 },
        { name: 'ES - FEB', score: 81 },
        { name: 'HK - FAI', score: 89 },
        { name: 'LPPM', score: 90 },
      ],
    };

    try {
      const query = siklusId ? `?siklus=${siklusId}` : '';
      const res = await this.request<any>(`/dashboard${query}`);
      if (res && typeof res === 'object' && res.totalAuditee !== undefined) {
        return {
          ...fallback,
          ...res,
          siklusList: Array.isArray(res.siklusList) ? res.siklusList : fallback.siklusList,
          loginActivities: Array.isArray(res.loginActivities) ? res.loginActivities : fallback.loginActivities,
          capaianPerUnit: Array.isArray(res.capaianPerUnit) ? res.capaianPerUnit : fallback.capaianPerUnit,
        };
      }
      return fallback;
    } catch {
      return fallback;
    }
  }

  async getMonitoring(siklusId?: number | string): Promise<{ data: MonitoringProgress[]; loginActivities: LoginActivity[]; error?: string }> {
    const cacheKey = `monitoring_v6_${siklusId || '1'}`;
    const empty = { data: [], loginActivities: [] };
    try {
      const query = siklusId ? `?siklus_id=${encodeURIComponent(String(siklusId))}` : '';
      const res = await this.request<any>(`/laporan/monitoring${query}`);
      if (res?.success === false) throw new Error(res.message || 'Gagal mengambil monitoring.');
      const result = {
        data: this.extractArray<MonitoringProgress>(res, []),
        loginActivities: Array.isArray(res?.login_activities) ? res.login_activities as LoginActivity[] : [],
      };
      this.setCache(cacheKey, result);
      return result;
    } catch (err: any) {
      const cached = this.getCached<{ data: MonitoringProgress[]; loginActivities: LoginActivity[] }>(cacheKey);
      return cached || { ...empty, error: err?.message || 'Gagal mengambil data monitoring dari server.' };
    }
  }

  // ==========================================
  // MASTER DATA
  // ==========================================
  async getInstitusi(search?: string): Promise<Fakultas[]> {
    const fallback: Fakultas[] = [
      { id: 1, name: 'Fakultas Teknologi Informasi dan Komputer', description: 'FTIK UNUGHA', dekan: 'Dr. Mukhlis, M.Kom', active: 'Ya' },
      { id: 2, name: 'Fakultas Keguruan dan Ilmu Pendidikan', description: 'FKIP UNUGHA', dekan: 'Dr. Hj. Faizah, M.Pd', active: 'Ya' },
      { id: 3, name: 'Fakultas Ekonomi dan Bisnis', description: 'FEB UNUGHA', dekan: 'H. Sofyan, M.M', active: 'Ya' },
      { id: 4, name: 'Fakultas Agama Islam', description: 'FAI UNUGHA', dekan: 'K.H. Masruri, M.Ag', active: 'Ya' },
      { id: 5, name: 'Lembaga Penjaminan Mutu (LPM)', description: 'Unit Kerja Universitas', dekan: 'Kepala LPM', active: 'Ya' },
    ];

    try {
      const query = search ? `?search=${encodeURIComponent(search)}` : '';
      const res = await this.request<any>(`/master/institusi${query}`);
      return this.extractArray<Fakultas>(res, fallback);
    } catch {
      return fallback;
    }
  }

  async createInstitusi(data: { name: string; description?: string; dekan?: string; active?: string }): Promise<{ success: boolean; message: string; data?: Fakultas }> {
    try {
      const res = await this.request<any>('/master/institusi', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      return {
        success: res.success ?? true,
        message: res.message || 'Unit / Fakultas berhasil ditambahkan.',
        data: res.data || res,
      };
    } catch (err: any) {
      return {
        success: false,
        message: err.message || 'Gagal menambahkan unit/fakultas.',
      };
    }
  }

  async updateInstitusi(id: number, data: Partial<Fakultas>): Promise<{ success: boolean; message: string; data?: Fakultas }> {
    try {
      const res = await this.request<any>(`/master/institusi/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
      return {
        success: res.success ?? true,
        message: res.message || 'Unit / Fakultas berhasil diperbarui.',
        data: res.data || res,
      };
    } catch (err: any) {
      return {
        success: false,
        message: err.message || 'Gagal memperbarui unit/fakultas.',
      };
    }
  }

  async toggleInstitusiActive(id: number, active?: string): Promise<{ success: boolean; message: string; data?: Fakultas }> {
    try {
      const res = await this.request<any>(`/master/institusi/${id}/active`, {
        method: 'PUT',
        body: active ? JSON.stringify({ active }) : undefined,
      });
      return {
        success: res.success ?? true,
        message: res.message || 'Status keaktifan berhasil diubah.',
        data: res.data,
      };
    } catch (err: any) {
      return {
        success: false,
        message: err.message || 'Gagal mengubah status unit.',
      };
    }
  }

  async deleteInstitusi(id: number): Promise<{ success: boolean; message: string }> {
    try {
      const res = await this.request<any>(`/master/institusi/${id}`, {
        method: 'DELETE',
      });
      return {
        success: res.success ?? true,
        message: res.message || 'Unit / Fakultas berhasil dihapus.',
      };
    } catch (err: any) {
      return {
        success: false,
        message: err.message || 'Gagal menghapus unit/fakultas.',
      };
    }
  }

  async getModulAmi(search?: string): Promise<Kategori[]> {
    const fallback: Kategori[] = [
      { id: 1, name: 'Audit Program Studi', description: 'Audit Mutu Internal untuk Program Studi S1', active: 'Ya' },
      { id: 2, name: 'Audit Fakultas', description: 'Audit Tata Kelola Fakultas', active: 'Ya' },
      { id: 3, name: 'Audit Lembaga & Unit Kerja', description: 'Audit Lembaga/Biro/UPT Universitas', active: 'Ya' },
    ];

    try {
      const query = search ? `?search=${encodeURIComponent(search)}` : '';
      const res = await this.request<any>(`/master/modul${query}`);
      const arr = this.extractArray<Kategori>(res, fallback);
      if (!search && arr.length > 0) this.setCache('kategori', arr);
      return arr;
    } catch {
      return (!search && this.getCached<Kategori[]>('kategori')) || fallback;
    }
  }

  // Alias getKategori
  async getKategori(search?: string): Promise<Kategori[]> {
    return this.getModulAmi(search);
  }

  async createModulAmi(data: { name: string; description?: string; active?: string }): Promise<{ success: boolean; message: string; data?: Kategori }> {
    try {
      const res = await this.request<any>('/master/modul', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      return {
        success: res.success ?? true,
        message: res.message || 'Modul AMI berhasil ditambahkan.',
        data: res.data || res,
      };
    } catch (err: any) {
      return {
        success: false,
        message: err.message || 'Gagal menambahkan modul AMI.',
      };
    }
  }

  // Alias createKategori
  async createKategori(data: { name: string; description?: string; active?: string }) {
    return this.createModulAmi(data);
  }

  async updateModulAmi(id: number, data: Partial<Kategori>): Promise<{ success: boolean; message: string; data?: Kategori }> {
    try {
      const res = await this.request<any>(`/master/modul/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
      return {
        success: res.success ?? true,
        message: res.message || 'Modul AMI berhasil diperbarui.',
        data: res.data || res,
      };
    } catch (err: any) {
      return {
        success: false,
        message: err.message || 'Gagal memperbarui modul AMI.',
      };
    }
  }

  // Alias updateKategori
  async updateKategori(id: number, data: Partial<Kategori>) {
    return this.updateModulAmi(id, data);
  }

  async toggleModulAmiActive(id: number, active?: string): Promise<{ success: boolean; message: string; data?: Kategori }> {
    try {
      const res = await this.request<any>(`/master/modul/${id}/active`, {
        method: 'PUT',
        body: active ? JSON.stringify({ active }) : undefined,
      });
      return {
        success: res.success ?? true,
        message: res.message || 'Status modul AMI berhasil diubah.',
        data: res.data,
      };
    } catch (err: any) {
      return {
        success: false,
        message: err.message || 'Gagal mengubah status modul AMI.',
      };
    }
  }

  // Alias toggleKategoriActive
  async toggleKategoriActive(id: number, active?: string) {
    return this.toggleModulAmiActive(id, active);
  }

  async deleteModulAmi(id: number): Promise<{ success: boolean; message: string }> {
    try {
      const res = await this.request<any>(`/master/modul/${id}`, {
        method: 'DELETE',
      });
      return {
        success: res.success ?? true,
        message: res.message || 'Modul AMI berhasil dihapus.',
      };
    } catch (err: any) {
      return {
        success: false,
        message: err.message || 'Gagal menghapus modul AMI.',
      };
    }
  }

  // Alias deleteKategori
  async deleteKategori(id: number) {
    return this.deleteModulAmi(id);
  }

  async getAuditee(search?: string): Promise<Audity[]> {
    const fallback: Audity[] = [
      { id: 1, name: 'S1 Teknik Informatika', inisial: 'IF', institusi_id: 1, kategori_id: 1, deskripsi: 'Program Studi Informatika', active: 'Ya' },
      { id: 2, name: 'S1 Sistem Informasi', inisial: 'SI', institusi_id: 1, kategori_id: 1, deskripsi: 'Program Studi Sistem Informasi', active: 'Ya' },
      { id: 3, name: 'S1 Pendidikan Guru Madrasah Ibtidaiyah', inisial: 'PGMI', institusi_id: 2, kategori_id: 1, deskripsi: 'Program Studi PGMI', active: 'Ya' },
      { id: 4, name: 'S1 Ekonomi Syariah', inisial: 'ES', institusi_id: 3, kategori_id: 1, deskripsi: 'Program Studi Ekonomi Syariah', active: 'Ya' },
      { id: 5, name: 'Lembaga Penelitian dan Pengabdian Masyarakat', inisial: 'LPPM', institusi_id: 5, kategori_id: 3, deskripsi: 'LPPM Universitas', active: 'Ya' },
    ];

    try {
      const query = search ? `?search=${encodeURIComponent(search)}` : '';
      const res = await this.request<any>(`/master/audity${query}`);
      const arr = this.extractArray<Audity>(res, fallback);
      if (!search && arr.length > 0) this.setCache('auditee', arr);
      return arr;
    } catch {
      return (!search && this.getCached<Audity[]>('auditee')) || fallback;
    }
  }

  async createAuditee(data: { name: string; inisial?: string; deskripsi?: string; institusi_id?: number | null; kategori_id?: number | null; active?: string }): Promise<{ success: boolean; message: string; data?: Audity }> {
    try {
      const res = await this.request<any>('/master/audity', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      return { success: res.success ?? true, message: res.message || 'Auditee berhasil ditambahkan.', data: res.data || res };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal menambahkan auditee.' };
    }
  }

  async updateAuditee(id: number, data: Partial<Audity>): Promise<{ success: boolean; message: string; data?: Audity }> {
    try {
      const res = await this.request<any>(`/master/audity/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
      return { success: res.success ?? true, message: res.message || 'Auditee berhasil diperbarui.', data: res.data || res };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal memperbarui auditee.' };
    }
  }

  async toggleAuditeeActive(id: number, active?: string): Promise<{ success: boolean; message: string; data?: Audity }> {
    try {
      const res = await this.request<any>(`/master/audity/${id}/active`, {
        method: 'PUT',
        body: active ? JSON.stringify({ active }) : undefined,
      });
      return { success: res.success ?? true, message: res.message || 'Status auditee berhasil diubah.', data: res.data };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal mengubah status auditee.' };
    }
  }

  async deleteAuditee(id: number): Promise<{ success: boolean; message: string }> {
    try {
      const res = await this.request<any>(`/master/audity/${id}`, { method: 'DELETE' });
      return { success: res.success ?? true, message: res.message || 'Auditee berhasil dihapus.' };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal menghapus auditee.' };
    }
  }

  async getUsers(search?: string): Promise<User[]> {
    const fallback: User[] = [
      { id: 1, name: 'Administrator AMI', email: 'admin@unugha.ac.id', hak_akses: 'Admin', active: 'Ya' },
      { id: 2, name: 'Dr. H. Ahmad Sudrajat, M.Kom', email: 'ahmad@unugha.ac.id', hak_akses: 'Auditor', ketua_grup: 'Lead Auditor', active: 'Ya' },
      { id: 3, name: 'Siti Aminah, M.Kom', email: 'siti@unugha.ac.id', hak_akses: 'Auditor', ketua_grup: 'Auditor Anggota', active: 'Ya' },
      { id: 4, name: 'Kaprodi Teknik Informatika', email: 'kaprodi.if@unugha.ac.id', hak_akses: 'Auditee', audity_id: 1, active: 'Ya' },
      { id: 5, name: 'Kaprodi Sistem Informasi', email: 'kaprodi.si@unugha.ac.id', hak_akses: 'Auditee', audity_id: 2, active: 'Ya' },
    ];

    try {
      const query = search ? `?search=${encodeURIComponent(search)}` : '';
      const res = await this.request<any>(`/master/akun${query}`);
      // Jika backend return success: false dengan data kosong, coba gunakan fallback
      if (res && res.success === false) {
        console.warn('[API] /master/akun gagal:', res.message);
        return fallback;
      }
      const arr = this.extractArray<User>(res, fallback);
      const result = arr.length > 0 ? arr : fallback;
      if (!search && arr.length > 0) this.setCache('users', result);
      return result;
    } catch (err: any) {
      console.warn('[API] getUsers error:', err.message);
      return fallback;
    }
  }

  async createUser(data: { name: string; email: string; password: string; hak_akses?: string; nidn?: string; jabatan?: string; audity_id?: number; active?: string }): Promise<{ success: boolean; message: string; data?: User }> {
    try {
      const res = await this.request<any>('/master/akun', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      this.invalidateCache('users');
      return { success: res.success ?? true, message: res.message || 'Akun pengguna berhasil ditambahkan.', data: res.data || res };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal menambahkan akun.' };
    }
  }

  async getUser(id: number): Promise<{ success: boolean; message?: string; data?: User }> {
    try {
      const res = await this.request<any>(`/master/akun/${id}`);
      return { success: res.success ?? true, message: res.message, data: res.data || res };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal mengambil detail akun.' };
    }
  }

  async updateUser(id: number, data: Partial<User> & { password?: string }): Promise<{ success: boolean; message: string; data?: User }> {
    try {
      const res = await this.request<any>(`/master/akun/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
      this.invalidateCache('users');
      return { success: res.success ?? true, message: res.message || 'Akun pengguna berhasil diperbarui.', data: res.data || res };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal memperbarui akun.' };
    }
  }

  async toggleUserActive(id: number, active?: string): Promise<{ success: boolean; message: string; data?: User }> {
    try {
      const res = await this.request<any>(`/master/akun/${id}/active`, {
        method: 'PUT',
        body: active ? JSON.stringify({ active }) : undefined,
      });
      this.invalidateCache('users');
      return { success: res.success ?? true, message: res.message || 'Status pengguna berhasil diubah.', data: res.data };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal mengubah status pengguna.' };
    }
  }

  async deleteUser(id: number): Promise<{ success: boolean; message: string }> {
    try {
      const res = await this.request<any>(`/master/akun/${id}`, { method: 'DELETE' });
      this.invalidateCache('users');
      return { success: res.success ?? true, message: res.message || 'Akun pengguna berhasil dihapus.' };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal menghapus akun.' };
    }
  }

  // ==========================================
  // PERSIAPAN AMI
  // ==========================================
  async getSiklus(search?: string): Promise<Siklus[]> {
    const fallback: Siklus[] = [
      { id: 5, tahun: '2025', name: '2024/2025', description: 'V', active: 'Ya' },
      { id: 4, tahun: '2024', name: '2023/2024', description: 'IV', active: 'Tidak' },
    ];

    try {
      const query = search ? `?search=${encodeURIComponent(search)}` : '';
      const res = await this.request<any>(`/persiapan/siklus${query}`);
      const arr = this.extractArray<Siklus>(res, fallback);
      if (!search) this.setCache('siklus', arr);
      return arr;
    } catch {
      return fallback;
    }
  }

  async createSiklus(data: { name: string; tahun: string | number; description?: string; active?: string }): Promise<{ success: boolean; message: string; data?: Siklus }> {
    try {
      const res = await this.request<any>('/persiapan/siklus', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      this.invalidateCache('siklus');
      return { success: res.success ?? true, message: res.message || 'Siklus AMI berhasil ditambahkan.', data: res.data || res };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal menambahkan siklus AMI.' };
    }
  }

  async updateSiklus(id: number, data: Partial<Siklus>): Promise<{ success: boolean; message: string; data?: Siklus }> {
    try {
      const res = await this.request<any>(`/persiapan/siklus/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
      this.invalidateCache('siklus');
      return { success: res.success ?? true, message: res.message || 'Siklus AMI berhasil diperbarui.', data: res.data || res };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal memperbarui siklus AMI.' };
    }
  }

  async toggleSiklusActive(id: number, active?: string): Promise<{ success: boolean; message: string; data?: Siklus }> {
    try {
      const res = await this.request<any>(`/persiapan/siklus/${id}/active`, {
        method: 'PUT',
        body: active ? JSON.stringify({ active }) : undefined,
      });
      this.invalidateCache('siklus');
      return { success: res.success ?? true, message: res.message || 'Status siklus berhasil diubah.', data: res.data };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal mengubah status siklus.' };
    }
  }

  async deleteSiklus(id: number): Promise<{ success: boolean; message: string }> {
    try {
      const res = await this.request<any>(`/persiapan/siklus/${id}`, { method: 'DELETE' });
      this.invalidateCache('siklus');
      return { success: res.success ?? true, message: res.message || 'Siklus AMI berhasil dihapus.' };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal menghapus siklus AMI.' };
    }
  }

  async getStandar(search?: string): Promise<Standar[]> {
    const fallback: Standar[] = [
      { id: 1, kode: 'A', name: 'STANDAR VISI DAN MISI', active: 'Ya' },
      { id: 2, kode: 'B', name: 'STANDAR TATA PAMONG', active: 'Ya' },
      { id: 3, kode: 'C', name: 'STANDAR KERJASAMA', active: 'Ya' },
    ];

    try {
      const query = search ? `?search=${encodeURIComponent(search)}` : '';
      const res = await this.request<any>(`/persiapan/standar${query}`);
      const arr = this.extractArray<Standar>(res, fallback);
      if (!search) this.setCache('standar', arr);
      return arr;
    } catch {
      return (!search && this.getCached<Standar[]>('standar')) || fallback;
    }
  }

  async createStandar(data: { kode: string; name: string; active?: string }): Promise<{ success: boolean; message: string; data?: Standar }> {
    try {
      const res = await this.request<any>('/persiapan/standar', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      this.invalidateCache('standar', 'instrumen', 'target', 'modul', 'pengukuran_grouped');
      return { success: res.success ?? true, message: res.message || 'Standar mutu berhasil ditambahkan.', data: res.data || res };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal menambahkan standar mutu.' };
    }
  }

  async updateStandar(id: number, data: Partial<Standar>): Promise<{ success: boolean; message: string; data?: Standar }> {
    try {
      const res = await this.request<any>(`/persiapan/standar/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
      this.invalidateCache('standar', 'instrumen', 'target', 'modul', 'pengukuran_grouped');
      return { success: res.success ?? true, message: res.message || 'Standar mutu berhasil diperbarui.', data: res.data || res };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal memperbarui standar mutu.' };
    }
  }

  async toggleStandarActive(id: number, active?: string): Promise<{ success: boolean; message: string; data?: Standar }> {
    try {
      const res = await this.request<any>(`/persiapan/standar/${id}/active`, {
        method: 'PUT',
        body: active ? JSON.stringify({ active }) : undefined,
      });
      this.invalidateCache('standar');
      return { success: res.success ?? true, message: res.message || 'Status standar mutu berhasil diubah.', data: res.data };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal mengubah status standar mutu.' };
    }
  }

  async deleteStandar(id: number): Promise<{ success: boolean; message: string }> {
    try {
      const res = await this.request<any>(`/persiapan/standar/${id}`, { method: 'DELETE' });
      this.invalidateCache('standar', 'instrumen', 'target', 'modul', 'pengukuran_grouped');
      return { success: res.success ?? true, message: res.message || 'Standar mutu berhasil dihapus.' };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal menghapus standar mutu.' };
    }
  }

  async getInstrumen(search?: string, standardId?: number | string): Promise<Indikator[]> {
    const fallback: Indikator[] = [
      { id: 1, kode: 'A. 1', indikator: 'Indeks pemahaman visi dan misi UNUGHA', standard_id: 3, active: 'Ya' },
    ];

    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (standardId) params.set('standard_id', String(standardId));
      const qs = params.toString() ? `?${params.toString()}` : '';
      const res = await this.request<any>(`/persiapan/instrumen${qs}`);
      const arr = this.extractArray<Indikator>(res, fallback);
      if (!search && !standardId) this.setCache('instrumen', arr);
      return arr;
    } catch {
      return fallback;
    }
  }

  async getIndikator(): Promise<Indikator[]> {
    return this.getInstrumen();
  }

  async createInstrumen(data: {
    kode: string;
    standard_id: number;
    indikator: string;
    rujukan_paps?: string;
    rujukan_papt?: string;
    dokumen?: string;
    audity?: string;
    pemangku_kepentingan?: string;
    no_urut?: number | null;
    active?: string;
  }): Promise<{ success: boolean; message: string; data?: Indikator }> {
    try {
      const res = await this.request<any>('/persiapan/instrumen', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      this.invalidateCache('instrumen', 'target', 'modul', 'pengukuran_grouped');
      return { success: res.success ?? true, message: res.message || 'Instrumen berhasil ditambahkan.', data: res.data || res };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal menambahkan instrumen.' };
    }
  }

  async updateInstrumen(id: number, data: Partial<Indikator>): Promise<{ success: boolean; message: string; data?: Indikator }> {
    try {
      const res = await this.request<any>(`/persiapan/instrumen/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
      this.invalidateCache('instrumen', 'target', 'modul', 'pengukuran_grouped');
      return { success: res.success ?? true, message: res.message || 'Instrumen berhasil diperbarui.', data: res.data || res };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal memperbarui instrumen.' };
    }
  }

  async toggleInstrumenActive(id: number, active?: string): Promise<{ success: boolean; message: string; data?: Indikator }> {
    try {
      const res = await this.request<any>(`/persiapan/instrumen/${id}/active`, {
        method: 'PUT',
        body: active ? JSON.stringify({ active }) : undefined,
      });
      this.invalidateCache('instrumen');
      return { success: res.success ?? true, message: res.message || 'Status instrumen berhasil diubah.', data: res.data };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal mengubah status instrumen.' };
    }
  }

  async deleteInstrumen(id: number): Promise<{ success: boolean; message: string }> {
    try {
      const res = await this.request<any>(`/persiapan/instrumen/${id}`, { method: 'DELETE' });
      this.invalidateCache('instrumen', 'target', 'modul', 'pengukuran_grouped');
      return { success: res.success ?? true, message: res.message || 'Instrumen berhasil dihapus.' };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal menghapus instrumen.' };
    }
  }

  async importInstrumen(file: File): Promise<{ success: boolean; message: string }> {
    const formData = new FormData();
    formData.append('file', file);

    const headers: Record<string, string> = { Accept: 'application/json' };
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('ami_token');
      if (token) headers['Authorization'] = `Bearer ${token}`;
    }

    try {
      const res = await fetch(`${API_BASE_URL}/persiapan/instrumen/import`, {
        method: 'POST',
        headers,
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { success: false, message: data.message || `Gagal import (${res.status})` };
      }
      this.invalidateCache('instrumen', 'target', 'modul', 'pengukuran_grouped');
      return { success: data.success ?? true, message: data.message || 'Import data instrumen berhasil!' };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal menghubungi server saat import.' };
    }
  }

  getInstrumenTemplateUrl(): string {
    return `${API_BASE_URL}/persiapan/instrumen/template`;
  }

  async downloadInstrumenTemplate(): Promise<{ success: boolean; message?: string }> {
    const headers: Record<string, string> = {};
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('ami_token');
      if (token) headers['Authorization'] = `Bearer ${token}`;
    }

    try {
      const res = await fetch(`${API_BASE_URL}/persiapan/instrumen/template`, {
        method: 'GET',
        headers,
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        return { success: false, message: errData.message || `Gagal mengunduh template (${res.status})` };
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'template_instrumen.xlsx';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      return { success: true };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal mengunduh template Excel.' };
    }
  }

  async getTarget(search?: string, tahun?: string | number): Promise<Target[]> {
    const fallback: Target[] = [
      { id: 1, indikator_id: 1, tahun: '2025', value: '100', satuan: '%', active: 'Ya' },
      { id: 2, indikator_id: 2, tahun: '2024', value: '1', satuan: 'Tercapai', active: 'Ya' },
    ];

    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (tahun) params.set('tahun', String(tahun));
      const qs = params.toString() ? `?${params.toString()}` : '';
      const res = await this.request<any>(`/persiapan/target${qs}`);
      const arr = this.extractArray<Target>(res, fallback);
      if (!search && !tahun) this.setCache('target', arr);
      return arr;
    } catch {
      return (!search && !tahun && this.getCached<Target[]>('target')) || fallback;
    }
  }

  async createTarget(data: {
    indikator_id: number;
    tahun: string | number;
    value: string;
    satuan?: string;
    active?: string;
  }): Promise<{ success: boolean; message: string; data?: Target }> {
    try {
      const res = await this.request<any>('/persiapan/target', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      this.invalidateCache('target');
      return { success: res.success ?? true, message: res.message || 'Target capaian berhasil ditambahkan.', data: res.data || res };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal menambahkan target capaian.' };
    }
  }

  async updateTarget(id: number, data: Partial<Target>): Promise<{ success: boolean; message: string; data?: Target }> {
    try {
      const res = await this.request<any>(`/persiapan/target/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
      this.invalidateCache('target');
      return { success: res.success ?? true, message: res.message || 'Target capaian berhasil diperbarui.', data: res.data || res };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal memperbarui target capaian.' };
    }
  }

  async toggleTargetActive(id: number, active?: string): Promise<{ success: boolean; message: string; data?: Target }> {
    try {
      const res = await this.request<any>(`/persiapan/target/${id}/active`, {
        method: 'PUT',
        body: active ? JSON.stringify({ active }) : undefined,
      });
      this.invalidateCache('target');
      return { success: res.success ?? true, message: res.message || 'Status target berhasil diubah.', data: res.data };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal mengubah status target.' };
    }
  }

  async deleteTarget(id: number): Promise<{ success: boolean; message: string }> {
    try {
      const res = await this.request<any>(`/persiapan/target/${id}`, { method: 'DELETE' });
      this.invalidateCache('target');
      return { success: res.success ?? true, message: res.message || 'Target capaian berhasil dihapus.' };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal menghapus target capaian.' };
    }
  }

  async getModul(search?: string, kategoriId?: number | string, standardId?: number | string): Promise<Modul[]> {
    const fallback: Modul[] = [
      { id: 1, kategori_id: 1, indikator_id: 1, no_urut: 1, active: 'Ya' },
    ];

    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (kategoriId) params.set('kategori_id', String(kategoriId));
      if (standardId) params.set('standard_id', String(standardId));
      const qs = params.toString() ? `?${params.toString()}` : '';
      const res = await this.request<any>(`/persiapan/modul${qs}`);
      const arr = this.extractArray<Modul>(res, fallback);
      if (!search && !kategoriId && !standardId) this.setCache('modul', arr);
      return arr;
    } catch {
      return fallback;
    }
  }

  async createModul(data: {
    kategori_id: number;
    indikator_id?: number;
    indikator_ids?: number[];
    no_urut?: number | null;
    active?: string;
  }): Promise<{ success: boolean; message: string; data?: Modul | Modul[] }> {
    try {
      const res = await this.request<any>('/persiapan/modul', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      this.invalidateCache('modul', 'pengukuran_grouped');
      return { success: res.success ?? true, message: res.message || 'Aspek penilaian berhasil ditambahkan.', data: res.data || res };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal menambahkan aspek penilaian.' };
    }
  }

  async updateModul(id: number, data: Partial<Modul>): Promise<{ success: boolean; message: string; data?: Modul }> {
    try {
      const res = await this.request<any>(`/persiapan/modul/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
      this.invalidateCache('modul', 'pengukuran_grouped');
      return { success: res.success ?? true, message: res.message || 'Aspek penilaian berhasil diperbarui.', data: res.data || res };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal memperbarui aspek penilaian.' };
    }
  }

  async toggleModulActive(id: number, active?: string): Promise<{ success: boolean; message: string; data?: Modul }> {
    try {
      const res = await this.request<any>(`/persiapan/modul/${id}/active`, {
        method: 'PUT',
        body: active ? JSON.stringify({ active }) : undefined,
      });
      this.invalidateCache('modul');
      return { success: res.success ?? true, message: res.message || 'Status aspek penilaian berhasil diubah.', data: res.data };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal mengubah status aspek penilaian.' };
    }
  }

  async deleteModul(id: number): Promise<{ success: boolean; message: string }> {
    try {
      const res = await this.request<any>(`/persiapan/modul/${id}`, { method: 'DELETE' });
      this.invalidateCache('modul', 'pengukuran_grouped');
      return { success: res.success ?? true, message: res.message || 'Aspek penilaian berhasil dihapus.' };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal menghapus aspek penilaian.' };
    }
  }

  async getPengukuran(search?: string, modulId?: number | string, kategoriId?: number | string): Promise<Pengukuran[]> {
    const fallback: Pengukuran[] = [
      { id: 1, modul_id: 1, pengukuran: 'Dokumen lengkap dan sah', capaian_manual: 'Tidak', hak_akses: 'Auditee', active: 'Ya' },
    ];

    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (modulId) params.set('modul_id', String(modulId));
      if (kategoriId) params.set('kategori_id', String(kategoriId));
      const qs = params.toString() ? `?${params.toString()}` : '';
      const res = await this.request<any>(`/persiapan/pengukuran${qs}`);
      return this.extractArray<Pengukuran>(res, fallback);
    } catch {
      return fallback;
    }
  }

  async createPengukuran(data: {
    modul_id: number;
    pengukuran: string;
    hak_akses?: string;
    capaian_manual?: string;
    active?: string;
  }): Promise<{ success: boolean; message: string; data?: Pengukuran }> {
    try {
      const res = await this.request<any>('/persiapan/pengukuran', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      return { success: res.success ?? true, message: res.message || 'Pengukuran berhasil ditambahkan.', data: res.data || res };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal menambahkan pengukuran.' };
    }
  }

  async updatePengukuran(id: number, data: Partial<Pengukuran>): Promise<{ success: boolean; message: string; data?: Pengukuran }> {
    try {
      const res = await this.request<any>(`/persiapan/pengukuran/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
      return { success: res.success ?? true, message: res.message || 'Pengukuran berhasil diperbarui.', data: res.data || res };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal memperbarui pengukuran.' };
    }
  }

  async togglePengukuranActive(id: number, active?: string): Promise<{ success: boolean; message: string; data?: Pengukuran }> {
    try {
      const res = await this.request<any>(`/persiapan/pengukuran/${id}/active`, {
        method: 'PUT',
        body: active ? JSON.stringify({ active }) : undefined,
      });
      return { success: res.success ?? true, message: res.message || 'Status pengukuran berhasil diubah.', data: res.data };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal mengubah status pengukuran.' };
    }
  }

  async deletePengukuran(id: number): Promise<{ success: boolean; message: string }> {
    try {
      const res = await this.request<any>(`/persiapan/pengukuran/${id}`, { method: 'DELETE' });
      return { success: res.success ?? true, message: res.message || 'Pengukuran berhasil dihapus.' };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal menghapus pengukuran.' };
    }
  }

  async getPengukuranGrouped(search?: string, kategoriId?: number | string, standardId?: number | string): Promise<PengukuranGrouped[]> {
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (kategoriId) params.set('kategori_id', String(kategoriId));
      if (standardId) params.set('standard_id', String(standardId));
      const qs = params.toString() ? `?${params.toString()}` : '';
      const res = await this.request<any>(`/persiapan/pengukuran/grouped${qs}`);
      const arr = this.extractArray<PengukuranGrouped>(res, []);
      if (!search && !kategoriId && !standardId && arr.length > 0) this.setCache('pengukuran_grouped', arr);
      return arr;
    } catch {
      return (!search && !kategoriId && !standardId && this.getCached<PengukuranGrouped[]>('pengukuran_grouped')) || [];
    }
  }

  async updateModulPengukuranSettings(
    modulId: number,
    settings: { active?: string; capaian_manual?: string; hak_akses?: string }
  ): Promise<{ success: boolean; message: string }> {
    try {
      const res = await this.request<any>(`/persiapan/pengukuran/modul/${modulId}/settings`, {
        method: 'PUT',
        body: JSON.stringify(settings),
      });
      this.invalidateCache('pengukuran_grouped');
      return { success: res.success ?? true, message: res.message || 'Pengaturan berhasil diperbarui.' };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal memperbarui pengaturan.' };
    }
  }

  async savePengukuranByModul(
    modulId: number,
    items: { id?: number; pengukuran: string }[]
  ): Promise<{ success: boolean; message: string; data?: Pengukuran[] }> {
    try {
      const res = await this.request<any>(`/persiapan/pengukuran/modul/${modulId}/items`, {
        method: 'PUT',
        body: JSON.stringify({ items }),
      });
      this.invalidateCache('pengukuran_grouped');
      return { success: res.success ?? true, message: res.message || 'Pengukuran berhasil disimpan.', data: res.data };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal menyimpan pengukuran.' };
    }
  }

  async savePengukuranBatch(
    entries: { modul_id: number; items: string[] }[]
  ): Promise<{ success: boolean; message: string }> {
    try {
      const res = await this.request<any>('/persiapan/pengukuran/batch', {
        method: 'POST',
        body: JSON.stringify({ entries }),
      });
      this.invalidateCache('pengukuran_grouped');
      return { success: res.success ?? true, message: res.message || 'Pengukuran berhasil ditambahkan.' };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal menambahkan pengukuran.' };
    }
  }

  async saveCapaianByModul(
    modulId: number,
    items: { id?: number; kinerja: string; ukuran: string | number; satuan: string }[]
  ): Promise<{ success: boolean; message: string; data?: Capaian[] }> {
    try {
      const res = await this.request<any>(`/persiapan/capaian/modul/${modulId}/items`, {
        method: 'PUT',
        body: JSON.stringify({ items }),
      });
      this.invalidateCache('pengukuran_grouped');
      return { success: res.success ?? true, message: res.message || 'Capaian berhasil disimpan.', data: res.data };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal menyimpan capaian.' };
    }
  }

  // ==========================================
  // PROSES AMI
  // ==========================================
  async getPerencanaan(search?: string, siklusId?: number | string, audityId?: number | string): Promise<Perencanaan[]> {
    const currentUser = this.getCurrentUser();
    const role = currentUser?.hak_akses?.toLowerCase() || 'unknown';
    const scopedCacheKey = `perencanaan:${role}:${currentUser?.id ?? 'unknown'}`;
    const fallback: Perencanaan[] = [
      {
        id: 1,
        siklus_id: 5,
        audity_id: 1,
        kategori_id: ['3'],
        auditor1: 2,
        auditor2: 3,
        desk_evaluasi: '2024-10-15',
        pelaksanaan: '2024-10-22',
        active: 'Ya',
      },
    ];

    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (siklusId) params.set('siklus_id', String(siklusId));
      if (audityId) params.set('audity_id', String(audityId));
      const qs = params.toString() ? `?${params.toString()}` : '';
      const res = await this.request<any>(`/proses/perencanaan${qs}`);
      if (res?.success === false) throw new Error(res.message || 'Gagal memuat perencanaan.');
      const data = this.extractArray<Perencanaan>(res, []);
      if (!search && !siklusId && !audityId) {
        this.setCache(scopedCacheKey, data);
        if (role === 'admin') this.setCache('perencanaan', data);
      }
      return data;
    } catch {
      if (search || siklusId || audityId) return [];
      return this.getCached<Perencanaan[]>(scopedCacheKey)
        || (role === 'admin' ? this.getCached<Perencanaan[]>('perencanaan') : null)
        || (role === 'admin' ? fallback : []);
    }
  }

  async createPerencanaan(data: {
    siklus_id: number;
    audity_id: number;
    kategori_id: (number | string)[];
    tahun?: number | string;
    auditor1: number;
    auditor2?: number | null;
    pengisian_borang?: string | null;
    pengisian_borang1?: string | null;
    desk_evaluasi?: string | null;
    desk_evaluasi1?: string | null;
    pelaksanaan?: string | null;
    pelaksanaan1?: string | null;
    remidial?: string | null;
    remidial1?: string | null;
    active?: 'Ya' | 'Tidak';
  }): Promise<{ success: boolean; message: string; data?: Perencanaan }> {
    try {
      const res = await this.request<any>('/proses/perencanaan', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      this.invalidateCache('perencanaan');
      return {
        success: res.success ?? true,
        message: res.message || 'Perencanaan audit berhasil ditambahkan.',
        data: res.data || res,
      };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal menambahkan perencanaan audit.' };
    }
  }

  async updatePerencanaan(
    id: number,
    data: {
      siklus_id?: number;
      audity_id?: number;
      kategori_id?: (number | string)[];
      tahun?: number | string;
      auditor1?: number;
      auditor2?: number | null;
      pengisian_borang?: string | null;
      pengisian_borang1?: string | null;
      desk_evaluasi?: string | null;
      desk_evaluasi1?: string | null;
      pelaksanaan?: string | null;
      pelaksanaan1?: string | null;
      remidial?: string | null;
      remidial1?: string | null;
      active?: 'Ya' | 'Tidak';
    }
  ): Promise<{ success: boolean; message: string; data?: Perencanaan }> {
    try {
      const res = await this.request<any>(`/proses/perencanaan/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
      this.invalidateCache('perencanaan');
      return {
        success: res.success ?? true,
        message: res.message || 'Perencanaan audit berhasil diperbarui.',
        data: res.data || res,
      };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal memperbarui perencanaan audit.' };
    }
  }

  async togglePerencanaanActive(id: number, active?: 'Ya' | 'Tidak'): Promise<{ success: boolean; message: string; data?: Perencanaan }> {
    try {
      const res = await this.request<any>(`/proses/perencanaan/${id}/active`, {
        method: 'PUT',
        body: active ? JSON.stringify({ active }) : undefined,
      });
      this.invalidateCache('perencanaan');
      return {
        success: res.success ?? true,
        message: res.message || 'Status perencanaan berhasil diperbarui.',
        data: res.data,
      };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal mengubah status perencanaan.' };
    }
  }

  async deletePerencanaan(id: number): Promise<{ success: boolean; message: string }> {
    try {
      const res = await this.request<any>(`/proses/perencanaan/${id}`, { method: 'DELETE' });
      this.invalidateCache('perencanaan');
      return { success: res.success ?? true, message: res.message || 'Perencanaan berhasil dihapus.' };
    } catch (err: any) {
      return { success: false, message: err.message || 'Gagal menghapus perencanaan.' };
    }
  }

  async getPengisian(perencanaanId?: number | string): Promise<Pengisian[]> {
    const fallback: Pengisian[] = [
      {
        id: 1,
        perencanaan_id: 1,
        indikator_id: 1,
        skor_auditee: 4,
        skor_auditor: 4,
        bukti_link: 'https://drive.google.com/drive/folders/vmts-if',
        catatan_auditee: 'Dokumen Renstra dan RIP lengkap ditandatangani Dekan',
        catatan_auditor: 'Valid, telah diverifikasi dokumen kurikulum dan tracer.',
        status: 'Verified',
      },
      {
        id: 2,
        perencanaan_id: 1,
        indikator_id: 2,
        skor_auditee: 4,
        skor_auditor: 3,
        bukti_link: 'https://drive.google.com/drive/folders/tatapamong-if',
        catatan_auditee: 'Laporan Monev berkala semesteran terlampir',
        catatan_auditor: 'Perlu penambahan bukti tindak lanjut hasil audit sebelumnya.',
        status: 'Revisi',
      },
    ];

    try {
      const query = perencanaanId ? `?perencanaan_id=${encodeURIComponent(String(perencanaanId))}` : '';
      const res = await this.request<any>(`/proses/pengisian${query}`);
      const data = this.extractArray<Pengisian>(res, fallback);
      if (!perencanaanId) this.setCache('pengisian', data);
      return data;
    } catch {
      const cached = this.getCached<Pengisian[]>('pengisian');
      if (perencanaanId) {
        const source = cached || fallback;
        return source.filter((item) => String(item.perencanaan_id) === String(perencanaanId));
      }
      return cached || fallback;
    }
  }

  async updateAuditeePengisian(perencanaanId: number, modulId: number, data: {
    capaian_id: number | null; kinerja: string; ukuran: string; satuan: string;
    dokumen: string; catatan_auditee: string; target_id: number | null;
  }): Promise<{ success: boolean; message: string; data?: Pengisian }> {
    const res = await this.request<{ success: boolean; message: string; data?: Pengisian }>(
      `/proses/perencanaan/${perencanaanId}/pengisian/${modulId}`,
      { method: 'PUT', body: JSON.stringify(data) },
    );
    this.invalidateCache('pengisian');
    return res;
  }

  async updateAuditorCatatan(perencanaanId: number, modulId: number, catatan: string): Promise<{ success: boolean; message: string }> {
    const res = await this.request<{ success: boolean; message: string }>(
      `/proses/perencanaan/${perencanaanId}/pengisian/${modulId}`,
      { method: 'PUT', body: JSON.stringify({ catatan_auditor: catatan }) },
    );
    this.invalidateCache('pengisian');
    return res;
  }

  async updateDeskEvaluationStatus(perencanaanId: number, status: 'Belum Dikoreksi' | 'Sudah Dikoreksi'): Promise<{ success: boolean; message: string }> {
    return this.request<{ success: boolean; message: string }>(
      `/proses/perencanaan/${perencanaanId}/desk-status`,
      { method: 'PUT', body: JSON.stringify({ status }) },
    );
  }

  async updateAuditorVisitasi(perencanaanId: number, modulId: number, data: {
    kts_obs?: string | null; catatan_lapangan?: string | null;
  }): Promise<{ success: boolean; message: string }> {
    return this.request<{ success: boolean; message: string }>(
      `/proses/visitasi/${perencanaanId}/${modulId}`,
      { method: 'PUT', body: JSON.stringify(data) },
    );
  }

  async updateAuditorVisitasiStatus(perencanaanId: number, status_visitasi: 'Oke' | 'Belum'): Promise<{ success: boolean; message: string }> {
    return this.request<{ success: boolean; message: string }>(
      `/proses/perencanaan/${perencanaanId}/visitasi-status`,
      { method: 'PUT', body: JSON.stringify({ status_visitasi }) },
    );
  }

  async getVisitasi(): Promise<Visitasi[]> {
    const fallback: Visitasi[] = [
      {
        id: 1,
        perencanaan_id: 1,
        indikator_id: 1,
        skor_visitasi: 4,
        temuan_kts_obs: 'Sesuai',
        catatan_lapangan: 'Dokumentasi bukti fisik sesuai dengan link borang.',
        rekomendasi: 'Pertahankan dan tingkatkan publikasi internasional.',
        tgl_selesai_rtm: '2024-11-10',
        status: 'Closed',
      },
      {
        id: 2,
        perencanaan_id: 1,
        indikator_id: 2,
        skor_visitasi: 3,
        temuan_kts_obs: 'OBS',
        catatan_lapangan: 'Sebagian dokumen SOP belum dilengkapi tanda tangan pimpinan.',
        rekomendasi: 'Lakukan pengesahan ulang SOP paling lambat 14 hari kerja.',
        tgl_selesai_rtm: '2024-11-15',
        status: 'Open',
      },
    ];

    try {
      const res = await this.request<any>('/proses/visitasi');
      const data = this.extractArray<Visitasi>(res, fallback);
      this.setCache('visitasi', data);
      return data;
    } catch {
      return this.getCached<Visitasi[]>('visitasi') || fallback;
    }
  }
}

export const api = new ApiClient();
