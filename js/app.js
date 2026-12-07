/* KLINQ — SPA frontend. Semua data produksi wajib berasal dari GAS API. */
(function () {
  'use strict';

  const demoMode = !GAS_URL;
  const app = document.getElementById('app');
  const toastRegion = document.getElementById('toast-region');
  const cache = new Map();
  const inflight = new Map();
  const cacheTtl = 20000;
  const sessionKey = 'klinq.session';
  const demoKey = 'klinq.demo.role';
  let deferredInstallPrompt = null;
  const routeLabels = {
    '/home': 'Beranda',
    '/book': 'Buat Janji',
    '/queue': 'Cek Antrean',
    '/login': 'Masuk Staf',
    '/staff/dashboard': 'Dashboard',
    '/staff/appointments': 'Antrean & Jadwal',
    '/staff/doctor': 'Workspace Dokter',
    '/staff/content': 'Konten Publik',
    '/staff/crm': 'CRM Kontak',
    '/staff/notifications': 'Notifikasi',
    '/staff/users': 'Akun & Peran',
    '/staff/migration': 'Migrasi Data'
  };
  const state = {
    route: '/',
    version: 0,
    catalog: { doctors: [], services: [], clinic: {} },
    catalogLoading: false,
    booking: {},
    queueResult: null,
    session: readSession(),
    selectedVisit: null,
    appointments: [],
    filters: {},
    scheduleTab: 'queue',
    period: '7',
    error: ''
  };

  const iconPaths = {
    cross: '<path d="M12 5v14M5 12h14"/><circle cx="12" cy="12" r="10"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    shield: '<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z"/><path d="m9 12 2 2 4-4"/>',
    user: '<path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.4 19.4 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7l.5 3a2 2 0 0 1-.6 1.7L7.1 10.3a16 16 0 0 0 6 6l1.9-1.9a2 2 0 0 1 1.7-.6l3 .5a2 2 0 0 1 1.3 2.6z"/>',
    calendar: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8z"/><path d="M3 12h5l2-3 3 6 2-3h6"/>',
    pin: '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0z"/><circle cx="12" cy="10" r="2.5"/>',
    clockPlus: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2M19 3v4M17 5h4"/>',
    dashboard: '<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="5" rx="1"/><rect x="13" y="10" width="8" height="11" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    stethoscope: '<path d="M6 3v5a4 4 0 0 0 8 0V3M10 3v5"/><path d="M6 8a6 6 0 0 0 12 0V5"/><circle cx="18" cy="5" r="2"/><path d="M12 14v2a4 4 0 0 0 8 0v-2"/><circle cx="20" cy="13" r="2"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    chart: '<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-5 5"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
    refresh: '<path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.5 9a7 7 0 0 1 11.6-2L20 12M4 12l2.9 5a7 7 0 0 0 11.6-2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    close: '<path d="m18 6-12 12M6 6l12 12"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>'
  };

  function icon(name, extraClass) {
    return '<span class="icon ' + (extraClass || '') + '" aria-hidden="true"><svg viewBox="0 0 24 24">' + (iconPaths[name] || iconPaths.info) + '</svg></span>';
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function readSession() {
    try {
      return JSON.parse(sessionStorage.getItem(sessionKey) || 'null');
    } catch (error) {
      sessionStorage.removeItem(sessionKey);
      return null;
    }
  }

  function saveSession(session) {
    state.session = session;
    if (session) sessionStorage.setItem(sessionKey, JSON.stringify(session));
    else sessionStorage.removeItem(sessionKey);
  }

  function toast(message, type) {
    const item = document.createElement('div');
    item.className = 'toast ' + (type || 'info');
    item.setAttribute('role', type === 'error' ? 'alert' : 'status');
    item.textContent = message;
    toastRegion.appendChild(item);
    window.setTimeout(() => item.remove(), 4800);
  }

  function fetchWithTimeout(url, options) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 15000);
    return fetch(url, Object.assign({}, options || {}, { signal: controller.signal }))
      .catch(error => {
        if (error.name === 'AbortError') throw new Error('Permintaan melewati batas waktu. Periksa koneksi lalu coba lagi.');
        throw error;
      })
      .finally(() => window.clearTimeout(timer));
  }

  function setRoute(path) {
    location.hash = '#' + path;
    if (state.route === path) render();
  }

  function currentRoute() {
    const route = location.hash.replace(/^#/, '') || '/home';
    return routeLabels[route] ? route : '/home';
  }

  async function apiGet(action, params) {
    const query = Object.assign({ action: action }, params || {});
    if (demoMode) return demoGet(action, query);
    const url = new URL(GAS_URL);
    Object.keys(query).forEach(key => {
      if (query[key] !== undefined && query[key] !== '') url.searchParams.set(key, query[key]);
    });
    const cacheKey = url.toString();
    const cached = cache.get(cacheKey);
    if (cached && Date.now() - cached.at < cacheTtl) return cached.value;
    if (inflight.has(cacheKey)) return inflight.get(cacheKey);
    const request = fetchWithTimeout(url.toString(), { method: 'GET', headers: { Accept: 'application/json' } })
      .then(parseResponse)
      .then(result => normalizeApiData(action, result))
      .then(result => {
        cache.set(cacheKey, { at: Date.now(), value: result });
        return result;
      })
      .finally(() => inflight.delete(cacheKey));
    inflight.set(cacheKey, request);
    return request;
  }

  async function apiPost(action, data) {
    if (demoMode) return demoPost(action, data || {});
    const readActions = ['staff.dashboard', 'staff.catalog.get'];
    const requestData = prepareApiInput(action, data || {});
    const payload = Object.assign({ action: action, data: requestData }, state.session ? { sessionToken: state.session.token } : {});
    const cacheKey = 'post:' + action + ':' + JSON.stringify(requestData) + ':' + (state.session && state.session.user.email || '');
    const cached = readActions.indexOf(action) !== -1 ? cache.get(cacheKey) : null;
    if (cached && Date.now() - cached.at < cacheTtl) return cached.value;
    if (readActions.indexOf(action) !== -1 && inflight.has(cacheKey)) return inflight.get(cacheKey);
    const request = fetchWithTimeout(GAS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    }).then(parseResponse).then(result => normalizeApiData(action, result)).then(result => {
      if (readActions.indexOf(action) !== -1) cache.set(cacheKey, { at: Date.now(), value: result });
      else cache.clear();
      return result;
    }).finally(() => inflight.delete(cacheKey));
    if (readActions.indexOf(action) !== -1) inflight.set(cacheKey, request);
    return request;
  }

  function prepareApiInput(action, data) {
    if (action === 'staff.dashboard') {
      const end = new Date();
      const start = new Date(end.getTime());
      start.setDate(start.getDate() - Math.max(1, Number(data.period) || 7) + 1);
      const formatDate = date => [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, '0'),
        String(date.getDate()).padStart(2, '0')
      ].join('-');
      return { dari: formatDate(start), sampai: formatDate(end) };
    }
    if (action === 'staff.appointments.list') {
      return {
        date: data.date,
        serviceId: data.service,
        doctorId: data.doctor,
        status: data.status,
        query: data.query
      };
    }
    if (action === 'staff.schedules.list') {
      return {
        dokter_id: data.doctorId || data.dokter_id,
        layanan_id: data.serviceId || data.layanan_id
      };
    }
    if (action === 'doctor.note.save') {
      return {
        pendaftaran_id: data.appointmentId || data.pendaftaran_id,
        keluhan: data.complaint || data.keluhan,
        catatan_pemeriksaan: data.exam || data.catatan_pemeriksaan,
        tindakan: data.treatment || data.tindakan,
        resep: data.prescription || data.resep
      };
    }
    if (action === 'staff.queue.updateStatus') {
      return {
        antrean_id: data.queueId || data.antrean_id || data.appointmentId,
        status: data.status,
        alasan: data.reason || data.alasan
      };
    }
    if (action === 'staff.queue.cancel') {
      return {
        antrean_id: data.queueId || data.antrean_id || data.appointmentId,
        status: 'Batal',
        alasan: data.reason || data.alasan
      };
    }
    if (action === 'staff.schedules.save') {
      return {
        jadwal_id: data.scheduleId || data.jadwal_id,
        dokter_id: data.doctorId || data.dokter_id,
        layanan_id: data.serviceId || data.layanan_id,
        hari: data.day || data.hari,
        jam_mulai: data.startTime || data.jam_mulai,
        jam_selesai: data.endTime || data.jam_selesai,
        kuota: data.capacity || data.kuota,
        status: data.status
      };
    }
    if (action === 'staff.catalog.save') {
      const record = data.record || data;
      const doctor = data.kind === 'doctor' || data.jenis === 'dokter';
      return doctor ? {
        jenis: 'dokter',
        dokter_id: record.id || record.dokter_id,
        nama: record.name || record.nama,
        spesialisasi: record.specialty || record.spesialisasi,
        ringkasan_profil: record.bio || record.ringkasan_profil,
        status_publikasi: (record.status || record.status_publikasi) === 'Published' ||
          (record.status || record.status_publikasi) === 'Publik' ? 'Publik' : 'Nonaktif'
      } : {
        jenis: 'layanan',
        layanan_id: record.id || record.layanan_id,
        nama: record.name || record.nama,
        deskripsi: record.description || record.deskripsi,
        status: ['Aktif', 'Published'].indexOf(record.status) !== -1 ? 'Aktif' : 'Nonaktif'
      };
    }
    if (action === 'staff.users.save') {
      return {
        user_id: data.userId || data.user_id,
        nama: data.name || data.nama,
        email: data.email,
        peran: String(data.role || data.peran || '').replace(/-/g, '_'),
        status: data.status
      };
    }
    if (action === 'migration.scan' || action === 'migration.run') {
      return Object.assign({}, data, { confirm: action === 'migration.run' });
    }
    return data;
  }

  async function parseResponse(response) {
    if (!response.ok) throw new Error('Layanan belum dapat diakses (HTTP ' + response.status + ').');
    let result;
    try {
      result = await response.json();
    } catch (error) {
      throw new Error('Respons server tidak dapat dibaca. Coba lagi atau hubungi administrator.');
    }
    if (!result || result.success !== true) throw new Error((result && result.message) || 'Permintaan gagal diproses.');
    return result.data === undefined ? result : result.data;
  }

  function normalizeApiData(action, result) {
    if (action === 'public.bootstrap') {
      const source = result || {};
      return Object.assign({}, source, {
        doctors: (source.doctors || []).map(doctor => Object.assign({}, doctor, {
          id: doctor.id || doctor.dokter_id,
          name: doctor.name || doctor.nama,
          specialty: doctor.specialty || doctor.spesialisasi,
          bio: doctor.bio || doctor.ringkasan_profil,
          status: doctor.status || (String(doctor.status_publikasi || '').toLowerCase() === 'publik' ? 'Published' : 'Draft')
        })),
        services: (source.services || []).map(service => Object.assign({}, service, {
          id: service.id || service.layanan_id,
          name: service.name || service.nama,
          description: service.description || service.deskripsi
        }))
      });
    }
    if (action === 'public.availability') {
      const slots = Array.isArray(result) ? result : (result && result.slots) || [];
      return { slots: slots.map(slot => ({
        id: slot.id || slot.scheduleId || slot.jadwal_id,
        doctorId: slot.doctorId || slot.dokter_id || (slot.dokter && slot.dokter.dokter_id),
        doctorName: slot.doctorName || slot.namaDokter || (slot.dokter && slot.dokter.nama),
        specialty: slot.specialty || slot.spesialisasi || (slot.dokter && slot.dokter.spesialisasi),
        time: slot.time || slot.jam || slot.jam_mulai,
        available: slot.available === false || Number(slot.kuota_tersedia) === 0 ? false : true
      })) };
    }
    if (action === 'appointment.create') {
      return Object.assign({}, result, {
        referenceCode: result.referenceCode || result.reference || result.kodeReferensi,
        queueNumber: result.queueNumber || result.nomor_antrean || result.nomorAntrean,
        visitDate: result.visitDate || result.tanggal_kunjungan
      });
    }
    if (action === 'patient.queueLookup') {
      return Object.assign({}, result, {
        queueNumber: result.queueNumber || result.nomor_antrean || result.nomorAntrean,
        appointmentDate: result.appointmentDate || result.visitDate || result.tanggal_kunjungan || result.tanggal,
        service: result.service || result.layanan
      });
    }
    if (action === 'auth.googleLogin' && result && result.staff) {
      return {
        token: result.token || result.sessionToken || result.session,
        user: {
          name: result.staff.name || result.staff.nama,
          email: result.staff.email,
          role: String(result.staff.role || result.staff.peran || '').replace(/_/g, '-')
        }
      };
    }
    if (action === 'staff.dashboard' && result && !result.metrics) {
      const statuses = result.per_status || {};
      const cancelled = Number(statuses.Batal || 0) + Number(statuses['Tidak Hadir'] || 0);
      return Object.assign({}, result, {
        metrics: {
          visits: Number(result.total_kunjungan || 0),
          registrations: Number(statuses.Terdaftar || 0),
          completed: Number(statuses.Selesai || 0),
          cancelled: cancelled
        },
        trend: result.trend || [],
        days: result.days || []
      });
    }
    if (action === 'staff.appointments.list') {
      const source = Array.isArray(result) ? result : (result && result.appointments) || [];
      return {
        appointments: source.map(row => Object.assign({}, row, {
          appointmentId: row.appointmentId || row.pendaftaran_id,
          queueId: row.queueId || row.antrean_id,
          patientName: row.patientName || row.pasien?.nama || row.namaPasien,
          time: row.time || row.jam || row.jam_mulai,
          service: row.service || row.layanan?.nama || row.layanan,
          doctorName: row.doctorName || row.dokter?.nama || row.dokter,
          queueNumber: row.queueNumber || row.nomor_antrean || row.nomorAntrean
        })),
        schedules: (result && result.schedules) || []
      };
    }
    if (action === 'staff.schedules.list') {
      const schedules = Array.isArray(result) ? result : (result && result.schedules) || [];
      return { schedules: schedules.map(schedule => Object.assign({}, schedule, {
        id: schedule.id || schedule.scheduleId || schedule.jadwal_id,
        doctorId: schedule.doctorId || schedule.dokter_id,
        doctorName: schedule.doctorName || schedule.dokter_nama,
        serviceId: schedule.serviceId || schedule.layanan_id,
        service: schedule.service || schedule.layanan_nama,
        day: schedule.day || schedule.hari,
        time: schedule.time || [schedule.jam_mulai, schedule.jam_selesai].filter(Boolean).join('–'),
        startTime: schedule.startTime || schedule.jam_mulai,
        endTime: schedule.endTime || schedule.jam_selesai,
        capacity: schedule.capacity || schedule.kuota
      })) };
    }
    if (action === 'doctor.visits.list') {
      const visits = Array.isArray(result) ? result : (result && result.visits) || [];
      return { visits: visits.map(visit => Object.assign({}, visit, {
        appointmentId: visit.appointmentId || visit.pendaftaran_id,
        queueNumber: visit.queueNumber || visit.nomor_antrean,
        patientName: visit.patientName || (visit.pasien && visit.pasien.nama),
        complaint: visit.complaint || (visit.rekam_medis && visit.rekam_medis.keluhan),
        exam: visit.exam || (visit.rekam_medis && visit.rekam_medis.catatan_pemeriksaan),
        treatment: visit.treatment || (visit.rekam_medis && visit.rekam_medis.tindakan),
        prescription: visit.prescription || (visit.rekam_medis && visit.rekam_medis.resep)
      })) };
    }
    if (action === 'staff.catalog.get') {
      const source = result || {};
      return Object.assign({}, source, {
        doctors: (source.doctors || []).map(doctor => Object.assign({}, doctor, {
          id: doctor.id || doctor.dokter_id,
          name: doctor.name || doctor.nama,
          specialty: doctor.specialty || doctor.spesialisasi,
          bio: doctor.bio || doctor.ringkasan_profil,
          status: doctor.status || (String(doctor.status_publikasi || '').toLowerCase() === 'publik' ? 'Published' : 'Draft')
        })),
        services: (source.services || []).map(service => Object.assign({}, service, {
          id: service.id || service.layanan_id,
          name: service.name || service.nama,
          description: service.description || service.deskripsi
        }))
      });
    }
    if (action === 'staff.crm.list') {
      const contacts = Array.isArray(result) ? result : (result && result.contacts) || [];
      return { contacts: contacts.map(contact => Object.assign({}, contact, {
        id: contact.id || contact.kontak_id || contact.kontakId,
        name: contact.name || contact.nama,
        segment: contact.segment || contact.segmen || contact.sumber,
        preference: contact.preference || contact.statusWA || 'Belum diverifikasi',
        optOut: contact.optOut === undefined
          ? String(contact.opt_out || '').toUpperCase() !== 'TIDAK'
          : !!contact.optOut
      })) };
    }
    if (action === 'staff.users.list') {
      const users = Array.isArray(result) ? result : (result && result.users) || [];
      return { users: users.map(user => Object.assign({}, user, {
        id: user.id || user.user_id || user.userId,
        name: user.name || user.nama,
        role: user.role || String(user.peran || '').replace(/_/g, '-')
      })) };
    }
    if (action === 'migration.scan' || action === 'migration.run') {
      if (result && Array.isArray(result.sheets)) {
        return result.sheets.reduce((total, sheet) => ({
          inserted: total.inserted + Number(sheet.inserted || 0),
          updated: total.updated + Number(sheet.updated || 0),
          skipped: total.skipped + Number(sheet.skipped || 0)
        }), { inserted: 0, updated: 0, skipped: 0 });
      }
    }
    return result;
  }

  const demoCatalog = {
    clinic: { name: 'KLINQ Medical Center', address: 'Informasi alamat klinik belum diatur.', phone: 'Kontak klinik belum diatur.', email: '', hours: 'Jam layanan belum diatur.' },
    services: [
      { id: 'svc-general', name: 'Konsultasi Umum', description: 'Pemeriksaan rutin dan konsultasi kesehatan umum.' },
      { id: 'svc-cardio', name: 'Kardiologi', description: 'Konsultasi dan pemeriksaan kesehatan jantung.' },
      { id: 'svc-pediatric', name: 'Pediatri', description: 'Layanan kesehatan bayi, anak, dan remaja.' },
      { id: 'svc-derm', name: 'Dermatologi', description: 'Konsultasi kesehatan kulit.' },
      { id: 'svc-ortho', name: 'Ortopedi', description: 'Konsultasi tulang dan sendi.' },
      { id: 'svc-diagnostic', name: 'Diagnostik', description: 'Pemeriksaan penunjang sesuai jadwal.' }
    ],
    doctors: [
      { id: 'doc-1', name: 'Dokter KLINQ 01', specialty: 'Konsultasi Umum', bio: 'Profil contoh untuk pratinjau antarmuka.' },
      { id: 'doc-2', name: 'Dokter KLINQ 02', specialty: 'Kardiologi', bio: 'Profil contoh untuk pratinjau antarmuka.' },
      { id: 'doc-3', name: 'Dokter KLINQ 03', specialty: 'Pediatri', bio: 'Profil contoh untuk pratinjau antarmuka.' },
      { id: 'doc-4', name: 'Dokter KLINQ 04', specialty: 'Dermatologi', bio: 'Profil contoh untuk pratinjau antarmuka.' }
    ]
  };

  function demoGet(action, params) {
    if (action === 'public.config') return { googleClientId: '', clinic: demoCatalog.clinic };
    if (action === 'public.bootstrap') return demoCatalog;
    if (action === 'public.availability') {
      return { slots: [
        { id: 'slot-1', doctorId: 'doc-1', doctorName: 'Dokter KLINQ 01', specialty: 'Konsultasi Umum', time: '09.00', available: true },
        { id: 'slot-2', doctorId: 'doc-2', doctorName: 'Dokter KLINQ 02', specialty: 'Kardiologi', time: '10.30', available: true },
        { id: 'slot-3', doctorId: 'doc-1', doctorName: 'Dokter KLINQ 01', specialty: 'Konsultasi Umum', time: '11.00', available: false },
        { id: 'slot-4', doctorId: 'doc-3', doctorName: 'Dokter KLINQ 03', specialty: 'Pediatri', time: '14.00', available: true }
      ] };
    }
    return {};
  }

  function demoPost(action, data) {
    if (action === 'appointment.create') return { referenceCode: 'DEMO-' + Math.floor(1000 + Math.random() * 9000), queueNumber: 'A-014', visitDate: data.visitDate || 'Tanggal terpilih' };
    if (action === 'patient.queueLookup') {
      if (!data.referenceCode || !data.phone) throw new Error('Masukkan kode referensi dan nomor telepon.');
      return { referenceCode: data.referenceCode, queueNumber: 'A-014', status: 'Menunggu', appointmentDate: 'Jadwal contoh', service: 'Konsultasi Umum', estimatedWait: 'Perkiraan waktu tunggu tersedia setelah backend aktif.' };
    }
    if (action === 'patient.cancel') return { cancelled: true };
    if (action === 'auth.googleLogin') {
      const role = sessionStorage.getItem(demoKey) || 'admin';
      return { token: 'demo-session', user: { name: 'Pengguna Demo', email: 'demo@example.invalid', role: role } };
    }
    if (action === 'staff.dashboard') return {
      metrics: { visits: 0, registrations: 0, completed: 0, cancelled: 0 },
      trend: [], days: [], demo: true
    };
    if (action === 'staff.appointments.list') return { appointments: [], schedules: [] };
    if (action === 'staff.queue.callNext' || action === 'staff.queue.updateStatus' || action === 'staff.queue.cancel') return { updated: true };
    if (action === 'staff.schedules.list') return { schedules: [] };
    if (action === 'doctor.visits.list') return { visits: [] };
    if (action === 'doctor.note.save' || action === 'staff.catalog.save' || action === 'staff.crm.update') return { saved: true };
    if (action === 'staff.catalog.get') return { doctors: demoCatalog.doctors, services: demoCatalog.services };
    if (action === 'staff.crm.list') return { contacts: [] };
    if (action === 'staff.notifications.get') return { settings: { waEnabled: false, emailEnabled: false, hasFonnteToken: false, maskedToken: '' } };
    if (action === 'staff.notifications.save') return { saved: true };
    if (action === 'staff.users.list') return { users: [] };
    if (action === 'staff.users.save') return { saved: true };
    if (action === 'migration.scan') return { inserted: 0, updated: 0, skipped: 0, dryRun: true };
    if (action === 'migration.run') return { inserted: 0, updated: 0, skipped: 0 };
    throw new Error('Aksi demo tidak dikenali: ' + action);
  }

  function demoBanner() {
    return demoMode ? '<div class="demo-banner">Mode demo — data contoh tidak disimpan dan bukan data klinik.</div>' : '';
  }

  function publicHeader(active) {
    return '<header class="public-header"><div class="container nav-inner">' +
      '<a class="brand" href="#/home" aria-label="KLINQ — beranda"><span class="brand-mark">' + icon('cross') + '</span>KLINQ</a>' +
      '<nav id="public-nav" class="public-nav" aria-label="Navigasi utama">' +
      '<a href="#/home" ' + (active === 'home' ? 'aria-current="page"' : '') + '>Beranda</a>' +
      '<a href="#/home" data-scroll="services">Layanan</a><a href="#/home" data-scroll="doctors">Dokter</a>' +
      '<a href="#/home" data-scroll="about">Tentang</a><a href="#/home" data-scroll="contact">Kontak</a></nav>' +
      '<button class="btn btn-secondary" id="install-app" data-action="install-app" type="button" ' + (deferredInstallPrompt ? '' : 'hidden') + '>Pasang aplikasi</button>' +
      '<a class="btn btn-primary" href="#/book">Buat Janji ' + icon('arrow') + '</a>' +
      '<button class="menu-toggle" type="button" aria-label="Buka menu" aria-expanded="false" id="menu-toggle">' + icon('menu') + '</button>' +
      '</div></header>';
  }

  function publicFooter(clinic) {
    const c = clinic || {};
    return '<footer class="public-footer"><div class="container footer-inner">' +
      '<span>© ' + new Date().getFullYear() + ' KLINQ. Informasi layanan tunduk pada kebijakan klinik.</span>' +
      '<div class="footer-links"><a href="#/queue">Portal Pasien</a><a href="#/login">Portal Staf</a>' +
      '<a href="#/home" data-scroll="contact">Kontak</a></div></div></footer>';
  }

  function initials(name) {
    return String(name || 'K').split(/\s+/).slice(0, 2).map(part => part.charAt(0).toUpperCase()).join('');
  }

  function svgClinic() {
    return '<svg class="clinic-illustration" viewBox="0 0 480 300" role="img" aria-label="Ilustrasi dokter dan layanan klinik">' +
      '<rect x="16" y="18" width="448" height="264" rx="26" fill="#d7f0eb"/>' +
      '<circle cx="373" cy="72" r="34" fill="#b8e3dc"/><path d="M22 226c68-50 120-41 174-6s109 39 284-35v97H22z" fill="#bde3dc"/>' +
      '<rect x="50" y="90" width="149" height="139" rx="14" fill="#fff"/><rect x="68" y="111" width="112" height="10" rx="5" fill="#d7e7e5"/>' +
      '<rect x="68" y="132" width="49" height="74" rx="6" fill="#eaf8f6"/><rect x="126" y="132" width="54" height="74" rx="6" fill="#eaf8f6"/>' +
      '<path d="M102 164h24m-12-12v24" stroke="#087f78" stroke-width="8" stroke-linecap="round"/>' +
      '<circle cx="306" cy="87" r="35" fill="#f3cdb6"/><path d="M269 82c4-42 71-52 78 1-12-9-24-17-40-18-9 10-20 15-38 17" fill="#203746"/>' +
      '<path d="M252 235c1-69 17-111 56-111 42 0 60 42 61 111" fill="#fff"/><path d="M287 130l19 37 23-38m-22 38v63" fill="none" stroke="#087f78" stroke-width="9"/>' +
      '<rect x="300" y="170" width="50" height="48" rx="5" fill="#0fa99f"/><path d="M323 180v27m-13-13h26" stroke="#fff" stroke-width="5"/>' +
      '<circle cx="231" cy="242" r="8" fill="#087f78"/><circle cx="412" cy="203" r="12" fill="#78d6ce"/></svg>';
  }

  function aboutIllustration() {
    return '<svg viewBox="0 0 640 360" role="img" aria-label="Ilustrasi ruang tunggu klinik">' +
      '<rect width="640" height="360" fill="#d5efea"/><rect x="22" y="24" width="596" height="312" rx="18" fill="#f9fdfc"/>' +
      '<path d="M45 51h185v154H45z" fill="#b8e5de"/><path d="M137 51v154m-92-78h185" stroke="#fff" stroke-width="8"/>' +
      '<rect x="280" y="53" width="298" height="20" rx="8" fill="#dfeae8"/><rect x="280" y="84" width="282" height="170" rx="8" fill="#eaf8f6"/>' +
      '<rect x="300" y="104" width="111" height="130" rx="7" fill="#fff"/><rect x="425" y="104" width="117" height="130" rx="7" fill="#fff"/>' +
      '<rect x="70" y="240" width="170" height="42" rx="12" fill="#087f78"/><rect x="90" y="224" width="129" height="28" rx="12" fill="#0fa99f"/>' +
      '<path d="M83 281v24m145-24v24" stroke="#203746" stroke-width="8" stroke-linecap="round"/>' +
      '<rect x="453" y="254" width="94" height="28" rx="8" fill="#b8e3dc"/><path d="M465 281v24m70-24v24" stroke="#203746" stroke-width="7" stroke-linecap="round"/>' +
      '<circle cx="339" cy="176" r="18" fill="#087f78"/><path d="M339 166v20m-10-10h20" stroke="#fff" stroke-width="5"/></svg>';
  }

  function renderHome() {
    const version = ++state.version;
    const skeleton = '<div class="doctor-grid">' + Array.from({ length: 4 }, () => '<div class="skeleton-card"></div>').join('') + '</div>';
    app.innerHTML = demoBanner() + publicHeader('home') +
      '<main id="home-main"><section class="hero"><div class="container"><div class="hero-panel">' +
      '<div class="hero-copy"><span class="trust-pill">' + icon('shield') + ' Pelayanan rawat jalan yang tepercaya</span>' +
      '<h1>Perawatan yang tenang, mengikuti jadwal Anda.</h1>' +
      '<p>KLINQ membantu Anda terhubung dengan layanan klinik secara mudah. Ajukan janji dan pantau antrean Anda dengan aman.</p>' +
      '<div class="hero-benefits"><span>' + icon('calendar') + ' Jadwal lebih terencana</span><span>' + icon('shield') + ' Antrean pribadi</span></div></div>' +
      '<form class="hero-form" id="quick-book"><h2>Ajukan Janji</h2><p>Isi informasi awal untuk melihat jadwal yang tersedia.</p>' +
      '<div class="form-grid"><div class="field"><label for="quick-name">Nama lengkap</label><div class="input-wrap">' + icon('user') + '<input id="quick-name" name="fullName" autocomplete="name" required maxlength="100" placeholder="Nama Anda"></div></div>' +
      '<div class="field"><label for="quick-phone">Nomor telepon</label><div class="input-wrap">' + icon('phone') + '<input id="quick-phone" name="phone" type="tel" autocomplete="tel" required maxlength="18" placeholder="08xx xxxx xxxx"></div></div>' +
      '<div class="field"><label for="quick-service">Layanan</label><div class="input-wrap">' + icon('heart') + '<select id="quick-service" name="serviceId" required><option value="">Pilih layanan</option></select></div></div>' +
      '<label class="consent-field"><input type="checkbox" name="waConsent" value="yes"><span>Izinkan pengingat janji melalui WhatsApp (opsional).</span></label>' +
      '<button class="btn btn-primary btn-block" type="submit">Lanjut pilih jadwal ' + icon('arrow') + '</button></div><p class="privacy-note">Tanggal dan jadwal dipilih pada langkah berikutnya. Data Anda tidak ditampilkan secara publik.</p></form>' +
      '<div class="illustration">' + svgClinic() + '</div></div></div></section>' +
      '<section class="section" id="about"><div class="container about-grid"><div class="about-copy"><p class="eyebrow">Tentang KLINQ</p><h2>Pelayanan kesehatan yang dirancang untuk kenyamanan.</h2>' +
      '<p>Kami menghadirkan cara yang lebih jelas untuk memilih layanan, membuat janji, dan mengelola kunjungan klinik.</p><p>Informasi dokter, layanan, alamat, dan jadwal pada halaman ini mengikuti data yang disetujui klinik.</p>' +
      '<a class="btn btn-secondary" href="#/home" data-scroll="services">Jelajahi layanan ' + icon('arrow') + '</a></div><div class="about-visual">' + aboutIllustration() + '</div></div></section>' +
      '<section class="section section-aqua" id="doctors"><div class="container"><div class="section-heading"><div><p class="eyebrow">Tim Medis</p><h2>Kenali dokter kami</h2></div><p>Profil ditampilkan setelah disetujui dan dipublikasikan oleh klinik.</p></div><div id="doctor-cards">' + skeleton + '</div></div></section>' +
      '<section class="section" id="services"><div class="container"><div class="section-heading"><div><p class="eyebrow">Layanan Klinik</p><h2>Perawatan rawat jalan menyeluruh</h2></div><p>Pilih layanan untuk melihat jadwal janji yang tersedia.</p></div><div id="service-cards" class="service-grid"></div></div></section>' +
      '<section class="section section-aqua" id="contact"><div class="container"><div class="contact-panel" id="contact-panel"></div></div></section></main>' +
      publicFooter(state.catalog.clinic);
    loadCatalog(version);
  }

  async function loadCatalog(version) {
    const quick = document.getElementById('quick-service');
    try {
      const results = await Promise.all([apiGet('public.bootstrap'), apiGet('public.config')]);
      const result = results[0];
      const config = results[1] || {};
      if (version !== state.version) return;
      state.catalog = {
        doctors: Array.isArray(result.doctors) ? result.doctors : [],
        services: Array.isArray(result.services) ? result.services : [],
        clinic: Object.assign({}, result.clinic || {}, config.contact || {}, {
          name: (config.clinic && config.clinic.name) || (result.clinic && result.clinic.name) || ''
        })
      };
      if (quick) quick.innerHTML = '<option value="">Pilih layanan</option>' + state.catalog.services.map(service =>
        '<option value="' + escapeHtml(service.id || service.layanan_id) + '">' + escapeHtml(service.name || service.nama) + '</option>'
      ).join('');
      renderCatalogCards();
    } catch (error) {
      if (version !== state.version) return;
      document.getElementById('doctor-cards').innerHTML = errorBox(error.message);
      document.getElementById('service-cards').innerHTML = errorBox(error.message);
      document.getElementById('contact-panel').innerHTML = errorBox('Informasi kontak gagal dimuat.');
      toast('Informasi klinik gagal dimuat. ' + error.message, 'error');
    }
  }

  function renderCatalogCards() {
    const doctorRoot = document.getElementById('doctor-cards');
    const serviceRoot = document.getElementById('service-cards');
    if (!doctorRoot || !serviceRoot) return;
    const doctors = state.catalog.doctors;
    const services = state.catalog.services;
    doctorRoot.innerHTML = doctors.length ? '<div class="doctor-grid">' + doctors.map(doctor =>
      '<article class="doctor-card"><div class="avatar" aria-hidden="true">' + escapeHtml(initials(doctor.name || doctor.nama)) + '</div>' +
      '<h3>' + escapeHtml(doctor.name || doctor.nama) + '</h3><span class="specialty">' + escapeHtml(doctor.specialty || doctor.spesialisasi || 'Dokter') + '</span>' +
      '<p>' + escapeHtml(doctor.bio || doctor.ringkasan_profil || 'Informasi profil dokter tersedia melalui klinik.') + '</p>' +
      '<a class="btn btn-secondary" href="#/book" data-service="' + escapeHtml(doctor.serviceId || '') + '">Lihat profil / jadwal</a></article>'
    ).join('') + '</div>' : '<div class="empty-state"><div class="empty-icon">' + icon('users') + '</div><p>Belum ada profil dokter yang dipublikasikan.</p></div>';
    serviceRoot.innerHTML = services.length ? services.map((service, index) =>
      '<article class="service-card"><div class="service-icon">' + icon(['heart', 'chart', 'users', 'shield', 'plus', 'file'][index % 6]) + '</div>' +
      '<h3>' + escapeHtml(service.name || service.nama) + '</h3><p>' + escapeHtml(service.description || service.deskripsi || 'Informasi layanan dapat ditanyakan kepada klinik.') + '</p>' +
      '<a class="btn btn-ghost" href="#/book" data-service="' + escapeHtml(service.id || service.layanan_id) + '">Buat janji ' + icon('arrow') + '</a></article>'
    ).join('') : '<div class="empty-state"><div class="empty-icon">' + icon('heart') + '</div><p>Belum ada layanan yang dipublikasikan.</p></div>';
    const clinic = state.catalog.clinic || {};
    document.getElementById('contact-panel').innerHTML =
      '<div class="contact-item"><div class="service-icon">' + icon('pin') + '</div><div><h3>Alamat Klinik</h3><p>' + escapeHtml(clinic.address || clinic.alamat || 'Informasi alamat belum tersedia.') + '</p></div></div>' +
      '<div class="contact-item"><div class="service-icon">' + icon('phone') + '</div><div><h3>Kontak</h3><p>' + escapeHtml(clinic.phone || clinic.telepon || 'Informasi kontak belum tersedia.') + (clinic.email ? '<br>' + escapeHtml(clinic.email) : '') + '</p></div></div>' +
      '<div class="contact-item"><div class="service-icon">' + icon('clock') + '</div><div><h3>Jam Layanan</h3><p>' + escapeHtml(clinic.hours || clinic.jamLayanan || 'Jam layanan belum tersedia.') + '</p></div></div>';
  }

  function errorBox(message) {
    return '<div class="error-panel" role="alert">' + escapeHtml(message) + '</div>';
  }

  function renderBooking() {
    state.booking = state.booking || {};
    const b = state.booking;
    if (!b.step) b.step = 1;
    if (!state.catalog.services.length && !state.catalogLoading) {
      state.catalogLoading = true;
      apiGet('public.bootstrap').then(result => {
        state.catalog = { doctors: result.doctors || [], services: result.services || [], clinic: result.clinic || {} };
        state.catalogLoading = false;
        if (state.route === '/book') renderBooking();
      }).catch(error => {
        state.catalogLoading = false;
        toast('Daftar layanan gagal dimuat. ' + error.message, 'error');
      });
    }
    app.innerHTML = demoBanner() + '<div class="patient-page"><header class="patient-topbar"><div class="container">' +
      '<a class="brand patient-brand" href="#/home"><span class="brand-mark">' + icon('heart') + '</span><span>KLINQ<small>Pemesanan Janji Pasien</small></span></a>' +
      '<a class="btn btn-ghost" href="#/home">' + icon('close') + ' Batal</a></div></header>' +
      '<main class="patient-content"><div class="narrow"><ol class="steps">' +
      ['Kontak & Layanan', 'Tanggal & Jadwal', 'Tinjau & Konfirmasi'].map((label, index) => {
        const n = index + 1;
        return '<li class="step ' + (b.step === n ? 'active' : b.step > n ? 'done' : '') + '"><span class="step-number">' + (b.step > n ? '✓' : n) + '</span><span>Langkah ' + n + '<br>' + label + '</span></li>';
      }).join('') + '</ol>' + renderBookingStep(b) + '<p class="privacy-note">' + icon('shield') + ' Data pribadi hanya digunakan untuk mengelola janji dan antrean Anda.</p></div></main></div>';
    if (b.step === 2) loadAvailability(b);
  }

  function renderBookingStep(b) {
    if (b.step === 1) return '<form id="booking-contact" class="booking-card"><div class="booking-head"><div><p class="eyebrow">Langkah 1 dari 3</p><h1>Mulai dengan informasi Anda</h1><p>Pilih layanan dan kami akan menampilkan jadwal yang tersedia.</p></div></div>' +
      '<div class="form-grid" style="margin-top:20px"><div class="field"><label for="booking-name">Nama lengkap</label><input id="booking-name" name="fullName" required maxlength="100" autocomplete="name" value="' + escapeHtml(b.fullName || '') + '"></div>' +
      '<div class="field"><label for="booking-phone">Nomor telepon</label><input id="booking-phone" name="phone" type="tel" required maxlength="18" autocomplete="tel" placeholder="08xx xxxx xxxx" value="' + escapeHtml(b.phone || '') + '"></div>' +
      '<div class="field"><label for="booking-service">Layanan / Departemen</label><select id="booking-service" name="serviceId" required><option value="">Pilih layanan</option>' + state.catalog.services.map(s => '<option value="' + escapeHtml(s.id || s.layanan_id) + '" ' + ((b.serviceId === (s.id || s.layanan_id)) ? 'selected' : '') + '>' + escapeHtml(s.name || s.nama) + '</option>').join('') + '</select></div>' +
      '<label class="consent-field"><input type="checkbox" name="waConsent" value="yes" ' + (b.waConsent === 'yes' ? 'checked' : '') + '><span>Izinkan pengingat janji melalui WhatsApp (opsional).</span></label></div>' +
      '<div class="booking-actions"><a class="btn btn-secondary" href="#/home">Kembali</a><button class="btn btn-primary" type="submit">Lanjut ke jadwal ' + icon('arrow') + '</button></div></form>';
    if (b.step === 2) return '<section class="booking-card"><div class="booking-head"><div><p class="eyebrow">Langkah 2 dari 3</p><h1>Pilih tanggal, dokter & waktu</h1><p>Pilih jadwal yang sesuai. Slot penuh tidak dapat dipilih.</p></div><div class="selected-service">' + escapeHtml(b.serviceName || 'Layanan') + '</div></div>' +
      '<div style="padding-top:18px"><div class="field"><label for="visit-date">Tanggal kunjungan</label><input id="visit-date" type="date" min="' + new Date().toISOString().slice(0,10) + '" value="' + escapeHtml(b.visitDate || '') + '"></div>' +
      '<div id="availability-list" style="margin-top:18px"><div class="skeleton-card"></div></div></div>' +
      '<div class="booking-actions"><button class="btn btn-secondary" data-action="booking-back" type="button">← Kembali</button><button class="btn btn-primary" data-action="booking-next" type="button" ' + (!b.scheduleId ? 'disabled' : '') + '>Lanjutkan ' + icon('arrow') + '</button></div></section>';
    return '<section class="booking-card"><div class="booking-head"><div><p class="eyebrow">Langkah 3 dari 3</p><h1>Tinjau dan konfirmasi</h1><p>Pastikan detail janji Anda sudah benar.</p></div></div>' +
      '<div class="card" style="margin-top:18px;box-shadow:none"><div class="queue-detail"><span>Nama</span><strong>' + escapeHtml(b.fullName) + '</strong></div>' +
      '<div class="queue-detail"><span>Kontak</span><strong>' + escapeHtml(b.phone) + '</strong></div><div class="queue-detail"><span>Layanan</span><strong>' + escapeHtml(b.serviceName) + '</strong></div>' +
      '<div class="queue-detail"><span>Dokter</span><strong>' + escapeHtml(b.doctorName) + '</strong></div><div class="queue-detail"><span>Tanggal & waktu</span><strong>' + escapeHtml(b.visitDate) + ' · ' + escapeHtml(b.time) + '</strong></div></div>' +
      '<div class="booking-actions"><button class="btn btn-secondary" data-action="booking-back" type="button">← Kembali</button><button class="btn btn-primary" data-action="booking-submit" type="button">Konfirmasi Janji</button></div></section>';
  }

  async function loadAvailability(booking) {
    const root = document.getElementById('availability-list');
    if (!root) return;
    const date = booking.visitDate || new Date(Date.now() + 86400000).toISOString().slice(0,10);
    booking.visitDate = date;
    const dateField = document.getElementById('visit-date');
    if (dateField) dateField.value = date;
    try {
      const result = await apiGet('public.availability', { serviceId: booking.serviceId, date: date });
      if (state.route !== '/book' || booking.step !== 2) return;
      const slots = result.slots || [];
      root.innerHTML = '<div class="field"><label>Dokter dan slot tersedia</label></div>' +
        (slots.length ? '<div class="doctor-options">' + slots.map((slot, index) =>
          '<button class="doctor-option" type="button" data-slot="' + escapeHtml(slot.id || slot.scheduleId || slot.jadwal_id) + '" data-doctor="' + escapeHtml(slot.doctorName || slot.namaDokter || '') + '" data-time="' + escapeHtml(slot.time || slot.jam || '') + '" aria-pressed="' + ((booking.scheduleId === (slot.id || slot.scheduleId || slot.jadwal_id)) ? 'true' : 'false') + '" ' + (slot.available === false ? 'disabled' : '') + '>' +
          '<span class="avatar">' + escapeHtml(initials(slot.doctorName || slot.namaDokter || 'D')) + '</span><span><strong>' + escapeHtml(slot.doctorName || slot.namaDokter || 'Dokter') + '</strong><small>' + escapeHtml(slot.specialty || slot.spesialisasi || '') + ' · ' + escapeHtml(slot.time || slot.jam || '') + (slot.available === false ? ' · Penuh' : '') + '</small></span></button>'
        ).join('') + '</div>' : '<div class="empty-state"><div class="empty-icon">' + icon('calendar') + '</div><p>Belum ada jadwal untuk tanggal ini. Silakan pilih tanggal lain.</p></div>');
      document.querySelector('[data-action="booking-next"]').disabled = !booking.scheduleId;
    } catch (error) {
      root.innerHTML = errorBox('Jadwal gagal dimuat: ' + error.message);
      toast('Tidak dapat memuat jadwal. ' + error.message, 'error');
    }
  }

  function renderQueuePage() {
    app.innerHTML = demoBanner() + '<div class="patient-page"><header class="patient-topbar"><div class="container">' +
      '<a class="brand" href="#/home"><span class="brand-mark">' + icon('heart') + '</span>KLINQ</a><a class="btn btn-secondary" href="#/home">← Kembali</a></div></header>' +
      '<main class="patient-content"><div class="narrow"><div style="text-align:center;margin:25px 0 22px"><span class="trust-pill">' + icon('shield') + ' Pengecekan Antrean Pribadi</span>' +
      '<h1 style="font-size:32px">Cek status antrean</h1><p class="muted">Masukkan kode referensi dan nomor telepon untuk melihat janji Anda. Informasi pasien lain tidak ditampilkan.</p></div>' +
      '<div class="queue-lookup-grid"><form class="card" id="queue-form"><h2 style="font-size:20px">Verifikasi janji</h2><p class="muted small">Kedua kolom diperlukan untuk menjaga privasi.</p>' +
      '<div class="form-grid"><div class="field"><label for="queue-ref">Kode referensi</label><input id="queue-ref" name="referenceCode" required autocomplete="off"></div>' +
      '<div class="field"><label for="queue-phone">Nomor telepon</label><input id="queue-phone" name="phone" type="tel" required autocomplete="tel"></div>' +
      '<button class="btn btn-primary btn-block" type="submit">' + icon('search') + ' Cek status</button></div><p class="privacy-note">Kode dan nomor telepon diverifikasi di server. Detail antrean hanya ditampilkan setelah cocok.</p></form>' +
      '<section class="card" id="queue-result" aria-live="polite">' + (state.queueResult ? queueCard(state.queueResult) : '<div class="empty-state"><div class="empty-icon">' + icon('clock') + '</div><p>Status antrean akan muncul setelah verifikasi.</p></div>') + '</section></div></div></main>' +
      publicFooter(state.catalog.clinic);
  }

  function queueCard(result) {
    const status = String(result.status || 'Menunggu');
    return '<p class="eyebrow">Janji terverifikasi <span class="status ' + statusClass(status) + '">' + escapeHtml(status) + '</span></p>' +
      '<div class="queue-number-panel"><span class="small muted">Nomor antrean Anda</span><strong class="queue-number">' + escapeHtml(result.queueNumber || result.nomorAntrean || '—') + '</strong>' +
      '<span class="small muted">' + escapeHtml(result.estimatedWait || result.perkiraan || '') + '</span></div>' +
      '<div class="queue-details"><div class="queue-detail"><span>Tanggal</span><strong>' + escapeHtml(result.appointmentDate || result.tanggal || '—') + '</strong></div>' +
      '<div class="queue-detail"><span>Layanan</span><strong>' + escapeHtml(result.service || result.layanan || '—') + '</strong></div></div>' +
      (['menunggu', 'terdaftar'].indexOf(status.toLowerCase()) >= 0 ? '<button class="btn btn-danger btn-block" data-action="cancel-own" type="button" style="margin-top:16px">Batalkan janji</button>' : '');
  }

  function statusClass(status) {
    const s = String(status || '').toLowerCase();
    if (s.includes('panggil')) return 'status-called';
    if (s.includes('layanan')) return 'status-service';
    if (s.includes('selesai')) return 'status-done';
    if (s.includes('batal')) return 'status-cancelled';
    if (s.includes('hadir')) return 'status-absent';
    return 'status-waiting';
  }

  function staffShell(content, active) {
    const user = state.session && state.session.user || {};
    const nav = [
      ['/staff/dashboard', 'dashboard', 'Dashboard'],
      ['/staff/appointments', 'calendar', 'Antrean & Jadwal'],
      ['/staff/doctor', 'stethoscope', 'Workspace Dokter'],
      ['/staff/content', 'file', 'Konten Publik'],
      ['/staff/crm', 'users', 'CRM Kontak'],
      ['/staff/notifications', 'phone', 'Notifikasi'],
      ['/staff/users', 'users', 'Akun & Peran'],
      ['/staff/migration', 'refresh', 'Migrasi Data']
    ];
    const allowed = nav.filter(item => {
      if (item[0] === '/staff/appointments') return ['admin', 'owner'].includes(String(user.role || '').toLowerCase());
      if (item[0] === '/staff/doctor') return ['dokter', 'doctor', 'admin'].includes(String(user.role || '').toLowerCase());
      if (item[0] === '/staff/content' || item[0] === '/staff/crm' || item[0] === '/staff/notifications' || item[0] === '/staff/users' || item[0] === '/staff/migration') return ['admin', 'owner'].includes(String(user.role || '').toLowerCase());
      return true;
    });
    return demoBanner() + '<div class="staff-shell"><aside class="staff-sidebar" id="staff-sidebar"><div><a class="brand" href="#/staff/dashboard"><span class="brand-mark">' + icon('heart') + '</span><span>KLINQ<small>Portal Staf</small></span></a>' +
      '<nav class="staff-nav" aria-label="Navigasi portal staf">' + allowed.map(item => '<a href="#' + item[0] + '" ' + (item[0] === active ? 'aria-current="page"' : '') + '>' + icon(item[1]) + item[2] + '</a>').join('') + '</nav></div>' +
      '<div class="sidebar-bottom"><button class="sidebar-action" data-action="logout" type="button">' + icon('logout') + ' Keluar</button></div></aside>' +
      '<button class="mobile-backdrop" id="mobile-backdrop" aria-label="Tutup menu" type="button"></button><main class="staff-main"><div class="staff-content">' +
      '<header class="staff-header"><div style="display:flex;align-items:flex-start;gap:12px"><button class="mobile-menu-btn" id="mobile-menu" type="button" aria-label="Buka navigasi">' + icon('menu') + '</button><div><h1>' + escapeHtml(routeLabels[active] || 'Portal Staf') + '</h1><p>' + escapeHtml(user.name || user.nama || 'Staf KLINQ') + ' · ' + escapeHtml(user.role || 'Staf') + '</p></div></div>' +
      '<div class="staff-tools"><span class="small muted">' + new Date().toLocaleDateString('id-ID', { dateStyle: 'medium' }) + '</span></div></header>' + content + '</div></main></div>';
  }

  function requireStaff() {
    if (!state.session) {
      setRoute('/login');
      return false;
    }
    return true;
  }

  function renderLogin() {
    app.innerHTML = demoBanner() + publicHeader('') + '<main class="section section-aqua" style="min-height:calc(100vh - 130px)"><div class="narrow">' +
      '<section class="card" style="max-width:520px;margin:20px auto;padding:28px"><p class="eyebrow">Portal staf KLINQ</p><h1 style="font-size:30px">Masuk dengan akun terverifikasi</h1>' +
      '<p class="muted">Akses staf dibatasi berdasarkan peran yang telah disetujui klinik. Login menggunakan Google; tidak ada kata sandi klinik yang disimpan di browser.</p>' +
      '<div id="google-button" style="margin:22px 0"></div><div id="login-message" class="small muted" aria-live="polite"></div>' +
      (demoMode ? '<hr style="border:0;border-top:1px solid var(--border);margin:20px 0"><p class="small muted">Mode demo lokal: pilih peran untuk melihat contoh tampilan. Ini tidak memberikan akses ke data klinik.</p><div class="form-grid">' +
        '<button class="btn btn-secondary" data-demo-role="admin">Lihat sebagai Admin demo</button><button class="btn btn-secondary" data-demo-role="dokter">Lihat sebagai Dokter demo</button><button class="btn btn-secondary" data-demo-role="kepala-klinik">Lihat sebagai Kepala Klinik demo</button></div>' : '') +
      '</section></div></main>' + publicFooter(state.catalog.clinic);
    if (!demoMode) setupGoogleLogin();
  }

  async function setupGoogleLogin() {
    const target = document.getElementById('google-button');
    const message = document.getElementById('login-message');
    try {
      const config = await apiGet('public.config');
      if (!config.googleClientId) {
        message.textContent = 'Login belum dikonfigurasi. Administrator perlu mengisi GOOGLE_CLIENT_ID di Script Properties.';
        return;
      }
      if (!window.google || !window.google.accounts) {
        await new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.src = 'https://accounts.google.com/gsi/client';
          script.async = true;
          script.onload = resolve;
          script.onerror = () => reject(new Error('Komponen login Google gagal dimuat.'));
          document.head.appendChild(script);
        });
      }
      window.google.accounts.id.initialize({
        client_id: config.googleClientId,
        callback: async response => {
          try {
            const result = await apiPost('auth.googleLogin', { idToken: response.credential });
            saveSession({ token: result.token || result.sessionToken, user: result.user });
            toast('Login berhasil.', 'success');
            setRoute('/staff/dashboard');
          } catch (error) {
            toast('Login ditolak. ' + error.message, 'error');
          }
        }
      });
      window.google.accounts.id.renderButton(target, { theme: 'outline', size: 'large', shape: 'rectangular', text: 'signin_with', width: 320 });
    } catch (error) {
      message.textContent = error.message;
      toast('Login tidak dapat disiapkan. ' + error.message, 'error');
    }
  }

  async function protectedData(action, data) {
    if (!state.session || !state.session.token) throw new Error('Sesi staf tidak tersedia. Silakan masuk kembali.');
    return apiPost(action, data || {});
  }

  async function renderDashboard() {
    if (!requireStaff()) return;
    app.innerHTML = staffShell('<div class="kpi-grid">' + Array.from({ length: 4 }, () => '<div class="skeleton-card"></div>').join('') + '</div><div class="skeleton-card" style="min-height:300px"></div>', '/staff/dashboard');
    const version = state.version;
    try {
      const result = await protectedData('staff.dashboard', { period: state.period });
      if (version !== state.version || state.route !== '/staff/dashboard') return;
      const m = result.metrics || {};
      const trend = Array.isArray(result.trend) ? result.trend : [];
      const max = Math.max(1, ...trend.map(d => Number(d.completed) || 0));
      const metrics = [
        ['Total kunjungan', m.visits || 0, 'dashboard'],
        ['Pendaftaran', m.registrations || 0, 'users'],
        ['Kunjungan selesai', m.completed || 0, 'check'],
        ['Batal / tidak hadir', m.cancelled || 0, 'close']
      ];
      const chart = trend.length ? '<div class="chart-area" role="img" aria-label="Grafik tren kunjungan">' + trend.map(d =>
        '<div class="chart-day"><span class="chart-bar" style="height:' + Math.max(4, Math.round((Number(d.completed) || 0) / max * 100)) + '%"></span><span class="chart-bar cancelled" style="height:' + Math.max(3, Math.round((Number(d.cancelled) || 0) / max * 100)) + '%"></span></div>'
      ).join('') + '</div><div class="chart-labels">' + trend.map(d => '<span>' + escapeHtml(d.label || '') + '</span>').join('') + '</div>' : empty('Belum ada data untuk periode ini.', 'chart');
      const days = result.days || [];
      const table = days.length ? '<table class="summary-table"><thead><tr><th>Periode</th><th>Selesai</th><th>Batal</th><th>Total</th></tr></thead><tbody>' +
        days.map(d => '<tr><td>' + escapeHtml(d.label) + '</td><td>' + Number(d.completed || 0) + '</td><td>' + Number(d.cancelled || 0) + '</td><td>' + Number(d.total || 0) + '</td></tr>').join('') +
        '</tbody></table>' : empty('Ringkasan periode belum tersedia.', 'list');
      const content = '<div class="staff-tools" style="justify-content:flex-end;margin-bottom:14px"><label for="period-select" class="small muted">Periode laporan</label><select id="period-select" class="period-select"><option value="7">7 hari</option><option value="14">14 hari</option><option value="30">30 hari</option></select></div>' +
        '<section class="kpi-grid">' + metrics.map(item => '<article class="kpi-card"><div class="kpi-top"><span>' + item[0] + '</span><span class="kpi-icon">' + icon(item[2]) + '</span></div><strong class="kpi-value">' + Number(item[1]) + '</strong><span class="kpi-caption">Data periode terpilih</span></article>').join('') + '</section>' +
        '<section class="dashboard-grid"><article class="card"><div class="card-title-row"><div><h2>Tren kunjungan</h2><p>Kunjungan selesai dan batal per hari</p></div></div>' + chart + '</article>' +
        '<article class="card"><div class="card-title-row"><div><h2>Ringkasan angka</h2><p>Detail dalam angka, bukan warna saja</p></div></div>' + table + '</article></section>' +
        '<section class="quick-grid"><article class="quick-card"><h3>Kelola antrean</h3><p>Lihat pendaftaran dan status antrean hari ini.</p><a class="btn btn-primary" href="#/staff/appointments">Buka antrean ' + icon('arrow') + '</a></article>' +
        '<article class="quick-card"><h3>Workspace dokter</h3><p>Buka kunjungan yang ditugaskan kepada Anda.</p><a class="btn btn-secondary" href="#/staff/doctor">Lihat kunjungan</a></article>' +
        '<article class="quick-card"><h3>Kontak CRM</h3><p>Kelola preferensi kontak dan opt-out.</p><a class="btn btn-secondary" href="#/staff/crm">Buka CRM</a></article>' +
        '<article class="quick-card"><h3>Notifikasi</h3><p>Atur pemberitahuan transaksi melalui kanal yang sudah dikonfigurasi.</p><a class="btn btn-secondary" href="#/staff/notifications">Pengaturan notifikasi</a></article></section>';
      app.innerHTML = staffShell(content, '/staff/dashboard');
      const select = document.getElementById('period-select');
      select.value = String(state.period);
      select.addEventListener('change', () => { state.period = select.value; renderDashboard(); });
    } catch (error) {
      if (version !== state.version) return;
      app.innerHTML = staffShell(errorBox('Dashboard gagal dimuat. ' + error.message), '/staff/dashboard');
      toast(error.message, 'error');
    }
  }

  function empty(message, iconName) {
    return '<div class="empty-state"><div class="empty-icon">' + icon(iconName || 'info') + '</div><p>' + escapeHtml(message) + '</p></div>';
  }

  async function renderAppointments() {
    if (!requireStaff()) return;
    if (!['admin', 'owner'].includes(String(state.session.user.role || '').toLowerCase())) {
      app.innerHTML = staffShell(errorBox('Pengelolaan antrean dan jadwal hanya tersedia untuk Admin.'), '/staff/appointments');
      return;
    }
    const filters = state.filters;
    app.innerHTML = staffShell('<section class="panel"><div class="filter-row">' +
      '<div class="field"><label for="filter-date">Tanggal</label><input id="filter-date" type="date" value="' + escapeHtml(filters.date || '') + '"></div>' +
      '<div class="field"><label for="filter-service">Layanan</label><select id="filter-service"><option value="">Semua layanan</option></select></div>' +
      '<div class="field"><label for="filter-doctor">Dokter</label><select id="filter-doctor"><option value="">Semua dokter</option></select></div>' +
      '<div class="field"><label for="filter-status">Status</label><select id="filter-status"><option value="">Semua status</option><option>Menunggu</option><option>Dipanggil</option><option>Dalam Layanan</option><option>Selesai</option><option>Batal</option><option>Tidak Hadir</option></select></div>' +
      '<div class="field"><label for="filter-query">Cari</label><input id="filter-query" placeholder="Nama / nomor antrean" value="' + escapeHtml(filters.query || '') + '"></div></div>' +
      '<div class="staff-tools" style="justify-content:space-between"><div class="tabs"><button class="tab" data-tab="queue" aria-selected="' + (state.scheduleTab === 'queue') + '">Operasi antrean</button><button class="tab" data-tab="schedule" aria-selected="' + (state.scheduleTab === 'schedule') + '">Jadwal</button></div>' +
      (state.scheduleTab === 'queue' ? '<button class="btn btn-primary" data-action="call-next" type="button">' + icon('clockPlus') + ' Panggil berikutnya</button>' : '<button class="btn btn-primary" data-action="add-schedule" type="button">' + icon('plus') + ' Tambah jadwal</button>') + '</div>' +
      '<div id="appointments-table" class="table-wrap"><div class="skeleton-card" style="min-height:180px"></div></div></section>', '/staff/appointments');
    const version = state.version;
    try {
      const results = await Promise.all([
        protectedData('staff.appointments.list', filters),
        protectedData('staff.catalog.get', {}),
        state.scheduleTab === 'schedule'
          ? protectedData('staff.schedules.list', filters)
          : Promise.resolve({ schedules: [] })
      ]);
      const result = results[0];
      const catalog = results[1];
      const schedules = results[2];
      if (version !== state.version || state.route !== '/staff/appointments') return;
      state.catalog = { doctors: catalog.doctors || [], services: catalog.services || [], clinic: catalog.clinic || {} };
      const serviceFilter = document.getElementById('filter-service');
      const doctorFilter = document.getElementById('filter-doctor');
      serviceFilter.innerHTML = '<option value="">Semua layanan</option>' + state.catalog.services.map(item =>
        '<option value="' + escapeHtml(item.id || item.layanan_id) + '">' + escapeHtml(item.name || item.nama) + '</option>'
      ).join('');
      doctorFilter.innerHTML = '<option value="">Semua dokter</option>' + state.catalog.doctors.map(item =>
        '<option value="' + escapeHtml(item.id || item.dokter_id) + '">' + escapeHtml(item.name || item.nama) + '</option>'
      ).join('');
      state.appointments = result.appointments || [];
      renderAppointmentTable(state.scheduleTab === 'schedule' ? schedules : result);
      bindAppointmentFilters();
    } catch (error) {
      if (version !== state.version) return;
      document.getElementById('appointments-table').innerHTML = errorBox(error.message);
      toast('Daftar antrean gagal dimuat. ' + error.message, 'error');
    }
  }

  function renderAppointmentTable(data) {
    const root = document.getElementById('appointments-table');
    if (!root) return;
    if (state.scheduleTab === 'schedule') {
      const schedules = data.schedules || [];
      root.dataset.schedules = JSON.stringify(schedules);
      root.innerHTML = schedules.length ? '<table class="data-table"><thead><tr><th>Dokter</th><th>Layanan</th><th>Hari</th><th>Jam</th><th>Kapasitas</th><th>Status</th><th>Aksi</th></tr></thead><tbody>' +
        schedules.map((s, index) => '<tr><td>' + escapeHtml(s.doctorName || s.dokter || '—') + '</td><td>' + escapeHtml(s.service || s.layanan || '—') + '</td><td>' + escapeHtml(s.day || s.hari || '—') + '</td><td>' + escapeHtml(s.time || s.jam || '—') + '</td><td>' + Number(s.capacity || s.kuota || 0) + '</td><td><span class="status status-active">' + escapeHtml(s.status || 'Aktif') + '</span></td><td><button class="btn btn-secondary" data-schedule-index="' + index + '">Edit</button></td></tr>').join('') +
        '</tbody></table>' : empty('Belum ada jadwal dokter.', 'calendar');
      return;
    }
    const rows = data.appointments || [];
    root.innerHTML = rows.length ? '<table class="data-table"><thead><tr><th>Pasien</th><th>Waktu</th><th>Layanan</th><th>Dokter</th><th>Antrean</th><th>Status</th><th>Aksi</th></tr></thead><tbody>' +
      rows.map(row => '<tr><td>' + escapeHtml(row.patientName || row.namaPasien || 'Pasien') + '</td><td>' + escapeHtml(row.time || row.jam || '—') + '</td><td>' + escapeHtml(row.service || row.layanan || '—') + '</td><td>' + escapeHtml(row.doctorName || row.dokter || '—') + '</td><td>' + escapeHtml(row.queueNumber || row.nomorAntrean || '—') + '</td><td><span class="status ' + statusClass(row.status) + '">' + escapeHtml(row.status || 'Terdaftar') + '</span></td>' +
      '<td><div class="table-actions"><button class="btn btn-secondary" data-action="update-status" data-id="' + escapeHtml(row.queueId || row.antrean_id || row.appointmentId || row.pendaftaranId || '') + '">Ubah</button><button class="btn btn-danger" data-action="cancel-appointment" data-id="' + escapeHtml(row.queueId || row.antrean_id || row.appointmentId || row.pendaftaranId || '') + '">Batal</button></div></td></tr>').join('') +
      '</tbody></table>' : empty('Tidak ada janji yang sesuai filter.', 'list');
  }

  function bindAppointmentFilters() {
    ['filter-date', 'filter-service', 'filter-doctor', 'filter-status', 'filter-query'].forEach(id => {
      const element = document.getElementById(id);
      if (element && state.filters[id.replace('filter-', '')]) element.value = state.filters[id.replace('filter-', '')];
      if (element) element.addEventListener('change', applyFilters);
      if (element && id === 'filter-query') element.addEventListener('input', debounce(applyFilters, 300));
    });
  }

  function applyFilters() {
    ['date', 'service', 'doctor', 'status', 'query'].forEach(key => {
      const input = document.getElementById('filter-' + key);
      if (input) state.filters[key] = input.value;
    });
    renderAppointments();
  }

  function debounce(fn, delay) {
    let timer;
    return function () {
      window.clearTimeout(timer);
      timer = window.setTimeout(fn, delay);
    };
  }

  async function renderDoctorWorkspace() {
    if (!requireStaff()) return;
    const role = String(state.session.user.role || '').toLowerCase();
    if (!['dokter', 'doctor', 'admin'].includes(role)) {
      app.innerHTML = staffShell(errorBox('Akses workspace dokter tidak tersedia untuk peran akun ini.'), '/staff/doctor');
      return;
    }
    app.innerHTML = staffShell('<div class="doctor-workspace"><section class="panel"><h2 style="font-size:17px">Kunjungan saya</h2><div id="visit-list" class="visit-list"><div class="skeleton-card"></div></div></section>' +
      '<section id="visit-detail" class="panel"><div class="skeleton-card" style="min-height:300px"></div></section></div>', '/staff/doctor');
    try {
      const result = await protectedData('doctor.visits.list', {});
      if (state.route !== '/staff/doctor') return;
      const visits = result.visits || [];
      const list = document.getElementById('visit-list');
      if (!visits.length) {
        list.innerHTML = empty('Belum ada kunjungan yang ditugaskan.', 'calendar');
        document.getElementById('visit-detail').innerHTML = empty('Pilih kunjungan untuk membuka detail.', 'stethoscope');
        return;
      }
      list.innerHTML = visits.map((visit, index) => '<button class="visit-item" type="button" data-visit="' + index + '" aria-pressed="' + (index === 0) + '"><strong>' + escapeHtml(visit.time || visit.jam || '—') + ' · ' + escapeHtml(visit.queueNumber || visit.nomorAntrean || '') +
        '</strong><span>' + escapeHtml(visit.patientName || visit.namaPasien || 'Pasien') + '</span><small>' + escapeHtml(visit.service || visit.layanan || '') + ' · ' + escapeHtml(visit.status || '') + '</small></button>').join('');
      list.querySelectorAll('[data-visit]').forEach(button => button.addEventListener('click', () => {
        list.querySelectorAll('[data-visit]').forEach(item => item.setAttribute('aria-pressed', item === button ? 'true' : 'false'));
        renderVisitDetail(visits[Number(button.dataset.visit)]);
      }));
      renderVisitDetail(visits[0]);
    } catch (error) {
      document.getElementById('visit-list').innerHTML = errorBox(error.message);
      toast('Daftar kunjungan gagal dimuat. ' + error.message, 'error');
    }
  }

  function renderVisitDetail(visit) {
    const root = document.getElementById('visit-detail');
    if (!root || !visit) return;
    state.selectedVisit = visit;
    root.innerHTML = '<h2 style="font-size:21px">' + escapeHtml(visit.patientName || visit.namaPasien || 'Kunjungan') + '</h2><p class="muted small">' +
      escapeHtml(visit.age || '') + ' · ' + escapeHtml(visit.queueNumber || visit.nomorAntrean || '') + ' · ' + escapeHtml(visit.time || visit.jam || '') + '</p>' +
      '<form class="note-form" id="note-form"><input type="hidden" name="appointmentId" value="' + escapeHtml(visit.appointmentId || visit.pendaftaranId || '') + '">' +
      '<div class="field"><label for="complaint">Keluhan</label><textarea id="complaint" name="complaint" maxlength="2000">' + escapeHtml(visit.complaint || '') + '</textarea></div>' +
      '<div class="field"><label for="exam">Catatan pemeriksaan</label><textarea id="exam" name="exam" maxlength="4000">' + escapeHtml(visit.exam || '') + '</textarea></div>' +
      '<div class="field"><label for="treatment">Tindakan / rencana</label><textarea id="treatment" name="treatment" maxlength="3000">' + escapeHtml(visit.treatment || '') + '</textarea></div>' +
      '<div class="field"><label for="prescription">Resep (opsional)</label><textarea id="prescription" name="prescription" maxlength="2000">' + escapeHtml(visit.prescription || '') + '</textarea></div>' +
      '<button class="btn btn-primary" type="submit">' + icon('file') + ' Simpan catatan</button></form>';
  }

  async function renderContentManagement() {
    if (!requireStaff()) return;
    if (!['admin', 'owner'].includes(String(state.session.user.role || '').toLowerCase())) {
      app.innerHTML = staffShell(errorBox('Akses pengelolaan konten hanya tersedia untuk Admin.'), '/staff/content');
      return;
    }
    app.innerHTML = staffShell('<section class="panel"><div class="section-heading"><div><h2>Dokter & layanan</h2><p>Kelola informasi yang boleh tampil di halaman publik.</p></div><button class="btn btn-primary" data-action="add-catalog">+ Tambah data</button></div>' +
      '<div id="content-management"><div class="skeleton-card" style="min-height:260px"></div></div></section>', '/staff/content');
    try {
      const result = await protectedData('staff.catalog.get', {});
      state.catalog.doctors = result.doctors || [];
      state.catalog.services = result.services || [];
      renderCatalogManagement(result);
    } catch (error) {
      document.getElementById('content-management').innerHTML = errorBox(error.message);
    }
  }

  function renderCatalogManagement(data) {
    const root = document.getElementById('content-management');
    if (!root) return;
    const doctors = data.doctors || [];
    const services = data.services || [];
    root.innerHTML = '<h3>Direktori dokter</h3>' + (doctors.length ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Nama</th><th>Spesialisasi</th><th>Status publikasi</th><th>Aksi</th></tr></thead><tbody>' +
      doctors.map((doctor, i) => '<tr><td>' + escapeHtml(doctor.name || doctor.nama) + '</td><td>' + escapeHtml(doctor.specialty || doctor.spesialisasi) + '</td><td><span class="status status-' + (doctor.status === 'Published' ? 'published' : 'draft') + '">' + escapeHtml(doctor.status || 'Draft') + '</span></td><td><button class="btn btn-secondary" data-edit-kind="doctor" data-edit-index="' + i + '">Edit</button></td></tr>').join('') + '</tbody></table></div>' : empty('Belum ada profil dokter.', 'users')) +
      '<h3 style="margin-top:24px">Layanan klinik</h3>' + (services.length ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Nama layanan</th><th>Deskripsi</th><th>Status</th><th>Aksi</th></tr></thead><tbody>' +
      services.map((service, i) => '<tr><td>' + escapeHtml(service.name || service.nama) + '</td><td>' + escapeHtml(service.description || service.deskripsi) + '</td><td><span class="status status-active">' + escapeHtml(service.status || 'Aktif') + '</span></td><td><button class="btn btn-secondary" data-edit-kind="service" data-edit-index="' + i + '">Edit</button></td></tr>').join('') + '</tbody></table></div>' : empty('Belum ada layanan.', 'heart'));
    root.dataset.doctors = JSON.stringify(doctors);
    root.dataset.services = JSON.stringify(services);
  }

  async function renderCrm() {
    if (!requireStaff()) return;
    if (!['admin', 'owner'].includes(String(state.session.user.role || '').toLowerCase())) {
      app.innerHTML = staffShell(errorBox('Akses CRM hanya tersedia untuk Admin.'), '/staff/crm');
      return;
    }
    app.innerHTML = staffShell('<section class="panel"><div class="section-heading"><div><h2>Kontak pasien</h2><p>Gunakan kontak hanya sesuai preferensi dan tujuan layanan yang disetujui.</p></div></div>' +
      '<div id="crm-table"><div class="skeleton-card" style="min-height:220px"></div></div></section>', '/staff/crm');
    try {
      const result = await protectedData('staff.crm.list', {});
      const contacts = result.contacts || [];
      document.getElementById('crm-table').innerHTML = contacts.length ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Nama</th><th>Segmen</th><th>Preferensi</th><th>Opt-out</th><th>Aksi</th></tr></thead><tbody>' +
        contacts.map(contact => '<tr><td>' + escapeHtml(contact.name || contact.nama || '—') + '</td><td>' + escapeHtml(contact.segment || contact.segmen || 'Pasien') + '</td><td>' + escapeHtml(contact.preference || contact.statusWA || 'Belum diverifikasi') + '</td><td>' + (contact.optOut ? 'Ya' : 'Tidak') + '</td>' +
        '<td><button class="btn btn-secondary" data-action="toggle-optout" data-id="' + escapeHtml(contact.id || contact.kontakId) + '" data-optout="' + (!!contact.optOut) + '">' + (contact.optOut ? 'Aktifkan' : 'Opt-out') + '</button></td></tr>').join('') + '</tbody></table></div>' :
        empty('Belum ada kontak yang dapat ditampilkan. Opt-out promosi harus selalu dihormati.', 'users');
    } catch (error) {
      document.getElementById('crm-table').innerHTML = errorBox(error.message);
      toast('Kontak gagal dimuat. ' + error.message, 'error');
    }
  }

  async function renderMigration() {
    if (!requireStaff()) return;
    if (!['admin', 'owner'].includes(String(state.session.user.role || '').toLowerCase())) {
      app.innerHTML = staffShell(errorBox('Migrasi hanya tersedia untuk Admin.'), '/staff/migration');
      return;
    }
    app.innerHTML = staffShell('<section class="panel"><h2>Migrasi spreadsheet lama</h2><p class="muted">Sumber hanya dibaca. Pindai terlebih dahulu; migrasi target memakai pencocokan header dan upsert idempoten.</p>' +
      '<form id="migration-form" class="form-grid" style="max-width:640px"><div class="field"><label for="source-id">ID atau URL spreadsheet sumber</label><input id="source-id" name="sourceId" required></div>' +
      '<label class="small"><input type="checkbox" name="dryRun" checked> Pindai saja (dry-run)</label><button class="btn btn-primary" type="submit">Pindai migrasi</button></form><div id="migration-result" style="margin-top:18px"></div></section>', '/staff/migration');
  }

  async function renderNotifications() {
    if (!requireStaff()) return;
    if (!['admin', 'owner'].includes(String(state.session.user.role || '').toLowerCase())) {
      app.innerHTML = staffShell(errorBox('Pengaturan notifikasi hanya tersedia untuk Admin.'), '/staff/notifications');
      return;
    }
    app.innerHTML = staffShell('<section class="panel"><div class="section-heading"><div><h2>Kanal pemberitahuan</h2><p>Pemberitahuan janji dan antrean diproses lewat antrean latar belakang, tidak menghambat transaksi.</p></div></div>' +
      '<div id="notification-settings"><div class="skeleton-card" style="min-height:180px"></div></div></section>', '/staff/notifications');
    try {
      const result = await protectedData('staff.notifications.get', {});
      const settings = result.settings || result;
      document.getElementById('notification-settings').innerHTML = '<form id="notifications-form" class="form-grid" style="max-width:760px">' +
        '<label class="card" style="display:flex;align-items:center;gap:14px"><input type="checkbox" name="waEnabled" ' + (settings.waEnabled ? 'checked' : '') + '><span><strong>WhatsApp</strong><br><span class="small muted">Kanal aktif hanya bila token penyedia telah dikonfigurasi di Script Properties.</span></span></label>' +
        '<div class="small muted">Status penyedia: ' + (settings.hasFonnteToken ? 'Token tersedia (' + escapeHtml(settings.maskedToken || 'tersamarkan') + ')' : 'Belum dikonfigurasi') + '</div>' +
        '<label class="card" style="display:flex;align-items:center;gap:14px"><input type="checkbox" name="emailEnabled" ' + (settings.emailEnabled ? 'checked' : '') + '><span><strong>Email</strong><br><span class="small muted">Notifikasi transaksional tanpa diagnosis atau rincian medis.</span></span></label>' +
        '<fieldset class="card"><legend><strong>Peristiwa yang diberitahukan</strong></legend><div class="form-grid" style="margin-top:12px">' +
        '<label><input type="checkbox" name="eventRegistration" ' + (settings.events && settings.events.registration !== false ? 'checked' : '') + '> Pendaftaran diterima</label></div>' +
        '<p class="small muted">Pengingat terjadwal dan notifikasi saat antrean dipanggil belum diaktifkan.</p></fieldset>' +
        '<p class="small muted">Nomor yang memilih opt-out tidak menerima pesan promosi. KLINQ MVP hanya mengirim pesan layanan yang diperlukan; jangan masukkan informasi medis ke template.</p>' +
        '<button class="btn btn-primary" type="submit">Simpan pengaturan</button></form>';
    } catch (error) {
      document.getElementById('notification-settings').innerHTML = errorBox(error.message);
      toast('Pengaturan notifikasi gagal dimuat. ' + error.message, 'error');
    }
  }

  async function renderUsers() {
    if (!requireStaff()) return;
    if (!['admin', 'owner'].includes(String(state.session.user.role || '').toLowerCase())) {
      app.innerHTML = staffShell(errorBox('Pengelolaan akun hanya tersedia untuk Admin.'), '/staff/users');
      return;
    }
    app.innerHTML = staffShell('<section class="panel"><div class="section-heading"><div><h2>Akun staf</h2><p>Peran diterapkan dan diperiksa di server untuk setiap operasi. Akun masuk menggunakan Google OAuth.</p></div><button class="btn btn-primary" data-action="add-user">+ Tambah akun</button></div>' +
      '<div id="user-table"><div class="skeleton-card" style="min-height:180px"></div></div></section>', '/staff/users');
    try {
      const result = await protectedData('staff.users.list', {});
      const users = result.users || [];
      const root = document.getElementById('user-table');
      root.dataset.users = JSON.stringify(users);
      root.innerHTML = users.length ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Nama</th><th>Email Google</th><th>Peran</th><th>Status</th><th>Aksi</th></tr></thead><tbody>' +
        users.map((user, index) => '<tr><td>' + escapeHtml(user.name || user.nama || '—') + '</td><td>' + escapeHtml(user.email || '—') + '</td><td>' + escapeHtml(user.role || user.peran || '—') + '</td><td><span class="status ' + (user.status === 'Aktif' ? 'status-active' : 'status-draft') + '">' + escapeHtml(user.status || 'Nonaktif') + '</span></td><td><button class="btn btn-secondary" data-user-index="' + index + '">Edit</button></td></tr>').join('') +
        '</tbody></table></div>' : empty('Belum ada akun staf selain akun administrator yang dikonfigurasi.', 'users');
    } catch (error) {
      document.getElementById('user-table').innerHTML = errorBox(error.message);
      toast('Daftar akun gagal dimuat. ' + error.message, 'error');
    }
  }

  async function render() {
    state.route = currentRoute();
    state.version++;
    document.querySelectorAll('.overlay').forEach(overlay => overlay.remove());
    document.title = (routeLabels[state.route] || 'KLINQ') + ' — KLINQ';
    if (state.route === '/home') return renderHome();
    if (state.route === '/book') return renderBooking();
    if (state.route === '/queue') return renderQueuePage();
    if (state.route === '/login') return renderLogin();
    if (state.route === '/staff/dashboard') return renderDashboard();
    if (state.route === '/staff/appointments') return renderAppointments();
    if (state.route === '/staff/doctor') return renderDoctorWorkspace();
    if (state.route === '/staff/content') return renderContentManagement();
    if (state.route === '/staff/crm') return renderCrm();
    if (state.route === '/staff/notifications') return renderNotifications();
    if (state.route === '/staff/users') return renderUsers();
    if (state.route === '/staff/migration') return renderMigration();
    app.innerHTML = errorBox('Halaman tidak ditemukan.');
  }

  app.addEventListener('click', async event => {
    const scrollLink = event.target.closest('[data-scroll]');
    if (scrollLink) {
      event.preventDefault();
      const target = scrollLink.dataset.scroll;
      if (state.route !== '/home') {
        location.hash = '#/home';
        window.setTimeout(() => document.getElementById(target)?.scrollIntoView({ behavior: 'smooth' }), 100);
      } else {
        document.getElementById(target)?.scrollIntoView({ behavior: 'smooth' });
      }
      document.getElementById('public-nav')?.classList.remove('open');
      return;
    }
    const routeLink = event.target.closest('a[href^="#/"]');
    if (routeLink && routeLink.dataset.service) {
      state.booking = Object.assign(state.booking, { serviceId: routeLink.dataset.service, step: 1 });
    }
    if (event.target.closest('#menu-toggle')) {
      const menu = document.getElementById('public-nav');
      const toggle = document.getElementById('menu-toggle');
      const open = menu.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
      return;
    }
    if (event.target.closest('[data-action="install-app"]')) {
      if (!deferredInstallPrompt) {
        toast('Gunakan menu browser untuk menambahkan KLINQ ke layar utama.', 'info');
        return;
      }
      await deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      if (choice.outcome === 'accepted') toast('KLINQ ditambahkan ke perangkat.', 'success');
      deferredInstallPrompt = null;
      const installButton = document.getElementById('install-app');
      if (installButton) installButton.hidden = true;
      return;
    }
    if (event.target.closest('#mobile-menu')) {
      document.getElementById('staff-sidebar')?.classList.add('open');
      document.getElementById('mobile-backdrop')?.classList.add('open');
      return;
    }
    if (event.target.closest('#mobile-backdrop')) {
      document.getElementById('staff-sidebar')?.classList.remove('open');
      document.getElementById('mobile-backdrop')?.classList.remove('open');
      return;
    }
    const roleButton = event.target.closest('[data-demo-role]');
    if (roleButton) {
      const role = roleButton.dataset.demoRole;
      sessionStorage.setItem(demoKey, role);
      saveSession({ token: 'demo-session', user: { name: 'Pengguna Demo', email: 'demo@example.invalid', role: role } });
      toast('Mode demo aktif. Tidak ada data yang disimpan.', 'info');
      setRoute('/staff/dashboard');
      return;
    }
    const dateOption = event.target.closest('[data-slot]');
    if (dateOption && !dateOption.disabled) {
      state.booking.scheduleId = dateOption.dataset.slot;
      state.booking.doctorName = dateOption.dataset.doctor;
      state.booking.time = dateOption.dataset.time;
      document.querySelectorAll('[data-slot]').forEach(button => button.setAttribute('aria-pressed', String(button === dateOption)));
      const next = document.querySelector('[data-action="booking-next"]');
      if (next) next.disabled = false;
      return;
    }
    const tab = event.target.closest('[data-tab]');
    if (tab) {
      state.scheduleTab = tab.dataset.tab;
      renderAppointments();
      return;
    }
    const visit = event.target.closest('[data-edit-kind]');
    if (visit) {
      const root = document.getElementById('content-management');
      const kind = visit.dataset.editKind;
      const rows = JSON.parse(root.dataset[kind === 'doctor' ? 'doctors' : 'services'] || '[]');
      const record = rows[Number(visit.dataset.editIndex)] || {};
      showCatalogEditor(kind, record);
      return;
    }
    const scheduleButton = event.target.closest('[data-schedule-index]');
    if (scheduleButton) {
      const schedules = JSON.parse(document.getElementById('appointments-table').dataset.schedules || '[]');
      showScheduleEditor(schedules[Number(scheduleButton.dataset.scheduleIndex)] || {});
      return;
    }
    const userButton = event.target.closest('[data-user-index]');
    if (userButton) {
      const users = JSON.parse(document.getElementById('user-table').dataset.users || '[]');
      showUserEditor(users[Number(userButton.dataset.userIndex)] || {});
      return;
    }
    const action = event.target.closest('[data-action]');
    if (!action) return;
    const name = action.dataset.action;
    if (name === 'booking-back') {
      state.booking.step = Math.max(1, state.booking.step - 1);
      renderBooking();
    } else if (name === 'booking-next') {
      state.booking.step = 3;
      renderBooking();
    } else if (name === 'booking-submit') {
      await submitBooking();
    } else if (name === 'call-next') {
      await runStaffAction('staff.queue.callNext', {}, 'Antrean berikutnya dipanggil.');
    } else if (name === 'update-status') {
      const newStatus = window.prompt('Status baru (Dipanggil, Dalam Layanan, Selesai, Batal, Tidak Hadir):');
      if (newStatus) {
        const reason = ['Batal', 'Tidak Hadir'].includes(newStatus)
          ? window.prompt('Masukkan alasan perubahan status:')
          : '';
        if (!['Batal', 'Tidak Hadir'].includes(newStatus) || (reason && reason.trim())) {
          await runStaffAction('staff.queue.updateStatus', {
            queueId: action.dataset.id, status: newStatus, reason: reason || ''
          }, 'Status antrean diperbarui.');
        }
      }
    } else if (name === 'cancel-appointment' || name === 'cancel-own') {
      if (window.confirm('Batalkan janji ini?')) {
        if (name === 'cancel-own') {
          const form = document.getElementById('queue-form');
          const values = form ? Object.fromEntries(new FormData(form).entries()) : {};
          try {
            await apiPost('patient.cancel', { referenceCode: values.referenceCode, phone: values.phone });
            state.queueResult = null;
            renderQueuePage();
            toast('Permintaan pembatalan diproses.', 'success');
          } catch (error) {
            toast('Pembatalan gagal. ' + error.message, 'error');
          }
        } else {
          const reason = window.prompt('Masukkan alasan pembatalan:');
          if (reason && reason.trim()) await runStaffAction('staff.queue.cancel', { appointmentId: action.dataset.id, reason: reason.trim() }, 'Permintaan pembatalan diproses.');
        }
      }
    } else if (name === 'logout') {
      try {
        if (!demoMode) await protectedData('auth.logout', {});
      } catch (error) {
        toast('Sesi lokal ditutup, tetapi server gagal mencabut sesi. ' + error.message, 'warning');
      } finally {
        saveSession(null);
        setRoute('/login');
      }
    } else if (name === 'add-catalog') {
      showCatalogEditor('service', {});
    } else if (name === 'add-schedule') {
      showScheduleEditor({});
    } else if (name === 'add-user') {
      showUserEditor({});
    } else if (name === 'toggle-optout') {
      await runStaffAction('staff.crm.update', { contactId: action.dataset.id, optOut: action.dataset.optout !== 'true' }, 'Preferensi kontak diperbarui.');
    } else if (name === 'migration-run') {
      await runMigration(action.dataset.sourceId, false);
    }
  });

  app.addEventListener('change', event => {
    if (event.target.id === 'visit-date') {
      state.booking.visitDate = event.target.value;
      state.booking.scheduleId = '';
      loadAvailability(state.booking);
    }
  });

  app.addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.target;
    if (form.id === 'quick-book') {
      const data = Object.fromEntries(new FormData(form).entries());
      state.booking = Object.assign({}, data, { step: 1 });
      setRoute('/book');
    } else if (form.id === 'booking-contact') {
      const data = Object.fromEntries(new FormData(form).entries());
      const service = state.catalog.services.find(item => (item.id || item.layanan_id) === data.serviceId);
      state.booking = Object.assign(state.booking, data, { step: 2, serviceName: service && (service.name || service.nama) });
      renderBooking();
    } else if (form.id === 'queue-form') {
      await submitQueueLookup(form);
    } else if (form.id === 'note-form') {
      const data = Object.fromEntries(new FormData(form).entries());
      await runStaffAction('doctor.note.save', data, 'Catatan kunjungan berhasil disimpan.');
    } else if (form.id === 'migration-form') {
      const data = Object.fromEntries(new FormData(form).entries());
      await runMigration(data.sourceId, data.dryRun === 'on');
    } else if (form.id === 'notifications-form') {
      const formData = new FormData(form);
      const data = {
        waEnabled: formData.has('waEnabled'),
        emailEnabled: formData.has('emailEnabled'),
        events: {
          registration: formData.has('eventRegistration')
        }
      };
      await runStaffAction('staff.notifications.save', data, 'Pengaturan notifikasi berhasil disimpan.');
    } else if (form.id === 'user-form') {
      const data = Object.fromEntries(new FormData(form).entries());
      if (await runStaffAction('staff.users.save', data, 'Akun staf berhasil diperbarui.')) document.getElementById('user-modal')?.remove();
    } else if (form.id === 'catalog-form') {
      const data = Object.fromEntries(new FormData(form).entries());
      const kind = data.kind;
      delete data.kind;
      if (await runStaffAction('staff.catalog.save', { kind: kind, record: data }, 'Konten disimpan.')) {
        document.getElementById('catalog-modal')?.remove();
      }
    } else if (form.id === 'schedule-form') {
      const data = Object.fromEntries(new FormData(form).entries());
      if (await runStaffAction('staff.schedules.save', data, 'Jadwal berhasil disimpan.')) {
        document.getElementById('schedule-modal')?.remove();
      }
    }
  });

  async function submitBooking() {
    const b = state.booking;
    if (b.submitting) return;
    if (!b.fullName || !b.phone || !b.serviceId || !b.scheduleId) {
      toast('Lengkapi kontak, layanan, tanggal, dan jadwal terlebih dahulu.', 'warning');
      return;
    }
    b.submitting = true;
    const submitButton = document.querySelector('[data-action="booking-submit"]');
    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = 'Menyimpan janji…';
    }
    try {
      const result = await apiPost('appointment.create', {
        fullName: b.fullName, phone: b.phone, serviceId: b.serviceId,
        scheduleId: b.scheduleId, visitDate: b.visitDate, doctorId: b.doctorId,
        waConsent: b.waConsent === 'yes'
      });
      state.booking = { result: result, step: 4 };
      app.innerHTML = demoBanner() + '<div class="patient-page"><header class="patient-topbar"><div class="container"><a class="brand" href="#/home"><span class="brand-mark">' + icon('heart') + '</span>KLINQ</a></div></header>' +
        '<main class="patient-content"><section class="booking-card narrow" style="text-align:center"><div class="empty-icon">' + icon('check') + '</div><p class="eyebrow" style="justify-content:center">' + (demoMode ? 'Simulasi selesai' : 'Permintaan diterima') + '</p><h1 style="font-size:30px">' + (demoMode ? 'Pratinjau janji selesai' : 'Janji Anda berhasil dibuat') + '</h1>' +
        '<p class="muted">' + (demoMode ? 'Mode demo aktif: tidak ada janji yang disimpan. Pada produksi, simpan kode referensi dari konfirmasi server.' : 'Simpan kode referensi untuk memeriksa antrean. Jangan bagikan kode ini kepada orang lain.') + '</p><div class="queue-number-panel"><span class="small muted">Kode referensi</span><strong class="queue-number" style="font-size:34px">' + escapeHtml(result.referenceCode || result.kodeReferensi || 'Tersimpan') + '</strong>' +
        '<span class="small muted">Nomor antrean: ' + escapeHtml(result.queueNumber || result.nomorAntrean || 'akan diinformasikan') + '</span></div><a class="btn btn-primary" href="#/queue">Cek antrean</a> <a class="btn btn-secondary" href="#/home">Kembali ke beranda</a></section></main>' + publicFooter(state.catalog.clinic);
    } catch (error) {
      toast('Pendaftaran belum berhasil. ' + error.message, 'error');
    } finally {
      b.submitting = false;
      if (submitButton && submitButton.isConnected) {
        submitButton.disabled = false;
        submitButton.textContent = 'Konfirmasi Janji';
      }
    }
  }

  async function submitQueueLookup(form) {
    const resultRoot = document.getElementById('queue-result');
    const submitButton = form.querySelector('button[type="submit"]');
    const data = Object.fromEntries(new FormData(form).entries());
    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = 'Memeriksa…';
    }
    resultRoot.innerHTML = '<div class="skeleton-card" style="min-height:240px"></div>';
    try {
      state.queueResult = await apiPost('patient.queueLookup', data);
      resultRoot.innerHTML = queueCard(state.queueResult);
    } catch (error) {
      state.queueResult = null;
      resultRoot.innerHTML = errorBox('Verifikasi gagal. Periksa kode dan nomor telepon, lalu coba lagi.');
      toast(error.message, 'error');
    } finally {
      if (submitButton && submitButton.isConnected) {
        submitButton.disabled = false;
        submitButton.innerHTML = icon('search') + ' Cek status';
      }
    }
  }

  async function runStaffAction(action, data, successMessage) {
    const activeButton = document.activeElement instanceof HTMLButtonElement ? document.activeElement : null;
    if (activeButton) activeButton.disabled = true;
    try {
      await protectedData(action, data);
      toast(demoMode ? 'Mode demo: simulasi selesai; perubahan tidak disimpan.' : successMessage, demoMode ? 'info' : 'success');
      render();
      return true;
    } catch (error) {
      toast('Aksi gagal. ' + error.message, 'error');
      return false;
    } finally {
      if (activeButton && activeButton.isConnected) activeButton.disabled = false;
    }
  }

  async function runMigration(sourceId, dryRun) {
    const root = document.getElementById('migration-result');
    if (root) root.innerHTML = '<div class="skeleton-card" style="min-height:90px"></div>';
    try {
      const result = await protectedData(dryRun ? 'migration.scan' : 'migration.run', { sourceId: sourceId, dryRun: dryRun });
      if (root) root.innerHTML = '<div class="card"><h3>' + (dryRun ? 'Hasil pindai (belum ada perubahan)' : 'Migrasi selesai') + '</h3><p>Ditambahkan: <strong>' + Number(result.inserted || 0) + '</strong> · Diperbarui: <strong>' + Number(result.updated || 0) + '</strong> · Dilewati: <strong>' + Number(result.skipped || 0) + '</strong></p>' +
        (dryRun ? '<button class="btn btn-primary" data-action="migration-run" data-source-id="' + escapeHtml(sourceId) + '">Jalankan migrasi</button>' : '') + '</div>';
      toast(dryRun ? 'Pindai selesai; sumber tidak diubah.' : 'Migrasi selesai.', 'success');
    } catch (error) {
      if (root) root.innerHTML = errorBox(error.message);
      toast('Migrasi gagal. ' + error.message, 'error');
    }
  }

  function showCatalogEditor(kind, record) {
    document.getElementById('catalog-modal')?.remove();
    const isDoctor = kind === 'doctor';
    const statusOptions = isDoctor
      ? '<option value="Draft">Draft</option><option value="Published">Published</option>'
      : '<option value="Aktif">Aktif</option><option value="Nonaktif">Nonaktif</option>';
    const fields = isDoctor ?
      '<div class="field"><label for="catalog-name">Nama dokter</label><input id="catalog-name" name="name" required value="' + escapeHtml(record.name || record.nama || '') + '"></div>' +
      '<div class="field"><label for="catalog-specialty">Spesialisasi</label><input id="catalog-specialty" name="specialty" required value="' + escapeHtml(record.specialty || record.spesialisasi || '') + '"></div>' +
      '<div class="field"><label for="catalog-bio">Ringkasan profil</label><textarea id="catalog-bio" name="bio">' + escapeHtml(record.bio || record.ringkasan_profil || '') + '</textarea></div>' :
      '<div class="field"><label for="catalog-name">Nama layanan</label><input id="catalog-name" name="name" required value="' + escapeHtml(record.name || record.nama || '') + '"></div>' +
      '<div class="field"><label for="catalog-description">Deskripsi</label><textarea id="catalog-description" name="description">' + escapeHtml(record.description || record.deskripsi || '') + '</textarea></div>';
    const overlay = document.createElement('div');
    overlay.className = 'overlay';
    overlay.id = 'catalog-modal';
    overlay.innerHTML = '<section class="modal" role="dialog" aria-modal="true" aria-labelledby="catalog-title"><h2 id="catalog-title">' + (isDoctor ? 'Profil dokter' : 'Layanan klinik') + '</h2>' +
      '<form id="catalog-form" class="form-grid"><input type="hidden" name="kind" value="' + kind + '"><input type="hidden" name="id" value="' + escapeHtml(record.id || record.dokter_id || record.layanan_id || '') + '">' +
      fields + '<div class="field"><label for="catalog-status">Status publikasi</label><select id="catalog-status" name="status">' + statusOptions + '</select></div>' +
      '<div class="modal-actions"><button class="btn btn-secondary" data-action="close-modal" type="button">Tutup</button><button class="btn btn-primary" type="submit">Simpan</button></div></form></section>';
    document.body.appendChild(overlay);
    overlay.querySelector('#catalog-status').value = record.status || (isDoctor ? 'Draft' : 'Aktif');
    overlay.querySelector('input, textarea, select').focus();
    overlay.addEventListener('click', event => { if (event.target === overlay) overlay.remove(); });
  }

  function showScheduleEditor(record) {
    document.getElementById('schedule-modal')?.remove();
    const overlay = document.createElement('div');
    overlay.className = 'overlay';
    overlay.id = 'schedule-modal';
    overlay.innerHTML = '<section class="modal" role="dialog" aria-modal="true" aria-labelledby="schedule-title"><h2 id="schedule-title">Jadwal dokter</h2>' +
      '<form id="schedule-form" class="form-grid"><input type="hidden" name="scheduleId" value="' + escapeHtml(record.id || record.scheduleId || record.jadwal_id || '') + '">' +
      '<div class="field"><label for="schedule-doctor">Dokter</label><select id="schedule-doctor" name="doctorId" required><option value="">Pilih dokter</option>' +
      state.catalog.doctors.map(doctor => '<option value="' + escapeHtml(doctor.id || doctor.dokter_id) + '">' + escapeHtml(doctor.name || doctor.nama) + '</option>').join('') + '</select></div>' +
      '<div class="field"><label for="schedule-service">Layanan</label><select id="schedule-service" name="serviceId" required><option value="">Pilih layanan</option>' +
      state.catalog.services.map(service => '<option value="' + escapeHtml(service.id || service.layanan_id) + '">' + escapeHtml(service.name || service.nama) + '</option>').join('') + '</select></div>' +
      '<div class="field"><label for="schedule-day">Hari</label><select id="schedule-day" name="day"><option>Senin</option><option>Selasa</option><option>Rabu</option><option>Kamis</option><option>Jumat</option><option>Sabtu</option><option>Minggu</option></select></div>' +
      '<div class="field"><label for="schedule-start">Mulai</label><input id="schedule-start" name="startTime" type="time" required value="' + escapeHtml(record.startTime || '') + '"></div>' +
      '<div class="field"><label for="schedule-end">Selesai</label><input id="schedule-end" name="endTime" type="time" required value="' + escapeHtml(record.endTime || '') + '"></div>' +
      '<div class="field"><label for="schedule-capacity">Kapasitas</label><input id="schedule-capacity" name="capacity" type="number" min="1" max="200" required value="' + escapeHtml(record.capacity || 1) + '"></div>' +
      '<div class="field"><label for="schedule-status">Status</label><select id="schedule-status" name="status"><option>Aktif</option><option>Nonaktif</option></select></div>' +
      '<div class="modal-actions"><button class="btn btn-secondary" data-action="close-schedule-modal" type="button">Tutup</button><button class="btn btn-primary" type="submit">Simpan jadwal</button></div></form></section>';
    document.body.appendChild(overlay);
    const doctorSelect = overlay.querySelector('#schedule-doctor');
    const serviceSelect = overlay.querySelector('#schedule-service');
    const daySelect = overlay.querySelector('#schedule-day');
    const statusSelect = overlay.querySelector('#schedule-status');
    doctorSelect.value = record.doctorId || record.dokter_id || '';
    serviceSelect.value = record.serviceId || record.layanan_id || '';
    daySelect.value = record.day || record.hari || 'Senin';
    statusSelect.value = record.status || 'Aktif';
    overlay.querySelector('input, select').focus();
    overlay.addEventListener('click', event => { if (event.target === overlay) overlay.remove(); });
  }

  function showUserEditor(record) {
    document.getElementById('user-modal')?.remove();
    const overlay = document.createElement('div');
    overlay.className = 'overlay';
    overlay.id = 'user-modal';
    overlay.innerHTML = '<section class="modal" role="dialog" aria-modal="true" aria-labelledby="user-title"><h2 id="user-title">Akun staf</h2>' +
      '<form id="user-form" class="form-grid"><input type="hidden" name="userId" value="' + escapeHtml(record.id || record.userId || record.user_id || '') + '">' +
      '<div class="field"><label for="user-name">Nama staf</label><input id="user-name" name="name" required value="' + escapeHtml(record.name || record.nama || '') + '"></div>' +
      '<div class="field"><label for="user-email">Email akun Google</label><input id="user-email" name="email" type="email" required value="' + escapeHtml(record.email || '') + '"></div>' +
      '<div class="field"><label for="user-role">Peran</label><select id="user-role" name="role"><option value="admin">Admin</option><option value="dokter">Dokter</option><option value="kepala-klinik">Kepala Klinik</option></select></div>' +
      '<div class="field"><label for="user-status">Status akun</label><select id="user-status" name="status"><option>Aktif</option><option>Nonaktif</option></select></div>' +
      '<p class="small muted">KLINQ tidak menyimpan kata sandi staf. Perubahan akses berlaku pada server dan dicatat di audit log.</p>' +
      '<div class="modal-actions"><button class="btn btn-secondary" data-action="close-user-modal" type="button">Tutup</button><button class="btn btn-primary" type="submit">Simpan akun</button></div></form></section>';
    document.body.appendChild(overlay);
    overlay.querySelector('#user-role').value = record.role || record.peran || 'admin';
    overlay.querySelector('#user-status').value = record.status || 'Aktif';
    overlay.querySelector('input, select').focus();
    overlay.addEventListener('click', event => { if (event.target === overlay) overlay.remove(); });
  }

  app.addEventListener('click', event => {
    if (event.target.closest('[data-action="close-modal"]')) document.getElementById('catalog-modal')?.remove();
    if (event.target.closest('[data-action="close-schedule-modal"]')) document.getElementById('schedule-modal')?.remove();
    if (event.target.closest('[data-action="close-user-modal"]')) document.getElementById('user-modal')?.remove();
  });

  window.addEventListener('hashchange', render);
  window.addEventListener('online', () => toast('Koneksi internet tersambung kembali.', 'success'));
  window.addEventListener('offline', () => toast('Koneksi internet terputus. Data server tidak dapat diperbarui.', 'warning'));
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    deferredInstallPrompt = event;
    const installButton = document.getElementById('install-app');
    if (installButton) installButton.hidden = false;
  });
  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    toast('KLINQ berhasil dipasang.', 'success');
  });
  render();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(error => {
        console.error('Service worker gagal didaftarkan:', error);
      });
    });
  }
})();
