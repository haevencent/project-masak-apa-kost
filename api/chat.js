// Vercel Serverless Function — proxy ke Langflow
// Env vars yang wajib diatur di Vercel dashboard:
//   LANGFLOW_URL      URL endpoint run Langflow
//   LANGFLOW_API_KEY  API key / token Langflow

export default async function handler(req, res) {

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { message, session_id } = req.body;

  if (!message) {
    return res.status(400).json({ error: 'Pesan tidak boleh kosong' });
  }

  const langflowUrl    = process.env.LANGFLOW_URL;
  const langflowApiKey = process.env.LANGFLOW_API_KEY;

  if (!langflowUrl || !langflowApiKey) {
    return res.status(500).json({
      error: 'LANGFLOW_URL atau LANGFLOW_API_KEY belum diatur di Environment Variables.'
    });
  }

  try {
    const response = await fetch(langflowUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${langflowApiKey}`,
        'x-api-key': langflowApiKey
      },
      body: JSON.stringify({
        output_type: 'chat',
        input_type:  'chat',
        input_value: message,
        session_id:  session_id || 'default-session'
      })
    });

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: data.detail || `HTTP ${response.status}: Gagal memanggil Langflow`
      });
    }

    return res.status(200).json(data);

  } catch (error) {
    return res.status(500).json({
      error: 'Gagal terhubung ke server Langflow.'
    });
  }
}
