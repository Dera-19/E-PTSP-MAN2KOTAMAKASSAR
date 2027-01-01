import {
  AdminPermission,
  AkreditasiDocId,
  AkreditasiDocItem,
  AuthSession,
  CustomTemplate,
  DEFAULT_AKREDITASI_DOCS,
  CutiConfig,
  DEFAULT_PMBM_CONFIG,
  DEFAULT_TTD_CONFIG,
  FIELD_LIMITS,
  GuruStatus,
  IncomingLetter,
  LetterRequest,
  LetterShare,
  LetterShareFile,
  PmbmConfig,
  PmbmPoster,
  RequestStatus,
  RiwayatDisposisiEntry,
  RiwayatEntry,
  SavedLembarDisposisi,
  StaffMember,
  StaffProfile,
  StaffRole,
  STATUS_DITERUSKAN_GURU_WA,
  STATUS_DITERUSKAN_LANGSUNG_WA,
  TrackingKategori,
  TrackingRecord,
  TtdConfig,
} from '../types';
import { apiFetch, setAuthToken } from './apiClient';
import {
  computeNextTrackingStages,
  emailToStaffId,
  formatJenisLower,
  getLegalisasiStageText,
  getTanggalJamSekarangIndo,
  getWaLast4,
  isLegalisasiJenis,
  isMutasiMasuk,
  normalizeAdminPermissions,
  normalizeCutiConfig,
  normalizeSafeHttpUrl,
  normalizeTrackingCode,
  normalizeTtdConfig,
  parseLegalisasiMeta,
  PublicServiceCode,
  truncate,
} from './letterLogic';

// ==================== LIVE POLLING & INSTANT REFRESH BUS ====================
type SubscriptionChannel =
  | 'staff'
  | 'profiles'
  | 'letters'
  | 'requests'
  | 'templates'
  | 'ttd'
  | 'cuti'
  | 'shares'
  | 'pmbmConfig'
  | 'pmbmPosters'
  | 'visits';

const listenersByChannel = new Map<SubscriptionChannel, Set<() => void>>();
const POLL_INTERVAL_MS = 8000;

function notifyChannel(channel: SubscriptionChannel): void {
  const set = listenersByChannel.get(channel);
  if (!set) return;
  set.forEach((fn) => fn());
}

function createPolledSubscription<T>(
  channel: SubscriptionChannel,
  fetcher: () => Promise<T>,
  onData: (data: T) => void,
  onError?: (err: unknown) => void,
  intervalMs = POLL_INTERVAL_MS
): () => void {
  let active = true;
  let inFlight = false;

  const run = async () => {
    if (!active || inFlight) return;
    inFlight = true;
    try {
      const data = await fetcher();
      if (active) onData(data);
    } catch (err) {
      if (active) onError?.(err);
    } finally {
      inFlight = false;
    }
  };

  let set = listenersByChannel.get(channel);
  if (!set) {
    set = new Set();
    listenersByChannel.set(channel, set);
  }
  const trigger = () => {
    void run();
  };
  set.add(trigger);

  void run();

  const timer = window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      void run();
    }
  }, intervalMs);

  const onVisible = () => {
    if (document.visibilityState === 'visible') {
      void run();
    }
  };
  document.addEventListener('visibilitychange', onVisible);

  return () => {
    active = false;
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', onVisible);
    const current = listenersByChannel.get(channel);
    if (current) {
      current.delete(trigger);
      if (current.size === 0) listenersByChannel.delete(channel);
    }
  };
}

// ==================== SERVER-SIDE AUTH ====================
export async function fetchAuthStatus(): Promise<{ adminSetupRequired: boolean }> {
  return apiFetch<{ adminSetupRequired: boolean }>('/api/auth/status');
}

export async function setupInitialAdmin(
  password: string,
  name = 'Admin TU'
): Promise<AuthSession> {
  const res = await apiFetch<{ token: string; session: AuthSession }>('/api/auth/setup-admin', {
    method: 'POST',
    body: JSON.stringify({ password, name }),
  });
  setAuthToken(res.token);
  return res.session;
}

export async function loginWithPassword(
  email: string,
  password: string
): Promise<AuthSession> {
  const res = await apiFetch<{ token: string; session: AuthSession }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
  });
  setAuthToken(res.token);
  return res.session;
}

