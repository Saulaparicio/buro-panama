import React, { useState, useEffect } from 'react';
import { supabase } from '../supabase';
import { Member, Post } from '../types';
import { toast } from 'react-hot-toast';
import { Icon } from '../components/ui/Icon';
import { LabeledProgressIndicator } from '../components/ui/LabeledProgressIndicator';

const Community: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'wall' | 'directory'>('wall');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Todos');
  const [members, setMembers] = useState<Member[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUserProfile, setCurrentUserProfile] = useState<any>(null);

  // New post state
  const [newPostContent, setNewPostContent] = useState('');
  const [newPostImage, setNewPostImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);

  const categories = ['Todos', 'Tecnología', 'Diseño', 'Finanzas', 'Marketing', 'Legal'];

  useEffect(() => {
    fetchMembers();
    fetchPosts();
    fetchCurrentUser();

    const channel = supabase
      .channel('community-wall')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'posts' },
        () => {
          fetchPosts(); 
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchCurrentUser = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data } = await supabase.from('profiles').select('*').eq('id', user.id).single();
      setCurrentUserProfile(data);
    }
  };

  const fetchMembers = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('name', { ascending: true });

      if (error) throw error;
      if (data) {
        const mappedMembers = data.map(p => ({
          id: p.id,
          name: p.name,
          role: p.role || 'Miembro',
          company: p.company || 'Independiente',
          image: p.avatar_url,
          status: p.status,
          email: p.email,
          credits: p.credits || 0
        }));
        setMembers(mappedMembers as Member[]);
      }
    } catch (err) {
      console.error('Error fetching members:', err);
    }
  };

  const fetchPosts = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('posts')
        .select('*, profile:profiles(name, avatar_url)')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setPosts(data || []);
    } catch (err) {
      console.error('Error fetching posts:', err);
    } finally {
      setLoading(false);
    }
  };

  const handlePost = async () => {
    if (!newPostContent.trim() && !newPostImage) return;

    try {
      setPosting(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      let imageUrl = null;
      if (newPostImage) {
        const fileExt = newPostImage.name.split('.').pop();
        const filePath = `${user.id}/${Math.random()}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from('posts')
          .upload(filePath, newPostImage);

        if (uploadError) throw uploadError;

        const { data } = supabase.storage.from('posts').getPublicUrl(filePath);
        imageUrl = data.publicUrl;
      }

      const { error } = await supabase.from('posts').insert([{
        profile_id: user.id,
        content: newPostContent,
        image_url: imageUrl
      }]);

      if (error) throw error;
      setNewPostContent('');
      setNewPostImage(null);
      setImagePreview(null);
      toast.success('Publicación compartida con éxito');
      fetchPosts();
    } catch (err: any) {
      console.error('Error posting:', err);
      toast.error('Error al publicar');
    } finally {
      setPosting(false);
    }
  };

  const filteredMembers = members.filter(m =>
    (m.name?.toLowerCase().includes(search.toLowerCase()) ||
      m.company?.toLowerCase().includes(search.toLowerCase())) &&
    (category === 'Todos' || m.role?.includes(category))
  );

  return (
    <div className="space-y-8 animate-fade pb-24 max-w-7xl mx-auto">
      {/* Editorial Header */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-stone-200">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="size-10 bg-[#11171D] text-[#FDE910] rounded-xl flex items-center justify-center shadow-md">
              <Icon name="hub" className="!text-xl" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-[0.25em] text-stone-400">Red de Socios</span>
              <h1 className="text-xl md:text-2xl font-black tracking-tight text-[#11171D] uppercase leading-none">Comunidad & Directorio B</h1>
            </div>
          </div>
          <p className="text-xs md:text-sm font-medium text-stone-500 leading-relaxed max-w-xl">
            Conecta con líderes de industria, comparte novedades y expande tu red profesional en Buró Panamá.
          </p>
        </div>

        <div className="flex bg-stone-100 p-1 rounded-xl border border-stone-200 shadow-sm">
          <button
            onClick={() => setActiveTab('wall')}
            className={`px-5 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all ${
              activeTab === 'wall' ? 'bg-[#11171D] text-white shadow-sm' : 'text-stone-500 hover:text-stone-900'
            }`}
          >
            Muro
          </button>
          <button
            onClick={() => setActiveTab('directory')}
            className={`px-5 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all ${
              activeTab === 'directory' ? 'bg-[#11171D] text-white shadow-sm' : 'text-stone-500 hover:text-stone-900'
            }`}
          >
            Directorio
          </button>
        </div>
      </header>

      {activeTab === 'wall' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 space-y-6">
            {/* Create Post Card */}
            <div className="bg-white border border-stone-200/90 rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex gap-4">
                <img
                  src={currentUserProfile?.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(currentUserProfile?.name || 'User')}&background=11171D&color=FDE910`}
                  className="size-10 bg-stone-100 rounded-xl object-cover shrink-0 border border-stone-200"
                  alt="User"
                />
                <textarea
                  value={newPostContent}
                  onChange={(e) => setNewPostContent(e.target.value)}
                  placeholder="Comparte una actualización, oportunidad de negocio o consulta con el ecosistema..."
                  className="flex-1 bg-transparent border-none outline-none resize-none text-xs sm:text-sm min-h-[75px] text-stone-900 placeholder:text-stone-400"
                />
              </div>

              {imagePreview && (
                <div className="relative rounded-xl overflow-hidden border border-stone-200">
                  <img src={imagePreview} className="w-full max-h-[300px] object-cover" alt="Preview" />
                  <button
                    onClick={() => { setNewPostImage(null); setImagePreview(null); }}
                    className="absolute top-2 right-2 size-8 bg-black/60 text-white rounded-full flex items-center justify-center backdrop-blur-md hover:bg-black transition-colors"
                  >
                    <Icon name="close" className="!text-sm" />
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between pt-3 border-t border-stone-100">
                <label className="flex items-center gap-2 text-stone-500 hover:text-stone-900 cursor-pointer transition-colors text-xs font-bold">
                  <Icon name="image" className="!text-lg text-stone-400" />
                  <span>Adjuntar Imagen</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      if (e.target.files?.[0]) {
                        setNewPostImage(e.target.files[0]);
                        setImagePreview(URL.createObjectURL(e.target.files[0]));
                      }
                    }}
                    className="hidden"
                  />
                </label>

                <button
                  onClick={handlePost}
                  disabled={posting || (!newPostContent.trim() && !newPostImage)}
                  className="px-6 py-2.5 bg-[#11171D] hover:bg-black text-[#FDE910] rounded-xl text-xs font-bold uppercase tracking-wider transition-all disabled:opacity-40 shadow-sm"
                >
                  {posting ? 'Publicando...' : 'Publicar'}
                </button>
              </div>
            </div>

            {/* Posts Feed */}
            <div className="space-y-4">
              {loading ? (
                <div className="flex justify-center p-16 bg-white rounded-2xl border border-stone-200">
                  <LabeledProgressIndicator labels={['Buscando publicaciones...']} intervalMs={1500} />
                </div>
              ) : posts.length > 0 ? (
                posts.map(post => (
                  <article key={post.id} className="bg-white border border-stone-200/90 rounded-2xl p-6 shadow-sm space-y-4 animate-fade">
                    <div className="flex items-center gap-3">
                      <img
                        src={post.profile?.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(post.profile?.name || 'User')}&background=11171D&color=ffffff`}
                        className="size-10 bg-stone-100 rounded-xl object-cover shrink-0 border border-stone-200"
                        alt="Author"
                      />
                      <div>
                        <h3 className="text-xs sm:text-sm font-bold uppercase text-stone-900">{post.profile?.name || 'Socio Buró'}</h3>
                        <p className="text-[10px] text-stone-400 uppercase tracking-wider">{new Date(post.created_at).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                      </div>
                    </div>

                    <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">{post.content}</p>

                    {post.image_url && (
                      <div className="rounded-xl overflow-hidden border border-stone-200/80">
                        <img src={post.image_url} className="w-full object-cover max-h-[460px]" alt="Post" />
                      </div>
                    )}
                  </article>
                ))
              ) : (
                <div className="text-center p-16 bg-white rounded-2xl border border-stone-200/90 space-y-3">
                  <div className="size-12 rounded-full bg-stone-100 text-stone-400 flex items-center justify-center mx-auto">
                    <Icon name="chat_bubble_outline" className="!text-2xl" />
                  </div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-stone-700">Aún no hay publicaciones</h4>
                  <p className="text-xs text-stone-400 max-w-sm mx-auto">Sé el primero en compartir un mensaje con la comunidad de Buró Panamá.</p>
                </div>
              )}
            </div>
          </div>

          {/* Sidebar */}
          <aside className="lg:col-span-4 space-y-6">
            <div className="bg-[#11171D] text-white p-8 rounded-2xl space-y-4 shadow-md">
              <span className="text-[10px] font-black uppercase tracking-[0.25em] text-[#FDE910]">Protocolo Buró</span>
              <p className="text-sm font-medium leading-relaxed text-stone-200">
                "La arquitectura de la colaboración comienza con el respeto, la discreción y la visión compartida."
              </p>
              <div className="pt-4 border-t border-white/10 flex items-center justify-between text-xs text-stone-400">
                <span>Miembros activos</span>
                <span className="font-bold text-white">{members.length} Socios</span>
              </div>
            </div>

            <div className="p-6 bg-white rounded-2xl border border-stone-200/90 space-y-3 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-stone-700">Normas del Ecosistema</p>
              <ul className="text-xs text-stone-500 space-y-2 leading-relaxed">
                <li className="flex items-center gap-2">
                  <span className="size-1.5 rounded-full bg-[#11171D]" />
                  <span>Fomenta colaboraciones y sinergias profesionales.</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="size-1.5 rounded-full bg-[#11171D]" />
                  <span>Comparte eventos o hitos de tu empresa.</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="size-1.5 rounded-full bg-[#11171D]" />
                  <span>Mantén un tono respetuoso y ejecutivo.</span>
                </li>
              </ul>
            </div>
          </aside>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Members filters */}
          <div className="flex flex-col md:flex-row gap-4 items-center">
            <div className="flex-1 relative w-full">
              <Icon name="search" className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400 !text-lg" />
              <input 
                type="text" 
                placeholder="Buscar socios o empresas por nombre..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-11 pr-4 py-3 bg-white border border-stone-200 rounded-xl text-xs sm:text-sm text-stone-900 placeholder:text-stone-400 focus:border-[#11171D] outline-none shadow-sm transition-all"
              />
            </div>
            <div className="flex gap-2 overflow-x-auto no-scrollbar w-full md:w-auto pb-1">
              {categories.map(cat => (
                <button 
                  key={cat}
                  onClick={() => setCategory(cat)}
                  className={`px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider whitespace-nowrap transition-all border ${
                    category === cat
                      ? 'bg-[#11171D] text-white border-[#11171D] shadow-sm'
                      : 'bg-white text-stone-600 border-stone-200 hover:border-stone-400'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Members Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {filteredMembers.map(member => (
              <div
                key={member.id}
                className="group bg-white border border-stone-200/90 rounded-2xl p-6 text-center flex flex-col items-center justify-between shadow-sm hover:shadow-md hover:border-stone-300 transition-all min-h-[280px]"
              >
                <div className="flex flex-col items-center">
                  <div className="size-20 rounded-2xl overflow-hidden mb-4 border border-stone-200 p-0.5">
                    <img
                      src={member.image || `https://ui-avatars.com/api/?name=${encodeURIComponent(member.name)}&background=11171D&color=FDE910`}
                      className="w-full h-full object-cover rounded-xl grayscale group-hover:grayscale-0 transition-all duration-500"
                      alt={member.name}
                    />
                  </div>
                  <h3 className="text-sm font-bold uppercase tracking-tight text-stone-900 mb-0.5 line-clamp-1">{member.name}</h3>
                  <p className="text-[10px] font-black text-[#11171D] uppercase tracking-wider mb-2">{member.role}</p>
                  <p className="text-xs text-stone-500 font-medium mb-4">{member.company}</p>
                </div>

                <a
                  href={`mailto:${member.email}`}
                  className="w-full py-2.5 bg-stone-50 hover:bg-[#11171D] text-stone-800 hover:text-[#FDE910] border border-stone-200 rounded-xl text-xs font-bold uppercase tracking-wider transition-all"
                >
                  Contactar
                </a>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default Community;
