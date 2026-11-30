// Envia notificação (OneSignal) das ofertas relâmpago ainda não avisadas.
// Roda pelo GitHub Actions nos horários combinados. Precisa do secret ONESIGNAL_REST_KEY.
import fs from 'node:fs';
const APP_ID = 'c98dec98-0dce-4db3-91f5-0679c10ca807';
const KEY = process.env.ONESIGNAL_REST_KEY;
const html = fs.readFileSync('index.html', 'utf8');
const m = html.match(/<script id="produtos" type="application\/json">([\s\S]*?)<\/script>/);
const itens = JSON.parse(m[1]);
const feitos = fs.existsSync('notificados.json') ? JSON.parse(fs.readFileSync('notificados.json', 'utf8')) : [];
const hoje = Date.now();
if (process.env.TESTE === 'true') {
  if (!KEY) { console.log('Falta o secret ONESIGNAL_REST_KEY.'); process.exit(1); }
  const corpo = { app_id: APP_ID, target_channel: 'push', included_segments: ['Total Subscriptions'],
    headings: { en: '🔔 Teste da Vitrine da Vic', pt: '🔔 Teste da Vitrine da Vic' },
    contents: { en: 'Se você recebeu isso, os avisos de ofertas relâmpago estão funcionando!', pt: 'Se você recebeu isso, os avisos de ofertas relâmpago estão funcionando!' },
    url: 'https://vitrinedavic.com.br/' };
  const r = await fetch('https://api.onesignal.com/notifications', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Key ' + KEY }, body: JSON.stringify(corpo) });
  console.log(r.status, await r.text()); process.exit(r.ok ? 0 : 1);
}
if (process.env.TITULO && process.env.MENSAGEM) {
  if (!KEY) { console.log('Falta o secret ONESIGNAL_REST_KEY.'); process.exit(1); }
  const corpo = { app_id: APP_ID, target_channel: 'push', included_segments: ['Total Subscriptions'],
    headings: { en: process.env.TITULO, pt: process.env.TITULO }, contents: { en: process.env.MENSAGEM, pt: process.env.MENSAGEM },
    url: process.env.LINK || 'https://vitrinedavic.com.br/' };
  const r = await fetch('https://api.onesignal.com/notifications', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Key ' + KEY }, body: JSON.stringify(corpo) });
  console.log(r.status, await r.text()); process.exit(r.ok ? 0 : 1);
}
const brl = n => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const pend = itens.filter(p => p.relampago && !feitos.includes(p.id) && p.link && p.data &&
  (hoje - new Date(p.data + 'T12:00:00-03:00').getTime()) / 864e5 <= 2)
  .map(p => ({ ...p, pct: p.precoAntigo > p.preco ? Math.round((1 - p.preco / p.precoAntigo) * 100) : 0 }))
  .sort((a, b) => b.pct - a.pct);
if (!pend.length) { console.log('Nenhuma oferta relâmpago nova.'); process.exit(0); }
if (!KEY) { console.log('Falta o secret ONESIGNAL_REST_KEY.'); process.exit(1); }
const p = pend[0];
const titulo = '⚡ Oferta relâmpago' + (p.pct ? ` -${p.pct}%` : '');
let texto = p.nome + (p.preco ? ` por ${brl(p.preco)}` : '') + (p.precoAntigo > p.preco ? ` (era ${brl(p.precoAntigo)})` : '') + '. Corre que acaba!';
if (pend.length > 1) texto += ` +${pend.length - 1} oferta${pend.length > 2 ? 's' : ''} no site.`;
const url = pend.length > 1 ? 'https://vitrinedavic.com.br/' : p.link;
const corpo = { app_id: APP_ID, target_channel: 'push', included_segments: ['Total Subscriptions'],
  headings: { en: titulo, pt: titulo }, contents: { en: texto, pt: texto }, url };
if (/^https:\/\//.test(p.img || '')) corpo.chrome_web_image = p.img;
else if (p.img) corpo.chrome_web_image = 'https://vitrinedavic.com.br/' + p.img;
const r = await fetch('https://api.onesignal.com/notifications', { method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: 'Key ' + KEY }, body: JSON.stringify(corpo) });
const out = await r.text(); console.log(r.status, out);
if (!r.ok) process.exit(1);
fs.writeFileSync('notificados.json', JSON.stringify([...feitos, ...pend.map(x => x.id)], null, 1) + '\n');
