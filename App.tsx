import React, { useState, useEffect, useMemo } from 'react';
import { 
  LayoutDashboard, 
  Package, 
  CheckCircle, 
  Clock, 
  Truck, 
  Plus, 
  Search, 
  LogOut, 
  User as UserIcon, 
  ShieldCheck, 
  Edit3, 
  History,
  X,
  AlertTriangle,
  FileText,
  ImageOff
} from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import { VI } from './lang/vi';
import { dataService } from './services/dataService';
import { User, Bill, BillStatus, DashboardStats } from './types';
import { AnnotationCanvas } from './components/AnnotationCanvas';

// Colors
const STATUS_COLORS = {
  [BillStatus.PENDING_PRODUCTION]: '#F59E0B', // Yellow
  [BillStatus.DELIVERING]: '#2563EB',        // Blue
  [BillStatus.PARTIAL_DELIVERY]: '#EF4444',  // Red
  [BillStatus.COMPLETED]: '#10B981',         // Green
};

const STATUS_ICONS = {
  [BillStatus.PENDING_PRODUCTION]: <Clock className="w-5 h-5 text-yellow-500" />,
  [BillStatus.DELIVERING]: <Truck className="w-5 h-5 text-blue-500" />,
  [BillStatus.PARTIAL_DELIVERY]: <AlertTriangle className="w-5 h-5 text-red-500" />,
  [BillStatus.COMPLETED]: <CheckCircle className="w-5 h-5 text-emerald-500" />,
};

export default function App() {
  // Global State
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Load user on mount
  useEffect(() => {
    const user = dataService.getCurrentUser();
    if (user) setCurrentUser(user);
    setLoading(false);
  }, []);

  if (loading) return <div className="h-screen flex items-center justify-center text-blue-600">{VI.common.loading}</div>;

  return (
    <>
      {currentUser ? (
        <MainLayout currentUser={currentUser} onLogout={() => {
          dataService.logout();
          setCurrentUser(null);
        }} />
      ) : (
        <AuthScreen onLogin={setCurrentUser} />
      )}
    </>
  );
}

