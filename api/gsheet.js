// =====================================================================
//  /api/gsheet?id=<ID_SPREADSHEET>
//  Fungsi Vercel kecil yang mengambil Google Sheet sebagai .xlsx lalu
//  meneruskannya ke browser. Perlu karena browser memblokir unduhan
//  langsung dari docs.google.com (CORS). Sheet harus dibagikan
//  "Siapa saja yang memiliki link" (Viewer). Isi sheet tidak disimpan.
// =====================================================================

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id') || '';
  if (!/^[a-zA-Z0-9_-]{20,}$/.test(id)) {
    return Response.json({ error: 'ID Google Sheet tidak valid' }, { status: 400 });
  }

  let upstream;
  try {
    upstream = await fetch(`https://docs.google.com/spreadsheets/d/${id}/export?format=xlsx`, { redirect: 'follow' });
  } catch (e) {
    return Response.json({ error: `Google Sheet tidak bisa dihubungi: ${e.message}` }, { status: 502 });
  }

  const type = upstream.headers.get('content-type') || '';
  // Sheet privat -> Google mengirim halaman login (HTML), bukan file
  if (!upstream.ok || type.includes('text/html')) {
    const status = upstream.status === 404 ? 404 : 403;
    return Response.json(
      { error: status === 404 ? 'Google Sheet tidak ditemukan' : 'Google Sheet belum dibagikan "Siapa saja yang memiliki link"' },
      { status }
    );
  }

  // dialirkan (streaming) supaya file besar tidak terkena batas ukuran respons
  return new Response(upstream.body, {
    status: 200,
    headers: {
      'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'cache-control': 'no-store'
    }
  });
}
