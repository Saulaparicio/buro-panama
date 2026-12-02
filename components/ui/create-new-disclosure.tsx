'use client';

import { useState, type FC, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Add01Icon,
  Cancel01Icon,
  Folder01Icon,
  TaskEdit01Icon,
  NoteIcon,
  Award01Icon,
} from '@hugeicons/core-free-icons';
import { motion, AnimatePresence } from 'motion/react';

export interface DisclosureItem {
  icon: ReactNode;
  label: string;
  path: string;
}

export interface CreateNewDisclosureProps {
  items?: DisclosureItem[];
  initialOpen?: boolean;
  onClose?: () => void;
}

interface GridItemProps {
  icon: ReactNode;
  label: string;
  path: string;
  onClick: () => void;
}

const GridItem: FC<GridItemProps> = ({ icon, label, path, onClick }) => {
  return (
    <Link
      to={path}
      onClick={onClick}
      className="group flex flex-col items-center justify-center gap-2 rounded-2xl px-2 py-4 bg-[#FBFBFA] border border-stone-200/80 transition-all duration-200 hover:bg-[#11171D] hover:border-[#11171D] hover:-translate-y-0.5 shadow-sm"
    >
      <div className="text-[#11171D] transition-colors group-hover:text-[#FDE910] [&>svg]:size-5 sm:[&>svg]:size-6">
        {icon}
      </div>
      <span className="text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-[#11171D] group-hover:text-white transition-colors font-display text-center">
        {label}
      </span>
    </Link>
  );
};

export const CreateNewDisclosure: FC<CreateNewDisclosureProps> = ({
  items,
  initialOpen = false,
  onClose,
}) => {
  const [open, setOpen] = useState<boolean>(initialOpen);

  const defaultItems: DisclosureItem[] = [
    {
      icon: <HugeiconsIcon icon={Folder01Icon} strokeWidth={1.5} />,
      label: 'Reserva',
      path: '/admin/reservations',
    },
    {
      icon: <HugeiconsIcon icon={TaskEdit01Icon} strokeWidth={1.5} />,
      label: 'Cotización',
      path: '/admin/quotes',
    },
    {
      icon: <HugeiconsIcon icon={NoteIcon} strokeWidth={1.5} />,
      label: 'Evento',
      path: '/admin/events',
    },
    {
      icon: <HugeiconsIcon icon={Award01Icon} strokeWidth={1.5} />,
      label: 'Cliente',
      path: '/admin/add-member',
    },
  ];

  const disclosureItems = items || defaultItems;

  const handleClose = () => {
    setOpen(false);
    if (onClose) onClose();
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex cursor-pointer items-center gap-1.5 sm:gap-2 bg-[#11171D] hover:bg-black px-3.5 py-2 sm:px-5 sm:py-2.5 text-[11px] sm:text-xs font-black uppercase tracking-wider whitespace-nowrap text-[#FDE910] border-none rounded-xl shadow-md transition-all active:scale-95 font-display"
      >
        <div className="flex items-center gap-1.5 sm:gap-2">
          <HugeiconsIcon
            icon={Add01Icon}
            size={17}
            className="text-[#FDE910] sm:size-[18px]"
            strokeWidth={2.2}
          />
          <span className="hidden sm:inline">Crear Nuevo</span>
          <span className="sm:hidden">Nuevo</span>
        </div>
      </button>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && (
              <div 
                className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-[#11171D]/60 backdrop-blur-[2px]"
                onClick={handleClose}
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ type: 'spring', bounce: 0.1, duration: 0.3 }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-sm bg-white rounded-3xl overflow-hidden shadow-2xl border border-stone-200/80"
                >
                  <div className="bg-[#11171D] px-5 py-4 flex items-center justify-between">
                    <div>
                      <p className="text-[9px] font-black uppercase tracking-[0.22em] text-[#FDE910]">
                        ACCESO RÁPIDO
                      </p>
                      <p className="text-base font-black uppercase tracking-tight text-white font-display">
                        Crear Nuevo
                      </p>
                    </div>
                    <button
                      onClick={handleClose}
                      className="flex size-8 cursor-pointer items-center justify-center rounded-xl bg-[#1A222B] hover:bg-[#FDE910] text-white hover:text-[#11171D] transition-colors border border-white/10"
                      aria-label="Cerrar"
                    >
                      <HugeiconsIcon
                        icon={Cancel01Icon}
                        size={16}
                        strokeWidth={2.5}
                      />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 bg-white p-4">
                    {disclosureItems.map((item, index) => (
                      <GridItem key={index} icon={item.icon} label={item.label} path={item.path} onClick={handleClose} />
                    ))}
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
};