export async function logoutServer(): Promise<void> {
  try {
    await apiFetch('/api/auth/logout', { method: 'POST' });
  } catch {
    // Always clear client token even if offline
  } finally {
    setAuthToken(null);
  }
}

export async function changeOwnPassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  await apiFetch('/api/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

// ==================== STAFF RBAC ====================
export async function getStaffMemberByEmail(email: string): Promise<StaffMember | null> {
  const target = email.trim().toLowerCase();
  if (!target) return null;
  const res = await apiFetch<{ items: StaffMember[] }>('/api/staff');
  return res.items.find((s) => s.email.toLowerCase() === target) || null;
}

export function subscribeStaff(
  onData: (items: StaffMember[]) => void,
  onError: (err: unknown) => void
) {
  return createPolledSubscription(
    'staff',
    async () => {
      const res = await apiFetch<{ items: StaffMember[] }>('/api/staff');
      return res.items.sort((a, b) => a.name.localeCompare(b.name));
    },
    onData,
    onError
  );
}

export async function createStaffMember(
  email: string,
  name: string,
  role: StaffRole,
  permissions?: AdminPermission[],
  password?: string
): Promise<StaffMember> {
  const cleanEmail = truncate(email.toLowerCase(), FIELD_LIMITS.email);
  const cleanName = truncate(name, FIELD_LIMITS.staffName);
  const cleanPermissions = role === 'admin_terbatas' ? normalizeAdminPermissions(permissions) : [];
  const res = await apiFetch<{ item: StaffMember }>('/api/staff', {
    method: 'POST',
    body: JSON.stringify({
      email: cleanEmail,
      name: cleanName,
      role,
      permissions: cleanPermissions,
      password: password || undefined,
    }),
  });
  notifyChannel('staff');
  return res.item;
}

export async function updateStaffMemberRole(
  id: string,
  name: string,
  role: StaffRole,
  permissions?: AdminPermission[],
  password?: string
): Promise<void> {
  const cleanPermissions = role === 'admin_terbatas' ? normalizeAdminPermissions(permissions) : [];
  await apiFetch(`/api/staff/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({
      name: truncate(name, FIELD_LIMITS.staffName),
      role,
      permissions: cleanPermissions,
      password: password || undefined,
    }),
  });
  notifyChannel('staff');
}

export async function deleteStaffMember(id: string): Promise<void> {
  await apiFetch(`/api/staff/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  notifyChannel('staff');
  notifyChannel('profiles');
}

// ==================== STAFF PROFILES ====================
export async function getStaffProfileByEmail(email: string): Promise<StaffProfile | null> {
  const staffId = emailToStaffId(email);
  if (!staffId) return null;
  const res = await apiFetch<{ item: StaffProfile | null }>(
    `/api/profiles/${encodeURIComponent(staffId)}`
  );
  return res.item || null;
}

export function subscribeStaffProfiles(
  onData: (items: StaffProfile[]) => void,
  onError: (err: unknown) => void
) {
  return createPolledSubscription(
    'profiles',
    async () => {
      const res = await apiFetch<{ items: StaffProfile[] }>('/api/profiles');
      return res.items;
    },
    onData,
    onError
  );
}

export async function saveStaffProfile(
  profile: Omit<StaffProfile, 'createdAt' | 'updatedAt'>
): Promise<StaffProfile> {
  const cleanEmail = truncate(profile.email.toLowerCase(), FIELD_LIMITS.email);
  const id = emailToStaffId(cleanEmail);
  const res = await apiFetch<{ item: StaffProfile }>(`/api/profiles/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify({
      ...profile,
      email: cleanEmail,
    }),
  });
  notifyChannel('profiles');
  return res.item;
}

export async function deleteStaffProfile(id: string): Promise<void> {
  try {
    await apiFetch(`/api/profiles/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    notifyChannel('profiles');
  } catch {
    // Non-fatal cleanup when deleting staff account
  }
}

// ==================== INCOMING LETTERS ====================
export async function createIncomingLetter(
  letter: Omit<IncomingLetter, 'createdAt' | 'updatedAt'>,
  options?: { serviceCode?: Extract<PublicServiceCode, 'MSK' | 'MTS'>; date?: Date }
): Promise<string> {
  const isMutasi = isMutasiMasuk(letter);
  const serviceCode: Extract<PublicServiceCode, 'MSK' | 'MTS'> =
    options?.serviceCode || (isMutasi ? 'MTS' : 'MSK');
  const res = await apiFetch<{ kodeReg: string; id: string }>('/api/letters', {
    method: 'POST',
    body: JSON.stringify({
      ...letter,
      serviceCode,
    }),
  });
  notifyChannel('letters');
  return res.kodeReg;
}

export function subscribeIncomingLetters(
  onData: (items: IncomingLetter[]) => void,
  onError: (err: unknown) => void
) {
  return createPolledSubscription(
    'letters',
    async () => {
      const res = await apiFetch<{ items: IncomingLetter[] }>('/api/letters');
      return res.items.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    },
    onData,
    onError
  );
}

export async function updateLetterNomor(id: string, nomorAngka: string): Promise<string> {
  const res = await apiFetch<{ nomorMadrasah: string }>(
    `/api/letters/${encodeURIComponent(id)}/nomor`,
    {
      method: 'PATCH',
      body: JSON.stringify({ nomorAngka }),
    }
  );
  notifyChannel('letters');
  return res.nomorMadrasah;
}

export async function updateLetterTindakLanjut(
  id: string,
  changes: {
    tujuan?: string;
    status: string;
    keputusanStatus?: IncomingLetter['keputusanStatus'];
    keputusanOleh?: string;
    keputusanTanggal?: string;
    keputusanCatatan?: string;
    balasanAdminOleh?: string;
    balasanAdminPesan?: string;
    balasanAdminTanggal?: string;
    instansi?: string;
    bidangLomba?: string;
    bidangLombaLainnya?: string;
    tingkatLomba?: string;
    batasPendaftaran?: string;
    guruWa?: string;
    guruWaSentAt?: string;
    shareToken?: string;
    guruStatus?: GuruStatus;
    guruAlasan?: string;
    guruKonfirmasiAt?: string;
    lembarDisposisi?: SavedLembarDisposisi;
    riwayat: RiwayatEntry[];
    riwayat_disposisi?: RiwayatDisposisiEntry[];
  },
  _isAdmin: boolean,
  _allowLeaderDirect = false
): Promise<void> {
  await apiFetch(`/api/letters/${encodeURIComponent(id)}/tindak-lanjut`, {
    method: 'PATCH',
    body: JSON.stringify(changes),
  });
  notifyChannel('letters');
}

export async function saveLembarDisposisi(
  id: string,
  data: SavedLembarDisposisi,
  riwayat?: RiwayatEntry[]
): Promise<void> {
  await apiFetch(`/api/letters/${encodeURIComponent(id)}/disposisi`, {
    method: 'PATCH',
    body: JSON.stringify({ data, riwayat }),
  });
  notifyChannel('letters');
}

export async function deleteIncomingLetter(id: string): Promise<void> {
  await apiFetch(`/api/letters/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  notifyChannel('letters');
}

// ==================== OUTGOING LETTER REQUESTS & LEGALISASI ====================
export async function createLetterRequest(
  req: Omit<LetterRequest, 'createdAt' | 'updatedAt'>,
  options?: { serviceCode?: Extract<PublicServiceCode, 'SRT' | 'LGL'>; date?: Date }
): Promise<string> {
  const isLegalisasi = isLegalisasiJenis(req.jenis);
  const serviceCode: Extract<PublicServiceCode, 'SRT' | 'LGL'> =
    options?.serviceCode || (isLegalisasi ? 'LGL' : 'SRT');
  const legMeta = isLegalisasi ? parseLegalisasiMeta(req) : null;
  const tahap1Label = legMeta
    ? getLegalisasiStageText(1, legMeta)
    : `Pemohon telah mengajukan permohonan ${formatJenisLower(req.jenis)}`;

  const res = await apiFetch<{ kodeReg: string; id: string }>('/api/requests', {
    method: 'POST',
    body: JSON.stringify({
      ...req,
      serviceCode,
      tahap1Label,
      jumlahRangkap: legMeta?.jumlahRangkap ?? req.jumlahRangkap ?? '',
      mekanismePengambilan: legMeta?.mekanismePengambilan ?? req.mekanismePengambilan ?? '',
    }),
  });
  notifyChannel('requests');
  return res.kodeReg;
}

export function subscribeLetterRequests(
  onData: (items: LetterRequest[]) => void,
  onError: (err: unknown) => void
) {
  return createPolledSubscription(
    'requests',
    async () => {
      const res = await apiFetch<{ items: LetterRequest[] }>('/api/requests');
      return res.items.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    },
    onData,
    onError
  );
}

export async function updateLetterRequestNomor(
  id: string,
  noUrut: string,
  kodeKlasifikasi: string,
  bulanTahun: string
): Promise<void> {
  await apiFetch(`/api/requests/${encodeURIComponent(id)}/nomor`, {
    method: 'PATCH',
    body: JSON.stringify({
      noUrut: truncate(noUrut, FIELD_LIMITS.noUrut),
      kodeKlasifikasi: truncate(kodeKlasifikasi, FIELD_LIMITS.kodeKlasifikasi),
      bulanTahun: truncate(bulanTahun, FIELD_LIMITS.bulanTahun),
    }),
  });
  notifyChannel('requests');
}

export async function updateLetterRequestStatus(
  id: string,
  status: RequestStatus,
  proof?: {
    buktiKirimName?: string;
    buktiKirimType?: string;
    buktiKirimData?: string;
    nomorResi?: string;
    hasilSuratName?: string;
    hasilSuratType?: string;
    hasilSuratData?: string;
  }
): Promise<void> {
  await apiFetch(`/api/requests/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status, proof }),
  });
  notifyChannel('requests');
}

