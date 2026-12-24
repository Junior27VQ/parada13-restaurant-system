// src/components/Layout.jsx
import { Outlet } from 'react-router-dom';
import StaffHeader from './StaffHeader';
import RoleNavigation from './RoleNavigation';
import '../styles/Layout.css';

export default function Layout() {
  return (
    <div className="staff-layout">
      <header className="staff-shell-header">
        <StaffHeader />
        <RoleNavigation />
      </header>
      <main className="staff-main-content">
          <Outlet />
      </main>
    </div>
  );
}