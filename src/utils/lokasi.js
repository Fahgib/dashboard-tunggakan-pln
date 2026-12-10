// Bantuan alamat & peta

const cariAlamat = (r) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${r.alamat}${r.kelurahan ? ', ' + r.kelurahan : ''}${r.kecamatan ? ', ' + r.kecamatan : ''}, Jakarta`
  )}`;

/**
 * Link Google Maps: pakai koordinat kalau titiknya pasti (file lokasi / hasil cari alamat),
 * kalau titiknya hanya perkiraan kelurahan, Google Maps diminta mencari alamatnya.
 */
export const linkMaps = (r) =>
  r.lat && r.lng && !r.lokasiPerkiraan ? `https://www.google.com/maps/search/?api=1&query=${r.lat},${r.lng}` : cariAlamat(r);

export const alamatLengkap = (r) =>
  [r.alamat, r.kelurahan && `Kel. ${r.kelurahan}`, r.kecamatan && `Kec. ${r.kecamatan}`, r.kota].filter(Boolean).join(', ');

export const punyaKoordinat = (r) => Number.isFinite(r.lat) && Number.isFinite(r.lng);

/** Keterangan asal titik di peta, untuk popup & panel detail */
export function keteranganLokasi(r) {
  if (!punyaKoordinat(r)) return 'Belum ada titik';
  if (r.sumberLokasi === 'alamat') return 'Titik dari pencarian alamat (OpenStreetMap)';
  if (!r.lokasiPerkiraan) return 'Titik dari file lokasi';
  if (r.tingkatLokasi === 'gardu') return `Perkiraan: sekitar Kel. ${r.kelurahan} (ditebak dari gardu)`;
  if (r.tingkatLokasi === 'kecamatan') return `Perkiraan: sekitar Kec. ${r.kecamatan}`;
  return `Perkiraan: sekitar Kel. ${r.kelurahan} (dari alamat)`;
}