export async function updateLetterRequestHasilSurat(
  id: string,
  file: {
    hasilSuratName: string;
    hasilSuratType: string;
    hasilSuratData: string;
  }
): Promise<void> {
  await apiFetch(`/api/requests/${encodeURIComponent(id)}/hasil`, {
    method: 'PATCH',
    body: JSON.stringify(file),
  });
  notifyChannel('requests');
}

export async function deleteLetterRequest(id: string): Promise<void> {
  await apiFetch(`/api/requests/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  notifyChannel('requests');
}

// ==================== CUSTOM TEMPLATES ====================
export async function fetchTemplatesOnce(): Promise<CustomTemplate[]> {
  const res = await apiFetch<{ items?: CustomTemplate[] }>('/api/templates');
  return Array.isArray(res?.items) ? res.items : [];
}

export function subscribeTemplates(
  onData: (items: CustomTemplate[]) => void,
  onError: (err: unknown) => void
) {
  return createPolledSubscription(
    'templates',
    fetchTemplatesOnce,
    onData,
    onError,
    30000
  );
}

export async function saveCustomTemplate(
  tpl: Omit<CustomTemplate, 'createdAt' | 'updatedAt'>,
  _isExisting: boolean
): Promise<void> {
  await apiFetch(`/api/templates/${encodeURIComponent(tpl.id)}`, {
    method: 'PUT',
    body: JSON.stringify(tpl),
  });
  notifyChannel('templates');
}

export async function deleteCustomTemplate(id: string): Promise<void> {
  await apiFetch(`/api/templates/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  notifyChannel('templates');
}

// ==================== TTD & CUTI CONFIG ====================
export function subscribeTtdConfig(
  onData: (cfg: TtdConfig) => void,
  onError: (err: unknown) => void
) {
  return createPolledSubscription(
    'ttd',
    async () => {
      const res = await apiFetch<{ item: Partial<TtdConfig> }>('/api/settings/ttd');
      return normalizeTtdConfig(res.item || DEFAULT_TTD_CONFIG);
    },
    onData,
    onError,
    30000
  );
}

export async function saveTtdConfig(cfg: TtdConfig): Promise<void> {
  const normalized = normalizeTtdConfig(cfg);
  await apiFetch('/api/settings/ttd', {
    method: 'PUT',
    body: JSON.stringify(normalized),
  });
  notifyChannel('ttd');
}

export function subscribeCutiConfig(
  onData: (cfg: CutiConfig | null) => void,
  onError: (err: unknown) => void
) {
  return createPolledSubscription(
    'cuti',
    async () => {
      const res = await apiFetch<{ item: Partial<CutiConfig> | null }>('/api/settings/cuti');
      return res.item ? normalizeCutiConfig(res.item) : null;
    },
    onData,
    onError,
    30000
  );
}

export async function saveCutiConfig(cfg: CutiConfig): Promise<void> {
  await apiFetch('/api/settings/cuti', {
    method: 'PUT',
    body: JSON.stringify(cfg),
  });
  notifyChannel('cuti');
}

// ==================== PUBLIC NON-PII TRACKING (BY 4-DIGIT WA) ====================
export async function lookupTrackingByWaLast4(rawWaLast4: string): Promise<TrackingRecord[]> {
  const last4 = getWaLast4(rawWaLast4);
  if (!last4) return [];
  const res = await apiFetch<{ items: TrackingRecord[] }>(
    `/api/tracking/${encodeURIComponent(last4)}`
  );
  return res.items.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
}

export async function syncTrackingStatus(params: {
  kodeReg: string;
  waPhone: string;
  kategori: TrackingKategori;
  jenis: string;
  nama: string;
  tujuan: string;
  status: string;
  tanggalPengajuan: string;
  updatedLabel: string;
  catatanPublik: string;
  timestamp?: number;
  jumlahRangkap?: string;
  mekanismePengambilan?: string;
  buktiKirimName?: string;
  buktiKirimType?: string;
  buktiKirimData?: string;
  nomorResi?: string;
  hasilSuratName?: string;
  hasilSuratType?: string;
  hasilSuratData?: string;
}): Promise<void> {
  const code = normalizeTrackingCode(params.kodeReg);
  const last4 = getWaLast4(params.waPhone);
  if (!code || !last4) return;
  const nowTs = params.timestamp || Date.now();
  const rawUpdated = String(params.updatedLabel || '').trim();
  const finalUpdatedLabel = truncate(
    /\d{1,2}[.:]\d{2}/.test(rawUpdated)
      ? rawUpdated
      : getTanggalJamSekarangIndo(new Date(nowTs)),
    40
  );
  const legMeta =
    params.kategori === 'LEGALISIR'
      ? parseLegalisasiMeta({
          jenis: params.jenis,
          jumlahRangkap: params.jumlahRangkap,
          mekanismePengambilan: params.mekanismePengambilan,
        })
      : null;

  const initialStatus =
    params.kategori === 'MASUK'
      ? 'Menunggu Verifikasi'
      : legMeta
        ? getLegalisasiStageText(1, legMeta)
        : `Pemohon telah mengajukan permohonan ${formatJenisLower(params.jenis)}`;

  let existing: Partial<TrackingRecord> | undefined;
  try {
    const current = await lookupTrackingByWaLast4(last4);
    existing = current.find((item) => item.kodeReg === code);
  } catch {
    existing = undefined;
  }

  const stages = computeNextTrackingStages({
    existing: existing || {
      tahap1At: params.tanggalPengajuan || finalUpdatedLabel,
      tahap2At: '',
      tahap3At: '',
      tahap4At: '',
      tahapRiwayat: [
        {
          tahap: 1,
          label: truncate(initialStatus, 140),
          waktu: params.tanggalPengajuan || finalUpdatedLabel,
        },
      ],
    },
    status: params.status,
    waktu: finalUpdatedLabel,
    initialLabel: initialStatus,
    kategori: params.kategori,
  });

  try {
    await apiFetch('/api/tracking/sync', {
      method: 'POST',
      body: JSON.stringify({
        ...params,
        kodeReg: code,
        updatedLabel: finalUpdatedLabel,
        timestamp: nowTs,
        tahap1At: stages.tahap1At,
        tahap2At: stages.tahap2At,
        tahap3At: stages.tahap3At,
        tahap4At: stages.tahap4At,
        tahapRiwayat: stages.tahapRiwayat,
      }),
    });
  } catch {
    // Non-fatal: keep staff workflow smooth
  }
}

export async function deleteTrackingByCodeAndWa(
  kodeReg: string,
  waPhone: string
): Promise<void> {
  const code = normalizeTrackingCode(kodeReg);
  const last4 = getWaLast4(waPhone);
  if (!code || !last4) return;
  try {
    await apiFetch(
      `/api/tracking/${encodeURIComponent(last4)}/${encodeURIComponent(code)}`,
      { method: 'DELETE' }
    );
  } catch {
    // Non-fatal cleanup
  }
}

// ==================== LETTER SHARES (WHATSAPP GURU) ====================
export async function publishLetterShareAndForward(
  letter: IncomingLetter,
  params: {
    token: string;
    guruWa: string;
    sentAt: string;
    disposisiOleh: string;
    disposisiCatatan: string;
    disposisiWaktu: string;
    senderLabel?: string;
    isLeaderDirect?: boolean;
  }
): Promise<void> {
  const token = truncate(params.token, FIELD_LIMITS.shareToken);
  await apiFetch('/api/shares/publish', {
    method: 'POST',
    body: JSON.stringify({
      token,
      letterId: letter.id,
      noSurat: letter.noSurat,
      nomorMadrasah: letter.nomorMadrasah,
      noSuratAsli: letter.noSuratAsli,
      tanggal: letter.tanggal,
      pengirim: letter.pengirim,
      instansi: letter.instansi,
      kontak: letter.kontak,
      perihal: letter.perihal,
      kategoriSurat: letter.kategoriSurat,
      kategoriSuratLainnya: letter.kategoriSuratLainnya,
      bidangLomba: letter.bidangLomba,
      bidangLombaLainnya: letter.bidangLombaLainnya,
      tingkatLomba: letter.tingkatLomba,
      batasPendaftaran: letter.batasPendaftaran,
      tujuan: letter.tujuan,
      disposisiOleh: params.disposisiOleh,
      disposisiCatatan: params.disposisiCatatan,
      disposisiWaktu: params.disposisiWaktu,
      guruWa: params.guruWa,
      guruWaSentAt: params.sentAt,
      fileName: letter.fileName,
      fileType: letter.fileType,
    }),
  });

  const isAlreadyDone = letter.status === 'Selesai';
  const actionLabel = params.isLeaderDirect
    ? STATUS_DITERUSKAN_LANGSUNG_WA
    : STATUS_DITERUSKAN_GURU_WA;
  const senderOleh = truncate(
    params.senderLabel || (params.isLeaderDirect ? 'Waka / Kepala TU' : 'Admin PTSP'),
    100
  );
  const completionMessage = params.isLeaderDirect
    ? `Diinfokan langsung via WA (${params.guruWa}) — Selesai.`
    : `Diteruskan ke Guru via WA (${params.guruWa}) — Selesai.`;
  const riwayatRecipient = params.isLeaderDirect
    ? `Pembina / Guru (${params.guruWa})`
    : truncate(letter.tujuan || 'Pembina / Guru', 100);
  const nextRiwayat: RiwayatEntry[] = [
    ...(Array.isArray(letter.riwayat) ? letter.riwayat : []),
    {
      oleh: senderOleh,
      aksi: actionLabel,
      ke: truncate(riwayatRecipient, 100),
      catatan: `WA: ${params.guruWa} — Otomatis Selesai`,
      tanggal: params.sentAt,
    },
  ];

  const letterChanges = isAlreadyDone
    ? {
        status: 'Selesai',
        guruWa: params.guruWa,
        guruWaSentAt: params.sentAt,
        shareToken: token,
        riwayat: nextRiwayat,
      }
    : {
        status: 'Selesai',
        keputusanStatus: 'DISETUJUI' as const,
        keputusanOleh: letter.keputusanOleh || senderOleh,
        keputusanTanggal: letter.keputusanTanggal || params.sentAt,
        keputusanCatatan:
          letter.keputusanCatatan || `${actionLabel} (WA: ${params.guruWa})`,
        balasanAdminOleh: senderOleh,
        balasanAdminTanggal: params.sentAt,
        balasanAdminPesan: completionMessage,
        guruWa: params.guruWa,
        guruWaSentAt: params.sentAt,
        shareToken: token,
        riwayat: nextRiwayat,
      };

  await updateLetterTindakLanjut(
    letter.id,
    letterChanges,
    !params.isLeaderDirect,
    Boolean(params.isLeaderDirect)
  );
  notifyChannel('shares');
}

export function subscribeLetterShares(
  onData: (items: Record<string, LetterShare>) => void,
  onError: (err: unknown) => void
) {
  return createPolledSubscription(
    'shares',
    async () => {
      const res = await apiFetch<{ items: Record<string, LetterShare> }>('/api/shares');
      return res.items || {};
    },
    onData,
    onError
  );
}

export async function fetchLetterShareByToken(token: string): Promise<LetterShare | null> {
  const clean = String(token || '').trim();
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(clean)) return null;
  const res = await apiFetch<{ item: LetterShare | null }>(
    `/api/shares/${encodeURIComponent(clean)}`
  );
  return res.item || null;
}

