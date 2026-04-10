/* * Project: Wedding Gallery MVP
Profile Ref: Carmine Prestipino
Version: 1.2.0
Changes: Added user comment deletion, fixed syntax errors.
*/
import { supabase } from './supabaseClient.js';
const APP_VERSION = '1.2.0';
const PROFILE_REF = 'Carmine Prestipino';
// 🔹 Stato centrale
let eventId = new URLSearchParams(window.location.search).get('event') || sessionStorage.getItem('eventId');
if (!eventId) window.location.href = '/';
sessionStorage.setItem('eventId', eventId);
let guest = localStorage.getItem('cp_guest') || '';
let currentPhotoIndex = -1;
let photos = [];
// 🔹 Cache elementi DOM
const els = {
    modal: document.getElementById('nameModal'),
    guestName: document.getElementById('guestName'),
    enterBtn: document.getElementById('enterBtn'),
    grid: document.getElementById('grid'),
    statusBanner: document.getElementById('statusBanner'),
    sIcon: document.getElementById('sIcon'),
    sText: document.getElementById('sText'),
    sDesc: document.getElementById('sDesc'),
    shopBtn: document.getElementById('shopBtn'),
    uploadSection: document.getElementById('uploadSection'),
    countdownBox: document.getElementById('countdownBox'),
    countdown: document.getElementById('countdown'),
    dropZone: document.getElementById('dropZone'),
    fileIn: document.getElementById('fileIn'),
    upStatus: document.getElementById('upStatus'),
    pCount: document.getElementById('pCount'),
    lightbox: document.getElementById('lightbox'),
    lbImg: document.getElementById('lbImg'),
    lbPrev: document.getElementById('lbPrev'),
    lbNext: document.getElementById('lbNext'),
    lbClose: document.getElementById('lbClose'),
    commList: document.getElementById('commList'),
    commForm: document.getElementById('commForm'),
    commText: document.getElementById('commText'),
    notifyCheck: document.getElementById('notifyCheck'),
    emailForm: document.getElementById('emailForm'),
    emailIn: document.getElementById('emailIn'),
    saveEmail: document.getElementById('saveEmail'),
    y: document.getElementById('y')
};
// 🔹 Modal Ospite
if (!els.modal) {
    console.warn('⚠️ Elemento nameModal non trovato');
} else if (!guest) {
    els.modal.classList.remove('hidden');
} else {
    els.modal.classList.add('hidden');
    initGallery();
}
els.guestName?.addEventListener('keypress', (e) => { if (e.key === 'Enter') els.enterBtn?.click(); });
els.enterBtn?.addEventListener('click', () => {
    const n = els.guestName?.value.trim();
    if (n) {
        localStorage.setItem('cp_guest', n);
        guest = n;
        els.modal?.classList.add('hidden');
        initGallery();
    }
});
// 🔹 Inizializzazione Galleria
async function initGallery() {
    if (!eventId) return;
    const { data: evt, error } = await supabase.from('events').select('status, green_start_date, external_link').eq('id', eventId).maybeSingle();
    if (error || !evt) {
        console.error('🚨 Errore fetch evento:', error);
        if (els.grid) els.grid.innerHTML = '<p style="grid-column:1/-1;text-align:center;color:var(--error)">Evento non disponibile.</p>';
        return;
    }
    if (els.statusBanner) {
        const isGreen = evt.status === 'green';
        els.statusBanner.className = `status-banner ${isGreen ? 'green' : 'red'}`;
        if (els.sIcon) els.sIcon.textContent = isGreen ? '🟢' : '🔴';
        if (els.sText) els.sText.textContent = isGreen ? 'Foto pronte!' : 'Galleria in aggiornamento';
        if (els.sDesc) els.sDesc.textContent = isGreen ? 'Acquista stampe o scarica.' : 'Le foto saranno presto disponibili.';
        if (isGreen && evt.external_link && els.shopBtn) {
          els.shopBtn.href = evt.external_link;
          els.shopBtn.style.display = 'inline-flex';
        }
        els.uploadSection?.classList.toggle('hidden', isGreen);
        els.countdownBox?.classList.toggle('hidden', !isGreen);
        if (isGreen && evt.green_start_date) startCountdown(evt.green_start_date);
    }
    loadGallery();
    setupUpload();
}
// 🔹 Countdown 5 giorni
function startCountdown(d) {
    const end = new Date(new Date(d).getTime() + 5 * 24 * 60 * 60 * 1000);
    const tick = () => {
        const diff = end - new Date();
        if (diff <= 0) { if (els.countdown) els.countdown.textContent = 'Scaduto'; return; }
        const g = Math.floor(diff / 864e5);
        const h = Math.floor((diff % 864e5) / 36e5);
        const m = Math.floor((diff % 36e5) / 6e4);
        if (els.countdown) els.countdown.textContent = `${g}g ${h.toString().padStart(2,'0')}h ${m.toString().padStart(2,'0')}m`;
    };
    tick();
    setInterval(tick, 60000);
}
// 🔹 Caricamento Foto
async function loadGallery() {
    const { data: photosData, error } = await supabase.from('photos').select('*').eq('event_id', eventId).order('created_at', { ascending: false });
    if (!els.grid) return;
    if (error) {
        els.grid.innerHTML = `<p style="grid-column:1/-1;text-align:center;color:var(--error)">Errore caricamento.</p>`;
        return;
    }
    photos = photosData || [];
    if (els.pCount) els.pCount.textContent = `(${photos.length})`;
    if (!photos.length) {
        els.grid.innerHTML = '<p style="grid-column:1/-1;text-align:center;color:#999;">Nessuna foto ancora.</p>';
        return;
    }
    els.grid.innerHTML = '';
    photos.forEach((p, i) => {
        const { data } = supabase.storage.from('wedding-photos').getPublicUrl(p.storage_path);
        const imageUrl = data?.publicUrl || '';
        const div = document.createElement('div');
        div.className = 'gallery-item';
        div.innerHTML = `<img src="${imageUrl}" alt="${p.filename || 'Foto'}" loading="lazy">`;
        div.onclick = () => openLightbox(i);
        els.grid.appendChild(div);
    });
}
// 🔹 Gestione Upload
async function handleFiles(files) {
    if (!els.upStatus) return;
    const valid = Array.from(files).filter(f => f.type.startsWith('image/'));
    if (!valid.length) return;
    els.upStatus.textContent = `⏳ Caricamento...`;
    let ok = 0;
    for (const f of valid) {
        try {
            const unique = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
            const path = `${eventId}/${unique}_${f.name.replace(/[^a-z0-9.]/gi, '_')}`;
            const { error: uErr } = await supabase.storage.from('wedding-photos').upload(path, f);
            if (uErr) throw uErr;
            await supabase.from('photos').insert({ event_id: eventId, storage_path: path, filename: f.name, uploaded_by: guest || 'Anonimo' });
            ok++;
        } catch (err) { console.error('Upload error:', err); }
    }
    els.upStatus.textContent = ok > 0 ? `✅ Caricate ${ok} foto` : '❌ Errore';
    setTimeout(() => { if (els.upStatus) els.upStatus.textContent = ''; }, 3000);
    loadGallery();
}
function setupUpload() {
    if (!els.dropZone || !els.fileIn) return;
    els.dropZone.onclick = () => els.fileIn.click();
    els.fileIn.onchange = (e) => handleFiles(e.target.files);
}
// 🔹 Lightbox & Utility
window.openLightbox = (i) => {
    if (!photos[i] || !els.lightbox) return;
    currentPhotoIndex = i;
    const { data } = supabase.storage.from('wedding-photos').getPublicUrl(photos[i].storage_path);
    if (els.lbImg) els.lbImg.src = data.publicUrl;
    els.lightbox.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    loadComments(photos[i].id);
    updateNav();
};
function closeLB() {
    els.lightbox?.classList.add('hidden');
    document.body.style.overflow = '';
}
function updateNav() {
    if (els.lbPrev) els.lbPrev.disabled = currentPhotoIndex <= 0;
    if (els.lbNext) els.lbNext.disabled = currentPhotoIndex >= photos.length - 1;
}
function navLB(dir) {
    const ni = currentPhotoIndex + dir;
    if (ni >= 0 && ni < photos.length) openLightbox(ni);
}
els.lbClose?.addEventListener('click', closeLB);
els.lbPrev?.addEventListener('click', () => navLB(-1));
els.lbNext?.addEventListener('click', () => navLB(1));

