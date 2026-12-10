// Vercel serverless function: live read-only integration with the official TED Search API.
// No API key is required for searching already-published TED notices.
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  const today = new Date();
  const from = new Date(today);
  from.setDate(from.getDate() - 45);
  const ymd = d => `${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}`;

  const payload = {
    query: `publication-date>=${ymd(from)}`,
    fields: [
      'publication-number', 'notice-title', 'buyer-name', 'buyer-country',
      'buyer-city', 'publication-date', 'deadline', 'deadline-receipt-tender-date-lot',
      'classification-cpv', 'estimated-value-proc', 'estimated-value-cur-proc', 'notice-type'
    ],
    page: 1,
    limit: 100,
    scope: 'ACTIVE',
    checkQuerySyntax: false,
    paginationMode: 'PAGE_NUMBER'
  };

  try {
    const upstream = await fetch('https://api.ted.europa.eu/v3/notices/search', {
      method: 'POST',
      headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const raw = await upstream.text();
    if (!upstream.ok) {
      return res.status(502).json({ error: 'TED API returned an error', status: upstream.status, detail: raw.slice(0, 1200) });
    }
    let data;
    try { data = JSON.parse(raw); } catch { return res.status(502).json({ error: 'TED API response was not valid JSON', detail: raw.slice(0, 500) }); }

    const rows = Array.isArray(data) ? data : (data.notices || data.results || data.data || data.documents || data.response?.docs || []);
    const value = (obj, key) => {
      const v = obj?.[key] ?? obj?.fields?.[key] ?? obj?.metadata?.[key];
      if (Array.isArray(v)) return v.join(', ');
      if (v && typeof v === 'object') return v.value || v.name || JSON.stringify(v);
      return v == null ? '' : String(v);
    };
    const notices = rows.map(row => {
      const publicationNumber = value(row, 'publication-number') || value(row, 'ND');
      return {
        id: publicationNumber,
        publicationNumber,
        title: value(row, 'notice-title') || value(row, 'TI') || 'Untitled TED notice',
        buyer: value(row, 'buyer-name') || value(row, 'AU') || 'Buyer not specified',
        country: value(row, 'buyer-country') || value(row, 'CY'),
        city: value(row, 'buyer-city') || value(row, 'TW'),
        publicationDate: value(row, 'publication-date') || value(row, 'PD'),
        deadline: value(row, 'deadline-receipt-tender-date-lot') || value(row, 'deadline') || value(row, 'DD'),
        cpv: value(row, 'classification-cpv') || value(row, 'PC'),
        value: value(row, 'estimated-value-proc') || '',
        currency: value(row, 'estimated-value-cur-proc') || '',
        noticeType: value(row, 'notice-type') || '',
        sourceUrl: publicationNumber ? `https://ted.europa.eu/en/notice/-/detail/${encodeURIComponent(publicationNumber)}` : 'https://ted.europa.eu/'
      };
    }).filter(n => n.publicationNumber || n.title !== 'Untitled TED notice');

    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    return res.status(200).json({ source: 'TED Search API', fetchedAt: new Date().toISOString(), total: data.total ?? data.totalNoticeCount ?? notices.length, notices, rawShape: Object.keys(data || {}) });
  } catch (error) {
    return res.status(502).json({ error: 'Could not reach TED Search API', detail: String(error.message || error) });
  }
}
