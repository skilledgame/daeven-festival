// Dæven: snubillett + forhåndsreservasjon via Supabase.
// URL og nøkkelen under er offentlige (publishable) og trygge å ha i nettsiden.
// Sikkerheten ligger i reglene i supabase/schema.sql.
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = 'https://plfzgiydzawrbtnypjvp.supabase.co';
const SUPABASE_KEY = 'sb_publishable_tQG6y1VrT08f26nhVTys0Q_n6cfWUTq';
const sb = createClient(SUPABASE_URL, SUPABASE_KEY);

const $ = (id) => document.getElementById(id);
const card = $('tk'), front = $('tk-flip'), form = $('tk-form');
const send = $('tk-send'), err = $('tk-err'), terms = $('tk-terms');
const hint = $('tk-hint'), done = $('tk-done'), doneMsg = $('tk-done-msg');
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const backTo = location.origin + location.pathname;
let googleUser = null;

function fitHeight() {
  form.style.bottom = 'auto';
  const h = Math.max(form.offsetHeight, 340);
  form.style.bottom = '';
  card.style.height = h + 'px';
}

function flip() {
  card.classList.add('flipped');
  front.inert = true;
  form.inert = false;
  fitHeight();
  setTimeout(() => form.querySelector('input:not([type=checkbox])')?.focus({ preventScroll: true }), reduce ? 0 : 700);
}

function unflip() {
  card.classList.remove('flipped');
  card.style.height = '';
  form.inert = true;
  front.inert = false;
  front.focus({ preventScroll: true });
}

function stamp(text, animate = true) {
  doneMsg.textContent = text;
  const show = () => { card.hidden = true; hint.hidden = true; done.hidden = false; };
  if (!animate) return show();
  card.classList.add('gone');
  setTimeout(show, reduce ? 0 : 650);
}

function showError(text, field) {
  err.textContent = text;
  form.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
  if (field) { field.setAttribute('aria-invalid', 'true'); field.focus(); }
  fitHeight();
}

function parseDate(v) {
  const m = v.trim().match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (!m) return null;
  const [d, mo, y] = [+m[1], +m[2], +m[3]];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCDate() !== d || dt.getUTCMonth() !== mo - 1 || y < 1900 || dt > new Date()) return null;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function useGoogleMode(user) {
  googleUser = user;
  $('tk-auth').hidden = true;
  form.querySelector('.tk-mail').hidden = true;
  form.querySelector('.tk-pass').hidden = true;
  const who = $('tk-who');
  who.hidden = false;
  who.innerHTML = '';
  who.append('Innlogget som ', Object.assign(document.createElement('strong'), { textContent: user.email }), '. ');
  const out = Object.assign(document.createElement('button'), { type: 'button', className: 'tk-link', textContent: 'Ikke deg?' });
  out.addEventListener('click', async () => { await sb.auth.signOut(); location.replace(backTo); });
  who.append(out);
  const meta = user.user_metadata || {};
  const name = (meta.full_name || meta.name || '').trim().split(/\s+/);
  if (name[0] && !form.fornavn.value) form.fornavn.value = name[0];
  if (name.length > 1 && !form.etternavn.value) form.etternavn.value = name.slice(1).join(' ');
}

front.addEventListener('click', flip);
$('tk-unflip').addEventListener('click', unflip);
terms.addEventListener('change', () => { send.disabled = !terms.checked; });

$('tk-google').addEventListener('click', async () => {
  const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: backTo + '#reserver' } });
  if (error) showError('Google-innlogging er ikke klar ennå. Lag bruker med e-post i stedet.');
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  err.textContent = '';
  const f = form.elements;
  const req = [[f.fornavn, 'Skriv fornavnet ditt.'], [f.etternavn, 'Skriv etternavnet ditt.']];
  if (!googleUser) {
    req.push([f.epost, 'Skriv en gyldig e-postadresse.']);
    req.push([f.passord, 'Passordet må ha minst 8 tegn.']);
  }
  for (const [el, msg] of req) {
    if (!el.value.trim() || !el.checkValidity()) return showError(msg, el);
  }
  if (!googleUser && f.passord.value.length < 8) return showError('Passordet må ha minst 8 tegn.', f.passord);
  let fodselsdato = '';
  if (f.fodselsdato.value.trim()) {
    fodselsdato = parseDate(f.fodselsdato.value);
    if (!fodselsdato) return showError('Skriv fødselsdato som dd.mm.åååå.', f.fodselsdato);
  }
  if (!terms.checked) return showError('Du må godta vilkårene for å reservere.', terms);

  const data = {
    fornavn: f.fornavn.value.trim(),
    etternavn: f.etternavn.value.trim(),
    mobil: f.mobil.value.trim(),
    fodselsdato,
    antall: Number(f.antall.value),
    russegruppe: f.russegruppe.value.trim(),
    godtatt_vilkar: true,
    markedsforing: f.markedsforing.checked
  };

  send.disabled = true;
  send.textContent = 'Sender …';
  try {
    if (googleUser) {
      const { error } = await sb.from('reservasjoner').insert({
        ...data,
        mobil: data.mobil || null,
        fodselsdato: data.fodselsdato || null,
        russegruppe: data.russegruppe || null,
        epost: googleUser.email
      });
      if (error && error.code === '23505') return stamp('Du er allerede registrert. Vi sender deg e-post når billettene slippes.');
      if (error) throw error;
      stamp('Du er registrert. Vi sender deg e-post når billettene slippes, så du kan kjøpe før alle andre.');
    } else {
      const { data: res, error } = await sb.auth.signUp({
        email: f.epost.value.trim(),
        password: f.passord.value,
        options: { data, emailRedirectTo: backTo }
      });
      if (error) {
        if (/already|registered|exists/i.test(error.message)) return showError('Denne e-posten har allerede en bruker.', f.epost);
        if (/password/i.test(error.message)) return showError('Passordet er for svakt. Bruk minst 8 tegn med tall og bokstaver.', f.passord);
        throw error;
      }
      if (res.user && Array.isArray(res.user.identities) && res.user.identities.length === 0) {
        return showError('Denne e-posten har allerede en bruker.', f.epost);
      }
      stamp('Du er registrert. Sjekk e-posten din og bekreft brukeren. Vi sier fra når billettene slippes.');
    }
  } catch (ex) {
    console.error(ex);
    showError('Noe gikk galt. Prøv igjen om litt.');
  } finally {
    send.textContent = 'Send reservasjon';
    send.disabled = !terms.checked;
  }
});

// Kommer brukeren tilbake innlogget (Google eller bekreftet e-post)?
(async () => {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return;
  const { data: row } = await sb.from('reservasjoner').select('id').maybeSingle();
  if (row) return stamp('Du er registrert. Vi sender deg e-post når billettene slippes.', false);
  useGoogleMode(session.user);
  flip();
})();