// 🔹 Commenti (con eliminazione propria)
async function loadComments(pid) {
    if (!els.commList) return;
    const { data, error } = await supabase.from('comments').select('*').eq('photo_id', pid).order('created_at');
    if (error || !data?.length) {
        els.commList.innerHTML = '<p style="color:#999;text-align:center;padding:10px;">Sii il primo a commentare!</p>';
        return;
    }
    const escape = (str) => str.replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
    const currentGuest = guest || 'Anonimo';

    els.commList.innerHTML = data.map(c => {
        const isMine = (c.nickname || 'Anonimo') === currentGuest;
        const delBtn = isMine ? `<button class="del-comment-btn" data-id="${c.id}" data-pid="${pid}" style="margin-left:auto;background:none;border:none;cursor:pointer;color:#ff6b6b;font-size:16px;" title="Elimina tuo commento">🗑️</button>` : '';
        return `<div class="comment" style="display:flex;justify-content:space-between;align-items:flex-start;">
            <div><strong>${escape(c.nickname || 'Anonimo')}</strong> <small>${new Date(c.created_at).toLocaleDateString()}</small><div>${escape(c.content || '')}</div></div>
            ${delBtn}
        </div>`;
    }).join('');
}

// 🔹 Event Delegation per eliminazione commenti utente
els.commList?.addEventListener('click', async (e) => {
    const btn = e.target.closest('.del-comment-btn');
    if (!btn) return;
    if (!confirm('Vuoi davvero eliminare il tuo commento?')) return;

    const commentId = btn.dataset.id;
    const photoId = btn.dataset.pid;
    const { error } = await supabase.from('comments').delete().eq('id', commentId);
    if (!error) loadComments(photoId);
    else alert('Errore durante l\'eliminazione.');
});

els.commForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const txt = els.commText?.value.trim();
    if (!txt || currentPhotoIndex < 0) return;
    const { error } = await supabase.from('comments').insert({
        photo_id: photos[currentPhotoIndex].id,
        nickname: guest || 'Anonimo',
        content: txt
    });
    if (!error) {
        els.commText.value = '';
        loadComments(photos[currentPhotoIndex].id);
    }
});
// Footer
if (els.y) els.y.textContent = new Date().getFullYear();
/**
HISTORICAL VERSION LOG:
v1.0.0 - Initial MVP
v1.2.0 - Added user comment deletion & fixed syntax errors
*/