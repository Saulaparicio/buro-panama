import React, { useState, useEffect } from 'react';
import { CommunityEvent } from '../../types';
import { useTenant } from '../../contexts/TenantContext';
import { toast } from 'react-hot-toast';
import confetti from 'canvas-confetti';
import { supabase, sendRsvpEmail } from '../../supabase';
import { Icon } from '../../components/ui/Icon';
import { useConfirm } from '../../components/ui/ConfirmDialog';
import { LabeledProgressIndicator } from '../../components/ui/LabeledProgressIndicator';

const ManageEvents: React.FC = () => {
    const confirmAction = useConfirm();
    const { tenant } = useTenant();
    const [events, setEvents] = useState<CommunityEvent[]>([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingEvent, setEditingEvent] = useState<CommunityEvent | null>(null);
    
    // Attendee states
    const [selectedEventForAttendees, setSelectedEventForAttendees] = useState<CommunityEvent | null>(null);
    const [attendees, setAttendees] = useState<any[]>([]);
    const [isAttendeesModalOpen, setIsAttendeesModalOpen] = useState(false);
    const [loadingAttendees, setLoadingAttendees] = useState(false);
    const [eventImage, setEventImage] = useState<File | null>(null);
    const [imagePreview, setImagePreview] = useState<string | null>(null);
    const [uploading, setUploading] = useState(false);

    const getNanoBananaAvatar = (index: string | number) => {
        return `https://api.dicebear.com/7.x/bottts-neutral/svg?seed=${index}&backgroundColor=b6e3f4,c0aede,d1d4f9`;
    };

    useEffect(() => {
        if (tenant?.id) {
            fetchEvents();
        }
    }, [tenant?.id]);

    const fetchEvents = async () => {
        if (!tenant?.id) return;
        
        try {
            setLoading(true);
            const { data, error } = await supabase
                .from('events')
                .select('*, rsvps_count:event_rsvps(count)')
                .eq('tenant_id', tenant.id)
                .order('event_date', { ascending: false });

            if (error) throw error;

            const formattedEvents = (data || []).map(event => ({
                ...event,
                rsvps_count: Array.isArray(event.rsvps_count)
                    ? (event.rsvps_count[0]?.count || 0)
                    : (event.rsvps_count?.count || 0)
            }));

            setEvents(formattedEvents);
        } catch (err) {
            console.error('Error fetching events:', err);
            toast.error('Error al cargar agenda del tenant');
        } finally {
            setLoading(false);
        }
    };

    const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const file = e.target.files[0];
            setEventImage(file);
            setImagePreview(URL.createObjectURL(file));
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            setUploading(true);
            let imageUrl = editingEvent?.image_url || '';

            if (eventImage) {
                const fileExt = eventImage.name.split('.').pop();
                const fileName = `${Math.random()}.${fileExt}`;
                const filePath = `event-${fileName}`;

                const { error: uploadError } = await supabase.storage
                    .from('events')
                    .upload(filePath, eventImage);

                if (uploadError) throw uploadError;

                const { data } = supabase.storage.from('events').getPublicUrl(filePath);
                imageUrl = data.publicUrl;
            }

            const eventData = {
                title: editingEvent?.title,
                description: editingEvent?.description,
                event_date: editingEvent?.event_date,
                location: editingEvent?.location,
                capacity: editingEvent?.capacity || null,
                image_url: imageUrl,
                is_active: editingEvent?.is_active ?? true
            };

            if (editingEvent?.id) {
                const { error } = await supabase
                    .from('events')
                    .update(eventData)
                    .eq('id', editingEvent.id);
                if (error) throw error;
                toast.success('EVENTO ACTUALIZADO');
            } else {
                const { data: { user } } = await supabase.auth.getUser();
                const { error } = await supabase
                    .from('events')
                    .insert([{
                        ...eventData,
                        created_by: user?.id,
                        tenant_id: tenant?.id
                    }]);
                if (error) throw error;
                toast.success('EVENTO REGISTRADO');
            }

            confetti({
                particleCount: 150,
                spread: 70,
                origin: { y: 0.6 },
                colors: ['#686000', '#FDE910', '#11171D']
            });

            setIsModalOpen(false);
            setEventImage(null);
            setImagePreview(null);
            fetchEvents();
        } catch (err: any) {
            console.error('Error saving event:', err);
            toast.error(err.message || 'ERROR EN EL REGISTRO');
        } finally {
            setUploading(false);
        }
    };

    const fetchAttendees = async (event: CommunityEvent) => {
        try {
            setLoadingAttendees(true);
            setSelectedEventForAttendees(event);
            setIsAttendeesModalOpen(true);

            const { data, error } = await supabase
                .from('event_rsvps')
                .select(`
                    id,
                    profile_id,
                    profiles (
                        id,
                        name,
                        email
                    )
                `)
                .eq('event_id', event.id);

            if (error) throw error;
            setAttendees(data || []);
        } catch (err) {
            console.error('Error fetching attendees:', err);
            toast.error('Error al cargar la lista de asistentes');
        } finally {
            setLoadingAttendees(false);
        }
    };

    const handleResendRsvpEmail = async (attendee: any) => {
        if (!selectedEventForAttendees) return;
        
        try {
            const profile = attendee.profiles;
            const email = profile.email;
            
            if (!email) {
                toast.error('El asistente no tiene correo electrónico');
                return;
            }

            const promise = sendRsvpEmail({
                to: email,
                memberName: profile.name || email,
                eventName: selectedEventForAttendees.title,
                eventDate: `${new Date(selectedEventForAttendees.event_date).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} a las ${new Date(selectedEventForAttendees.event_date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
                eventLocation: selectedEventForAttendees.location,
                tenantId: ''
            });

            toast.promise(promise, {
                loading: 'Reenviando confirmación...',
                success: 'Confirmación reenviada con éxito',
                error: 'Error al reenviar la confirmación'
            });
        } catch (err) {
            console.error('Error resending email:', err);
        }
    };

    const handleDelete = async (id: string) => {
        const ok = await confirmAction({
            title: 'Eliminar evento',
            message: '¿Confirma la eliminación permanente de este evento?',
            confirmLabel: 'Eliminar evento',
            variant: 'danger',
        });
        if (!ok) return;
        try {
            const { error } = await supabase.from('events').delete().eq('id', id);
            if (error) throw error;
            toast.success('EVENTO ELIMINADO');
            fetchEvents();
        } catch (err) {
            toast.error('ERROR EN LA OPERACIÓN');
        }
    };

    return (
        <div className="space-y-6 sm:space-y-8 animate-fade pb-20 max-w-[1600px] mx-auto px-1 sm:px-4 md:px-6">
            {/* Executive Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-2">
                <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.22em] text-stone-400 mb-1">
                        COMUNIDAD • AGENDA CULTURAL & NETWORKING
                    </p>
                    <h1 className="text-2xl sm:text-3xl font-black text-[#11171D] tracking-tight uppercase font-display">
                        EVENTOS
                    </h1>
                    <p className="text-xs text-stone-500 mt-1 font-semibold">
                        Programación de charlas, talleres y encuentros para miembros ({events.length} experiencias)
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => { setEditingEvent({ title: '', description: '', event_date: '', location: '', is_active: true } as CommunityEvent); setIsModalOpen(true); }}
                    className="w-full sm:w-auto px-5 py-3 bg-[#11171D] hover:bg-black text-[#FDE910] rounded-2xl text-xs font-black uppercase tracking-[0.15em] transition-all flex items-center justify-center gap-2 shadow-md border-none cursor-pointer"
                >
                    <Icon name="add" className="!text-base" />
                    Nuevo Evento
                </button>
            </div>

            {/* KPI Strip (2x2 on mobile, 4-col on desktop) */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
                {[
                    { label: 'Total Eventos', value: events.length, icon: 'local_activity', badge: 'Programados', colorClass: 'bg-blue-600 shadow-blue-600/20 border-blue-400/20' },
                    { label: 'Activos', value: events.filter(e => e.is_active !== false).length, icon: 'event_available', badge: 'Publicados', colorClass: 'bg-emerald-500 shadow-emerald-500/20 border-emerald-400/20' },
                    { label: 'Próximos', value: events.filter(e => new Date(e.event_date) >= new Date()).length, icon: 'schedule', badge: 'En agenda', colorClass: 'bg-amber-500 shadow-amber-500/20 border-amber-400/20' },
                    { label: 'Asistencia Est.', value: events.reduce((acc, e: any) => acc + (Number(e.rsvps_count?.[0]?.count ?? e.rsvps_count ?? 0)), 0), icon: 'groups', badge: 'RSVPs totales', colorClass: 'bg-indigo-600 shadow-indigo-600/20 border-indigo-400/20' },
                ].map((stat, idx) => (
                    <div key={idx} className={`group relative overflow-hidden flex flex-col justify-between min-h-[140px] sm:min-h-[170px] ${stat.colorClass.split(' ')[0]} text-white rounded-2xl sm:rounded-3xl p-4 sm:p-7 shadow-lg ${stat.colorClass.split(' ')[1]} border ${stat.colorClass.split(' ')[2]} hover:-translate-y-1 hover:shadow-xl transition-all duration-300`}>
                        <div className="absolute -right-6 top-1/2 -translate-y-1/2 text-white/15 group-hover:text-white/25 group-hover:scale-105 group-hover:rotate-3 transition-all duration-500 pointer-events-none select-none">
                            <Icon name={stat.icon} size={170} className="leading-none" />
                        </div>
                        <p className="text-[9px] sm:text-[10px] font-black uppercase tracking-[0.18em] text-white/85 relative z-10 font-display">{stat.label}</p>
                        <div className="relative z-10 space-y-2 sm:space-y-3">
                            <p className="text-3xl sm:text-5xl font-black tracking-tight font-display text-white leading-none">{stat.value}</p>
                            <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-white text-[9px] sm:text-[10px] font-bold tracking-wide shadow-sm">
                                {stat.badge}
                            </span>
                        </div>
                    </div>
                ))}
            </div>

            {loading ? (
        <div className="py-48 flex flex-col items-center justify-center gap-12">
            <LabeledProgressIndicator labels={['Sincronizando Agenda Cultural...', 'Consultando eventos...', 'Preparando calendario...']} intervalMs={1200} />
        </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                    {events.map((event, index) => (
                        <div 
                            key={event.id} 
                            onClick={() => { setEditingEvent(event); setIsModalOpen(true); }}
                            className="group relative bg-white rounded-[2.5rem] border border-slate-100 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-500 overflow-hidden cursor-pointer"
                        >
                            {/* Asset Container */}
                            <div className="aspect-[4/5] overflow-hidden bg-slate-50 relative">
                                <img 
                                    src={event.image_url || `https://picsum.photos/seed/${event.id}/800/1000`} 
                                    alt="" 
                                    className="w-full h-full object-cover transition-all duration-1000 group-hover:scale-110" 
                                />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700"></div>
                                
                                {/* Status Chip */}
                                <div className="absolute top-6 left-6 flex items-center gap-2 px-4 py-2 bg-white/90 backdrop-blur-md rounded-xl shadow-lg border border-white/20">
                                    <div className={`size-2 rounded-full ${event.is_active ? 'bg-emerald-500' : 'bg-rose-500'}`}></div>
                                    <span className="text-[10px] font-bold text-slate-900 uppercase tracking-widest">
                                        {event.is_active ? 'Publicado' : 'Borrador'}
                                    </span>
                                </div>
                            </div>

                            {/* Info Section */}
                            <div className="p-8 space-y-6">
                                <div className="space-y-3">
                                    <div className="flex justify-between items-center">
                                        <p className="text-[10px] font-black text-amber-500 uppercase tracking-[0.2em] font-display">
                                            {event.event_date ? new Date(event.event_date).toLocaleDateString('es-ES', { day: '2-digit', month: 'long' }).toUpperCase() : 'PENDIENTE'}
                                        </p>
                                        <div className="flex items-center gap-1.5 bg-slate-100 px-2.5 py-1 rounded-lg">
                                            <span className="text-[10px] font-black text-[#11171D]">
                                                {event.rsvps_count || 0} / {event.capacity || '∞'}
                                            </span>
                                            <Icon name="group" className="!text-xs text-[#11171D]" />
                                        </div>
                                    </div>
                                    <h3 className="text-2xl font-black text-[#11171D] tracking-tight group-hover:text-amber-600 transition-colors font-display uppercase">
                                        {event.title}
                                    </h3>
                                </div>

                                <div className="flex items-center justify-between pt-6 border-t border-slate-100">
                                    <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-wider text-slate-400">
                                        <Icon name="location_on" className="!text-base text-amber-500" />
                                        <span className="truncate max-w-[140px]">{event.location || 'Sede Buró'}</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={(e) => { e.stopPropagation(); fetchAttendees(event); }}
                                            className="size-10 rounded-xl flex items-center justify-center bg-slate-50 text-slate-600 hover:text-[#11171D] hover:bg-slate-200 transition-all border-none cursor-pointer"
                                            title="Ver lista de asistentes"
                                        >
                                            <Icon name="group" className="!text-lg" />
                                        </button>
                                        <button
                                            onClick={(e) => { e.stopPropagation(); handleDelete(event.id); }}
                                            className="size-10 rounded-xl flex items-center justify-center bg-slate-50 text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-all border-none cursor-pointer"
                                            title="Eliminar evento"
                                        >
                                            <Icon name="delete" className="!text-lg" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}
                    
                    {/* Add Placeholder */}
                    <button
                        onClick={() => { setEditingEvent({ title: '', description: '', event_date: '', location: '', is_active: true } as CommunityEvent); setIsModalOpen(true); }}
                        className="bg-white border-2 border-dashed border-slate-200 rounded-[2.5rem] hover:border-[#11171D] hover:bg-slate-50 transition-all flex flex-col items-center justify-center gap-6 group min-h-[500px] cursor-pointer"
                    >
                        <div className="size-16 bg-slate-50 text-slate-400 rounded-2xl flex items-center justify-center group-hover:scale-110 group-hover:text-[#11171D] group-hover:bg-[#FDE910] transition-all shadow-xs">
                            <Icon name="add" className="!text-3xl" />
                        </div>
                        <div className="text-center space-y-1">
                            <p className="text-sm font-black text-slate-900 group-hover:text-black uppercase tracking-wider font-display">Nuevo Evento</p>
                            <p className="text-xs text-slate-400 font-medium">Expandir agenda cultural</p>
                        </div>
                    </button>
                </div>
            )}

            {/* Editorial Modal Overhaul (Stitch Design System) */}
            {isModalOpen && (
                <div className="modal-backdrop" role="dialog" aria-modal="true">
                    <div className="modal-container w-full max-w-5xl !rounded-[2.5rem] overflow-hidden flex flex-col md:flex-row bg-white border border-slate-200 shadow-2xl animate-fade">
                        
                        {/* Left Pane - Image & Description */}
                        <div className="w-full md:w-[55%] p-6 md:p-8 space-y-6 flex flex-col justify-between bg-slate-50/50 border-r border-slate-100 overflow-y-auto max-h-[85vh]">
                            {/* Image Upload Area */}
                            <div className="relative group/img h-64 md:h-72 rounded-2xl overflow-hidden bg-slate-900 shadow-md border border-slate-200 flex items-center justify-center transition-all cursor-pointer">
                                {(imagePreview || editingEvent?.image_url) ? (
                                    <>
                                        <img
                                            src={imagePreview || editingEvent?.image_url}
                                            alt="Preview"
                                            className="w-full h-full object-cover opacity-90 transition-all duration-700 group-hover/img:scale-105"
                                        />
                                        <div className="absolute inset-0 bg-[#11171D]/60 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-sm">
                                            <span className="px-5 py-2.5 bg-[#FDE910] text-[#11171D] font-black text-[10px] uppercase tracking-widest rounded-full shadow-xl font-display">
                                                Cambiar Fotografía
                                            </span>
                                        </div>
                                    </>
                                ) : (
                                    <div className="text-center space-y-3 opacity-60 group-hover/img:opacity-100 transition-all text-white p-6">
                                        <div className="size-16 rounded-2xl bg-white/10 mx-auto flex items-center justify-center">
                                            <Icon name="add_a_photo" className="!text-3xl text-[#FDE910]" />
                                        </div>
                                        <p className="text-xs font-black uppercase tracking-widest text-white font-display">Subir Portada del Evento</p>
                                        <p className="text-[10px] text-slate-300 font-medium">JPG, PNG o WEBP de alta resolución</p>
                                    </div>
                                )}
                                <input
                                    type="file"
                                    className="absolute inset-0 opacity-0 cursor-pointer"
                                    accept="image/*"
                                    onChange={handleImageChange}
                                />
                            </div>

                            {/* Narrativa / Descripción */}
                            <div className="space-y-2">
                                <label className="text-[9px] font-black uppercase tracking-widest text-slate-500">
                                    Narrativa & Agenda del Evento
                                </label>
                                <textarea
                                    className="w-full h-32 border border-slate-200 rounded-xl p-4 text-xs font-medium text-slate-700 bg-white focus:border-[#11171D] focus:ring-1 focus:ring-[#11171D] outline-none transition-all resize-none"
                                    placeholder="Describe la experiencia, conferencistas, networking y valor agregado para los miembros de Buró..."
                                    value={editingEvent?.description || ''}
                                    onChange={e => setEditingEvent({ ...editingEvent, description: e.target.value })}
                                />
                            </div>
                        </div>

                        {/* Right Pane - Form & Actions */}
                        <div className="w-full md:w-[45%] bg-white p-6 md:p-8 flex flex-col justify-between overflow-y-auto max-h-[85vh]">
                            <form onSubmit={handleSubmit} className="flex flex-col h-full justify-between">
                                
                                {/* Header */}
                                <div className="flex items-start justify-between mb-6">
                                    <div>
                                        <span className="text-[9px] font-black uppercase tracking-[0.25em] text-amber-500 font-display">
                                            Agenda Cultural • Buró Panamá
                                        </span>
                                        <h2 className="text-xl font-black uppercase tracking-tight text-[#11171D] font-display mt-0.5">
                                            {editingEvent?.id ? 'Redefinir' : 'Configurar'} Evento
                                        </h2>
                                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">
                                            Publica experiencias exclusivas para la comunidad.
                                        </p>
                                    </div>
                                    <button 
                                        type="button"
                                        onClick={() => setIsModalOpen(false)} 
                                        className="modal-close-btn"
                                        aria-label="Cerrar modal"
                                    >
                                        <Icon name="close" className="!text-lg text-slate-700" />
                                    </button>
                                </div>

                                {/* Form Fields */}
                                <div className="space-y-4 flex-1">
                                    <div className="space-y-1">
                                        <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest">
                                            Título de la Experiencia
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            placeholder="EJ. SUMMIT CORPORATIVO & NETWORKING..."
                                            className="w-full border border-slate-200 rounded-xl p-3 text-xs bg-slate-50/50 font-bold text-slate-900 focus:bg-white focus:border-[#11171D] outline-none transition-all uppercase"
                                            value={editingEvent?.title || ''}
                                            onChange={e => setEditingEvent({ ...editingEvent, title: e.target.value })}
                                        />
                                    </div>

                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="space-y-1">
                                            <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest">
                                                Fecha & Hora
                                            </label>
                                            <input
                                                type="datetime-local"
                                                required
                                                className="w-full border border-slate-200 rounded-xl p-3 text-xs bg-slate-50/50 font-bold text-slate-900 focus:bg-white focus:border-[#11171D] outline-none transition-all"
                                                value={editingEvent?.event_date ? new Date(editingEvent.event_date).toISOString().slice(0, 16) : ''}
                                                onChange={e => setEditingEvent({ ...editingEvent, event_date: e.target.value })}
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest">
                                                Aforo Máximo
                                            </label>
                                            <input
                                                type="number"
                                                min="1"
                                                placeholder="ILIMITADO"
                                                className="w-full border border-slate-200 rounded-xl p-3 text-xs bg-slate-50/50 font-bold text-slate-900 focus:bg-white focus:border-[#11171D] outline-none transition-all"
                                                value={editingEvent?.capacity ?? ''}
                                                onChange={e => setEditingEvent({ ...editingEvent, capacity: e.target.value ? parseInt(e.target.value) : null })}
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-1">
                                        <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest">
                                            Ubicación / Sede
                                        </label>
                                        <input
                                            type="text"
                                            placeholder="MMG TOWER • COSTA DEL ESTE, PISO 4"
                                            className="w-full border border-slate-200 rounded-xl p-3 text-xs bg-slate-50/50 font-bold text-slate-900 focus:bg-white focus:border-[#11171D] outline-none transition-all uppercase"
                                            value={editingEvent?.location || ''}
                                            onChange={e => setEditingEvent({ ...editingEvent, location: e.target.value })}
                                        />
                                    </div>
                                    
                                    {/* Estado Switch */}
                                    <div className="pt-3 flex items-center justify-between border-t border-slate-100">
                                        <div className="space-y-0.5">
                                            <p className="text-[10px] font-black uppercase tracking-widest text-[#11171D]">Visibilidad Pública</p>
                                            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Activo en portal y app móvil</p>
                                        </div>
                                        <label className="relative inline-flex items-center cursor-pointer">
                                            <input 
                                                type="checkbox" 
                                                className="sr-only peer"
                                                checked={editingEvent?.is_active ?? true}
                                                onChange={e => setEditingEvent({ ...editingEvent, is_active: e.target.checked })}
                                            />
                                            <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#11171D]"></div>
                                        </label>
                                    </div>
                                </div>

                                {/* Action Buttons */}
                                <div className="space-y-2 pt-6 mt-6 border-t border-slate-100">
                                    <button
                                        type="submit"
                                        disabled={uploading || !editingEvent?.title || !editingEvent?.event_date}
                                        className="w-full py-3.5 bg-[#11171D] hover:bg-black text-[#FDE910] rounded-xl text-xs font-black uppercase tracking-widest shadow-lg shadow-black/10 transition-all border-none cursor-pointer flex items-center justify-center gap-2 font-display disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        {uploading ? (
                                            <div className="size-4 border-2 border-[#FDE910]/30 border-t-[#FDE910] rounded-full animate-spin"></div>
                                        ) : (
                                            <>
                                                <Icon name="check_circle" className="!text-base" />
                                                <span>{editingEvent?.id ? 'Actualizar Evento' : 'Publicar Experiencia'}</span>
                                            </>
                                        )}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setIsModalOpen(false)}
                                        className="w-full py-2.5 text-slate-400 hover:text-slate-700 text-[10px] font-black uppercase tracking-widest transition-colors border-none bg-transparent cursor-pointer"
                                    >
                                        Descartar y Salir
                                    </button>
                                </div>
                            </form>
                        </div>

                    </div>
                </div>
            )}

            {/* Attendees Modal Overhaul (Stitch Design System) */}
            {isAttendeesModalOpen && selectedEventForAttendees && (
                <div className="modal-backdrop" role="dialog" aria-modal="true">
                    <div className="modal-container max-w-2xl !rounded-[2.5rem] bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col">
                        <header className="p-8 pb-6 border-b border-slate-100 flex items-start justify-between bg-slate-50/50">
                            <div className="space-y-1">
                                <span className="text-[9px] font-black uppercase tracking-[0.25em] text-amber-500 font-display">
                                    Archivo de Registro • Buró Panamá
                                </span>
                                <h3 className="text-2xl tracking-tight uppercase font-black text-[#11171D] leading-none line-clamp-1 font-display">
                                    {selectedEventForAttendees.title}
                                </h3>
                                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-2 mt-1">
                                    <span className="size-2 rounded-full bg-emerald-500 inline-block"></span>
                                    {attendees.length} IDENTIDADES CONFIRMADAS
                                </p>
                            </div>
                            <button 
                                onClick={() => setIsAttendeesModalOpen(false)}
                                className="modal-close-btn"
                                aria-label="Cerrar modal"
                            >
                                <Icon name="close" className="!text-lg text-slate-700" />
                            </button>
                        </header>

                        <div className="p-8 space-y-4 max-h-[60vh] overflow-y-auto">
                            {loadingAttendees ? (
                                <div className="py-20 flex flex-col items-center justify-center gap-6">
                                    <LabeledProgressIndicator labels={['Consultando Registro de Asistencias...']} intervalMs={1200} />
                                </div>
                            ) : attendees.length > 0 ? (
                                <div className="space-y-3">
                                    {attendees.map((attendee, index) => (
                                        <div 
                                            key={attendee.id}
                                            style={{ animationDelay: `${index * 30}ms` }}
                                            className="flex items-center justify-between p-4 bg-slate-50/80 border border-slate-100 rounded-2xl hover:bg-white hover:shadow-md transition-all group"
                                        >
                                            <div className="flex items-center gap-4">
                                                <div className="size-11 rounded-xl overflow-hidden bg-white border border-slate-200 shadow-xs shrink-0">
                                                    <img 
                                                        src={getNanoBananaAvatar(attendee.profiles?.id || attendee.id)} 
                                                        className="w-full h-full object-cover" 
                                                        alt="Avatar" 
                                                    />
                                                </div>
                                                <div className="overflow-hidden">
                                                    <h4 className="text-xs font-black uppercase tracking-tight text-[#11171D] group-hover:text-amber-600 transition-colors truncate">
                                                        {attendee.profiles?.full_name || attendee.profiles?.name || 'Miembro Corporativo'}
                                                    </h4>
                                                    <p className="text-[10px] font-bold text-slate-400 truncate">
                                                        {attendee.profiles?.email}
                                                    </p>
                                                </div>
                                            </div>
                                            <button
                                                onClick={() => handleResendRsvpEmail(attendee)}
                                                className="size-10 rounded-xl bg-white border border-slate-200 text-[#11171D] hover:bg-[#11171D] hover:text-[#FDE910] transition-all flex items-center justify-center shadow-xs cursor-pointer"
                                                title="Reenviar Confirmación por Correo"
                                            >
                                                <Icon name="mail" className="!text-lg" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="py-20 text-center rounded-3xl border-2 border-dashed border-slate-200 space-y-4">
                                    <Icon name="group_off" className="!text-5xl text-slate-300 mx-auto" />
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Cero Asistentes Registrados</p>
                                </div>
                            )}
                        </div>

                        <footer className="p-6 border-t border-slate-100 flex justify-end bg-slate-50/50">
                            <button
                                onClick={() => setIsAttendeesModalOpen(false)}
                                className="w-full py-3.5 bg-[#11171D] text-[#FDE910] hover:bg-black rounded-xl font-black text-xs uppercase tracking-widest shadow-md transition-all border-none cursor-pointer font-display"
                            >
                                Cerrar Archivo
                            </button>
                        </footer>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ManageEvents;
