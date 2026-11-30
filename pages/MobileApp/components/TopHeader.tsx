import React from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../../../components/ui/Icon';

export const TopHeader: React.FC<{ profile: any, isOnline: boolean }> = ({ profile, isOnline }) => {
  return (
    <header
      className="sticky top-0 left-0 right-0 min-h-16 bg-white/95 backdrop-blur-3xl z-[100] border-b border-gray-100 flex items-center justify-between px-5"
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
    >
      {/* Left: Portal Switcher + Connection Indicator */}
      <div className="flex items-center gap-2.5">
        <Link
          to="/"
          title="Volver al Portal Web"
          className="size-8 rounded-xl bg-gray-50 hover:bg-gray-100 border border-gray-200/80 flex items-center justify-center text-[#111111] transition-colors"
        >
          <Icon name="arrow_back" className="!text-base" />
        </Link>
        {!isOnline ? (
          <div className="flex items-center gap-1.5 text-[10px] font-bold text-red-500 uppercase tracking-widest bg-red-50 px-2 py-1 rounded-md">
            <span className="size-2 bg-red-500 rounded-full animate-pulse"></span>
            Offline
          </div>
        ) : (
          <span className="size-2 bg-emerald-500 rounded-full" title="En línea"></span>
        )}
      </div>

      {/* Center: Logo */}
      <div className="absolute left-1/2 -translate-x-1/2 flex items-center gap-2">
        <span className="text-xl font-black uppercase tracking-[-0.05em] text-[#111111]">
          BURÓ
        </span>
      </div>

      {/* Right: Avatar -> Profile */}
      <Link to="/profile" title="Mi Perfil" className="size-8 rounded-full overflow-hidden border border-gray-200 shadow-xs">
        <img 
          src={profile?.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(profile?.name || 'User')}&background=FDE910&color=111111`} 
          alt="Avatar" 
          className="w-full h-full object-cover" 
        />
      </Link>
    </header>
  );
};
