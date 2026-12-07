import React, { useState, useEffect } from 'react';
import { toast } from 'react-hot-toast';
import confetti from 'canvas-confetti';
import { supabase } from '../../supabase';
import { useTenant } from '../../contexts/TenantContext';
import { Icon } from '../../components/ui/Icon';
import { useConfirm } from '../../components/ui/ConfirmDialog';
import { LabeledProgressIndicator } from '../../components/ui/LabeledProgressIndicator';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Award01Icon,
  Calendar04Icon,
  Flag02Icon,
  Folder01Icon,
  NoteIcon,
} from '@hugeicons/core-free-icons';
import { InventoryItem } from '../../types';

const INITIAL_SEED_ITEMS: InventoryItem[] = [
  {
    id: 'inv-1',
    name: 'Monitores Dell UltraSharp 27" 4K USB-C Hub',
    sku: 'IT-MON-4K27',
    category: 'technology',
    location: 'Costa del Este',
    quantity: 14,
    min_threshold: 4,
    unit: 'unidades',
    cost_usd: 480,
    status: 'in_stock',
    condition: 'new',
    assigned_to: 'Atelier Torre Financial',
    notes: 'Monitores IPS calibrados para diseñadores y ejecutivos con Power Delivery 90W.',
    last_audited_at: '2026-11-20',
    created_at: '2026-10-01T10:00:00Z',
  },
  {
    id: 'inv-2',
    name: 'Silla Ergonómica Herman Miller Aeron Remastered',
    sku: 'MOB-CHAIR-AER',
    category: 'furniture',
    location: 'Ambas Sedes',
    quantity: 42,
    min_threshold: 6,
    unit: 'unidades',
    cost_usd: 1250,
    status: 'in_stock',
    condition: 'good',
    assigned_to: 'Salas de Reuniones & Hot Desks',
    notes: 'Mantenimiento semestral de pistones y malla pellicle verificado.',
    last_audited_at: '2026-11-15',
    created_at: '2026-09-12T08:30:00Z',
  },
  {
    id: 'inv-3',
    name: 'Café Geisha Especialidad Boquete 1kg (Grano)',
    sku: 'SUP-CAF-GEI01',
    category: 'supplies',
    location: 'Casco Viejo',
    quantity: 5,
    min_threshold: 8,
    unit: 'paquetes',
    cost_usd: 65,
    status: 'low_stock',
    condition: 'new',
    assigned_to: 'Bar & Lounge Casco',
    notes: 'Tueste medio artesanal cosechado en Tierras Altas, Chiriquí. Reordenar pronto.',
    last_audited_at: '2026-11-28',
    created_at: '2026-11-01T09:00:00Z',
  },
  {
    id: 'inv-4',
    name: 'Adaptadores Satechi USB-C Multi-Puerto 4K',
    sku: 'IT-ADP-SAT04',
    category: 'technology',
    location: 'Ambas Sedes',
    quantity: 18,
    min_threshold: 5,
    unit: 'unidades',
    cost_usd: 48,
    status: 'in_stock',
    condition: 'good',
    assigned_to: 'Recepción & Préstamo Temporal',
    notes: 'Compatibles con MacBook Pro y laptops Windows. Incluye HDMI y Ethernet Gigabit.',
    last_audited_at: '2026-11-22',
    created_at: '2026-10-15T14:20:00Z',
  },
  {
    id: 'inv-5',
    name: 'Resmas Papel Carta Reciclado Premium 75g (Caja x 5)',
    sku: 'STA-PAP-REC05',
    category: 'stationery',
    location: 'Almacén Central',
    quantity: 2,
    min_threshold: 5,
    unit: 'cajas',
    cost_usd: 34,
    status: 'low_stock',
    condition: 'new',
    assigned_to: 'Centro de Copiado & Impresión',
    notes: 'Quedan 2 cajas en bodega central. Se requiere pedido a proveedor.',
    last_audited_at: '2026-11-25',
    created_at: '2026-10-10T11:00:00Z',
  },
  {
    id: 'inv-6',
    name: 'Pizarra Móvil Magnética Doble Cara 180x120cm',
    sku: 'MOB-BRD-MAG18',
    category: 'furniture',
    location: 'Costa del Este',
    quantity: 6,
    min_threshold: 2,
    unit: 'unidades',
    cost_usd: 230,
    status: 'in_stock',
    condition: 'good',
    assigned_to: 'Salas de Innovación 02 y 03',
    notes: 'Estructura en aluminio anodizado con ruedas de freno silencioso.',
    last_audited_at: '2026-11-10',
    created_at: '2026-08-20T16:00:00Z',
  },
  {
    id: 'inv-7',
    name: 'Vaso Térmico Buró Panamá Black Edition 16oz',
    sku: 'MER-MUG-BLK16',
    category: 'merchandise',
    location: 'Casco Viejo',
    quantity: 38,
    min_threshold: 10,
    unit: 'unidades',
    cost_usd: 19.5,
    status: 'in_stock',
    condition: 'new',
    assigned_to: 'Kits de Onboarding Nuevos Miembros',
    notes: 'Acero inoxidable doble pared con logotipo láser Buró.',
    last_audited_at: '2026-11-26',
    created_at: '2026-11-05T12:00:00Z',
  },
  {
    id: 'inv-8',
    name: 'Cápsulas Café Espresso Descafeinado x 50',
    sku: 'SUP-CAF-DEC50',
    category: 'supplies',
    location: 'Costa del Este',
    quantity: 0,
    min_threshold: 3,
    unit: 'cajas',
    cost_usd: 38,
    status: 'out_of_stock',
    condition: 'new',
    assigned_to: 'Cocina Ejecutiva Torre',
    notes: 'Agotado totalmente. Pendiente entrega programada de distribuidor.',
    last_audited_at: '2026-11-29',
    created_at: '2026-10-25T15:00:00Z',
  },
];

