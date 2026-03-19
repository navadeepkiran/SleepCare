/**
 * Vercel Serverless Function: /api/wake
 *
 * Purpose:
 *   1. Ping the Render backend in the background so it wakes up from sleep.
 *   2. Immediately redirect the browser to the actual /form page.
 *
 * The QR code embedded in doctor cards points to:
 *   https://<vercel-app>/api/wake?docId=<id>&clinicId=<id>
 *
 * Environment variables required in Vercel dashboard:
 *   RENDER_BACKEND_URL  – e.g. https://dass-sleepalfa.onrender.com
 *   YOUFORM_FORM_ID     – e.g. vjmyur6c
 */
export default function handler(req, res) {
  const { docId, clinicId } = req.query;

  // Validate required param
  if (!docId) {
    res.status(400).send('Missing docId');
    return;
  }

  // Fire-and-forget: ping Render to wake it up.
  // We do NOT await this so the redirect is instant.
  const renderUrl = process.env.RENDER_BACKEND_URL;
  if (renderUrl) {
    fetch(`${renderUrl}/api/doctors/${encodeURIComponent(docId)}/verify`, {
      // Short timeout so this doesn't block anything
      signal: AbortSignal.timeout(10000),
    }).catch(() => {
      // Silently ignore – wakeup ping is best-effort
    });
  }

  // Redirect to the actual YouForm url
  const formId = process.env.YOUFORM_FORM_ID || 'vjmyur6c';
  const formUrl = `https://app.youform.com/forms/${encodeURIComponent(formId)}?docId=${encodeURIComponent(docId)}${clinicId ? `&clinicId=${encodeURIComponent(clinicId)}` : ''
    }`;

  res.writeHead(302, { Location: formUrl });
  res.end();
}
