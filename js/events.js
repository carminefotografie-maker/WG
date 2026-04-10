import { supabase } from './supabaseClient.js';

// 🔹 Recupera eventi (attivi o cestino)
export async function fetchEvents(view = 'active') {
  console.log(`📡 Fetch eventi: ${view}`);
  const { data, error } = await supabase
    .from('events')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('🚨 Errore DB fetchEvents:', error);
    throw error;
  }

  const all = data || [];
  return view === 'active'
    ? all.filter(e => e.deleted_at === null || e.deleted_at === undefined)
    : all.filter(e => e.deleted_at);
}

// 🔹 Crea nuovo evento
export async function createEvent(name, date, code) {
  if (!code) {
    const base = name.replace(/[^A-Z0-9]/gi, '').slice(0, 4).toUpperCase();
    code = `${base}-${Date.now().toString(36).toUpperCase()}`;
  }

  const { data, error } = await supabase
    .from('events')
    .insert({ name, date, code, status: 'red', deleted_at: null })
    .select()
    .single();

  if (error) {
    console.error('🚨 Errore DB createEvent:', error);
    throw error;
  }
  return { data, code };
}

// 🔹 Cambia stato rosso/verde
export async function toggleStatus(id, currentStatus) {
  const newStatus = currentStatus === 'red' ? 'green' : 'red';
  const updates = { status: newStatus };
  
  if (newStatus === 'green') {
    const {  evt } = await supabase.from('events').select('green_start_date').eq('id', id).maybeSingle();
    if (!evt?.green_start_date) updates.green_start_date = new Date().toISOString();
  }
  
  const { error } = await supabase.from('events').update(updates).eq('id', id);
  if (error) throw error;
}

// 🔹 Sposta nel cestino
export async function softDelete(id) {
  const { error } = await supabase.from('events').update({ deleted_at: new Date().toISOString() }).eq('id', id);
  if (error) throw error;
}

// 🔹 Ripristina dal cestino
export async function restoreEvent(id) {
  const { error } = await supabase.from('events').update({ deleted_at: null }).eq('id', id);
  if (error) throw error;
}

// 🔹 Elimina definitivo (+ foto storage)
export async function hardDelete(id) {
  const {  photos } = await supabase.from('photos').select('storage_path').eq('event_id', id);
  if (photos?.length) {
    await supabase.storage.from('wedding-photos').remove(photos.map(p => p.storage_path));
  }
  const { error } = await supabase.from('events').delete().eq('id', id);
  if (error) throw error;
}