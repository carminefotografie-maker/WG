/* * Project: Wedding Gallery - Admin Panel
 * Author/Ref: Carmine Prestipino
 * Version: 1.2.6 - UNIFIED VERSION (Login Fix + Full Features)
 */

import { supabase } from './supabaseClient.js';

// --- INIZIALIZZAZIONE ---
document.addEventListener('DOMContentLoaded', () => {
    const isAdmin = sessionStorage.getItem('cp_admin') === '1';
    if (isAdmin) {
        document.getElementById('admin-gate')?.classList.add('hidden');
        document.getElementById('dashboard')?.classList.remove('hidden');
        loadEvents();
    }
    const yearEl = document.getElementById('y');
    if (yearEl) yearEl.textContent = new Date().getFullYear();
});

// --- FUNZIONE DI LOGIN (VERSIONE CORRETTA) ---
const loginBtn = document.getElementById('loginBtn');
if (loginBtn) {
    loginBtn.onclick = async () => {
        const passIn = document.getElementById('adminPass')?.value.trim();
        const msg = document.getElementById('loginMsg');

        if (!passIn) {
            if (msg) msg.textContent = 'Inserisci la password.';
            return;
        }

        if (msg) msg.textContent = 'Verifica in corso...';

        try {
            const { data: auth, error } = await supabase
                .from('admin_settings')
                .select('value')
                .eq('key', 'admin_password')
                .maybeSingle();

            if (error) throw error;

            if (auth && auth.value === passIn) {
                sessionStorage.setItem('cp_admin', '1');
                document.getElementById('admin-gate')?.classList.add('hidden');
                document.getElementById('dashboard')?.classList.remove('hidden');
                loadEvents();
            } else {
                if (msg) msg.textContent = 'Password errata.';
            }
        } catch (err) {
            console.error('Errore Login:', err);
            if (msg) msg.textContent = 'Errore di connessione.';
        }
    };
}

// Supporto tasto Invio
document.getElementById('adminPass')?.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') document.getElementById('loginBtn')?.click();
});