// --- AUTH COMPONENT ---
function AuthScreen({ onLogin }: { onLogin: (u: User) => void }) {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (isLogin) {
      const res = await dataService.login(email, password);
      if (res.success && res.user) {
        onLogin(res.user);
      } else {
        setError(res.error || VI.common.unknown);
      }
    } else {
      if (!email || !password || !fullName) {
        setError(VI.validation.required);
        return;
      }
      const res = await dataService.register(email, password, fullName);
      if (res.success) {
        setSuccessMsg(VI.auth.registerSuccess);
        setIsLogin(true);
        setEmail('');
        setPassword('');
      } else {
        setError(res.error || VI.common.unknown);
      }
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-xl shadow-lg p-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-blue-600 rounded-full flex items-center justify-center mx-auto mb-4">
            <Package className="text-white w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold text-gray-800">{VI.common.appName}</h1>
          <p className="text-gray-500">{isLogin ? VI.common.login : VI.common.register}</p>
        </div>

        {error && <div className="mb-4 p-3 bg-red-100 text-red-700 rounded text-sm">{error}</div>}
        {successMsg && <div className="mb-4 p-3 bg-green-100 text-green-700 rounded text-sm">{successMsg}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          {!isLogin && (
            <input
              type="text"
              placeholder={VI.auth.fullNamePlaceholder}
              className="w-full p-3 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={fullName}
              onChange={e => setFullName(e.target.value)}
            />
          )}
          <input
            type="text" // Using text to allow admin username "admin" without validation errors
            placeholder={VI.auth.emailPlaceholder}
            className="w-full p-3 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
            value={email}
            onChange={e => setEmail(e.target.value)}
          />
          <input
            type="password"
            placeholder={VI.auth.passwordPlaceholder}
            className="w-full p-3 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
            value={password}
            onChange={e => setPassword(e.target.value)}
          />
          <button
            type="submit"
            className="w-full bg-blue-600 text-white py-3 rounded-lg font-semibold hover:bg-blue-700 transition"
          >
            {isLogin ? VI.common.login : VI.common.register}
          </button>
        </form>

        <div className="mt-6 text-center text-sm">
          <button 
            onClick={() => { setIsLogin(!isLogin); setError(''); }}
            className="text-blue-600 hover:underline"
          >
            {isLogin ? VI.auth.needAccount : VI.auth.haveAccount}
          </button>
        </div>
        
        <div className="mt-8 pt-4 border-t text-xs text-gray-400 text-center">
          <p>Demo Admin: admin / Hung@2409</p>
        </div>
      </div>
    </div>
  );
}

// --- MAIN LAYOUT ---
function MainLayout({ currentUser, onLogout }: { currentUser: User; onLogout: () => void }) {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'bills' | 'admin'>('dashboard');
  const [bills, setBills] = useState<Bill[]>([]);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  useEffect(() => {
    dataService.getBills().then(setBills);
  }, [refreshTrigger, activeTab]);

  const refreshData = () => setRefreshTrigger(prev => prev + 1);

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-gray-200 hidden md:flex flex-col">
        <div className="p-6 border-b border-gray-100 flex items-center space-x-3">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
            <Package className="text-white w-5 h-5" />
          </div>
          <span className="font-bold text-xl text-gray-800">BillFlow</span>
        </div>

        <nav className="flex-1 p-4 space-y-2">
          <NavButton 
            active={activeTab === 'dashboard'} 
            onClick={() => setActiveTab('dashboard')} 
            icon={<LayoutDashboard size={20} />} 
            label={VI.common.dashboard} 
          />
          <NavButton 
            active={activeTab === 'bills'} 
            onClick={() => setActiveTab('bills')} 
            icon={<FileText size={20} />} 
            label={VI.common.bills} 
          />
          {currentUser.role === 'ADMIN' && (
            <NavButton 
              active={activeTab === 'admin'} 
              onClick={() => setActiveTab('admin')} 
              icon={<ShieldCheck size={20} />} 
              label={VI.common.admin} 
            />
          )}
        </nav>

        <div className="p-4 border-t border-gray-100">
          <div className="flex items-center space-x-3 mb-4">
            <div className="w-10 h-10 bg-gray-200 rounded-full flex items-center justify-center text-gray-600 font-bold">
              {currentUser.fullName[0]}
            </div>
            <div>
              <p className="text-sm font-semibold text-gray-800 truncate max-w-[120px]">{currentUser.fullName}</p>
              <p className="text-xs text-gray-500">{currentUser.role}</p>
            </div>
          </div>
          <button 
            onClick={onLogout}
            className="w-full flex items-center justify-center space-x-2 p-2 rounded-lg text-red-600 hover:bg-red-50 text-sm font-medium transition"
          >
            <LogOut size={16} />
            <span>{VI.common.logout}</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-full overflow-hidden">
        {/* Mobile Header */}
        <header className="md:hidden bg-white border-b p-4 flex justify-between items-center">
           <span className="font-bold text-lg">BillFlow</span>
           <button onClick={onLogout}><LogOut size={20} /></button>
        </header>
        
        {/* Mobile Nav Tabs */}
        <div className="md:hidden flex bg-white border-b overflow-x-auto">
             <button onClick={() => setActiveTab('dashboard')} className={`flex-1 p-3 text-sm font-medium ${activeTab === 'dashboard' ? 'text-blue-600 border-b-2 border-blue-600' : 'text-gray-500'}`}>{VI.common.dashboard}</button>
             <button onClick={() => setActiveTab('bills')} className={`flex-1 p-3 text-sm font-medium ${activeTab === 'bills' ? 'text-blue-600 border-b-2 border-blue-600' : 'text-gray-500'}`}>{VI.common.bills}</button>
             {currentUser.role === 'ADMIN' && (
               <button onClick={() => setActiveTab('admin')} className={`flex-1 p-3 text-sm font-medium ${activeTab === 'admin' ? 'text-blue-600 border-b-2 border-blue-600' : 'text-gray-500'}`}>{VI.common.admin}</button>
             )}
        </div>

        <div className="flex-1 overflow-auto p-4 md:p-8">
          {activeTab === 'dashboard' && <DashboardView bills={bills} />}
          {activeTab === 'bills' && <BillManagerView bills={bills} currentUser={currentUser} onRefresh={refreshData} />}
          {activeTab === 'admin' && <AdminPanelView />}
        </div>
      </main>
    </div>
  );
}

