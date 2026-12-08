import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bookmark,
  CheckCircle2,
  Clock,
  FileDown,
  KeyRound,
  LogOut,
  Sliders,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { Badge, Button, Card } from '../components/ui';
import { useAuth } from '../contexts/AuthContext';

export const ProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const {
    user,
    profile,
    savedLocations,
    recentSearches,
    simulations,
    downloadedReports,
    updateProfile,
    updatePassword,
    removeSavedLocation,
    setSelectedCity,
    signOut,
  } = useAuth();

  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [defaultCity, setDefaultCity] = useState(profile?.default_city || 'Kurnool');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdMsg, setPwdMsg] = useState<string | null>(null);
  const [pwdErr, setPwdErr] = useState<string | null>(null);

  const initials = (profile?.full_name || profile?.email || 'BQ')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  const handleSavePersonal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg(null);
    await updateProfile({ full_name: fullName.trim(), default_city: defaultCity.trim() });
    setSavingProfile(false);
    setProfileMsg('Profile information updated.');
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdMsg(null);
    setPwdErr(null);

    if (newPassword.length < 8) {
      setPwdErr('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPwd) {
      setPwdErr('Passwords do not match.');
      return;
    }

    const res = await updatePassword(newPassword);
    if (res.error) {
      setPwdErr(res.error);
    } else {
      setPwdMsg(res.message || 'Password updated.');
      setNewPassword('');
      setConfirmPwd('');
    }
  };

  const handleLogout = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  return (
    <div className="space-y-6">
      {/* Top Profile Header */}
      <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-accent text-[#090b0d] text-xl font-bold shadow-glow">
            {initials || 'BQ'}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-text-primary">
                {profile?.full_name || 'BreatheIQ User'}
              </h2>
              <Badge variant={user ? 'accent' : 'default'}>
                {user ? 'Supabase Account' : 'Local Account'}
              </Badge>
            </div>
            <p className="text-xs text-text-secondary mt-0.5">{profile?.email}</p>
            <p className="text-[11px] text-text-muted mt-1">
              Default City: {profile?.default_city} · Temp Unit: °{profile?.temperature_unit} ·
              Theme: {profile?.theme} · Lang: {profile?.language?.toUpperCase()}
            </p>
          </div>
        </div>

        <Button variant="danger" size="sm" onClick={handleLogout}>
          <LogOut className="h-4 w-4" />
          Sign out
        </Button>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Edit Personal Information */}
        <Card className="lg:col-span-6 space-y-4">
          <div className="flex items-center gap-2">
            <UserIcon className="h-4 w-4 text-accent" />
            <h3 className="text-sm font-semibold text-text-primary">Edit Personal Information</h3>
          </div>

          {profileMsg && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              <span>{profileMsg}</span>
            </div>
          )}

          <form onSubmit={handleSavePersonal} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1">
                Full Name
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl bg-bg-secondary border border-border-subtle px-3 py-2 text-xs text-text-primary focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1">
                Email Address
              </label>
              <input
                type="email"
                value={profile?.email || ''}
                disabled
                className="w-full rounded-xl bg-bg-elevated border border-border-subtle px-3 py-2 text-xs text-text-muted cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1">
                Default City
              </label>
              <input
                type="text"
                value={defaultCity}
                onChange={(e) => setDefaultCity(e.target.value)}
                className="w-full rounded-xl bg-bg-secondary border border-border-subtle px-3 py-2 text-xs text-text-primary focus:border-accent focus:outline-none"
              />
            </div>

            <Button type="submit" size="sm" disabled={savingProfile}>
              {savingProfile ? 'Saving...' : 'Save Personal Info'}
            </Button>
          </form>
        </Card>

        {/* Change Password */}
        <Card className="lg:col-span-6 space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-accent" />
            <h3 className="text-sm font-semibold text-text-primary">Change Password</h3>
          </div>

          {pwdErr && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {pwdErr}
            </div>
          )}
          {pwdMsg && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
              {pwdMsg}
            </div>
          )}

          <form onSubmit={handlePasswordChange} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1">
                New Password
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full rounded-xl bg-bg-secondary border border-border-subtle px-3 py-2 text-xs text-text-primary focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1">
                Confirm New Password
              </label>
              <input
                type="password"
                value={confirmPwd}
                onChange={(e) => setConfirmPwd(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full rounded-xl bg-bg-secondary border border-border-subtle px-3 py-2 text-xs text-text-primary focus:border-accent focus:outline-none"
              />
            </div>

            <Button type="submit" variant="secondary" size="sm">
              Update Password
            </Button>
          </form>
        </Card>
      </div>

      {/* Saved Locations & Recent Searches */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="space-y-3">
          <div className="flex items-center gap-2">
            <Bookmark className="h-4 w-4 text-accent" />
            <h3 className="text-sm font-semibold text-text-primary">Saved Locations</h3>
          </div>
          {savedLocations.length === 0 ? (
            <p className="text-xs text-text-muted">No saved watchlist cities yet.</p>
          ) : (
            <div className="space-y-2">
              {savedLocations.map((loc) => (
                <div
                  key={loc.id}
                  className="flex items-center justify-between rounded-xl border border-border-subtle bg-bg-elevated/40 px-3 py-2 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCity({
                        name: loc.city_name,
                        latitude: loc.latitude,
                        longitude: loc.longitude,
                      });
                      navigate('/dashboard');
                    }}
                    className="font-medium text-text-primary hover:text-accent"
                  >
                    {loc.city_name}
                    {loc.admin1 ? `, ${loc.admin1}` : ''}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeSavedLocation(loc.id)}
                    className="text-text-muted hover:text-rose-400"
                    aria-label="Remove location"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-accent" />
            <h3 className="text-sm font-semibold text-text-primary">Recent Searches</h3>
          </div>
          {recentSearches.length === 0 ? (
            <p className="text-xs text-text-muted">No recent city searches recorded yet.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {recentSearches.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setSelectedCity({
                      name: s.city_name,
                      latitude: s.latitude,
                      longitude: s.longitude,
                    });
                    navigate('/dashboard');
                  }}
                  className="rounded-xl border border-border-subtle bg-bg-elevated/60 px-3 py-1.5 text-xs hover:border-accent"
                >
                  {s.city_name}
                </button>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Simulation History & Downloaded Reports */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="space-y-3">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-accent" />
            <h3 className="text-sm font-semibold text-text-primary">
              Previous Traffic Simulations
            </h3>
          </div>
          {simulations.length === 0 ? (
            <p className="text-xs text-text-muted">No saved policy simulations yet.</p>
          ) : (
            <div className="space-y-2">
              {simulations.map((sim) => (
                <div
                  key={sim.id}
                  className="flex items-center justify-between rounded-xl border border-border-subtle bg-bg-elevated/40 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-medium text-text-primary">{sim.scenario_name}</p>
                    <p className="text-[11px] text-text-muted">{sim.city_name}</p>
                  </div>
                  <span className="font-mono text-emerald-400 font-semibold">
                    -{sim.reduction_percent}%
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center gap-2">
            <FileDown className="h-4 w-4 text-accent" />
            <h3 className="text-sm font-semibold text-text-primary">Downloaded Reports</h3>
          </div>
          {downloadedReports.length === 0 ? (
            <p className="text-xs text-text-muted">No downloaded reports recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {downloadedReports.map((rep) => (
                <div
                  key={rep.id}
                  className="flex items-center justify-between rounded-xl border border-border-subtle bg-bg-elevated/40 px-3 py-2 text-xs"
                >
                  <span className="text-text-primary truncate pr-2">{rep.report_title}</span>
                  <Badge variant="accent">{rep.format}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
