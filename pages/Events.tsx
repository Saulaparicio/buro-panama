import React, { useState, useEffect } from 'react';
import { CommunityEvent } from '../types';
import { useTenant } from '../contexts/TenantContext';
import { toast } from 'react-hot-toast';
import { supabase, sendRsvpEmail } from '../supabase';
import { Icon } from '../components/ui/Icon';
import { LabeledProgressIndicator } from '../components/ui/LabeledProgressIndicator';

const Events: React.FC = () => {
  const { tenant } = useTenant();
  const [events, setEvents] = useState<CommunityEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [userRsvps, setUserRsvps] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<'upcoming' | 'past'>('upcoming');

  useEffect(() => {
    if (tenant?.id) {
      fetchEvents();
    }
    fetchUserRsvps();
  }, [tenant?.id]);

  const fetchEvents = async () => {
    if (!tenant?.id) return;
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('events')
        .select('*, rsvps_count:event_rsvps(count)')
        .eq('tenant_id', tenant.id)
        .order('event_date', { ascending: true });

      if (error) throw error;
      const formatted = (data || []).map((ev: any) => ({
        ...ev,
        rsvps_count: Array.isArray(ev.rsvps_count)
          ? (ev.rsvps_count[0]?.count ?? 0)
          : (typeof ev.rsvps_count === 'object' && ev.rsvps_count !== null ? (ev.rsvps_count.count ?? 0) : (ev.rsvps_count ?? 0))
      }));
      setEvents(formatted);
    } catch (err) {
      console.error('Error fetching events:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchUserRsvps = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('event_rsvps')
        .select('event_id')
        .eq('profile_id', user.id);

      if (error) throw error;
      setUserRsvps(data?.map(d => d.event_id) || []);
    } catch (err) {
      console.error('Error fetching RSVPs:', err);
    }
  };

  const handleRsvp = async (eventId: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast.error('Debes iniciar sesión para confirmar tu asistencia');
        return;
      }

      const isRsvpd = userRsvps.includes(eventId);

      if (isRsvpd) {
        const { error } = await supabase
          .from('event_rsvps')
          .delete()
          .eq('event_id', eventId)
          .eq('profile_id', user.id);
        if (error) throw error;
        setUserRsvps(prev => prev.filter(id => id !== eventId));
        toast.success('Asistencia cancelada');
      } else {
        const { error } = await supabase
          .from('event_rsvps')
          .insert([{ event_id: eventId, profile_id: user.id }]);
        if (error) throw error;

        setUserRsvps(prev => [...prev, eventId]);
        toast.success('¡Asistencia confirmada!');

        const event = events.find(e => e.id === eventId);
        const { data: profile } = await supabase.from('profiles').select('name, email').eq('id', user.id).single();

        if (event && profile) {
          sendRsvpEmail({
            to: profile.email || user.email || '',
            memberName: profile.name || user.email || 'Socio',
            eventName: event.title,
            eventDate: `${new Date(event.event_date).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} a las ${new Date(event.event_date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
            eventLocation: event.location,
            tenantId: tenant?.id || event.tenant_id
          }).catch(err => console.error('Error sending RSVP email:', err));
        }
      }
      fetchEvents();
    } catch (err) {
      toast.error('Error al gestionar tu asistencia');
    }
  };

  const filteredEvents = events.filter(e => {
    const isPast = new Date(e.event_date) < new Date();
    return activeTab === 'upcoming' ? !isPast : isPast;
  });

  return (
    <div className="space-y-8 animate-fade pb-24 max-w-7xl mx-auto">
      {/* Editorial Header */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-stone-200">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="size-10 bg-[#11171D] text-[#FDE910] rounded-xl flex items-center justify-center shadow-md">
              <Icon name="event" className="!text-xl" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-[0.25em] text-stone-400">Agenda Cultural & Negocios</span>
              <h1 className="text-xl md:text-2xl font-black tracking-tight text-[#11171D] uppercase leading-none">Eventos & Agenda</h1>
            </div>
          </div>
          <p className="text-xs md:text-sm font-medium text-stone-500 leading-relaxed max-w-xl">
            Curaduría de experiencias de alto valor, encuentros exclusivos y networking ejecutivo de primer nivel.
          </p>
        </div>

        <div className="flex bg-stone-100 p-1 rounded-xl border border-stone-200 shadow-sm">
          <button
            onClick={() => setActiveTab('upcoming')}
            className={`px-5 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all ${
              activeTab === 'upcoming' ? 'bg-[#11171D] text-white shadow-sm' : 'text-stone-500 hover:text-stone-900'
            }`}
          >
            Próximos
          </button>
          <button
            onClick={() => setActiveTab('past')}
            className={`px-5 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all ${
              activeTab === 'past' ? 'bg-[#11171D] text-white shadow-sm' : 'text-stone-500 hover:text-stone-900'
            }`}
          >
            Pasados
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main>
        {loading ? (
          <div className="py-28 flex flex-col items-center justify-center bg-white rounded-2xl border border-stone-200">
            <LabeledProgressIndicator labels={['Sincronizando eventos y masterclasses...']} intervalMs={1500} />
          </div>
        ) : filteredEvents.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredEvents.map((event, i) => {
              const eventDate = new Date(event.event_date);
              const isRsvpd = userRsvps.includes(event.id);

              return (
                <article
                  key={event.id}
                  className="group bg-white border border-stone-200/90 rounded-2xl overflow-hidden flex flex-col shadow-sm hover:shadow-md hover:border-stone-300 transition-all"
                >
                  <div className="relative aspect-[16/10] overflow-hidden bg-stone-100">
                    <img
                      src={event.image_url || `https://images.unsplash.com/photo-1540317580324-e51045a4263f?auto=format&fit=crop&q=80&w=800`}
                      alt={event.title}
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />

                    {/* Date Tag */}
                    <div className="absolute top-0 right-0 bg-[#11171D] text-[#FDE910] px-4 py-3 rounded-bl-2xl flex flex-col items-center shadow-md">
                      <span className="text-xl font-black leading-none font-manrope">
                        {eventDate.getDate()}
                      </span>
                      <span className="text-[9px] font-black uppercase tracking-wider mt-0.5 text-stone-200">
                        {eventDate.toLocaleDateString('es-ES', { month: 'short' })}
                      </span>
                    </div>

                    {isRsvpd && (
                      <div className="absolute bottom-3 left-3 bg-[#11171D] text-[#FDE910] px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider shadow-md">
                        Confirmado
                      </div>
                    )}
                  </div>

                  <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-[10px] text-stone-400 font-bold uppercase tracking-wider">
                        <Icon name="schedule" className="!text-xs text-stone-400" />
                        <span>{eventDate.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}</span>
                        <span>•</span>
                        <Icon name="location_on" className="!text-xs text-stone-400" />
                        <span className="line-clamp-1">{event.location}</span>
                      </div>

                      <h3 className="text-base font-bold text-stone-900 uppercase leading-snug group-hover:text-[#11171D] transition-colors">
                        {event.title}
                      </h3>

                      <p className="text-xs text-stone-500 leading-relaxed line-clamp-3 font-medium">
                        {event.description}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-stone-100 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-1.5 text-xs text-stone-500 font-medium">
                        <Icon name="group" className="!text-base text-stone-400" />
                        <span>{event.rsvps_count || 0} confirmados</span>
                      </div>

                      {activeTab === 'upcoming' && (
                        <button
                          onClick={() => handleRsvp(event.id)}
                          className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all ${
                            isRsvpd
                              ? 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
                              : 'bg-[#11171D] text-[#FDE910] hover:bg-black shadow-sm'
                          }`}
                        >
                          {isRsvpd ? 'Cancelar' : 'Confirmar'}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="py-24 flex flex-col items-center justify-center text-center space-y-4 bg-white rounded-2xl border border-stone-200/90 shadow-sm">
            <div className="size-16 rounded-full bg-stone-100 text-stone-400 flex items-center justify-center mx-auto">
              <Icon name="event_busy" className="!text-3xl" />
            </div>
            <div className="space-y-1">
              <h2 className="text-sm font-bold uppercase tracking-wider text-stone-800">
                {activeTab === 'upcoming' ? 'No hay eventos próximos' : 'No hay eventos pasados'}
              </h2>
              <p className="text-xs text-stone-500 max-w-sm mx-auto">
                {activeTab === 'upcoming'
                  ? 'Próximamente publicaremos masterclasses, charlas y encuentros de networking.'
                  : 'Los eventos concluidos aparecerán aquí para consulta de material.'}
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default Events;
