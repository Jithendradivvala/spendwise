import { useState } from "react";
import { User, Coins, Sun, Moon, Save, Lock } from "lucide-react";
import { toast } from "react-toastify";
import { useAuth } from "../context/AuthContext.jsx";
import { useTheme } from "../context/ThemeContext.jsx";
import {
  SUPPORTED_CURRENCIES,
  getStoredCurrency,
  setStoredCurrency,
} from "../utils/formatters.js";

const SettingsPage = () => {
  const { user, updateProfile } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [name, setName] = useState(user?.name || "");
  const [currency, setCurrency] = useState(getStoredCurrency);
  const [saving, setSaving] = useState(false);

  const handleCurrencyChange = (nextCode) => {
    setCurrency(nextCode);
    setStoredCurrency(nextCode);
    toast.success(`Display currency switched to ${nextCode}`);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      if (typeof updateProfile === "function") {
        await updateProfile({ name: name.trim(), preferredCurrency: currency });
      }
      setStoredCurrency(currency);
      toast.success("Preferences saved");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update settings");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Settings & Preferences</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Manage your profile details, display currency conversion, and theme appearance.
        </p>
      </div>

      <form
        onSubmit={handleSaveProfile}
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <User className="h-4 w-4 text-emerald-600" />
          <span>Account Profile</span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Full Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-emerald-600 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <span>Email Address</span>
              <Lock className="h-3.5 w-3.5 text-slate-400" />
            </label>
            <input
              type="email"
              value={user?.email || ""}
              disabled
              readOnly
              className="mt-1.5 w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              Email is locked because it serves as your verified login identifier.
            </p>
          </div>
        </div>

        <div className="border-t border-slate-100 pt-5 dark:border-slate-800">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Coins className="h-4 w-4 text-emerald-600" />
            <span>Currency & Appearance</span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Display Currency
              </label>
              <select
                value={currency}
                onChange={(e) => handleCurrencyChange(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-900 outline-none focus:border-emerald-600 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
              >
                {SUPPORTED_CURRENCIES.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.label}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-slate-400">
                Converts and formats amounts across Dashboard, Transactions, Budgets, and Analytics.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Theme Mode
              </label>
              <button
                type="button"
                onClick={toggleTheme}
                className="mt-1.5 inline-flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <span>Current: {theme === "dark" ? "Dark Mode" : "Light Mode"}</span>
                {theme === "dark" ? (
                  <Sun className="h-4 w-4 text-amber-400" />
                ) : (
                  <Moon className="h-4 w-4 text-slate-600" />
                )}
              </button>
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? "Saving..." : "Save Settings"}</span>
          </button>
        </div>
      </form>
    </div>
  );
};

export default SettingsPage;