// --- GESTIONE EVENTI (RIPRISTINATA COMPLETA) ---
window.loadEvents = async () => {
    const container = document.getElementById('eventList');
    if (!container) return;
    container.innerHTML = '<p style="text-align:center">Caricamento eventi...</p>';

    const { data: events, error } = await supabase
        .from('events')
        .select('*')
        .is('deleted_at', null)
        .order('created_at', { ascending: false });

    if (error) {
        container.innerHTML = `<p style="color:red">Errore: ${error.message}</p>`;
        return;
    }

    if (!events || events.length === 0) {
        container.innerHTML = '<p style="text-align:center;color:#999">Nessun evento creato.</p>';
        return;
    }

    container.innerHTML = '';
    events.forEach(e => {
        const galleryLink = `${location.origin}/gallery.html?event=${e.id}`;
        const card = document.createElement('div');
        card.className = 'event-card';
        card.style.borderLeft = `4px solid ${e.status === 'green' ? '#28a745' : '#ffc107'}`;
        card.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                <div>
                    <h3 style="margin:0">${e.name}</h3>
                    <p style="font-size:12px; color:#666">Codice: <strong>${e.code}</strong> | Stato: ${e.status.toUpperCase()}</p>
                </div>
                <div id="qr-${e.id}" style="background:white; padding:5px; border-radius:5px;"></div>
            </div>
            <div style="margin-top:15px; border-top:1px solid #eee; padding-top:10px;">
                <input type="text" class="input" id="link-${e.id}" value="${e.external_link || ''}" placeholder="Link esterno (Shop)" style="width:100%; margin-bottom:8px;">
                <button class="btn btn-sm" onclick="saveExternalLink('${e.id}', this)">Salva Link</button>
            </div>
            <div style="margin-top:20px; display:flex; gap:8px; flex-wrap:wrap;">
                <button class="btn btn-outline" onclick="viewPhotos('${e.id}','${e.name.replace(/'/g, "\\'")}')">👁️ Vedi Foto</button>
                <button class="btn ${e.status === 'green' ? 'btn-danger' : 'btn-success'}" onclick="updateStatus('${e.id}','${e.status}')">
                    ${e.status === 'green' ? '🔴 Disattiva' : '🟢 Attiva'}
                </button>
                <button class="btn btn-outline" onclick="deleteEvent('${e.id}')">🗑️ Elimina</button>
                <button class="btn btn-outline" onclick="copyToClipboard('${galleryLink}')">📋 Link Gallery</button>
            </div>
        `;
        container.appendChild(card);
        
        // Generazione QR Code se la libreria è presente (controlla admin.html)
        if (window.QRCode) {
            new QRCode(document.getElementById(`qr-${e.id}`), { text: galleryLink, width: 80, height: 80 });
        }
    });
};

// --- AZIONI EVENTO ---
window.createNewEvent = async () => {
    const nameIn = document.getElementById('newEventName')?.value.trim();
    const dateIn = document.getElementById('newEventDate')?.value;
    const codeIn = document.getElementById('newEventCode')?.value.trim();

    if (!nameIn) { alert('⚠️ Inserisci almeno il nome dell\'evento.'); return; }

    let code = codeIn;
    if (!code) {
        const base = nameIn.replace(/[^A-Z0-9]/gi, '').slice(0, 4).toUpperCase();
        code = `${base}-${Date.now().toString(36).toUpperCase()}`;
    }

    try {
        const { error } = await supabase
            .from('events')
            .insert([{ name: nameIn, date: dateIn || null, code: code, status: 'red' }]);

        if (error) throw error;
        alert('✅ Evento creato!');
        document.getElementById('newEventName').value = '';
        document.getElementById('newEventDate').value = '';
        document.getElementById('newEventCode').value = '';
        loadEvents();
    } catch (err) { alert('❌ Errore: ' + err.message); }
};

window.saveExternalLink = async (id, btn) => {
    const val = document.getElementById(`link-${id}`)?.value.trim();
    const { error } = await supabase.from('events').update({ external_link: val || null }).eq('id', id);
    if (!error) {
        btn.textContent = '✅ Salvato';
        setTimeout(() => { btn.textContent = 'Salva Link'; }, 2000);
    }
};

window.updateStatus = async (id, currentStatus) => {
    const newStatus = currentStatus === 'red' ? 'green' : 'red';
    const updateData = { status: newStatus };
    if (newStatus === 'green') updateData.green_start_date = new Date().toISOString();
    await supabase.from('events').update(updateData).eq('id', id);
    loadEvents();
};

window.deleteEvent = async (id) => {
    if (!confirm('Spostare nel cestino?')) return;
    await supabase.from('events').update({ deleted_at: new Date().toISOString() }).eq('id', id);
    loadEvents();
};

// --- VISUALIZZATORE FOTO ---
window.viewPhotos = async (eid, name) => {
    const existing = document.getElementById('photoViewerModal');
    if (existing) existing.remove();

    try {
        const { data: photos, error } = await supabase
            .from('photos')
            .select('*')
            .eq('event_id', eid)
            .order('created_at', { ascending: false });

        if (error) throw error;

        const modal = document.createElement('div');
        modal.id = 'photoViewerModal';
        modal.className = 'lightbox';
        // Stile inline per emergenza se il CSS non carica
        modal.style = "position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.95); z-index:9999; overflow-y:auto; padding:20px; color:white;";
        
        modal.innerHTML = `
            <div style="max-width:1100px; margin: 0 auto;">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                    <h2>Galleria: ${name} (${(photos || []).length} foto)</h2>
                    <button onclick="closePhotoViewer()" style="background:none; border:none; color:white; font-size:30px; cursor:pointer;">&times;</button>
                </div>
                <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(150px, 1fr)); gap:15px; margin-top:20px;">
                    ${(photos || []).map(p => {
                        const { data } = supabase.storage.from('wedding-photos').getPublicUrl(p.storage_path);
                        return `
                            <div style="position:relative; aspect-ratio:1;">
                                <img src="${data.publicUrl}" style="width:100%; height:100%; object-fit:cover; border-radius:5px;">
                                <button onclick="removePhoto('${p.id}','${eid}','${ename}')" style="position:absolute; top:5px; right:5px; background:red; color:white; border:none; border-radius:50%; width:24px; height:24px; cursor:pointer;">✕</button>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        document.body.style.overflow = 'hidden';
    } catch (err) { alert('Errore caricamento foto: ' + err.message); }
};

window.closePhotoViewer = () => {
    document.getElementById('photoViewerModal')?.remove();
    document.body.style.overflow = '';
};

window.removePhoto = async (pid, eid, ename) => {
    if (!confirm('Eliminare definitivamente questa foto?')) return;
    try {
        const { data: photo } = await supabase.from('photos').select('storage_path').eq('id', pid).maybeSingle();
        if (photo?.storage_path) {
            await supabase.storage.from('wedding-photos').remove([photo.storage_path]);
        }
        await supabase.from('photos').delete().eq('id', pid);
        viewPhotos(eid, ename); // Ricarica il visualizzatore
    } catch (err) { alert('Errore eliminazione: ' + err.message); }
};

// --- UTILITY ---
window.copyToClipboard = (text) => {
    navigator.clipboard.writeText(text).then(() => alert('Link copiato!'));
};

window.adminLogout = () => {
    sessionStorage.removeItem('cp_admin');
    window.location.reload();
};