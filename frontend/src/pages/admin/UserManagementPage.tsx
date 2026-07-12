import { type FC, type FormEvent, useState, useEffect, useCallback } from 'react';
import { authService } from '../../services/auth.service';
import AdminLayout from '../../components/AdminLayout';
import type { UserListItem, UserRole, ApiError } from '../../types/auth';

const ROLE_COLORS: Record<UserRole, string> = {
  admin: 'bg-purple-100 text-purple-700',
  viewer: 'bg-sky-100 text-sky-700',
  submitter: 'bg-emerald-100 text-emerald-700',
};

interface FormErrors {
  [key: string]: string;
}

const UserManagementPage: FC = () => {
  // List state
  const [users, setUsers] = useState<UserListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Create modal
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({ name: '', email: '', password: '', role: 'viewer' as UserRole, entity_code: '', country: '' });
  const [createErrors, setCreateErrors] = useState<FormErrors>({});
  const [createLoading, setCreateLoading] = useState(false);

  // Reset password modal
  const [resetTarget, setResetTarget] = useState<UserListItem | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetError, setResetError] = useState('');
  const [resetLoading, setResetLoading] = useState(false);

  // General
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // ─── Unlock ─────────────────────────────────────────────────────────────

  const isLocked = (u: UserListItem): boolean => {
    return u.is_active && u.locked_until && new Date(u.locked_until) > new Date() ? true : false;
  };

  const handleUnlock = async (user: UserListItem) => {
    setActionLoading(`unlock-${user.id}`);
    try {
      await authService.unlockUser(user.id);
      fetchUsers();
    } catch (err) {
      const apiErr = (err as { response?: { data?: ApiError } })?.response?.data;
      alert(apiErr?.error || 'Erreur');
    } finally {
      setActionLoading(null);
    }
  };

  const fetchUsers = useCallback(async () => {
    try {
      const list = await authService.listUsers();
      setUsers(list);
    } catch {
      // silent
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  // ─── Create user ────────────────────────────────────────────────────────

  const validateCreate = (): boolean => {
    const errs: FormErrors = {};
    if (!createForm.name.trim()) errs.name = 'Le nom est requis';
    if (!createForm.email.trim()) errs.email = "L'email est requis";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(createForm.email)) errs.email = 'Email invalide';

    const pwd = createForm.password;
    if (!pwd) errs.password = 'Le mot de passe est requis';
    else if (pwd.length < 8) errs.password = 'Min. 8 caractères';
    else if (!/[A-Z]/.test(pwd)) errs.password = 'Une majuscule requise';
    else if (!/[a-z]/.test(pwd)) errs.password = 'Une minuscule requise';
    else if (!/[0-9]/.test(pwd)) errs.password = 'Un chiffre requis';

    if (createForm.role === 'submitter') {
      if (!createForm.entity_code.trim()) errs.entity_code = 'Le code entité est requis';
      if (!createForm.country.trim()) errs.country = 'Le pays est requis';
    }

    setCreateErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!validateCreate()) return;

    setCreateLoading(true);
    try {
      await authService.createUser({
        name: createForm.name.trim(),
        email: createForm.email.trim().toLowerCase(),
        password: createForm.password,
        role: createForm.role,
        entity_code: createForm.role === 'submitter' ? createForm.entity_code.trim() : undefined,
        country: createForm.role === 'submitter' ? createForm.country.trim() : undefined,
      });
      setShowCreate(false);
      setCreateForm({ name: '', email: '', password: '', role: 'viewer', entity_code: '', country: '' });
      setCreateErrors({});
      fetchUsers();
    } catch (err) {
      const apiErr = (err as { response?: { data?: ApiError } })?.response?.data;
      if (apiErr?.details) {
        const errs: FormErrors = {};
        for (const d of apiErr.details) errs[d.field] = d.message;
        setCreateErrors(errs);
      } else {
        setCreateErrors({ _form: apiErr?.error || 'Erreur lors de la création' });
      }
    } finally {
      setCreateLoading(false);
    }
  };

  // ─── Change role ────────────────────────────────────────────────────────

  const handleRoleChange = async (uid: number, newRole: UserRole) => {
    setActionLoading(`role-${uid}`);
    try {
      await authService.updateUserRole(uid, newRole);
      fetchUsers();
    } catch {
      // silent
    } finally {
      setActionLoading(null);
    }
  };

  // ─── Reset password ────────────────────────────────────────────────────

  const handleResetPassword = async () => {
    if (!resetTarget) return;
    const pwd = newPassword;
    if (!pwd || pwd.length < 8 || !/[A-Z]/.test(pwd) || !/[a-z]/.test(pwd) || !/[0-9]/.test(pwd)) {
      setResetError('Le mot de passe ne respecte pas les exigences.');
      return;
    }

    setResetLoading(true);
    setResetError('');
    try {
      await authService.resetUserPassword(resetTarget.id, pwd);
      setResetTarget(null);
      setNewPassword('');
    } catch (err) {
      const apiErr = (err as { response?: { data?: ApiError } })?.response?.data;
      setResetError(apiErr?.error || 'Erreur lors de la réinitialisation');
    } finally {
      setResetLoading(false);
    }
  };

  // ─── Delete (deactivate) ───────────────────────────────────────────────

  const handleDelete = async (user: UserListItem) => {
    if (!window.confirm(`Désactiver l'utilisateur ${user.email} ?`)) return;

    setActionLoading(`delete-${user.id}`);
    try {
      await authService.deleteUser(user.id);
      fetchUsers();
    } catch (err) {
      const apiErr = (err as { response?: { data?: ApiError } })?.response?.data;
      alert(apiErr?.error || 'Erreur');
    } finally {
      setActionLoading(null);
    }
  };

  // ─── Permanent delete ─────────────────────────────────────────────────

  const handlePermanentDelete = async (user: UserListItem) => {
    if (!window.confirm(`Supprimer définitivement l'utilisateur ${user.email} ?\n\nCette action est irréversible.`)) return;

    setActionLoading(`permdelete-${user.id}`);
    try {
      await authService.permanentDeleteUser(user.id);
      fetchUsers();
    } catch (err) {
      const apiErr = (err as { response?: { data?: ApiError } })?.response?.data;
      alert(apiErr?.error || 'Erreur');
    } finally {
      setActionLoading(null);
    }
  };

  // ─── Helpers ────────────────────────────────────────────────────────────

  const formatDate = (dateStr: string | null): string => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  };

  const formatDateShort = (dateStr: string): string => {
    return new Date(dateStr).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  // ─── Render ─────────────────────────────────────────────────────────────

  return (
    <AdminLayout>
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
          <div>
            <h1 className="text-xl font-bold text-slate-800">Gestion des utilisateurs</h1>
            <p className="text-sm text-slate-500 mt-0.5">{users.length} utilisateur{users.length !== 1 ? 's' : ''}</p>
          </div>
          <button
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium rounded-xl transition-colors shadow-sm"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            Nouvel utilisateur
          </button>
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          {isLoading ? (
            <div className="p-12 text-center">
              <svg className="animate-spin h-8 w-8 text-brand-500 mx-auto" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-100">
                    <th className="text-left px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Nom</th>
                    <th className="text-left px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Email</th>
                    <th className="text-left px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Rôle</th>
                    <th className="text-left px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Entité</th>
                    <th className="text-left px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Pays</th>
                    <th className="text-left px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Statut</th>
                    <th className="text-left px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider hidden lg:table-cell">Dernière connexion</th>
                    <th className="text-left px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider hidden lg:table-cell">Créé le</th>
                    <th className="text-right px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u.id} className={`transition-colors ${u.is_active ? 'hover:bg-slate-50/50' : 'opacity-50 bg-slate-50/30'}`}>
                      <td className="px-4 py-3">
                        <p className="text-sm text-slate-800 font-medium truncate max-w-[180px]">{u.name || '—'}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-sm text-slate-800 font-medium truncate max-w-[220px]">{u.email}</p>
                        {u.must_change_password && (
                          <span className="text-[10px] text-amber-600">● À changer</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={u.role}
                          onChange={(e) => handleRoleChange(u.id, e.target.value as UserRole)}
                          disabled={actionLoading?.startsWith(`role-${u.id}`) || !u.is_active}
                          className={`text-[11px] font-semibold px-2 py-1 rounded-full border-0 cursor-pointer ${ROLE_COLORS[u.role as UserRole]} disabled:opacity-50`}
                        >
                          <option value="admin">Admin</option>
                          <option value="viewer">Lecteur</option>
                          <option value="submitter">Soumetteur</option>
                        </select>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">{u.entity_code || '—'}</td>
                      <td className="px-4 py-3 text-xs text-slate-500">{u.country || '—'}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            u.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'
                          }`}>
                            {u.is_active ? 'Actif' : 'Inactif'}
                          </span>
                          {isLocked(u) && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-100 text-red-700">
                              <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                              </svg>
                              Verrouillé
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 hidden lg:table-cell">{formatDate(u.last_login)}</td>
                      <td className="px-4 py-3 text-xs text-slate-500 hidden lg:table-cell">{formatDateShort(u.created_at)}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {u.is_active ? (
                            <>
                              {isLocked(u) && (
                                <button
                                  onClick={() => handleUnlock(u)}
                                  disabled={actionLoading !== null}
                                  className="p-1.5 text-slate-400 hover:text-orange-600 hover:bg-orange-50 rounded-lg transition-colors disabled:opacity-40"
                                  title="Déverrouiller le compte"
                                >
                                  <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 10.5V6.75a4.5 4.5 0 119 0v3.75M3.75 21.75h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H3.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                                  </svg>
                                </button>
                              )}
                              <button
                                onClick={() => { setResetTarget(u); setNewPassword(''); setResetError(''); }}
                                disabled={actionLoading !== null}
                                className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors disabled:opacity-40"
                                title="Réinitialiser le mot de passe"
                              >
                                <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                                </svg>
                              </button>
                              <button
                                onClick={() => handleDelete(u)}
                                disabled={actionLoading !== null}
                                className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-40"
                                title="Désactiver"
                              >
                                <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                                </svg>
                              </button>
                            </>
                          ) : (
                            <button
                              onClick={() => handlePermanentDelete(u)}
                              disabled={actionLoading !== null}
                              className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-40"
                              title="Supprimer définitivement"
                            >
                              <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                              </svg>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* ─── Create User Modal ────────────────────────────────────────── */}
      {showCreate && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 backdrop-blur-sm p-5">
          <form onSubmit={handleCreate} className="bg-white rounded-2xl w-full max-w-lg shadow-2xl flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50 rounded-t-2xl shrink-0">
              <h2 className="text-base font-bold text-slate-800">Nouvel utilisateur</h2>
              <button type="button" onClick={() => { setShowCreate(false); setCreateErrors({}); }} className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100">
                <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="p-6 space-y-4 flex-1 overflow-y-auto">
              {createErrors._form && (
                <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-600">{createErrors._form}</div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Nom <span className="text-red-400">*</span></label>
                <input type="text" value={createForm.name} onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })} placeholder="Nom complet" className={`w-full px-4 py-2.5 rounded-xl border text-sm outline-none transition-all focus:ring-3 focus:ring-brand-500/10 placeholder:text-slate-300 ${createErrors.name ? 'border-red-300 bg-red-50/30' : 'border-slate-200 bg-slate-50 focus:border-brand-500 focus:bg-white'}`} />
                {createErrors.name && <p className="text-[11px] text-red-500 mt-1">{createErrors.name}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Email <span className="text-red-400">*</span></label>
                <input type="email" value={createForm.email} onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })} placeholder="utilisateur@exemple.com" className={`w-full px-4 py-2.5 rounded-xl border text-sm outline-none transition-all focus:ring-3 focus:ring-brand-500/10 placeholder:text-slate-300 ${createErrors.email ? 'border-red-300 bg-red-50/30' : 'border-slate-200 bg-slate-50 focus:border-brand-500 focus:bg-white'}`} />
                {createErrors.email && <p className="text-[11px] text-red-500 mt-1">{createErrors.email}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Mot de passe <span className="text-red-400">*</span></label>
                <input type="password" value={createForm.password} onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })} placeholder="Min. 8 car., 1 majuscule, 1 chiffre" className={`w-full px-4 py-2.5 rounded-xl border text-sm outline-none transition-all focus:ring-3 focus:ring-brand-500/10 placeholder:text-slate-300 ${createErrors.password ? 'border-red-300 bg-red-50/30' : 'border-slate-200 bg-slate-50 focus:border-brand-500 focus:bg-white'}`} />
                {createErrors.password && <p className="text-[11px] text-red-500 mt-1">{createErrors.password}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Rôle</label>
                <select value={createForm.role} onChange={(e) => setCreateForm({ ...createForm, role: e.target.value as UserRole })} className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-800 outline-none transition-all focus:border-brand-500 focus:bg-white focus:ring-3 focus:ring-brand-500/10">
                  <option value="viewer">Lecteur</option>
                  <option value="admin">Admin</option>
                  <option value="submitter">Soumetteur</option>
                </select>
              </div>

              {createForm.role === 'submitter' && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Code entité <span className="text-red-400">*</span></label>
                    <input type="text" value={createForm.entity_code} onChange={(e) => setCreateForm({ ...createForm, entity_code: e.target.value })} placeholder="Ex: UGPN-BF" className={`w-full px-4 py-2.5 rounded-xl border text-sm outline-none transition-all focus:ring-3 focus:ring-brand-500/10 placeholder:text-slate-300 ${createErrors.entity_code ? 'border-red-300 bg-red-50/30' : 'border-slate-200 bg-slate-50 focus:border-brand-500 focus:bg-white'}`} />
                    {createErrors.entity_code && <p className="text-[11px] text-red-500 mt-1">{createErrors.entity_code}</p>}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Pays <span className="text-red-400">*</span></label>
                    <input type="text" value={createForm.country} onChange={(e) => setCreateForm({ ...createForm, country: e.target.value })} placeholder="Ex: Burkina Faso" className={`w-full px-4 py-2.5 rounded-xl border text-sm outline-none transition-all focus:ring-3 focus:ring-brand-500/10 placeholder:text-slate-300 ${createErrors.country ? 'border-red-300 bg-red-50/30' : 'border-slate-200 bg-slate-50 focus:border-brand-500 focus:bg-white'}`} />
                    {createErrors.country && <p className="text-[11px] text-red-500 mt-1">{createErrors.country}</p>}
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-3 px-6 py-4 border-t border-slate-100 bg-slate-50 rounded-b-2xl shrink-0">
              <button type="button" onClick={() => { setShowCreate(false); setCreateErrors({}); }} className="px-4 py-2 text-sm font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50">Annuler</button>
              <button type="submit" disabled={createLoading} className="px-5 py-2 text-sm font-semibold text-white bg-brand-500 hover:bg-brand-600 rounded-lg disabled:opacity-50 flex items-center gap-2">
                {createLoading ? (
                  <><svg className="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg> Création...</>
                ) : 'Créer'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ─── Reset Password Modal ────────────────────────────────────── */}
      {resetTarget && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 backdrop-blur-sm p-5">
          <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50 rounded-t-2xl">
              <h2 className="text-base font-bold text-slate-800">Réinitialiser le mot de passe</h2>
              <button onClick={() => setResetTarget(null)} className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100">
                <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-sm text-slate-600">
                Nouveau mot de passe pour <strong className="text-slate-800">{resetTarget.email}</strong>
              </p>
              {resetError && <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-2 text-sm text-red-600">{resetError}</div>}
              <input type="password" value={newPassword} onChange={(e) => { setNewPassword(e.target.value); setResetError(''); }} placeholder="Min. 8 car., 1 majuscule, 1 chiffre" className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm outline-none transition-all focus:border-brand-500 focus:bg-white focus:ring-3 focus:ring-brand-500/10 placeholder:text-slate-300" />
              <p className="text-[10px] text-slate-400">L'utilisateur devra le changer à la prochaine connexion.</p>
            </div>
            <div className="flex justify-end gap-3 px-6 py-4 border-t border-slate-100 bg-slate-50 rounded-b-2xl">
              <button onClick={() => setResetTarget(null)} className="px-4 py-2 text-sm font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50">Annuler</button>
              <button onClick={handleResetPassword} disabled={resetLoading} className="px-5 py-2 text-sm font-semibold text-white bg-amber-500 hover:bg-amber-600 rounded-lg disabled:opacity-50">
                {resetLoading ? 'Réinitialisation...' : 'Réinitialiser'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default UserManagementPage;