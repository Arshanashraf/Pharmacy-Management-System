import { useEffect, useState } from 'react';
import { Save, KeyRound, Building2, User } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { PageHeader } from '../components/ui/Table';
import { Card, CardHeader, CardBody } from '../components/ui/Card';
import Button from '../components/ui/Button';
import { Input, Textarea } from '../components/ui/Input';

export default function SettingsPage() {
  const { user, setUser, isAdmin, settings, setSettings } = useAuth();

  const [profile, setProfile] = useState({ full_name: user?.full_name || '', phone: user?.phone || '' });
  const [passwords, setPasswords] = useState({ current_password: '', new_password: '', confirm_password: '' });
  const [store, setStore] = useState({ ...settings });
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPass, setSavingPass] = useState(false);
  const [savingStore, setSavingStore] = useState(false);

  useEffect(() => {
    setStore({ ...settings });
  }, [settings]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await api.put('/auth/profile', profile);
      setUser(res.data);
      toast.success('Profile updated.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (passwords.new_password !== passwords.confirm_password) {
      toast.error('New passwords do not match.');
      return;
    }
    setSavingPass(true);
    try {
      await api.put('/auth/change-password', {
        current_password: passwords.current_password,
        new_password: passwords.new_password,
      });
      toast.success('Password updated successfully.');
      setPasswords({ current_password: '', new_password: '', confirm_password: '' });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingPass(false);
    }
  };

  const handleSaveStore = async (e) => {
    e.preventDefault();
    setSavingStore(true);
    try {
      const res = await api.put('/settings', store);
      setSettings(res.data);
      toast.success('Pharmacy settings saved to PostgreSQL.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingStore(false);
    }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <PageHeader title="Settings" subtitle="Manage your staff account, security, and pharmacy branding configuration." />

      <div className="grid md:grid-cols-2 gap-5">
        <Card>
          <CardHeader title="My Profile" action={<User className="h-4 w-4 text-mf-muted" />} />
          <CardBody>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <Input label="Full Name" value={profile.full_name} onChange={(e) => setProfile({ ...profile, full_name: e.target.value })} required />
              <Input label="Email" value={user?.email || ''} disabled />
              <Input label="Phone" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} />
              <Button type="submit" loading={savingProfile}><Save className="h-4 w-4" />Save Profile</Button>
            </form>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Change Password" action={<KeyRound className="h-4 w-4 text-mf-muted" />} />
          <CardBody>
            <form onSubmit={handleChangePassword} className="space-y-4">
              <Input label="Current Password" type="password" value={passwords.current_password} onChange={(e) => setPasswords({ ...passwords, current_password: e.target.value })} required />
              <Input label="New Password" type="password" value={passwords.new_password} onChange={(e) => setPasswords({ ...passwords, new_password: e.target.value })} required />
              <Input label="Confirm New Password" type="password" value={passwords.confirm_password} onChange={(e) => setPasswords({ ...passwords, confirm_password: e.target.value })} required />
              <Button type="submit" loading={savingPass}>Update Password</Button>
            </form>
          </CardBody>
        </Card>
      </div>

      {isAdmin && (
        <Card>
          <CardHeader
            title="Pharmacy Store Configuration"
            subtitle="Appears on printable invoices and system headers (persisted in pharmacy_settings table)"
            action={<Building2 className="h-4 w-4 text-mf-muted" />}
          />
          <CardBody>
            <form onSubmit={handleSaveStore} className="grid sm:grid-cols-2 gap-4">
              <Input label="Pharmacy Name" value={store.pharmacy_name || ''} onChange={(e) => setStore({ ...store, pharmacy_name: e.target.value })} required />
              <Input label="License Number" value={store.license_number || ''} onChange={(e) => setStore({ ...store, license_number: e.target.value })} />
              <Input label="Phone" value={store.phone || ''} onChange={(e) => setStore({ ...store, phone: e.target.value })} />
              <Input label="Email" type="email" value={store.email || ''} onChange={(e) => setStore({ ...store, email: e.target.value })} />
              <Input label="Currency Symbol" value={store.currency_symbol || '$'} onChange={(e) => setStore({ ...store, currency_symbol: e.target.value })} />
              <Input label="Expiry Alert Threshold (Days)" type="number" min="1" max="365" value={store.expiry_alert_days ?? 60} onChange={(e) => setStore({ ...store, expiry_alert_days: Number(e.target.value) })} />
              <Textarea wrapperClassName="sm:col-span-2" rows={2} label="Store Address" value={store.address || ''} onChange={(e) => setStore({ ...store, address: e.target.value })} />
              <Textarea wrapperClassName="sm:col-span-2" rows={2} label="Invoice Footer Message" value={store.invoice_footer || ''} onChange={(e) => setStore({ ...store, invoice_footer: e.target.value })} />
              <div className="sm:col-span-2 flex justify-end">
                <Button type="submit" loading={savingStore}><Save className="h-4 w-4" />Save Store Settings</Button>
              </div>
            </form>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