const NavButton = ({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string }) => (
  <button 
    onClick={onClick}
    className={`w-full flex items-center space-x-3 p-3 rounded-lg transition-colors ${active ? 'bg-blue-50 text-blue-600 font-medium' : 'text-gray-600 hover:bg-gray-100'}`}
  >
    {icon}
    <span>{label}</span>
  </button>
);

// --- DASHBOARD VIEW ---
function DashboardView({ bills }: { bills: Bill[] }) {
  const stats: DashboardStats = useMemo(() => {
    return bills.reduce((acc, bill) => {
      acc.total++;
      if (bill.status === BillStatus.PENDING_PRODUCTION) acc.pendingProduction++;
      else if (bill.status === BillStatus.DELIVERING) acc.delivering++;
      else if (bill.status === BillStatus.PARTIAL_DELIVERY) acc.partialDelivery++;
      else if (bill.status === BillStatus.COMPLETED) acc.completed++;
      return acc;
    }, { pendingProduction: 0, delivering: 0, partialDelivery: 0, completed: 0, total: 0 });
  }, [bills]);

  const chartData = [
    { name: VI.status.PENDING_PRODUCTION, value: stats.pendingProduction, color: STATUS_COLORS[BillStatus.PENDING_PRODUCTION] },
    { name: VI.status.DELIVERING, value: stats.delivering, color: STATUS_COLORS[BillStatus.DELIVERING] },
    { name: VI.status.PARTIAL_DELIVERY, value: stats.partialDelivery, color: STATUS_COLORS[BillStatus.PARTIAL_DELIVERY] },
    { name: VI.status.COMPLETED, value: stats.completed, color: STATUS_COLORS[BillStatus.COMPLETED] },
  ];

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-800">{VI.dashboard.statsTitle}</h2>
      
      {/* Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {chartData.map((item) => (
          <div key={item.name} className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
            <p className="text-gray-500 text-sm font-medium mb-2">{item.name}</p>
            <div className="flex items-end justify-between">
              <span className="text-3xl font-bold" style={{ color: item.color }}>{item.value}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Chart */}
      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 h-96">
         <h3 className="font-semibold text-gray-700 mb-4">Biểu đồ phân bổ</h3>
         <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                cx="50%"
                cy="50%"
                innerRadius={80}
                outerRadius={120}
                paddingAngle={5}
                dataKey="value"
              >
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip formatter={(value) => [value, VI.dashboard.chartTooltip]} />
              <Legend />
            </PieChart>
         </ResponsiveContainer>
      </div>
    </div>
  );
}

// --- BILL COMPONENTS ---
const BillCard: React.FC<{ bill: Bill; onClick: () => void }> = ({ bill, onClick }) => {
  const [imgError, setImgError] = useState(false);

  return (
    <div onClick={onClick} className="bg-white rounded-xl shadow-sm border border-gray-100 hover:shadow-md transition cursor-pointer overflow-hidden flex flex-col">
      <div className="h-40 bg-gray-100 relative flex items-center justify-center">
        {bill.imageUrls.length > 0 && !imgError ? (
          <img 
            src={bill.imageUrls[bill.imageUrls.length - 1]} 
            alt="Bill" 
            className="w-full h-full object-cover" 
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-gray-400">
            {imgError ? <ImageOff size={32} /> : <FileText size={32} />}
            {imgError && <span className="text-xs mt-1">Lỗi ảnh</span>}
          </div>
        )}
        <div className="absolute top-2 right-2 px-2 py-1 rounded bg-white/90 text-xs font-bold shadow-sm backdrop-blur-sm" style={{ color: STATUS_COLORS[bill.status] }}>
          {VI.status[bill.status]}
        </div>
      </div>
      <div className="p-4 flex-1 flex flex-col">
        <div className="flex justify-between items-start mb-2">
          <h3 className="font-bold text-gray-800 truncate">{bill.carrierName}</h3>
          <span className="text-xs text-gray-500 whitespace-nowrap">{new Date(bill.createdAt).toLocaleDateString('vi-VN')}</span>
        </div>
        <div className="flex items-center space-x-2 text-sm text-gray-600 mb-2">
          <Package size={14} />
          <span>{bill.packageCount} kiện</span>
        </div>
        {bill.note && <p className="text-xs text-gray-500 line-clamp-2 mt-auto bg-gray-50 p-2 rounded">{bill.note}</p>}
      </div>
    </div>
  );
};