export async function fetchLetterShareFileByToken(token: string): Promise<LetterShareFile | null> {
  const clean = String(token || '').trim();
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(clean)) return null;
  const res = await apiFetch<{ item: LetterShareFile | null }>(
    `/api/shares/${encodeURIComponent(clean)}/file`
  );
  return res.item || null;
}

export async function submitTeacherConfirmation(
  token: string,
  params: {
    guruStatus: Exclude<GuruStatus, ''>;
    guruAlasan: string;
    guruKonfirmasiAt: string;
  }
): Promise<void> {
  const clean = String(token || '').trim();
  await apiFetch(`/api/shares/${encodeURIComponent(clean)}/confirm`, {
    method: 'PATCH',
    body: JSON.stringify(params),
  });
  notifyChannel('shares');
}

// ==================== PMBM / PPDB ====================
function normalizePmbmConfig(raw?: Partial<PmbmConfig> | null): PmbmConfig {
  const urlCheck = normalizeSafeHttpUrl(String(raw?.registrationUrl || ''));
  return {
    id: 'main',
    title:
      truncate(raw?.title || DEFAULT_PMBM_CONFIG.title, FIELD_LIMITS.pmbmTitle) ||
      DEFAULT_PMBM_CONFIG.title,
    description: truncate(
      raw?.description !== undefined ? raw.description : DEFAULT_PMBM_CONFIG.description,
      FIELD_LIMITS.pmbmDescription
    ),
    buttonLabel:
      truncate(raw?.buttonLabel || DEFAULT_PMBM_CONFIG.buttonLabel, FIELD_LIMITS.pmbmButtonLabel) ||
      DEFAULT_PMBM_CONFIG.buttonLabel,
    registrationUrl: urlCheck.ok ? urlCheck.url : '',
    isOpen: raw?.isOpen !== undefined ? Boolean(raw.isOpen) : DEFAULT_PMBM_CONFIG.isOpen,
    updatedAt: raw?.updatedAt,
  };
}

