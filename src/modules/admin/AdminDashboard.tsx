import { useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { useNavigate } from 'react-router-dom';
import { db } from '../../firebase';
import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  deleteDoc
} from 'firebase/firestore';
import { 
  LayoutDashboard, 
  Users, 
  Building2, 
  CreditCard, 
  Flag, 
  Bell, 
  LogOut,
  CheckCircle,
  XCircle,
  Trash2,
  AlertTriangle
} from 'lucide-react';
import { adminService } from '../../services/adminService';
import { paymentService } from '../../services/paymentService';
import { BackButton } from '../../components/common/BackButton';

export function AdminDashboard() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'dashboard' | 'users' | 'properties' | 'payments' | 'reports' | 'notifications'>('dashboard');
  
  const [users, setUsers] = useState<any[]>([]);
  const [properties, setProperties] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPaymentIds, setSelectedPaymentIds] = useState<Set<string>>(new Set());
  const [deletingPayments, setDeletingPayments] = useState(false);

  useEffect(() => {
    if (!user || user.role !== 'admin') return;

    const unsubUsers = onSnapshot(collection(db, 'users'), snap => {
      setUsers(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
    const unsubProps = onSnapshot(collection(db, 'properties'), snap => {
      setProperties(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
    const unsubPayments = onSnapshot(collection(db, 'payments'), snap => {
      setPayments(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
    const unsubReports = onSnapshot(collection(db, 'reports'), snap => {
      setReports(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      setLoading(false);
    });

    return () => {
      unsubUsers();
      unsubProps();
      unsubPayments();
      unsubReports();
    };
  }, [user]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="full-center">
        <AlertTriangle size={48} color="#ef4444" />
        <h2>Access Denied</h2>
        <p>You do not have administrative privileges.</p>
        <button className="btn btn-primary mt-1" onClick={() => navigate('/dashboard')}>Return to Dashboard</button>
      </div>
    );
  }

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const togglePaymentSelection = (id: string) => {
    setSelectedPaymentIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllPayments = () => {
    setSelectedPaymentIds(prev => {
      if (payments.length > 0 && payments.every(p => prev.has(p.id))) return new Set();
      return new Set(payments.map(p => p.id));
    });
  };

  const handleDeleteSelectedPayments = async () => {
    const count = selectedPaymentIds.size;
    if (count === 0) return;
    if (!window.confirm(`Delete ${count} payment record(s)? This cannot be undone.`)) return;
    setDeletingPayments(true);
    try {
      await paymentService.deletePayments(Array.from(selectedPaymentIds));
      setSelectedPaymentIds(new Set());
    } catch (err) {
      console.error(err);
      alert('Could not delete selected payments.');
    } finally {
      setDeletingPayments(false);
    }
  };

  const formatPaymentDate = (ts: any) => {
    if (!ts?.toDate) return '—';
    return ts.toDate().toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  };

  const stats = {
    totalUsers: users.length,
    owners: users.filter(u => u.role === 'owner').length,
    tenants: users.filter(u => u.role === 'tenant').length,
    totalProperties: properties.length,
    occupied: properties.filter(p => p.status === 'occupied').length,
    pendingModeration: properties.filter(p => !p.moderationStatus || p.moderationStatus === 'pending').length,
    totalRevenue: payments.filter(p => p.status === 'paid').reduce((sum, p) => sum + (p.amount || 0), 0)
  };

  return (
    <div className="admin-layout">
      {/* Sidebar */}
      <aside className="admin-sidebar">
        <div className="sidebar-brand">
          <Building2 />
          <span>Rentora Admin</span>
        </div>
        
        <nav className="sidebar-nav">
          <div className={`sidebar-item ${activeTab === 'dashboard' ? 'active' : ''}`} onClick={() => setActiveTab('dashboard')}>
            <LayoutDashboard size={20} /> <span>Dashboard</span>
          </div>
          <div className={`sidebar-item ${activeTab === 'users' ? 'active' : ''}`} onClick={() => setActiveTab('users')}>
            <Users size={20} /> <span>Users</span>
          </div>
          <div className={`sidebar-item ${activeTab === 'properties' ? 'active' : ''}`} onClick={() => setActiveTab('properties')}>
            <Building2 size={20} /> <span>Properties</span>
          </div>
          <div className={`sidebar-item ${activeTab === 'payments' ? 'active' : ''}`} onClick={() => setActiveTab('payments')}>
            <CreditCard size={20} /> <span>Payments</span>
          </div>
          <div className={`sidebar-item ${activeTab === 'reports' ? 'active' : ''}`} onClick={() => setActiveTab('reports')}>
            <Flag size={20} /> <span>Reports</span>
          </div>
          <div className={`sidebar-item ${activeTab === 'notifications' ? 'active' : ''}`} onClick={() => setActiveTab('notifications')}>
            <Bell size={20} /> <span>Broadcasting</span>
          </div>
        </nav>

        <div style={{ marginTop: 'auto' }}>
          <div className="sidebar-item" onClick={handleSignOut} style={{ color: '#f87171' }}>
            <LogOut size={20} /> <span>Logout</span>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="admin-main">
        <header className="admin-header">
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' }}>
            <BackButton
              label={activeTab === 'dashboard' ? 'Back to site' : 'Back'}
              fallback="/"
              onBack={activeTab !== 'dashboard' ? () => setActiveTab('dashboard') : undefined}
            />
            <div>
              <h1 style={{ fontSize: '1.5rem', margin: 0 }}>{activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}</h1>
              <p className="muted small" style={{ marginTop: '0.25rem' }}>Welcome back, {user.firebaseUser.email}</p>
            </div>
          </div>
          <div className="avatar-initials">AD</div>
        </header>

        {activeTab === 'dashboard' && (
          <div className="stack">
            <div className="analytics-grid">
              <div className="stat-card">
                <div className="stat-label">Total Users</div>
                <div className="stat-value">{stats.totalUsers}</div>
                <div className="item-sub">{stats.owners} Owners · {stats.tenants} Tenants</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Inventory</div>
                <div className="stat-value accent">{stats.totalProperties}</div>
                <div className="item-sub">{stats.occupied} Occupied · {stats.totalProperties - stats.occupied} Vacant</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Revenue Collected</div>
                <div className="stat-value">₹ {stats.totalRevenue.toLocaleString()}</div>
                <div className="item-sub">Gross platform volume</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Moderation Queue</div>
                <div className="stat-value warning">{stats.pendingModeration}</div>
                <div className="item-sub">Properties awaiting approval</div>
              </div>
            </div>

            <div className="dash-card">
              <h3>Recent Reports</h3>
              <div className="list mt-1">
                {reports.slice(0, 5).map(r => (
                  <div key={r.id} className="list-item">
                    <div>
                      <div className="item-title">{r.title || 'Platform Dispute'}</div>
                      <div className="item-sub">From: {r.reporterId} · Status: {r.status || 'open'}</div>
                    </div>
                    <button className="btn btn-ghost small" onClick={() => setActiveTab('reports')}>Review</button>
                  </div>
                ))}
                {reports.length === 0 && <p className="muted small">No active reports.</p>}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'users' && (
          <div className="admin-table-container">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role</th>
                  <th>Joined</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map(u => (
                  <tr key={u.id}>
                    <td>
                      <div className="stack small-gap">
                        <span style={{ fontWeight: 600 }}>{u.displayName || 'Unnamed User'}</span>
                        <span className="muted smallest">{u.email}</span>
                      </div>
                    </td>
                    <td><span className="chip smallest">{u.role}</span></td>
                    <td>{u.createdAt?.toDate().toLocaleDateString() || 'N/A'}</td>
                    <td>
                      <span className={`stat-badge ${u.suspended ? 'danger' : 'success'}`}>
                        {u.suspended ? 'Suspended' : 'Active'}
                      </span>
                    </td>
                    <td>
                      <div className="action-btns">
                        <button 
                          className="btn btn-ghost small" 
                          onClick={() => adminService.toggleUserStatus(u.id, u.suspended)}
                          style={{ color: u.suspended ? '#22c55e' : '#f59e0b', gap: '4px' }}
                        >
                          {u.suspended ? <CheckCircle size={16} /> : <XCircle size={16} />}
                          <span>{u.suspended ? 'Activate' : 'Suspend'}</span>
                        </button>
                        <button 
                          className="btn btn-ghost small" 
                          onClick={() => { if(confirm('Delete user?')) adminService.deleteUser(u.id) }}
                          style={{ color: '#ef4444', gap: '4px' }}
                        >
                          <Trash2 size={16} />
                          <span>Delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'properties' && (
          <div className="admin-table-container">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Property</th>
                  <th>Owner</th>
                  <th>Price</th>
                  <th>Moderation</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {properties.map(p => (
                  <tr key={p.id}>
                    <td>
                      <div className="stack small-gap">
                        <span style={{ fontWeight: 600 }}>{p.title}</span>
                        <span className="muted smallest">{p.city}</span>
                      </div>
                    </td>
                    <td>{p.ownerId}</td>
                    <td>₹ {p.rentAmount?.toLocaleString()}</td>
                    <td>
                      <span className={`stat-badge ${p.moderationStatus === 'approved' ? 'success' : p.moderationStatus === 'rejected' ? 'danger' : 'warning'}`}>
                        {p.moderationStatus || 'Pending'}
                      </span>
                    </td>
                    <td>
                      <div className="action-btns">
                        <button 
                          className="btn btn-ghost small" 
                          onClick={() => adminService.moderateProperty(p.id, 'approved')}
                          style={{ color: '#22c55e', gap: '4px' }}
                        >
                          <CheckCircle size={16} />
                          <span>Approve</span>
                        </button>
                        <button 
                          className="btn btn-ghost small" 
                          onClick={() => adminService.moderateProperty(p.id, 'rejected')}
                          style={{ color: '#ef4444', gap: '4px' }}
                        >
                          <XCircle size={16} />
                          <span>Reject</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'payments' && (
          <div className="stack">
            {payments.length > 0 && (
              <div className="payment-bulk-toolbar">
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.875rem' }}>
                  <input
                    type="checkbox"
                    checked={payments.length > 0 && payments.every(p => selectedPaymentIds.has(p.id))}
                    onChange={toggleSelectAllPayments}
                  />
                  Select all ({payments.length})
                </label>
                <button
                  type="button"
                  className="btn btn-ghost small"
                  style={{ color: '#ef4444', marginLeft: 'auto' }}
                  disabled={selectedPaymentIds.size === 0 || deletingPayments}
                  onClick={handleDeleteSelectedPayments}
                >
                  <Trash2 size={16} style={{ marginRight: '4px', verticalAlign: 'middle' }} />
                  {deletingPayments ? 'Deleting…' : `Delete selected (${selectedPaymentIds.size})`}
                </button>
              </div>
            )}
            <div className="admin-table-container">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th style={{ width: '40px' }}></th>
                    <th>Payment ID</th>
                    <th>Tenant</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Date & time</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map(p => (
                    <tr key={p.id}>
                      <td>
                        <input
                          type="checkbox"
                          checked={selectedPaymentIds.has(p.id)}
                          onChange={() => togglePaymentSelection(p.id)}
                        />
                      </td>
                      <td>#{p.id.slice(0, 8)}</td>
                      <td>{p.tenantId}</td>
                      <td>₹ {p.amount?.toLocaleString()}</td>
                      <td>
                        <span className={`stat-badge ${p.status === 'paid' ? 'success' : 'warning'}`}>
                          {p.status}
                        </span>
                      </td>
                      <td>{formatPaymentDate(p.createdAt)}</td>
                    </tr>
                  ))}
                  {payments.length === 0 && (
                    <tr><td colSpan={6} style={{ textAlign: 'center', padding: '3rem' }} className="muted">No payments recorded.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'reports' && (
          <div className="stack">
            {reports.map(r => (
              <div key={r.id} className="dash-card">
                <div className="row-actions space-between">
                  <h3>{r.title || 'Platform Dispute'}</h3>
                  <span className={`stat-badge ${r.status === 'resolved' ? 'success' : 'danger'}`}>
                    {r.status || 'open'}
                  </span>
                </div>
                <p className="small mt-1">{r.description}</p>
                <div className="item-sub mt-1">Reporter: {r.reporterId} · Reported User: {r.reportedUserId}</div>
                <div className="row-actions mt-1">
                  <button className="btn btn-ghost small" onClick={() => adminService.handleReportAction(r.id, 'warned')}>Warn User</button>
                  <button className="btn btn-ghost small" style={{ color: '#ef4444' }} onClick={() => adminService.handleReportAction(r.id, 'suspended')}>Suspend</button>
                  <button className="btn btn-primary small" onClick={() => adminService.handleReportAction(r.id, 'closed')}>Close Case</button>
                </div>
              </div>
            ))}
            {reports.length === 0 && (
              <div className="dash-card flex-center" style={{ padding: '4rem' }}>
                <p className="muted">All clear! No reports or complaints.</p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'notifications' && (
          <div className="dash-card" style={{ maxWidth: '600px' }}>
            <h3>Broadcasting Center</h3>
            <p className="muted small mb-2">Send an official platform announcement to users.</p>
            <form className="auth-form" onSubmit={(e) => {
              e.preventDefault();
              const form = e.target as any;
              adminService.sendAnnouncement(form.title.value, form.body.value, form.audience.value);
              form.reset();
              alert('Announcement sent!');
            }}>
              <div className="field">
                <label>Announcement Title</label>
                <input name="title" type="text" required placeholder="e.g. Platform Maintenance" />
              </div>
              <div className="field">
                <label>Audience</label>
                <select name="audience">
                  <option value="all">All Users</option>
                  <option value="owners">Owners Only</option>
                  <option value="tenants">Tenants Only</option>
                </select>
              </div>
              <div className="field">
                <label>Message Body</label>
                <textarea name="body" className="textarea" rows={5} required placeholder="Detail your message here..." />
              </div>
              <button className="btn btn-primary full" type="submit">Broadcast Notification</button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}

