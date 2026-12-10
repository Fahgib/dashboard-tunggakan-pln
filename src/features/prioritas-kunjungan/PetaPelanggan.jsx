import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, Flame, LocateFixed, Maximize2, Minimize2, UploadCloud, Crosshair, Square } from 'lucide-react';
import Segmented from '../../components/ui/Segmented.jsx';
import { useToast } from '../../components/ui/Toast.jsx';
import { PRIORITAS, STATUS_KUNJUNGAN, WARNA_DIKUNJUNGI } from '../../config/settings.js';
import { alamatLengkap, keteranganLokasi, linkMaps, punyaKoordinat } from '../../utils/lokasi.js';
import { cariKoordinatAlamat } from '../../utils/geoAlamat.js';
import { useData } from '../../context/DataContext.jsx';
import { formatAngka, formatRupiah } from '../../utils/format.js';

// =====================================================================
//  PETA PELANGGAN (Leaflet + OpenStreetMap)
//  - Mode Titik: warna = prioritas, cincin hijau = sudah dikunjungi
//  - Mode Peta panas: kepadatan tunggakan
//  - Lokasi saya, layar penuh, pilihan peta jalan / satelit
//  - Titik diambil dari ALAMAT di Excel (perkiraan kelurahan, lihat
//    utils/geoAlamat.js). Tombol "Perjelas titik dari alamat" mencari
//    alamat per jalan ke OpenStreetMap dan menyimpannya di browser.
//  Tombol-tombol sengaja diletakkan DI LUAR area peta supaya tidak
//  menutupi popup, dan peta dibungkus stacking context sendiri
//  (.map-shell) supaya tidak menimpa panel detail pelanggan.
// =====================================================================

const PUSAT_JATINEGARA = [-6.2235, 106.8695];

let muatHeat = null;
function loadHeat() {
  if (!muatHeat) {
    window.L = L; // plugin leaflet.heat membutuhkan L global
    muatHeat = import('leaflet.heat');
  }
  return muatHeat;
}

const tunggu = (ms, signal) =>
  new Promise((res) => {
    const t = setTimeout(res, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(t);
      res();
    }, { once: true });
  });

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/**
 * rows    : pelanggan yang ditampilkan (sudah difilter halaman)
 * status  : (row) => kode status kunjungan ('' bila belum)
 * onBuka  : (idpel) => buka panel detail
 * posisi / setPosisi : lokasi petugas (untuk rute terdekat)
 * fitKey  : berubah -> peta menyesuaikan zoom ke titik-titik
 */