export async function fetchPmbmConfigOnce(): Promise<PmbmConfig> {
  const res = await apiFetch<{ item: Partial<PmbmConfig> }>('/api/pmbm/config');
  return normalizePmbmConfig(res.item || DEFAULT_PMBM_CONFIG);
}

export function subscribePmbmConfig(
  onData: (cfg: PmbmConfig) => void,
  onError: (err: unknown) => void
) {
  return createPolledSubscription(
    'pmbmConfig',
    fetchPmbmConfigOnce,
    onData,
    onError,
    30000
  );
}

export async function savePmbmConfig(
  cfg: Pick<PmbmConfig, 'title' | 'description' | 'buttonLabel' | 'registrationUrl' | 'isOpen'>
): Promise<PmbmConfig> {
  const urlCheck = normalizeSafeHttpUrl(cfg.registrationUrl);
  if (!urlCheck.ok) {
    throw new Error(urlCheck.error || 'Tautan pendaftaran tidak valid.');
  }
  const res = await apiFetch<{ item: PmbmConfig }>('/api/pmbm/config', {
    method: 'PUT',
    body: JSON.stringify({
      ...cfg,
      registrationUrl: urlCheck.url,
    }),
  });
  notifyChannel('pmbmConfig');
  return normalizePmbmConfig(res.item);
}

