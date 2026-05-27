import { Factory, LayoutDashboard, Database, Server, Activity } from 'lucide-react';

type Page = 'factory' | 'dashboard' | 'sql-lab' | 'nosql-lab';

interface NavbarProps {
  currentPage: Page;
  onNavigate: (page: Page) => void;
}

const navItems: { page: Page; label: string; icon: React.ReactNode }[] = [
  { page: 'factory',   label: 'Factory Floor', icon: <Factory size={16} /> },
  { page: 'dashboard', label: 'Dashboard',     icon: <LayoutDashboard size={16} /> },
  { page: 'sql-lab',   label: 'SQL Lab',       icon: <Database size={16} /> },
  { page: 'nosql-lab', label: 'NoSQL Lab',     icon: <Server size={16} /> },
];

export default function Navbar({ currentPage, onNavigate }: NavbarProps) {
  return (
    <nav className="bg-gray-900 border-b border-gray-700 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 flex items-center justify-between h-14">
        <div className="flex items-center gap-2 text-white font-bold tracking-wide">
          <Activity size={20} className="text-emerald-400" />
          <span className="text-sm sm:text-base">Smart Factory Monitor</span>
          <span className="hidden sm:inline text-xs text-gray-400 font-normal ml-2 border border-gray-600 px-2 py-0.5 rounded">DBMS Mini Project</span>
        </div>
        <div className="flex items-center gap-1">
          {navItems.map(item => (
            <button
              key={item.page}
              onClick={() => onNavigate(item.page)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors ${
                currentPage === item.page
                  ? 'bg-emerald-600 text-white'
                  : 'text-gray-300 hover:bg-gray-700 hover:text-white'
              }`}
            >
              {item.icon}
              <span className="hidden sm:inline">{item.label}</span>
            </button>
          ))}
        </div>
      </div>
    </nav>
  );
}