export default function PetaPelanggan({ rows, status, onBuka, posisi, setPosisi, fitKey, navigate }) {
  const shellRef = useRef(null);
  const elRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);
  const posRef = useRef(null);
  const [mode, setMode] = useState('titik');
  const [layarPenuh, setLayarPenuh] = useState(false);
  const [cari, setCari] = useState(null); // progres "Perjelas titik": {i, total, ketemu}
  const batalRef = useRef(null);
  const toast = useToast();
  const { tambahLokasi } = useData();

  // simpan callback terbaru agar popup selalu memakai data terkini
  const cb = useRef({ status, onBuka });
  cb.current = { status, onBuka };

  const titik = rows.filter(punyaKoordinat);
  const perkiraan = titik.filter((r) => r.lokasiPerkiraan);
  // yang belum pernah dicari (yang gagal dicari tidak diulang)
  const bisaDiperjelas = perkiraan.filter((r) => !r.cariGagal);
  const titikRef = useRef(titik);
  titikRef.current = titik;

  // ---------- inisialisasi peta (sekali) ----------
  useEffect(() => {
    const map = L.map(elRef.current, { preferCanvas: true, zoomControl: true }).setView(PUSAT_JATINEGARA, 13);
    const jalan = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(map);
    const satelit = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 19,
      attribution: 'Tiles &copy; Esri'
    });
    L.control.layers({ 'Peta jalan': jalan, Satelit: satelit }, null, { position: 'topright' }).addTo(map);
    L.control.scale({ imperial: false }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(elRef.current);
    const onFs = () => {
      setLayarPenuh(document.fullscreenElement === shellRef.current);
      setTimeout(() => {
        map.invalidateSize();
        // sesuaikan ulang zoom supaya titik memenuhi layar (masuk/keluar layar penuh)
        const t = titikRef.current;
        if (t.length) map.fitBounds(L.latLngBounds(t.map((r) => [r.lat, r.lng])).pad(0.08), { maxZoom: 16 });
      }, 150);
    };
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      ro.disconnect();
      document.removeEventListener('fullscreenchange', onFs);
      map.remove();
    };
  }, []);

  // ---------- gambar titik / peta panas ----------
  useEffect(() => {
    const map = mapRef.current;
    const group = layerRef.current;
    if (!map || !group) return;
    group.clearLayers();
    let batal = false;

    if (mode === 'titik') {
      // yang prioritas tinggi digambar terakhir supaya di atas
      const urut = [...titik].sort((a, b) => a.skor - b.skor);
      urut.forEach((r) => {
        const sudah = Boolean(cb.current.status(r));
        const warna = PRIORITAS[r.tingkat]?.warna || '#888';
        L.circleMarker([r.lat, r.lng], {
          radius: r.tingkat === 'tinggi' ? 7 : 6,
          color: sudah ? WARNA_DIKUNJUNGI : '#ffffff',
          weight: sudah ? 3 : 1.2,
          fillColor: sudah ? '#ffffff' : warna,
          fillOpacity: sudah ? 0.9 : 0.92
        })
          .bindPopup(() => buatPopup(r), { maxWidth: 320, autoPanPadding: [24, 24] })
          .addTo(group);
      });
    } else {
      loadHeat().then(() => {
        if (batal || !L.heatLayer) return;
        L.heatLayer(
          titik.map((r) => [r.lat, r.lng, 0.25 + (r.skor / 100) * 0.75]),
          { radius: 22, blur: 18, maxZoom: 16, gradient: { 0.2: '#ffd400', 0.5: '#f08c1c', 0.8: '#d6402e', 1: '#8f1d18' } }
        ).addTo(group);
      });
    }
    return () => {
      batal = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, fitKey, mode, status]);

  // ---------- sesuaikan zoom saat filter berubah ----------
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !titik.length) return;
    const b = L.latLngBounds(titik.map((r) => [r.lat, r.lng]));
    map.fitBounds(b.pad(0.08), { maxZoom: 16, animate: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey, titik.length]);

  // ---------- penanda lokasi saya ----------
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (posRef.current) posRef.current.remove();
    if (!posisi) return;
    posRef.current = L.marker([posisi.lat, posisi.lng], {
      icon: L.divIcon({ className: '', html: '<div class="my-loc"></div>', iconSize: [16, 16], iconAnchor: [8, 8] }),
      title: 'Lokasi saya'
    })
      .bindTooltip('Lokasi saya')
      .addTo(map);
    map.setView([posisi.lat, posisi.lng], Math.max(map.getZoom(), 15));
  }, [posisi]);

  function buatPopup(r) {
    const st = cb.current.status(r);
    const stLabel = STATUS_KUNJUNGAN.find((s) => s.value === (st || ''))?.label;
    const pr = PRIORITAS[r.tingkat];
    const div = document.createElement('div');
    div.className = 'pop';
    div.innerHTML = `
      <b>${esc(r.nama)}</b>
      <div class="m">IDPEL ${esc(r.idpel)}</div>
      <div style="margin-top:6px">${esc(alamatLengkap(r))}</div>
      <div class="m" style="margin-top:2px;font-style:italic">${esc(keteranganLokasi(r))}</div>
      <div style="margin-top:6px"><strong style="color:${pr?.warna}">Prioritas ${esc(pr?.label)}</strong> · skor ${r.skor}</div>
      <div class="m">Masih terlambat ${r.beruntun} bulan · Terlambat ${r.frek} dari ${r.bulanData} bulan</div>
      <div class="m">${esc(formatRupiah(r.rptag))} · ${r.lembar} lembar</div>
      <div style="margin-top:4px">Kunjungan: <strong>${esc(stLabel)}</strong></div>
      <div class="acts"><button type="button">Buka rincian</button><a href="${linkMaps(r)}" target="_blank" rel="noreferrer">Google Maps</a></div>`;
    div.querySelector('button').addEventListener('click', () => {
      if (document.fullscreenElement) document.exitFullscreen();
      mapRef.current?.closePopup();
      cb.current.onBuka(r.idpel);
    });
    return div;
  }

  // batalkan pencarian kalau halaman ditinggalkan
  useEffect(() => () => batalRef.current?.abort(), []);

  /** Cari titik per jalan dari alamat (OpenStreetMap), 1 alamat per detik, hasil disimpan di browser */
  const perjelas = async () => {
    if (cari) {
      batalRef.current?.abort();
      return;
    }
    const antre = [...bisaDiperjelas].sort((a, b) => b.skor - a.skor);
    if (!antre.length) return;
    const ctrl = new AbortController();
    batalRef.current = ctrl;
    const simpan = [];
    const rekam = (r, h) => ({
      idpel: r.idpel,
      kelurahan: r.kelurahan,
      kecamatan: r.kecamatan,
      ...(r.kota ? { kota: r.kota } : {}),
      ...(r.kddk ? { kddk: r.kddk } : {}),
      ...(h ? { lat: h.lat, lng: h.lng, sumber: 'alamat' } : { cariGagal: new Date().toISOString().slice(0, 10) })
    });
    let ketemu = 0;
    let galat = '';
    setCari({ i: 0, total: antre.length, ketemu: 0 });
    for (let i = 0; i < antre.length && !ctrl.signal.aborted; i++) {
      const r = antre[i];
      try {
        const h = await cariKoordinatAlamat(r, ctrl.signal);
        if (h) ketemu++;
        simpan.push(rekam(r, h));
      } catch (e) {
        if (!ctrl.signal.aborted) galat = e.message || 'Tidak bisa terhubung ke server peta';
        break;
      }
      setCari({ i: i + 1, total: antre.length, ketemu });
      if (simpan.length >= 10) await tambahLokasi(simpan.splice(0));
      await tunggu(1100, ctrl.signal); // aturan OpenStreetMap: maks. 1 permintaan per detik
    }
    if (simpan.length) await tambahLokasi(simpan.splice(0));
    setCari(null);
    batalRef.current = null;
    if (galat) toast(`${galat}. Titik perkiraan tetap dipakai, coba lagi nanti.`, 'error');
    else toast(`${formatAngka(ketemu)} alamat ditemukan titiknya, sisanya tetap perkiraan kelurahan`);
  };

  const lokasiSaya = () => {
    if (!navigator.geolocation) {
      toast('Browser tidak mendukung lokasi', 'error');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setPosisi({ lat: p.coords.latitude, lng: p.coords.longitude });
        toast('Lokasi Anda ditemukan');
      },
      () => toast('Izin lokasi ditolak / tidak tersedia', 'error'),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const toggleLayarPenuh = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else shellRef.current?.requestFullscreen?.();
  };

  return (
    <div>
      <div className="map-toolbar">
        <Segmented
          value={mode}
          onChange={setMode}
          ariaLabel="Mode peta"
          options={[
            { value: 'titik', label: <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><MapPin size={14} /> Titik</span> },
            { value: 'panas', label: <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><Flame size={14} /> Peta panas</span> }
          ]}
        />
        <button className="btn btn-ghost btn-sm" onClick={lokasiSaya} title="Tampilkan lokasi saya (untuk rute terdekat)">
          <LocateFixed size={15} /> Lokasi saya
        </button>
        <button className="btn btn-ghost btn-sm" onClick={toggleLayarPenuh}>
          <Maximize2 size={15} /> Layar penuh
        </button>
        {(bisaDiperjelas.length > 0 || cari) && (
          <button
            className={`btn btn-sm ${cari ? 'btn-primary' : 'btn-ghost'}`}
            onClick={perjelas}
            title="Cari titik per jalan dari alamat lewat OpenStreetMap (butuh internet, 1 alamat per detik, hasil disimpan di browser)"
          >
            {cari ? (
              <>
                <Square size={13} /> Berhenti · {formatAngka(cari.i)}/{formatAngka(cari.total)} ({formatAngka(cari.ketemu)} ketemu)
              </>
            ) : (
              <>
                <Crosshair size={15} /> Perjelas titik dari alamat ({formatAngka(bisaDiperjelas.length)})
              </>
            )}
          </button>
        )}
      </div>
      <div style={{ padding: '0 16px 16px' }}>
        <div className="map-shell" ref={shellRef}>
          <div className="map" ref={elRef} />
          {layarPenuh && (
            <button className="btn btn-primary btn-sm" onClick={toggleLayarPenuh} style={{ position: 'absolute', left: 12, bottom: 28, zIndex: 1000 }}>
              <Minimize2 size={15} /> Keluar layar penuh
            </button>
          )}
          {!titik.length && (
            <div className="map-empty">
              <div style={{ maxWidth: 420 }}>
                <MapPin size={32} style={{ color: 'var(--info)' }} />
                <h3 style={{ margin: '8px 0 4px' }}>{rows.length ? 'Alamat belum bisa dikenali' : 'Tidak ada pelanggan di daftar ini'}</h3>
                <p className="muted" style={{ margin: '0 0 12px', fontSize: 14 }}>
                  {rows.length
                    ? 'Titik ditebak dari nama kelurahan / jalan di kolom ALAMAT. Alamat di daftar ini belum dikenali. Tambahkan singkatannya di src/utils/geoAlamat.js, atau unggah file lokasi (opsional).'
                    : 'Ubah pilihan prioritas, kecamatan, atau filter di atas.'}
                </p>
                {rows.length > 0 && (
                  <button className="btn btn-ghost btn-sm" onClick={() => navigate('data')}>
                    <UploadCloud size={15} /> Unggah file lokasi (opsional)
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
        <p className="muted" style={{ fontSize: 12.5, margin: '8px 4px 0' }}>
          {formatAngka(titik.length)} titik di peta
          {perkiraan.length > 0 && ` (${formatAngka(perkiraan.length)} perkiraan dari alamat, ${formatAngka(titik.length - perkiraan.length)} titik pasti)`}
          {rows.length - titik.length > 0 && `, ${formatAngka(rows.length - titik.length)} alamat belum dikenali`}.
          {perkiraan.length > 0 && ' Titik perkiraan = sekitar kelurahannya, bukan rumah persis. Pakai tombol Google Maps di popup untuk menuju alamatnya.'}
        </p>
      </div>
    </div>
  );
}