// --- BILL MANAGER VIEW ---
function BillManagerView({ bills, currentUser, onRefresh }: { bills: Bill[], currentUser: User, onRefresh: () => void }) {
  const [activeStatus, setActiveStatus] = useState<BillStatus>(BillStatus.PENDING_PRODUCTION);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedBill, setSelectedBill] = useState<Bill | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  // Filter bills
  const filteredBills = useMemo(() => {
    return bills.filter(b => 
      b.status === activeStatus && 
      (b.carrierName.toLowerCase().includes(searchTerm.toLowerCase()) || 
       (b.note && b.note.toLowerCase().includes(searchTerm.toLowerCase())))
    );
  }, [bills, activeStatus, searchTerm]);

  return (
    <div className="h-full flex flex-col">
      {/* Toolbar */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 space-y-4 md:space-y-0">
        <h2 className="text-2xl font-bold text-gray-800">{VI.common.bills}</h2>
        <div className="flex space-x-2 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <input 
              type="text" 
              placeholder={VI.common.search} 
              className="w-full pl-10 pr-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
            />
          </div>
          <button 
            onClick={() => setIsCreateModalOpen(true)}
            className="flex items-center space-x-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition"
          >
            <Plus size={18} />
            <span className="hidden md:inline">{VI.bill.createTitle}</span>
          </button>
        </div>
      </div>

      {/* Status Tabs */}
      <div className="flex space-x-1 bg-gray-200 p-1 rounded-lg mb-6 overflow-x-auto">
        {Object.values(BillStatus).map(status => (
          <button
            key={status}
            onClick={() => setActiveStatus(status)}
            className={`flex-1 flex items-center justify-center space-x-2 py-2 px-3 rounded-md text-sm font-medium transition whitespace-nowrap ${
              activeStatus === status ? 'bg-white shadow text-gray-900' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {STATUS_ICONS[status]}
            <span>{VI.status[status]}</span>
            <span className="ml-2 bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full text-xs">
              {bills.filter(b => b.status === status).length}
            </span>
          </button>
        ))}
      </div>

      {/* Bill Grid */}
      <div className="flex-1 overflow-y-auto pr-2">
        {filteredBills.length === 0 ? (
          <div className="text-center py-20 text-gray-400">
            <Package size={48} className="mx-auto mb-4 opacity-30" />
            <p>{VI.bill.noBills}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredBills.map(bill => (
              <BillCard key={bill.id} bill={bill} onClick={() => setSelectedBill(bill)} />
            ))}
          </div>
        )}
      </div>

      {/* Modals */}
      {isCreateModalOpen && (
        <CreateBillModal 
          onClose={() => setIsCreateModalOpen(false)} 
          currentUser={currentUser} 
          initialStatus={activeStatus}
          onSuccess={() => { setIsCreateModalOpen(false); onRefresh(); }} 
        />
      )}
      
      {selectedBill && (
        <BillDetailModal 
          bill={selectedBill} 
          currentUser={currentUser}
          onClose={() => setSelectedBill(null)} 
          onUpdate={onRefresh}
        />
      )}
    </div>
  );
}

function CreateBillModal({ onClose, onSuccess, currentUser, initialStatus }: { onClose: () => void, onSuccess: () => void, currentUser: User, initialStatus: BillStatus }) {
  const [carrier, setCarrier] = useState('');
  const [count, setCount] = useState(1);
  const [note, setNote] = useState('');
  const [status, setStatus] = useState<BillStatus>(initialStatus);
  const [image, setImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onloadend = () => {
        setImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!carrier) return;
    setLoading(true);
    await dataService.createBill({
      carrierName: carrier,
      packageCount: count,
      note,
      status: status,
      imageUrls: image ? [image] : []
    }, currentUser);
    setLoading(false);
    onSuccess();
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-6 animate-fade-in">
        <h2 className="text-xl font-bold mb-4">{VI.bill.createTitle}</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
             <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{VI.bill.carrierName}</label>
                <input type="text" required className="w-full border rounded p-2" value={carrier} onChange={e => setCarrier(e.target.value)} />
             </div>
             <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{VI.bill.status}</label>
                <select 
                  className="w-full border rounded p-2 bg-white"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as BillStatus)}
                >
                  {Object.values(BillStatus).map(s => (
                    <option key={s} value={s}>{VI.status[s]}</option>
                  ))}
                </select>
             </div>
          </div>
          <div>
             <label className="block text-sm font-medium text-gray-700 mb-1">{VI.bill.packageCount}</label>
             <input type="number" min="1" required className="w-full border rounded p-2" value={count} onChange={e => setCount(Number(e.target.value))} />
          </div>
          <div>
             <label className="block text-sm font-medium text-gray-700 mb-1">{VI.bill.note}</label>
             <textarea className="w-full border rounded p-2 h-20" value={note} onChange={e => setNote(e.target.value)} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{VI.common.uploadImage}</label>
            <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center cursor-pointer hover:bg-gray-50 relative">
              <input type="file" accept="image/*" onChange={handleImageUpload} className="absolute inset-0 opacity-0 cursor-pointer" />
              {image ? (
                <img src={image} alt="Preview" className="h-32 mx-auto object-contain" />
              ) : (
                <div className="text-gray-400">
                  <Plus className="mx-auto mb-2" />
                  <span>Click để chọn ảnh</span>
                </div>
              )}
            </div>
          </div>
          <div className="flex justify-end space-x-3 pt-4">
            <button type="button" onClick={onClose} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded">{VI.common.cancel}</button>
            <button type="submit" disabled={loading} className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700">
              {loading ? VI.common.loading : VI.common.save}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function BillDetailModal({ bill, currentUser, onClose, onUpdate }: { bill: Bill, currentUser: User, onClose: () => void, onUpdate: () => void }) {
  const [activeTab, setActiveTab] = useState<'info' | 'annotate' | 'logs'>('info');
  const [isAnnotating, setIsAnnotating] = useState(false);

  const handleStatusChange = async (newStatus: BillStatus) => {
    if (confirm(VI.bill.confirmMove)) {
      await dataService.updateBillStatus(bill.id, newStatus, currentUser);
      onUpdate();
      onClose();
    }
  };

  const handleSaveAnnotation = async (dataUrl: string) => {
    await dataService.addAnnotation(bill.id, dataUrl);
    setIsAnnotating(false);
    onUpdate();
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-2 md:p-6 overflow-hidden">
      <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-full flex flex-col">
        {/* Header */}
        <div className="p-4 border-b flex justify-between items-center bg-gray-50 rounded-t-xl">
          <div>
            <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
              {bill.carrierName}
              <span className="text-sm font-normal px-2 py-0.5 rounded-full border" style={{ color: STATUS_COLORS[bill.status], borderColor: STATUS_COLORS[bill.status] }}>
                 {VI.status[bill.status]}
              </span>
            </h2>
            <p className="text-xs text-gray-500">ID: {bill.id.slice(0, 8)}</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-200 rounded-full"><X size={20} /></button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto p-4">
          {isAnnotating ? (
            <div className="h-[60vh]">
              <AnnotationCanvas 
                imageUrl={bill.imageUrls[0]} 
                onSave={handleSaveAnnotation} 
                onCancel={() => setIsAnnotating(false)} 
              />
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-6">
              {/* Left Column: Image */}
              <div className="space-y-4">
                 <div className="relative group rounded-lg overflow-hidden border bg-gray-100 min-h-[300px] flex items-center justify-center">
                    {bill.imageUrls.length > 0 ? (
                      <img src={bill.imageUrls[bill.imageUrls.length - 1]} alt="Bill" className="w-full h-auto object-contain max-h-[400px]" />
                    ) : (
                      <span className="text-gray-400">Không có ảnh</span>
                    )}
                    {bill.imageUrls.length > 0 && (
                      <button 
                        onClick={() => setIsAnnotating(true)}
                        className="absolute bottom-4 right-4 bg-white/90 text-gray-800 px-3 py-2 rounded-lg shadow font-medium flex items-center gap-2 hover:bg-white"
                      >
                        <Edit3 size={16} /> {VI.bill.annotateTool}
                      </button>
                    )}
                 </div>
                 {bill.imageUrls.length > 1 && (
                   <div className="flex gap-2 overflow-x-auto">
                     {bill.imageUrls.map((url, idx) => (
                       <img key={idx} src={url} className="w-16 h-16 object-cover rounded border cursor-pointer hover:opacity-80" />
                     ))}
                   </div>
                 )}
              </div>

              {/* Right Column: Info & Logs */}
              <div className="space-y-6">
                <div className="bg-gray-50 p-4 rounded-lg space-y-3">
                   <div className="flex justify-between border-b pb-2">
                     <span className="text-gray-500">{VI.bill.packageCount}</span>
                     <span className="font-bold">{bill.packageCount}</span>
                   </div>
                   <div className="flex justify-between border-b pb-2">
                     <span className="text-gray-500">{VI.common.date}</span>
                     <span>{new Date(bill.createdAt).toLocaleDateString('vi-VN')}</span>
                   </div>
                   <div>
                     <span className="text-gray-500 block mb-1">{VI.bill.note}</span>
                     <p className="text-sm bg-white p-2 rounded border">{bill.note || 'Không có ghi chú'}</p>
                   </div>
                </div>

                <div>
                   <h3 className="font-bold text-gray-800 mb-3 flex items-center gap-2">
                     <History size={16} /> {VI.bill.trackingLog}
                   </h3>
                   <div className="max-h-48 overflow-y-auto space-y-3 pr-2">
                     {bill.logs.map(log => (
                       <div key={log.id} className="text-sm border-l-2 border-blue-200 pl-3 py-1 relative">
                          <div className="absolute -left-[5px] top-2 w-2 h-2 rounded-full bg-blue-400"></div>
                          <p className="text-gray-800">{log.logNote}</p>
                          <div className="flex justify-between text-xs text-gray-500 mt-1">
                            <span>{log.actorName}</span>
                            <span>{new Date(log.createdAt).toLocaleString('vi-VN')}</span>
                          </div>
                       </div>
                     ))}
                   </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        {!isAnnotating && (
          <div className="p-4 border-t bg-gray-50 rounded-b-xl">
             <div className="flex flex-col md:flex-row gap-2 items-center justify-between">
                <span className="text-sm text-gray-500">{VI.bill.moveStatus}:</span>
                <div className="flex flex-wrap gap-2 justify-end">
                   {Object.values(BillStatus).map(status => (
                     <button
                       key={status}
                       onClick={() => handleStatusChange(status)}
                       disabled={status === bill.status}
                       className={`px-3 py-1.5 rounded text-sm font-medium border transition ${
                         status === bill.status 
                          ? 'bg-gray-200 text-gray-400 cursor-not-allowed border-gray-200'
                          : 'bg-white hover:bg-blue-50 border-gray-300 text-gray-700'
                       }`}
                     >
                       {VI.status[status]}
                     </button>
                   ))}
                </div>
             </div>
          </div>
        )}
      </div>
    </div>
  );
}

// --- ADMIN PANEL ---
function AdminPanelView() {
  const [users, setUsers] = useState<User[]>([]);
  
  useEffect(() => {
    dataService.getPendingUsers().then(setUsers);
  }, []);

  const handleApprove = async (id: string) => {
    await dataService.approveUser(id);
    setUsers(prev => prev.filter(u => u.id !== id));
  };

  return (
    <div className="max-w-4xl mx-auto">
      <h2 className="text-2xl font-bold mb-6 flex items-center gap-2">
        <ShieldCheck className="text-blue-600" />
        {VI.auth.waitingApproval}
      </h2>

      {users.length === 0 ? (
        <div className="text-center p-12 bg-white rounded-lg shadow-sm">
          <CheckCircle className="mx-auto text-green-500 w-12 h-12 mb-4" />
          <p className="text-gray-500">Tất cả tài khoản đã được xử lý.</p>
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <table className="w-full text-left">
            <thead className="bg-gray-50">
              <tr>
                <th className="p-4 text-sm font-medium text-gray-500">{VI.common.date}</th>
                <th className="p-4 text-sm font-medium text-gray-500">Email</th>
                <th className="p-4 text-sm font-medium text-gray-500">Tên hiển thị</th>
                <th className="p-4 text-sm font-medium text-gray-500 text-right">{VI.common.action}</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {users.map(u => (
                <tr key={u.id}>
                  <td className="p-4 text-sm">{new Date(u.createdAt).toLocaleDateString('vi-VN')}</td>
                  <td className="p-4 font-medium">{u.email}</td>
                  <td className="p-4">{u.fullName}</td>
                  <td className="p-4 text-right">
                    <button 
                      onClick={() => handleApprove(u.id)}
                      className="bg-green-100 text-green-700 px-3 py-1 rounded font-medium text-sm hover:bg-green-200"
                    >
                      {VI.auth.approveUser}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}