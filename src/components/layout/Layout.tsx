import React, { useState } from 'react';
import {
  Users,
  Stethoscope,
  FlaskConical,
  Pill,
  LayoutDashboard,
  Settings,
  LogOut,
  Bell,
  Search,
  Menu,
  ChevronRight,
  RefreshCw,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';

const navItems = [
  { name: 'Dashboard', icon: LayoutDashboard, path: '/', roles: ['Receptionist', 'Doctor', 'Pharmacist', 'Lab Technician', 'Administrator'] },
  { name: 'Patients', icon: Users, path: '/patients', roles: ['Receptionist', 'Doctor', 'Administrator'] },
  { name: 'Consultations', icon: Stethoscope, path: '/consultations', roles: ['Doctor', 'Administrator'] },
  { name: 'Lab Orders', icon: FlaskConical, path: '/lab', roles: ['Lab Technician', 'Receptionist', 'Doctor', 'Administrator'] },
  { name: 'Pharmacy', icon: Pill, path: '/pharmacy', roles: ['Pharmacist', 'Administrator'] },
  { name: 'Settings', icon: Settings, path: '/settings', roles: ['Administrator'] },
];

interface LayoutProps {
  children: React.ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
  const { userProfile, signOut } = useAuth();
  const { queue, refreshData } = useApp();
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const role = userProfile?.role || 'Receptionist';
  const filteredNav = navItems.filter(item => item.roles.includes(role));
  const waitingCount = queue.filter(q => q.status === 'Waiting').length;

  const initials = userProfile?.fullName
    ? userProfile.fullName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
    : '??';

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refreshData();
    setTimeout(() => setIsRefreshing(false), 600);
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', backgroundColor: 'var(--background)' }}>
      {/* Sidebar */}
      <aside className={`sidebar ${isSidebarOpen ? 'open' : 'closed'}`}>
        {/* Logo */}
        <div className="sidebar-header">
          {isSidebarOpen && (
            <div className="sidebar-logo">
              <div className="sidebar-logo-icon">
                <Stethoscope size={20} />
              </div>
              <span className="sidebar-logo-text">MediSync</span>
            </div>
          )}
          <button className="sidebar-toggle" onClick={() => setIsSidebarOpen(!isSidebarOpen)}>
            <Menu size={20} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="sidebar-nav">
          <ul>
            {filteredNav.map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <li key={item.name}>
                  <Link
                    to={item.path}
                    className={`nav-item ${isActive ? 'active' : ''}`}
                    title={!isSidebarOpen ? item.name : undefined}
                  >
                    <item.icon size={20} />
                    {isSidebarOpen && (
                      <>
                        <span>{item.name}</span>
                        {item.path === '/' && waitingCount > 0 && (
                          <span className="nav-badge">{waitingCount}</span>
                        )}
                        {isActive && <ChevronRight size={14} style={{ marginLeft: 'auto', opacity: 0.6 }} />}
                      </>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* User Section */}
        <div className="sidebar-footer">
          {isSidebarOpen ? (
            <div className="sidebar-user">
              <div className="user-avatar">{initials}</div>
              <div className="user-info">
                <div className="user-name">{userProfile?.fullName || 'Unknown User'}</div>
                <div className="user-role">{role}</div>
              </div>
              <button onClick={handleLogout} className="logout-btn" title="Sign out">
                <LogOut size={16} />
              </button>
            </div>
          ) : (
            <button onClick={handleLogout} className="nav-item logout-compact" title="Sign out">
              <LogOut size={20} />
            </button>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        {/* Header */}
        <header className="app-header">
          <div className="header-search">
            <Search size={16} className="search-icon" />
            <input
              type="text"
              placeholder="Search patients by name or mobile..."
              onKeyDown={(e) => {
                if (e.key === 'Enter') navigate('/patients');
              }}
            />
          </div>

          <div className="header-actions">
            <button
              className={`icon-btn ${isRefreshing ? 'spinning' : ''}`}
              onClick={handleRefresh}
              title="Refresh data"
            >
              <RefreshCw size={18} />
            </button>

            <button className="icon-btn notification-btn" title="Notifications">
              <Bell size={20} />
              {waitingCount > 0 && (
                <span className="notification-badge">{waitingCount}</span>
              )}
            </button>

            <div className="header-user">
              <div style={{ textAlign: 'right' }}>
                <div className="header-user-name">{userProfile?.fullName || 'Loading...'}</div>
                <div className="header-user-role">{role}</div>
              </div>
              <div className="header-avatar">{initials}</div>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <div className="page-content">
          {children}
        </div>
      </main>
    </div>
  );
};

export default Layout;
