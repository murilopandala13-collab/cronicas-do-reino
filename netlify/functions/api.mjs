const CABECALHOS_REMOVIDOS = [
  'accept-encoding',
  'connection',
  'content-encoding',
  'content-length',
  'host',
  'transfer-encoding',
];

export default async function encaminharAPI(request) {
  const backend = process.env.BACKEND_URL;
  if (!backend) {
    return Response.json(
      { erro: 'BACKEND_URL não foi configurada no ambiente Netlify.' },
      { status: 503 },
    );
  }

  const origem = new URL(request.url);
  const destino = new URL(origem.pathname + origem.search, backend);
  const headers = new Headers(request.headers);
  for (const nome of CABECALHOS_REMOVIDOS) headers.delete(nome);
  headers.set('x-forwarded-proto', origem.protocol.slice(0, -1));

  const opcoes = {
    method: request.method,
    headers,
    redirect: 'manual',
  };
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    opcoes.body = await request.arrayBuffer();
  }

  const upstream = await fetch(destino, opcoes);
  const respostaHeaders = new Headers(upstream.headers);
  for (const nome of CABECALHOS_REMOVIDOS) respostaHeaders.delete(nome);

  const cookies = upstream.headers.getSetCookie?.() || [];
  if (cookies.length) {
    respostaHeaders.delete('set-cookie');
    for (const cookie of cookies) respostaHeaders.append('set-cookie', cookie);
  }

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: respostaHeaders,
  });
}

export const config = { path: '/api/*' };