const CATEGORY_LABELS: Record<InventoryItem['category'], { label: string; icon: string }> = {
  furniture: { label: 'Mobiliario & Fijo', icon: 'chair' },
  technology: { label: 'Tecnología & IT', icon: 'devices' },
  supplies: { label: 'Insumos Cafetería/Bar', icon: 'coffee' },
  stationery: { label: 'Papelería & Impresión', icon: 'print' },
  merchandise: { label: 'Merchandising Buró', icon: 'shopping_bag' },
};

const ManageInventory: React.FC = () => {
  const confirmAction = useConfirm();
  const { tenant } = useTenant();
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Search & Filter
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [locationFilter, setLocationFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Modals state
  const [showItemModal, setShowItemModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);
  const [isEditing, setIsEditing] = useState(false);

  // Stock Adjustment modal
  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [itemToAdjust, setItemToAdjust] = useState<InventoryItem | null>(null);
  const [adjustType, setAdjustType] = useState<'add' | 'remove' | 'set'>('add');
  const [adjustAmount, setAdjustAmount] = useState<number>(1);
  const [adjustReason, setAdjustReason] = useState<string>('');

  // Form State
  const [formData, setFormData] = useState<Partial<InventoryItem>>({
    name: '',
    sku: '',
    category: 'technology',
    location: 'Costa del Este',
    quantity: 1,
    min_threshold: 3,
    unit: 'unidades',
    cost_usd: 0,
    status: 'in_stock',
    condition: 'new',
    assigned_to: '',
    notes: '',
  });

  const storageKey = `buro_inventory_items_${tenant?.id || 'default'}`;

  useEffect(() => {
    loadInventory();
  }, [tenant]);

  const loadInventory = async () => {
    try {
      setLoading(true);
      // Attempt load from Supabase if table exists
      if (tenant?.id) {
        const { data, error } = await supabase
          .from('inventory')
          .select('*')
          .eq('tenant_id', tenant.id)
          .order('name', { ascending: true });

        if (!error && data && data.length > 0) {
          setItems(data);
          setLoading(false);
          return;
        }
      }

      // Fallback to localStorage or curated seed list
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setItems(parsed);
            setLoading(false);
            return;
          }
        } catch (e) {
          console.error('Error parsing stored inventory:', e);
        }
      }

      // Default seeds
      setItems(INITIAL_SEED_ITEMS);
      localStorage.setItem(storageKey, JSON.stringify(INITIAL_SEED_ITEMS));
    } catch (err) {
      console.error('Error loading inventory:', err);
      setItems(INITIAL_SEED_ITEMS);
    } finally {
      setLoading(false);
    }
  };

  const persistItems = (newItems: InventoryItem[]) => {
    setItems(newItems);
    localStorage.setItem(storageKey, JSON.stringify(newItems));
  };

  // KPI Calculations
  const totalAssetsCount = items.length;
  const totalUnitsSum = items.reduce((sum, item) => sum + item.quantity, 0);
  const lowStockCount = items.filter(item => item.quantity <= item.min_threshold).length;
  const totalValuation = items.reduce((sum, item) => sum + (item.quantity * item.cost_usd), 0);
  const suppliesCount = items.filter(item => item.category === 'supplies').length;

  // Filtered Items
  const filteredItems = items.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          item.sku.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          (item.assigned_to && item.assigned_to.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesCategory = categoryFilter === 'all' || item.category === categoryFilter;
    const matchesLocation = locationFilter === 'all' || item.location === locationFilter;
    const matchesStatus = statusFilter === 'all' || item.status === statusFilter;

    return matchesSearch && matchesCategory && matchesLocation && matchesStatus;
  });

  const handleOpenCreate = () => {
    setIsEditing(false);
    setSelectedItem(null);
    setFormData({
      name: '',
      sku: `BP-${Math.floor(1000 + Math.random() * 9000)}`,
      category: 'technology',
      location: 'Costa del Este',
      quantity: 1,
      min_threshold: 3,
      unit: 'unidades',
      cost_usd: 0,
      status: 'in_stock',
      condition: 'new',
      assigned_to: '',
      notes: '',
    });
    setShowItemModal(true);
  };

  const handleOpenEdit = (item: InventoryItem) => {
    setIsEditing(true);
    setSelectedItem(item);
    setFormData({ ...item });
    setShowItemModal(true);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name?.trim()) {
      toast.error('Ingresa una denominación válida para el activo.');
      return;
    }

    const calculatedStatus: InventoryItem['status'] =
      (formData.quantity ?? 0) <= 0
        ? 'out_of_stock'
        : (formData.quantity ?? 0) <= (formData.min_threshold ?? 1)
        ? 'low_stock'
        : (formData.status === 'maintenance' ? 'maintenance' : 'in_stock');

    if (isEditing && selectedItem) {
      const updated: InventoryItem = {
        ...selectedItem,
        ...formData,
        status: calculatedStatus,
        updated_at: new Date().toISOString(),
      } as InventoryItem;

      const newItems = items.map(i => i.id === selectedItem.id ? updated : i);
      persistItems(newItems);
      toast.success('ACTIVO ACTUALIZADO CON ÉXITO');
    } else {
      const newItem: InventoryItem = {
        id: `inv-${Date.now()}`,
        tenant_id: tenant?.id,
        name: formData.name || 'Nuevo Activo',
        sku: formData.sku || `BP-${Date.now().toString().slice(-4)}`,
        category: formData.category || 'technology',
        location: formData.location || 'Costa del Este',
        quantity: formData.quantity ?? 1,
        min_threshold: formData.min_threshold ?? 2,
        unit: formData.unit || 'unidades',
        cost_usd: formData.cost_usd ?? 0,
        status: calculatedStatus,
        condition: formData.condition || 'new',
        assigned_to: formData.assigned_to || '',
        notes: formData.notes || '',
        last_audited_at: new Date().toISOString().split('T')[0],
        created_at: new Date().toISOString(),
      };

      persistItems([newItem, ...items]);
      confetti({
        particleCount: 80,
        spread: 60,
        origin: { y: 0.7 },
        colors: ['#FDE910', '#11171D', '#F59E0B'],
      });
      toast.success('NUEVO ACTIVO REGISTRADO EN INVENTARIO');
    }

    setShowItemModal(false);
  };

  const handleDeleteItem = async (id: string, name: string) => {
    const ok = await confirmAction({
      title: 'Dar de baja activo',
      message: `¿Está seguro de dar de baja o eliminar "${name}" del inventario?`,
      confirmLabel: 'Eliminar',
      variant: 'danger',
    });
    if (ok) {
      const newItems = items.filter(i => i.id !== id);
      persistItems(newItems);
      toast.success('ACTIVO DADO DE BAJA');
      if (showItemModal) setShowItemModal(false);
    }
  };

  const handleQuickAdjust = (item: InventoryItem, delta: number) => {
    const newQty = Math.max(0, item.quantity + delta);
    const calculatedStatus: InventoryItem['status'] =
      newQty <= 0 ? 'out_of_stock' : newQty <= item.min_threshold ? 'low_stock' : 'in_stock';

    const updated: InventoryItem = {
      ...item,
      quantity: newQty,
      status: calculatedStatus,
      last_audited_at: new Date().toISOString().split('T')[0],
      updated_at: new Date().toISOString(),
    };

    persistItems(items.map(i => i.id === item.id ? updated : i));
    toast.success(`Stock actualizado: ${item.name} (${newQty} ${item.unit})`);
  };

  const handleOpenAdjustModal = (item: InventoryItem) => {
    setItemToAdjust(item);
    setAdjustType('add');
    setAdjustAmount(1);
    setAdjustReason('Reabastecimiento regular');
    setShowAdjustModal(true);
  };

  const handleApplyStockAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemToAdjust) return;

    let newQty = itemToAdjust.quantity;
    if (adjustType === 'add') {
      newQty += adjustAmount;
    } else if (adjustType === 'remove') {
      newQty = Math.max(0, newQty - adjustAmount);
    } else if (adjustType === 'set') {
      newQty = Math.max(0, adjustAmount);
    }

    const calculatedStatus: InventoryItem['status'] =
      newQty <= 0 ? 'out_of_stock' : newQty <= itemToAdjust.min_threshold ? 'low_stock' : 'in_stock';

    const updated: InventoryItem = {
      ...itemToAdjust,
      quantity: newQty,
      status: calculatedStatus,
      last_audited_at: new Date().toISOString().split('T')[0],
      updated_at: new Date().toISOString(),
      notes: adjustReason ? `${itemToAdjust.notes || ''} [Ajuste ${new Date().toLocaleDateString()}: ${adjustReason}]` : itemToAdjust.notes,
    };

    persistItems(items.map(i => i.id === itemToAdjust.id ? updated : i));
    toast.success('MOVIMIENTO DE STOCK ASENTADO');
    setShowAdjustModal(false);
  };

  const handleExportCSV = () => {
    const headers = ['ID', 'Nombre', 'SKU', 'Categoria', 'Sede', 'Cantidad', 'Unidad', 'Costo_USD', 'Total_Valor_USD', 'Estado', 'Condicion', 'Asignado_A', 'Ultima_Auditoria'];
    const rows = filteredItems.map(i => [
      `"${i.id}"`,
      `"${i.name}"`,
      `"${i.sku}"`,
      `"${i.category}"`,
      `"${i.location}"`,
      i.quantity,
      `"${i.unit}"`,
      i.cost_usd,
      (i.quantity * i.cost_usd).toFixed(2),
      `"${i.status}"`,
      `"${i.condition}"`,
      `"${i.assigned_to || ''}"`,
      `"${i.last_audited_at || ''}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `inventario_buro_panama_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 sm:space-y-10 animate-fade pb-12 max-w-[1600px] mx-auto px-1 sm:px-4 md:px-6">
      {/* Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div>
          <div className="text-[10px] font-extrabold text-[#F59E0B] uppercase tracking-widest flex items-center gap-2 mb-1">
            OPERACIONES <span className="text-[8px] opacity-50">•</span> AUDITORÍA & CONTROL
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#11171D] font-display uppercase">
            INVENTARIO & ACTIVOS
          </h1>
          <p className="text-xs text-slate-400 font-medium uppercase tracking-wider mt-1">
            Gestión de mobiliario, equipamiento IT, insumos de cafetería y suministros en Casco Viejo y Costa del Este.
          </p>
        </div>
        <div className="flex items-center gap-4">
          <button
            onClick={handleExportCSV}
            className="px-5 py-3.5 bg-white border border-slate-200 text-slate-700 rounded-2xl text-xs font-bold uppercase tracking-wider hover:bg-slate-50 hover:border-slate-300 transition-all flex items-center gap-2 cursor-pointer shadow-sm"
          >
            <Icon name="download" className="!text-base text-slate-500" />
            Exportar CSV
          </button>
          <button
            onClick={handleOpenCreate}
            className="px-6 py-3.5 bg-[#11171D] hover:bg-black text-[#FDE910] rounded-2xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 shadow-lg border-none cursor-pointer font-display"
          >
            <Icon name="add_circle" className="!text-base text-[#FDE910]" />
            Registrar Activo / Insumo
          </button>
        </div>
      </div>

      {/* Metric Cards (2x2 on mobile, 4-col on desktop) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
        {/* Total Activos */}
        <div className="group relative overflow-hidden flex flex-col justify-between min-h-[170px] bg-[#11171D] text-white rounded-3xl p-6 sm:p-7 shadow-lg shadow-black/10 border border-slate-800 hover:-translate-y-1 hover:shadow-xl transition-all duration-300">
          <div className="absolute -right-6 top-1/2 -translate-y-1/2 text-white/10 group-hover:text-white/20 group-hover:scale-105 group-hover:rotate-3 transition-all duration-500 pointer-events-none select-none text-[#FDE910]">
            <HugeiconsIcon icon={Folder01Icon} size={190} strokeWidth={1} className="leading-none" />
          </div>
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#FDE910] relative z-10 font-display">Total Activos Registrados</p>
          <div className="relative z-10 space-y-3">
            <p className="text-4xl sm:text-5xl font-black tracking-tight font-display text-white leading-none">{totalAssetsCount}</p>
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-white text-[10px] font-bold tracking-wide shadow-sm font-mono">
              {totalUnitsSum} unidades en catálogo
            </span>
          </div>
        </div>

        {/* Stock Crítico / Alertas */}
        <div className="group relative overflow-hidden flex flex-col justify-between min-h-[170px] bg-rose-500 text-white rounded-3xl p-6 sm:p-7 shadow-lg shadow-rose-500/20 border border-rose-400/20 hover:-translate-y-1 hover:shadow-xl transition-all duration-300">
          <div className="absolute -right-6 top-1/2 -translate-y-1/2 text-white/15 group-hover:text-white/25 group-hover:scale-105 group-hover:rotate-3 transition-all duration-500 pointer-events-none select-none text-white">
            <HugeiconsIcon icon={Calendar04Icon} size={190} strokeWidth={1} className="leading-none" />
          </div>
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-white/85 relative z-10 font-display">Alertas de Reposición</p>
          <div className="relative z-10 space-y-3">
            <p className="text-4xl sm:text-5xl font-black tracking-tight font-display text-white leading-none">{lowStockCount}</p>
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-white text-[10px] font-bold tracking-wide shadow-sm">
              {lowStockCount > 0 ? 'Reposición requerida' : 'Nivel óptimo'} <Icon name="warning" className="!text-[12px]" />
            </span>
          </div>
        </div>

        {/* Valorización Total */}
        <div className="group relative overflow-hidden flex flex-col justify-between min-h-[170px] bg-emerald-600 text-white rounded-3xl p-6 sm:p-7 shadow-lg shadow-emerald-600/20 border border-emerald-500/20 hover:-translate-y-1 hover:shadow-xl transition-all duration-300">
          <div className="absolute -right-6 top-1/2 -translate-y-1/2 text-white/15 group-hover:text-white/25 group-hover:scale-105 group-hover:rotate-3 transition-all duration-500 pointer-events-none select-none text-white">
            <HugeiconsIcon icon={Award01Icon} size={190} strokeWidth={1} className="leading-none" />
          </div>
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-white/85 relative z-10 font-display">Valorización de Activos</p>
          <div className="relative z-10 space-y-3">
            <p className="text-3xl sm:text-4xl font-black tracking-tight font-display text-white leading-none font-mono">
              US${totalValuation.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
            </p>
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-white text-[10px] font-bold tracking-wide shadow-sm">
              Costo amortizable <Icon name="trending_up" className="!text-[12px]" />
            </span>
          </div>
        </div>

        {/* Insumos & Cafetería */}
        <div className="group relative overflow-hidden flex flex-col justify-between min-h-[170px] bg-amber-500 text-white rounded-3xl p-6 sm:p-7 shadow-lg shadow-amber-500/20 border border-amber-400/20 hover:-translate-y-1 hover:shadow-xl transition-all duration-300">
          <div className="absolute -right-6 top-1/2 -translate-y-1/2 text-white/15 group-hover:text-white/25 group-hover:scale-105 group-hover:rotate-3 transition-all duration-500 pointer-events-none select-none text-white">
            <HugeiconsIcon icon={Flag02Icon} size={190} strokeWidth={1} className="leading-none" />
          </div>
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-white/85 relative z-10 font-display">Insumos & Cafetería</p>
          <div className="relative z-10 space-y-3">
            <p className="text-4xl sm:text-5xl font-black tracking-tight font-display text-white leading-none">{suppliesCount}</p>
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-white text-[10px] font-bold tracking-wide shadow-sm">
              Alta rotación semanal
            </span>
          </div>
        </div>
      </div>

      {/* Main Inventory Table & Filters Container */}
      <div className="bg-white border border-slate-200/80 rounded-[2.5rem] p-8 shadow-sm space-y-6">
        {/* Filter bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md flex items-center">
            <Icon name="search" className="absolute left-4 text-slate-400 !text-lg pointer-events-none select-none z-10" />
            <input
              type="text"
              placeholder="Buscar por activo, SKU o ubicación asignada..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pr-4 py-3 border border-slate-200 rounded-2xl text-xs font-medium focus:outline-none focus:border-[#11171D] focus:ring-1 focus:ring-[#11171D]"
              style={{ paddingLeft: '2.75rem' }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Categoría */}
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-4 py-3 border border-slate-200 rounded-2xl text-xs font-bold bg-white text-slate-700 focus:outline-none focus:border-[#11171D] cursor-pointer"
            >
              <option value="all">Todas las Categorías</option>
              <option value="furniture">Mobiliario & Fijo</option>
              <option value="technology">Tecnología & IT</option>
              <option value="supplies">Insumos Cafetería/Bar</option>
              <option value="stationery">Papelería & Impresión</option>
              <option value="merchandise">Merchandising Buró</option>
            </select>

            {/* Sede */}
            <select
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              className="px-4 py-3 border border-slate-200 rounded-2xl text-xs font-bold bg-white text-slate-700 focus:outline-none focus:border-[#11171D] cursor-pointer"
            >
              <option value="all">Todas las Sedes</option>
              <option value="Costa del Este">Costa del Este</option>
              <option value="Casco Viejo">Casco Viejo</option>
              <option value="Ambas Sedes">Ambas Sedes</option>
              <option value="Almacén Central">Almacén Central</option>
            </select>

            {/* Estado */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-4 py-3 border border-slate-200 rounded-2xl text-xs font-bold bg-white text-slate-700 focus:outline-none focus:border-[#11171D] cursor-pointer"
            >
              <option value="all">Todos los Estados</option>
              <option value="in_stock">En Stock</option>
              <option value="low_stock">Stock Bajo (Alerta)</option>
              <option value="out_of_stock">Agotado</option>
              <option value="maintenance">Mantenimiento</option>
            </select>
          </div>
        </div>

        {/* Inventory Table */}
        {loading ? (
          <div className="py-24 flex justify-center items-center">
            <LabeledProgressIndicator labels={['Auditoría de activos...', 'Cargando registros...']} intervalMs={1200} />
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="py-24 text-center space-y-4">
            <div className="size-16 rounded-3xl bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
              <Icon name="inventory_2" className="!text-3xl" />
            </div>
            <div>
              <p className="font-bold text-slate-700">No se encontraron activos o insumos coincidentes.</p>
              <p className="text-xs text-slate-400 mt-1">Prueba ajustando los filtros o registra un nuevo ítem.</p>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">
                  <th className="pb-4 pl-4">Activo / Insumo</th>
                  <th className="pb-4">Categoría</th>
                  <th className="pb-4">Sede / Ubicación</th>
                  <th className="pb-4 text-center">Stock Disponible</th>
                  <th className="pb-4">Costo Unit. / Total</th>
                  <th className="pb-4">Estado</th>
                  <th className="pb-4 text-right pr-4">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filteredItems.map((item) => {
                  const cat = CATEGORY_LABELS[item.category] || { label: item.category, icon: 'inventory_2' };
                  const isLow = item.quantity <= item.min_threshold && item.quantity > 0;
                  const isOut = item.quantity === 0;

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors group">
                      {/* Name & SKU */}
                      <td className="py-4 pl-4 flex items-center gap-3">
                        <div className="size-10 rounded-2xl bg-slate-100 text-slate-700 flex items-center justify-center group-hover:bg-[#11171D] group-hover:text-[#FDE910] transition-colors shadow-sm">
                          <Icon name={cat.icon} className="!text-xl" />
                        </div>
                        <div>
                          <div className="font-bold text-sm text-slate-900 group-hover:text-[#11171D] transition-colors">
                            {item.name}
                          </div>
                          <div className="text-xs text-slate-400 font-mono flex items-center gap-2">
                            <span>SKU: {item.sku}</span>
                            {item.assigned_to && (
                              <span className="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-sans">
                                {item.assigned_to}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Category */}
                      <td className="py-4">
                        <span className="text-xs font-semibold text-slate-600">
                          {cat.label}
                        </span>
                      </td>

                      {/* Location */}
                      <td className="py-4">
                        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
                          <Icon name="location_on" className="!text-sm text-amber-500" />
                          {item.location}
                        </div>
                      </td>

                      {/* Quantity & Quick Adjust */}
                      <td className="py-4 text-center">
                        <div className="inline-flex items-center gap-2 bg-slate-100/80 p-1 rounded-xl border border-slate-200/50">
                          <button
                            type="button"
                            onClick={() => handleQuickAdjust(item, -1)}
                            disabled={item.quantity <= 0}
                            className="size-7 rounded-lg bg-white hover:bg-slate-200 disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center text-slate-700 font-bold border-none cursor-pointer shadow-xs transition-all"
                            title="Descontar 1 unidad"
                          >
                            -
                          </button>
                          <span className={`px-2 text-sm font-black font-mono ${isOut ? 'text-rose-600' : isLow ? 'text-amber-600' : 'text-slate-900'}`}>
                            {item.quantity} <span className="text-[10px] font-normal text-slate-400">{item.unit}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => handleQuickAdjust(item, 1)}
                            className="size-7 rounded-lg bg-white hover:bg-slate-200 flex items-center justify-center text-slate-700 font-bold border-none cursor-pointer shadow-xs transition-all"
                            title="Sumar 1 unidad"
                          >
                            +
                          </button>
                        </div>
                      </td>

                      {/* Cost */}
                      <td className="py-4 text-xs font-mono">
                        <div className="font-bold text-slate-900">
                          ${item.cost_usd.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Total: ${(item.quantity * item.cost_usd).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-4">
                        {isOut ? (
                          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[10px] font-extrabold bg-rose-50 text-rose-700 border border-rose-200/60 uppercase">
                            <span className="size-1.5 rounded-full bg-rose-500 animate-pulse"></span>
                            Agotado
                          </span>
                        ) : isLow ? (
                          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[10px] font-extrabold bg-amber-50 text-amber-700 border border-amber-200/60 uppercase">
                            <span className="size-1.5 rounded-full bg-amber-500"></span>
                            Bajo Stock ({item.quantity}/{item.min_threshold})
                          </span>
                        ) : item.status === 'maintenance' ? (
                          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[10px] font-extrabold bg-blue-50 text-blue-700 border border-blue-200/60 uppercase">
                            Mantenimiento
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200/60 uppercase">
                            En Stock
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-4 text-right pr-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleOpenAdjustModal(item)}
                            className="size-8 rounded-lg bg-transparent border-none text-slate-400 hover:text-[#11171D] hover:bg-slate-100 flex items-center justify-center transition-all cursor-pointer"
                            title="Asentar Movimiento de Stock"
                          >
                            <Icon name="tune" className="!text-lg" />
                          </button>
                          <button
                            onClick={() => handleOpenEdit(item)}
                            className="size-8 rounded-lg bg-transparent border-none text-slate-400 hover:text-[#11171D] hover:bg-slate-100 flex items-center justify-center transition-all cursor-pointer"
                            title="Editar Activo"
                          >
                            <Icon name="edit" className="!text-lg" />
                          </button>
                          <button
                            onClick={() => handleDeleteItem(item.id, item.name)}
                            className="size-8 rounded-lg bg-transparent border-none text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition-all cursor-pointer"
                            title="Dar de Baja"
                          >
                            <Icon name="delete" className="!text-lg" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Footer info */}
        <div className="flex items-center justify-between pt-4 border-t border-slate-100 text-xs text-slate-400">
          <span>Mostrando {filteredItems.length} de {items.length} activos e insumos</span>
          <span className="font-mono">Auditoría en tiempo real • Buró Workspace</span>
        </div>
      </div>

      {/* Item Modal (Crear / Editar) */}
      {showItemModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-container max-w-4xl !p-0 overflow-hidden flex flex-col rounded-[2.5rem] border border-slate-200/80 shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-8 py-6 border-b border-slate-100 bg-white">
              <div>
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[#F59E0B] block mb-1">
                  MÓDULO DE INVENTARIO
                </span>
                <h3 className="text-2xl font-black text-[#11171D] uppercase tracking-tight font-display">
                  {isEditing ? 'Editar Activo / Insumo' : 'Registrar Nuevo Activo'}
                </h3>
                <p className="text-xs text-slate-400 font-medium uppercase tracking-widest mt-0.5">
                  Ficha técnica y control patrimonial en sedes Buró Panamá.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowItemModal(false)}
                className="modal-close-btn size-10 rounded-full border border-slate-200 bg-white hover:bg-slate-100 flex items-center justify-center text-slate-700 cursor-pointer transition-all hover:scale-105 shadow-sm"
                title="Cerrar modal"
              >
                <Icon name="close" className="!text-lg text-slate-700" />
              </button>
            </div>

            {/* Modal Body Form */}
            <form onSubmit={handleSaveItem} className="p-8 space-y-6 overflow-y-auto max-h-[75vh]">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Denominación */}
                <div className="md:col-span-2">
                  <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block mb-2">
                    DENOMINACIÓN DEL ACTIVO / INSUMO
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Silla Ergonómica Herman Miller Aeron Remastered"
                    value={formData.name || ''}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-4 py-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:border-[#11171D] focus:ring-1 focus:ring-[#11171D] focus:bg-white transition-all"
                  />
                </div>

                {/* SKU */}
                <div>
                  <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block mb-2">
                    CÓDIGO SKU / PATRIMONIAL
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. IT-MON-4K27"
                    value={formData.sku || ''}
                    onChange={(e) => setFormData({ ...formData, sku: e.target.value.toUpperCase() })}
                    className="w-full px-4 py-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono font-bold focus:outline-none focus:border-[#11171D] focus:bg-white"
                  />
                </div>

                {/* Categoría */}
                <div>
                  <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block mb-2">
                    CATEGORÍA
                  </label>
                  <select
                    value={formData.category || 'technology'}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value as InventoryItem['category'] })}
                    className="w-full px-4 py-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 focus:outline-none focus:border-[#11171D] focus:bg-white"
                  >
                    <option value="furniture">Mobiliario & Fijo</option>
                    <option value="technology">Tecnología & IT</option>
                    <option value="supplies">Insumos Cafetería/Bar</option>
                    <option value="stationery">Papelería & Impresión</option>
                    <option value="merchandise">Merchandising Buró</option>
                  </select>
                </div>

                {/* Sede / Ubicación */}
                <div>
                  <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block mb-2">
                    SEDE / UBICACIÓN
                  </label>
                  <select
                    value={formData.location || 'Costa del Este'}
                    onChange={(e) => setFormData({ ...formData, location: e.target.value as InventoryItem['location'] })}
                    className="w-full px-4 py-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 focus:outline-none focus:border-[#11171D] focus:bg-white"
                  >
                    <option value="Costa del Este">Costa del Este</option>
                    <option value="Casco Viejo">Casco Viejo</option>
                    <option value="Ambas Sedes">Ambas Sedes</option>
                    <option value="Almacén Central">Almacén Central</option>
                  </select>
                </div>

                {/* Asignado A */}
                <div>
                  <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block mb-2">
                    ASIGNACIÓN ESPECÍFICA (OPCIONAL)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Sala de Juntas 04 / Bar Casco"
                    value={formData.assigned_to || ''}
                    onChange={(e) => setFormData({ ...formData, assigned_to: e.target.value })}
                    className="w-full px-4 py-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:border-[#11171D] focus:bg-white"
                  />
                </div>

                {/* Cantidad & Unidad */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block mb-2">
                      STOCK ACTUAL
                    </label>
                    <input
                      type="number"
                      required
                      min="0"
                      value={formData.quantity ?? 0}
                      onChange={(e) => setFormData({ ...formData, quantity: parseInt(e.target.value) || 0 })}
                      className="w-full px-4 py-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono font-bold text-slate-900 focus:outline-none focus:border-[#11171D] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block mb-2">
                      UNIDAD
                    </label>
                    <select
                      value={formData.unit || 'unidades'}
                      onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                      className="w-full px-4 py-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 focus:outline-none focus:border-[#11171D] focus:bg-white"
                    >
                      <option value="unidades">unidades</option>
                      <option value="paquetes">paquetes</option>
                      <option value="cajas">cajas</option>
                      <option value="kg">kg</option>
                      <option value="sets">sets</option>
                    </select>
                  </div>
                </div>

                {/* Umbral Mínimo & Costo */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block mb-2">
                      UMBRAL ALERTA
                    </label>
                    <input
                      type="number"
                      required
                      min="1"
                      value={formData.min_threshold ?? 2}
                      onChange={(e) => setFormData({ ...formData, min_threshold: parseInt(e.target.value) || 1 })}
                      className="w-full px-4 py-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono font-bold text-slate-900 focus:outline-none focus:border-[#11171D] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block mb-2">
                      COSTO UNIT. ($ USD)
                    </label>
                    <input
                      type="number"
                      required
                      min="0"
                      step="0.01"
                      value={formData.cost_usd ?? 0}
                      onChange={(e) => setFormData({ ...formData, cost_usd: parseFloat(e.target.value) || 0 })}
                      className="w-full px-4 py-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono font-bold text-slate-900 focus:outline-none focus:border-[#11171D] focus:bg-white"
                    />
                  </div>
                </div>

                {/* Condición */}
                <div>
                  <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block mb-2">
                    CONDICIÓN FÍSICA
                  </label>
                  <select
                    value={formData.condition || 'new'}
                    onChange={(e) => setFormData({ ...formData, condition: e.target.value as InventoryItem['condition'] })}
                    className="w-full px-4 py-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 focus:outline-none focus:border-[#11171D] focus:bg-white"
                  >
                    <option value="new">Nuevo / Excelente</option>
                    <option value="good">Buen Estado Operativo</option>
                    <option value="fair">Desgaste Regular</option>
                    <option value="damaged">Dañado / Reparación Requerida</option>
                  </select>
                </div>

                {/* Notas */}
                <div className="md:col-span-2">
                  <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block mb-2">
                    ESPECIFICACIONES TÉCNICAS / NOTAS DE MANTENIMIENTO
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Detalles sobre garantía, proveedor, mantenimiento preventivo..."
                    value={formData.notes || ''}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    className="w-full px-4 py-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:border-[#11171D] focus:bg-white resize-none"
                  />
                </div>
              </div>

              {/* Modal Footer */}
              <div className="pt-6 border-t border-slate-100 flex items-center justify-between">
                {isEditing && selectedItem ? (
                  <button
                    type="button"
                    onClick={() => handleDeleteItem(selectedItem.id, selectedItem.name)}
                    className="px-5 py-3 border border-rose-200 hover:bg-rose-50 text-rose-600 rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer bg-white"
                  >
                    <Icon name="delete" className="!text-sm" /> Dar de Baja
                  </button>
                ) : <div></div>}

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setShowItemModal(false)}
                    className="px-6 py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer border-none transition-all"
                  >
                    Descartar
                  </button>
                  <button
                    type="submit"
                    className="px-8 py-3.5 bg-[#11171D] hover:bg-black text-[#FDE910] rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-lg border-none cursor-pointer font-display"
                  >
                    {isEditing ? 'Actualizar Ficha' : 'Guardar en Inventario'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Stock Adjustment Modal */}
      {showAdjustModal && itemToAdjust && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-container max-w-md !p-0 overflow-hidden flex flex-col rounded-[2.5rem] border border-slate-200/80 shadow-2xl">
            <div className="flex items-center justify-between px-8 py-6 border-b border-slate-100 bg-white">
              <div>
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[#F59E0B] block mb-1">
                  MOVIMIENTO DE EXISTENCIAS
                </span>
                <h3 className="text-xl font-black text-[#11171D] uppercase tracking-tight font-display">
                  Ajustar Stock
                </h3>
                <p className="text-xs text-slate-400 font-medium truncate max-w-[280px]">
                  {itemToAdjust.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAdjustModal(false)}
                className="modal-close-btn size-10 rounded-full border border-slate-200 bg-white hover:bg-slate-100 flex items-center justify-center text-slate-700 cursor-pointer transition-all hover:scale-105 shadow-sm"
                title="Cerrar modal"
              >
                <Icon name="close" className="!text-lg text-slate-700" />
              </button>
            </div>

            <form onSubmit={handleApplyStockAdjustment} className="p-8 space-y-6 bg-white">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                <span className="text-xs text-slate-500 font-bold uppercase">Stock Actual</span>
                <span className="text-2xl font-black text-[#11171D] font-mono">
                  {itemToAdjust.quantity} <span className="text-xs font-normal text-slate-400">{itemToAdjust.unit}</span>
                </span>
              </div>

              <div>
                <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block mb-2">
                  TIPO DE MOVIMIENTO
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setAdjustType('add')}
                    className={`py-3 rounded-xl text-xs font-bold uppercase transition-all cursor-pointer border ${adjustType === 'add' ? 'bg-[#11171D] text-[#FDE910] border-[#11171D]' : 'bg-white text-slate-600 border-slate-200'}`}
                  >
                    + Entrada
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdjustType('remove')}
                    className={`py-3 rounded-xl text-xs font-bold uppercase transition-all cursor-pointer border ${adjustType === 'remove' ? 'bg-[#11171D] text-[#FDE910] border-[#11171D]' : 'bg-white text-slate-600 border-slate-200'}`}
                  >
                    - Salida
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdjustType('set')}
                    className={`py-3 rounded-xl text-xs font-bold uppercase transition-all cursor-pointer border ${adjustType === 'set' ? 'bg-[#11171D] text-[#FDE910] border-[#11171D]' : 'bg-white text-slate-600 border-slate-200'}`}
                  >
                    Fijar Total
                  </button>
                </div>
              </div>

              <div>
                <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block mb-2">
                  CANTIDAD A {adjustType === 'add' ? 'INGRESAR' : adjustType === 'remove' ? 'DESCONTAR' : 'ESTABLECER'}
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  value={adjustAmount}
                  onChange={(e) => setAdjustAmount(parseInt(e.target.value) || 1)}
                  className="w-full px-4 py-3.5 bg-slate-50 border border-slate-200 rounded-xl text-lg font-mono font-black text-slate-900 focus:outline-none focus:border-[#11171D] focus:bg-white"
                />
              </div>

              <div>
                <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block mb-2">
                  MOTIVO / CONCEPTO
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Compra mensual, reposición de bar, merma..."
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  className="w-full px-4 py-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:border-[#11171D] focus:bg-white"
                />
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAdjustModal(false)}
                  className="px-5 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer border-none"
                >
                  Descartar
                </button>
                <button
                  type="submit"
                  className="px-6 py-3 bg-[#11171D] hover:bg-black text-[#FDE910] rounded-xl text-xs font-black uppercase tracking-wider shadow-lg border-none cursor-pointer font-display"
                >
                  Confirmar Ajuste
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManageInventory;