export async function fetchPmbmPostersOnce(): Promise<PmbmPoster[]> {
  const res = await apiFetch<{ items: PmbmPoster[] }>('/api/pmbm/posters');
  return res.items.sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
}

export function subscribePmbmPosters(
  onData: (items: PmbmPoster[]) => void,
  onError: (err: unknown) => void
) {
  return createPolledSubscription(
    'pmbmPosters',
    fetchPmbmPostersOnce,
    onData,
    onError,
    30000
  );
}

export async function createPmbmPoster(poster: {
  id: string;
  title: string;
  fileName: string;
  fileType: string;
  fileData: string;
  orderIndex: number;
  uploadedBy: string;
}): Promise<void> {
  await apiFetch('/api/pmbm/posters', {
    method: 'POST',
    body: JSON.stringify(poster),
  });
  notifyChannel('pmbmPosters');
}

export async function updatePmbmPosterMeta(
  id: string,
  changes: { title?: string; orderIndex?: number }
): Promise<void> {
  await apiFetch(`/api/pmbm/posters/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(changes),
  });
  notifyChannel('pmbmPosters');
}

export async function swapPmbmPosterOrder(
  a: Pick<PmbmPoster, 'id' | 'orderIndex'>,
  b: Pick<PmbmPoster, 'id' | 'orderIndex'>
): Promise<void> {
  await apiFetch('/api/pmbm/posters/swap', {
    method: 'POST',
    body: JSON.stringify({ a, b }),
  });
  notifyChannel('pmbmPosters');
}

export async function deletePmbmPoster(id: string): Promise<void> {
  await apiFetch(`/api/pmbm/posters/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  notifyChannel('pmbmPosters');
}

// ==================== PORTAL VISIT COUNTER (ADMIN-ONLY READ) ====================
export async function recordPortalVisit(): Promise<void> {
  try {
    await apiFetch('/api/visits', { method: 'POST' });
    notifyChannel('visits');
  } catch {
    // Non-fatal: do not interrupt visitor UX if DB is offline or unconfigured
  }
}

export interface DailyVisitPoint {
  date: string;
  count: number;
}

export interface VisitStatsPayload {
  count: number;
  daily: DailyVisitPoint[];
}

export function subscribeVisitStats(
  onUpdate: (stats: VisitStatsPayload) => void,
  onError?: (err: unknown) => void
): () => void {
  return createPolledSubscription(
    'visits',
    async () => {
      const res = await apiFetch<{ count: number; daily?: DailyVisitPoint[] }>('/api/visits');
      const count = typeof res.count === 'number' && Number.isFinite(res.count) ? res.count : 0;
      const daily = Array.isArray(res.daily)
        ? res.daily
            .filter((d) => d && typeof d.date === 'string' && d.date.length >= 10)
            .map((d) => ({
              date: d.date.slice(0, 10),
              count: typeof d.count === 'number' && Number.isFinite(d.count) ? d.count : 0,
            }))
        : [];
      return { count, daily };
    },
    onUpdate,
    onError,
    15000
  );
}

export function subscribeVisitCount(
  onUpdate: (count: number) => void,
  onError?: (err: unknown) => void
): () => void {
  return subscribeVisitStats((stats) => onUpdate(stats.count), onError);
}

// ==================== SERTIFIKAT AKREDITASI MADRASAH ====================
export async function fetchAkreditasiDocs(): Promise<AkreditasiDocItem[]> {
  try {
    const res = await apiFetch<{ items: AkreditasiDocItem[] }>('/api/akreditasi');
    if (Array.isArray(res.items) && res.items.length > 0) {
      return res.items;
    }
    return DEFAULT_AKREDITASI_DOCS;
  } catch {
    return DEFAULT_AKREDITASI_DOCS;
  }
}

export async function saveAkreditasiDoc(
  id: AkreditasiDocId,
  payload: {
    title: string;
    subtitle: string;
    fileName?: string;
    fileData?: string;
  }
): Promise<AkreditasiDocItem> {
  const res = await apiFetch<{ ok: boolean; item: AkreditasiDocItem }>(
    `/api/akreditasi/${encodeURIComponent(id)}`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    }
  );
  return res.item;
}

export async function resetAkreditasiDoc(id: AkreditasiDocId): Promise<void> {
  await apiFetch(`/api/akreditasi/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}
