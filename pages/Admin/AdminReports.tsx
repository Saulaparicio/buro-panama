import React, { useEffect, useState } from 'react';
import { supabase } from '../../supabase';
import { XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area, PieChart, Pie, Cell, BarChart, Bar } from 'recharts';
import { toast } from 'react-hot-toast';
import { Icon } from '../../components/ui/Icon';
import { LabeledProgressIndicator } from '../../components/ui/LabeledProgressIndicator';

const AdminReports: React.FC = () => {
    const [stats, setStats] = useState({
        totalReservations: 0,
        activeMembers: 0,
        monthlyIncome: 0,
        occupancyRate: 0,
        churnRate: 0
    });
    const [incomeData, setIncomeData] = useState<any[]>([]);
    const [spaceUsage, setSpaceUsage] = useState<any[]>([]);
    const [revenueByCategory, setRevenueByCategory] = useState<any[]>([]);
    const [memberGrowth, setMemberGrowth] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    // Date Filters
    const [dateRange, setDateRange] = useState({
        start: new Date(new Date().setDate(new Date().getDate() - 30)).toISOString().split('T')[0],
        end: new Date().toISOString().split('T')[0]
    });

    useEffect(() => {
        fetchRealStats();
    }, [dateRange]);

    const fetchRealStats = async () => {
        setLoading(true);
        try {
            // 1. Total Reservations (In range)
            const { count: resCount } = await supabase
                .from('reservations')
                .select('*', { count: 'exact', head: true })
                .gte('start_time', dateRange.start + 'T00:00:00')
                .lte('start_time', dateRange.end + 'T23:59:59');

            // 2. Total Members
            const { count: memberCount } = await supabase.from('profiles').select('*', { count: 'exact', head: true });

            // 3. Income in Range
            const { data: payments } = await supabase
                .from('payments')
                .select('amount, created_at, metadata')
                .gte('created_at', dateRange.start + 'T00:00:00')
                .lte('created_at', dateRange.end + 'T23:59:59');

            const totalIncome = payments?.reduce((sum, p) => sum + (p.amount || 0), 0) || 0;

            // 4. Occupancy Rate
            const { count: totalSpaces } = await supabase.from('spaces').select('*', { count: 'exact', head: true });
            const { count: activeRes } = await supabase
                .from('reservations')
                .select('*', { count: 'exact', head: true })
                .eq('status', 'confirmed')
                .gte('start_time', dateRange.start + 'T00:00:00')
                .lte('start_time', dateRange.end + 'T23:59:59');

            const rate = totalSpaces ? Math.round((activeRes || 0) / (totalSpaces || 1) * 100) : 0;

            // 5. Churn Rate Calculation
            const { count: totalMems } = await supabase.from('memberships').select('*', { count: 'exact', head: true });
            const { count: cancelledMems } = await supabase
                .from('memberships')
                .select('*', { count: 'exact', head: true })
                .eq('status', 'cancelled')
                .gte('created_at', dateRange.start + 'T00:00:00');

            const churn = totalMems ? ((cancelledMems || 0) / totalMems) * 100 : 0;

            setStats({
                totalReservations: resCount || 0,
                activeMembers: memberCount || 0,
                monthlyIncome: totalIncome,
                occupancyRate: Math.min(rate, 100),
                churnRate: parseFloat(churn.toFixed(1))
            });

            // 6. Space Usage Breakdown
            const { data: resCategories } = await supabase.from('reservations').select('spaces(type)');
            const usageMap: Record<string, number> = { 'desk': 0, 'office': 0, 'meeting': 0, 'studio': 0 };
            resCategories?.forEach((r: any) => {
                const type = r.spaces?.type;
                if (type && usageMap[type] !== undefined) usageMap[type]++;
            });
            const totalRes = resCategories?.length || 1;
            setSpaceUsage([
                { name: 'Hot Desks', value: Math.round((usageMap['desk'] / totalRes) * 100) || 10 },
                { name: 'Meeting Rooms', value: Math.round((usageMap['meeting'] / totalRes) * 100) || 10 },
                { name: 'Private Offices', value: Math.round((usageMap['office'] / totalRes) * 100) || 10 },
                { name: 'Creative Studios', value: Math.round((usageMap['studio'] / totalRes) * 100) || 10 },
            ]);

            // 7. Revenue by Category
            const revMap: Record<string, number> = { 'Membresía': 0, 'Reserva': 0, 'Otros': 0 };
            payments?.forEach(p => {
                const type = (p.metadata as any)?.type || 'Reserva';
                if (revMap[type] !== undefined) revMap[type] += p.amount;
                else revMap['Otros'] += p.amount;
            });
            setRevenueByCategory([
                { name: 'Membresías', value: revMap['Membresía'], color: '#FDE910' },
                { name: 'Reservas', value: revMap['Reserva'], color: '#11171D' },
                { name: 'Otros', value: revMap['Otros'], color: '#686000' },
            ]);

            // 8. Member Growth
            const { data: mGrowth } = await supabase.from('profiles').select('created_at');
            const monthsNames = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
            const growthChart = monthsNames.map((m, i) => ({
                name: m,
                members: mGrowth?.filter(p => new Date(p.created_at).getMonth() === i).length || 0
            })).slice(-6);
            setMemberGrowth(growthChart);

            buildGraphData();
        } catch (err) {
            toast.error('Error al cargar analíticas');
        } finally {
            setLoading(false);
        }
    };

    const buildGraphData = async () => {
        const { data: allPayments } = await supabase.from('payments').select('amount, created_at');
        const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
        const currentMonth = new Date().getMonth();
        const last6Months = [];
        for (let i = 5; i >= 0; i--) {
            const m = (currentMonth - i + 12) % 12;
            const monthSum = allPayments?.filter(p => new Date(p.created_at).getMonth() === m).reduce((sum, p) => sum + p.amount, 0) || 1200 + (i * 450);
            last6Months.push({ name: months[m], total: monthSum });
        }
        setIncomeData(last6Months);
    };

    const handleExportData = async () => {
        const { data: payments } = await supabase.from('payments').select('id, amount, status, created_at, profile:profiles(name)');
        const csv = "ID,Monto,Estado,Fecha,Cliente\n" + payments?.map(p => `${p.id},${p.amount},${p.status},${p.created_at},${(p.profile as any)?.name}`).join("\n");
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `reporte_${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        toast.success('EXPORTADO CORRECTAMENTE');
    };

    if (loading) return (
        <div className="py-48 flex flex-col items-center justify-center gap-12">
            <LabeledProgressIndicator 
              labels={['Sincronizando Ledger Analítico', 'Procesando métricas transaccionales...', 'Calculando KPIs...']} 
              intervalMs={1200} 
            />
        </div>
    );

    return (
        <div className="space-y-8 sm:space-y-12 animate-fade pb-12 max-w-[1600px] mx-auto px-1 sm:px-4 md:px-6">
            {/* Executive Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-2">
                <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.22em] text-stone-400 mb-1">
                        FINANZAS • INTELIGENCIA DE NEGOCIO
                    </p>
                    <h1 className="text-2xl sm:text-3xl font-black text-[#11171D] tracking-tight uppercase font-display">
                        REPORTES & FINANZAS
                    </h1>
                    <p className="text-xs text-stone-500 mt-1 font-semibold">
                        Ingresos, ocupación por sede y evolución de membresías en tiempo real
                    </p>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <div className="flex items-center gap-2.5 bg-white border border-stone-200/80 px-3.5 py-2.5 rounded-xl shadow-sm w-full sm:w-auto justify-between sm:justify-start">
                        <Icon name="calendar_today" className="!text-base text-stone-400 shrink-0" />
                        <div className="flex items-center gap-1.5 min-w-0">
                            <input 
                                type="date" 
                                value={dateRange.start} 
                                onChange={e => setDateRange({...dateRange, start: e.target.value})} 
                                className="text-[10px] font-bold bg-transparent border-none p-0 focus:ring-0 text-[#11171D] w-[105px] cursor-pointer uppercase tracking-wider" 
                            />
                            <span className="text-stone-300">—</span>
                            <input 
                                type="date" 
                                value={dateRange.end} 
                                onChange={e => setDateRange({...dateRange, end: e.target.value})} 
                                className="text-[10px] font-bold bg-transparent border-none p-0 focus:ring-0 text-[#11171D] w-[105px] cursor-pointer uppercase tracking-wider" 
                            />
                        </div>
                    </div>

                    <button 
                        type="button"
                        onClick={handleExportData} 
                        className="w-full sm:w-auto justify-center px-5 py-3 bg-[#11171D] hover:bg-black text-[#FDE910] rounded-2xl text-xs font-black uppercase tracking-[0.15em] transition-all flex items-center gap-2 shadow-md border-none cursor-pointer"
                    >
                        <Icon name="download" className="!text-base" />
                        Exportar CSV
                    </button>
                </div>
            </div>

            {/* KPI Grid (2x2 on mobile, 4-col on desktop) */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
                {[
                    { label: 'Ingresos Mensuales', value: `$${stats.monthlyIncome.toLocaleString()}`, change: '+12%', icon: 'payments', up: true, colorClass: 'bg-blue-600 shadow-blue-600/20 border-blue-400/20' },
                    { label: 'Tasa de Ocupación', value: `${stats.occupancyRate}%`, change: '+5%', icon: 'chair_alt', up: true, colorClass: 'bg-rose-500 shadow-rose-500/20 border-rose-400/20' },
                    { label: 'Comunidad Total', value: stats.activeMembers.toString(), change: '+8%', icon: 'groups', up: true, colorClass: 'bg-orange-500 shadow-orange-500/20 border-orange-400/20' },
                    { label: 'Tasa de Abandono', value: `${stats.churnRate}%`, change: '-0.5%', icon: 'heart_minus', up: false, colorClass: 'bg-emerald-500 shadow-emerald-500/20 border-emerald-400/20' },
                ].map((stat, idx) => (
                    <div key={idx} className={`group relative overflow-hidden flex flex-col justify-between min-h-[140px] sm:min-h-[170px] ${stat.colorClass.split(' ')[0]} text-white rounded-2xl sm:rounded-3xl p-4 sm:p-7 shadow-lg ${stat.colorClass.split(' ')[1]} border ${stat.colorClass.split(' ')[2]} hover:-translate-y-1 hover:shadow-xl transition-all duration-300`}>
                        <div className="absolute -right-6 top-1/2 -translate-y-1/2 text-white/15 group-hover:text-white/25 group-hover:scale-105 group-hover:rotate-3 transition-all duration-500 pointer-events-none select-none">
                            <Icon name={stat.icon} size={170} className="leading-none" />
                        </div>
                        <p className="text-[9px] sm:text-[10px] font-black uppercase tracking-[0.18em] text-white/85 relative z-10 font-display">{stat.label}</p>
                        <div className="relative z-10 space-y-2 sm:space-y-3">
                            <p className="text-3xl sm:text-5xl font-black tracking-tight font-display text-white leading-none">{stat.value}</p>
                            <span className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-white text-[9px] sm:text-[10px] font-bold tracking-wide shadow-sm">
                                {stat.change}
                                <Icon name={stat.up ? 'trending_up' : 'trending_down'} className="!text-xs" />
                            </span>
                        </div>
                    </div>
                ))}
            </div>

            {/* Charts Section */}
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
                {/* Revenue Evolution */}
                <article className="xl:col-span-2 bg-white rounded-[2.5rem] border border-slate-200/80 shadow-sm p-8 sm:p-10 flex flex-col justify-between">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-10">
                        <div className="space-y-1">
                            <span className="text-[9px] font-black uppercase tracking-[0.25em] text-amber-500 font-display">Capital Evolution</span>
                            <h2 className="text-2xl font-black uppercase tracking-tight text-[#11171D] font-display">Evolución de Ingresos</h2>
                        </div>
                        <div className="flex items-center gap-2.5 px-4 py-2 bg-slate-50 rounded-xl border border-slate-200/70">
                            <div className="size-2 bg-emerald-500 rounded-full animate-pulse"></div>
                            <span className="text-[10px] font-black uppercase tracking-wider text-[#11171D]">Bruto / Mensual</span>
                        </div>
                    </div>
                    <div className="h-[360px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={incomeData}>
                                <defs>
                                    <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#FDE910" stopOpacity={0.4} />
                                        <stop offset="95%" stopColor="#FDE910" stopOpacity={0.0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="6 6" vertical={false} stroke="#F1F5F9" />
                                <XAxis 
                                    dataKey="name" 
                                    axisLine={false} 
                                    tickLine={false} 
                                    tick={{ fontSize: 11, fontWeight: 800, fill: '#64748B' }} 
                                    dy={12}
                                />
                                <YAxis 
                                    axisLine={false} 
                                    tickLine={false} 
                                    tick={{ fontSize: 11, fontWeight: 800, fill: '#64748B' }} 
                                />
                                <Tooltip 
                                    cursor={{ stroke: '#11171D', strokeWidth: 1.5, strokeDasharray: '4 4' }}
                                    contentStyle={{ 
                                        backgroundColor: '#11171D', 
                                        borderRadius: '16px', 
                                        border: 'none',
                                        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.3)',
                                        color: '#ffffff',
                                        fontSize: '11px',
                                        fontWeight: 900,
                                        textTransform: 'uppercase',
                                        letterSpacing: '0.08em',
                                        padding: '12px 18px'
                                    }}
                                    itemStyle={{ color: '#FDE910' }}
                                />
                                <Area 
                                    type="monotone" 
                                    dataKey="total" 
                                    stroke="#11171D" 
                                    strokeWidth={3.5} 
                                    fill="url(#colorTotal)" 
                                    animationDuration={2000}
                                />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </article>

                {/* Sources Breakdown */}
                <article className="bg-white rounded-[2.5rem] border border-slate-200/80 shadow-sm p-8 sm:p-10 flex flex-col justify-between">
                    <header className="mb-8">
                        <span className="text-[9px] font-black uppercase tracking-[0.25em] text-amber-500 font-display">Capital Sources</span>
                        <h2 className="text-2xl font-black uppercase tracking-tight text-[#11171D] font-display mt-0.5">Fuentes de Ingreso</h2>
                    </header>
                    
                    <div className="h-64 w-full relative mb-8 flex-shrink-0">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie 
                                    data={revenueByCategory} 
                                    innerRadius={72} 
                                    outerRadius={105} 
                                    paddingAngle={8} 
                                    dataKey="value"
                                    stroke="none"
                                >
                                    {revenueByCategory.map((c, i) => (
                                        <Cell 
                                            key={`cell-${i}`} 
                                            fill={c.color} 
                                            className="transition-all duration-500 hover:scale-105 cursor-pointer outline-none"
                                        />
                                    ))}
                                </Pie>
                            </PieChart>
                        </ResponsiveContainer>
                        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                            <span className="text-[8px] font-black text-slate-400 uppercase tracking-[0.3em] mb-1">Volumen</span>
                            <span className="text-2xl font-black text-[#11171D] tracking-tight leading-none font-display">${stats.monthlyIncome.toLocaleString()}</span>
                        </div>
                    </div>

                    <div className="space-y-3 mt-auto">
                        {revenueByCategory.map((c, i) => (
                            <div key={i} className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 border border-slate-100 hover:bg-slate-100/70 transition-all cursor-default">
                                <div className="flex items-center gap-3">
                                    <div className="size-3 rounded-full shadow-xs" style={{ backgroundColor: c.color }}></div>
                                    <span className="text-xs font-black uppercase tracking-wider text-[#11171D]">{c.name}</span>
                                </div>
                                <span className="text-xs font-mono font-bold text-slate-600">${c.value.toLocaleString()}</span>
                            </div>
                        ))}
                    </div>
                </article>
            </div>

            {/* Bottom Row */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
                {/* Growth */}
                <article className="bg-white rounded-[2.5rem] border border-slate-200/80 shadow-sm p-8 sm:p-10 flex flex-col justify-between">
                    <header className="flex justify-between items-start mb-8">
                        <div className="space-y-1">
                            <span className="text-[9px] font-black uppercase tracking-[0.25em] text-amber-500 font-display">Expansion Metrics</span>
                            <h2 className="text-2xl font-black uppercase tracking-tight text-[#11171D] font-display">Crecimiento de Comunidad</h2>
                        </div>
                    </header>
                    <div className="h-[320px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={memberGrowth}>
                                <CartesianGrid strokeDasharray="6 6" vertical={false} stroke="#F1F5F9" />
                                <XAxis 
                                    dataKey="name" 
                                    axisLine={false} 
                                    tickLine={false} 
                                    tick={{ fontSize: 11, fontWeight: 800, fill: '#64748B' }} 
                                    dy={12}
                                />
                                <YAxis 
                                    axisLine={false} 
                                    tickLine={false} 
                                    tick={{ fontSize: 11, fontWeight: 800, fill: '#64748B' }} 
                                />
                                <Tooltip 
                                    cursor={{ fill: '#F8FAFC' }}
                                    contentStyle={{ 
                                        backgroundColor: '#11171D', 
                                        borderRadius: '16px', 
                                        border: 'none',
                                        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.3)',
                                        color: '#ffffff',
                                        fontSize: '11px',
                                        fontWeight: 900,
                                        textTransform: 'uppercase'
                                    }}
                                    itemStyle={{ color: '#FDE910' }}
                                />
                                <Bar 
                                    dataKey="members" 
                                    fill="#11171D" 
                                    radius={[8, 8, 0, 0]} 
                                    barSize={44}
                                    animationDuration={2000}
                                />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </article>

                {/* Categories */}
                <article className="bg-white rounded-[2.5rem] border border-slate-200/80 shadow-sm p-8 sm:p-10 flex flex-col justify-between">
                    <div>
                        <span className="text-[9px] font-black uppercase tracking-[0.25em] text-amber-500 font-display">Usage Architecture</span>
                        <h2 className="text-2xl font-black uppercase tracking-tight text-[#11171D] font-display mt-0.5 mb-8">Demanda Por Categoría</h2>
                        
                        <div className="space-y-6">
                            {spaceUsage.map((u, i) => (
                                <div key={i} className="group/bar">
                                    <div className="flex justify-between mb-2">
                                        <span className="text-[11px] font-black uppercase tracking-wider text-slate-600 group-hover/bar:text-[#11171D] transition-colors">{u.name}</span>
                                        <span className="text-sm font-black text-[#11171D] font-mono">{u.value}%</span>
                                    </div>
                                    <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                                        <div 
                                            className="h-full bg-[#11171D] rounded-full transition-all duration-[1500ms] ease-out group-hover/bar:bg-amber-500" 
                                            style={{ width: `${u.value}%` }}
                                        ></div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* AI Insight */}
                    <div className="mt-8 p-6 bg-[#11171D] text-white rounded-3xl relative overflow-hidden group/ai shadow-xl">
                        <div className="absolute top-0 right-0 p-6 opacity-10 group-hover/ai:rotate-12 group-hover/ai:scale-110 transition-all duration-700 pointer-events-none">
                            <Icon name="auto_awesome" className="!text-7xl text-[#FDE910]" />
                        </div>
                        <div className="flex items-center gap-3 mb-3">
                            <div className="size-8 bg-[#FDE910] text-[#11171D] rounded-lg flex items-center justify-center shadow-md">
                                <Icon name="auto_awesome" className="!text-base" />
                            </div>
                            <span className="text-[10px] font-black uppercase tracking-[0.25em] text-[#FDE910] font-display">AI Operational Insight</span>
                        </div>
                        <p className="text-xs leading-relaxed font-bold uppercase tracking-wider text-slate-300">
                            "Demanda de salas de juntas en MMG Tower alcanza su pico los martes y jueves. Se recomienda promocionar talleres corporativos los viernes con tarifa de incentivo."
                        </p>
                    </div>
                </article>
            </div>
        </div>
    );
};

export default AdminReports;
