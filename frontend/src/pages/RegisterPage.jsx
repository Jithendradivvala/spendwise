import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, Globe, MailCheck, Wallet, X } from "lucide-react";
import { toast } from "react-toastify";
import api, { TOKEN_STORAGE_KEY } from "../services/api.js";
import { useAuth } from "../context/AuthContext.jsx";

const COUNTRY_CURRENCIES = [
  { code: "IN", name: "India", currencies: [{ code: "INR", label: "INR (₹) - Indian Rupee" }] },
  { code: "US", name: "United States", currencies: [{ code: "USD", label: "USD ($) - US Dollar" }] },
  {
    code: "GB",
    name: "United Kingdom",
    currencies: [
      { code: "GBP", label: "GBP (£) - British Pound" },
      { code: "EUR", label: "EUR (€) - Euro" },
    ],
  },
  {
    code: "CH",
    name: "Switzerland",
    currencies: [
      { code: "CHF", label: "CHF - Swiss Franc" },
      { code: "EUR", label: "EUR (€) - Euro" },
    ],
  },
  {
    code: "AE",
    name: "United Arab Emirates",
    currencies: [
      { code: "AED", label: "AED - UAE Dirham" },
      { code: "USD", label: "USD ($) - US Dollar" },
    ],
  },
  {
    code: "SG",
    name: "Singapore",
    currencies: [
      { code: "SGD", label: "SGD (S$) - Singapore Dollar" },
      { code: "USD", label: "USD ($) - US Dollar" },
    ],
  },
  {
    code: "CA",
    name: "Canada",
    currencies: [
      { code: "CAD", label: "CAD (C$) - Canadian Dollar" },
      { code: "USD", label: "USD ($) - US Dollar" },
    ],
  },
  { code: "AU", name: "Australia", currencies: [{ code: "AUD", label: "AUD (A$) - Australian Dollar" }] },
  { code: "DE", name: "Germany", currencies: [{ code: "EUR", label: "EUR (€) - Euro" }] },
  { code: "FR", name: "France", currencies: [{ code: "EUR", label: "EUR (€) - Euro" }] },
  { code: "JP", name: "Japan", currencies: [{ code: "JPY", label: "JPY (¥) - Japanese Yen" }] },
];

const maskEmail = (email = "") => {
  const [local, domain] = String(email).trim().split("@");
  if (!local || !domain) return "****";
  return `${local.slice(0, 2)}****@${domain}`;
};

const RegisterPage = () => {
  const navigate = useNavigate();
  const { saveSession } = useAuth();
  const [step, setStep] = useState("register"); // "register" | "otp"
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    country: "IN",
    currency: "INR",
  });
  const [maskedEmail, setMaskedEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  const selectedCountry = useMemo(
    () => COUNTRY_CURRENCIES.find((c) => c.code === form.country) || COUNTRY_CURRENCIES[0],
    [form.country]
  );

  const hasMultipleCurrencies = selectedCountry.currencies.length > 1;

  const handleCountryChange = (countryCode) => {
    const match = COUNTRY_CURRENCIES.find((c) => c.code === countryCode) || COUNTRY_CURRENCIES[0];
    setForm((prev) => ({
      ...prev,
      country: match.code,
      currency: match.currencies[0].code,
    }));
  };

  const passwordChecks = useMemo(() => {
    const pwd = form.password || "";
    return [
      { label: "At least 8 characters", met: pwd.length >= 8 },
      { label: "One uppercase letter (A-Z)", met: /[A-Z]/.test(pwd) },
      { label: "One lowercase letter (a-z)", met: /[a-z]/.test(pwd) },
      { label: "One number (0-9)", met: /\d/.test(pwd) },
      { label: "One special character (!@#$...)", met: /[^A-Za-z\d]/.test(pwd) },
    ];
  }, [form.password]);

  const isPasswordStrong = passwordChecks.every((rule) => rule.met);

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    if (!isPasswordStrong) {
      toast.error("Please enter a strong password before continuing.");
      return;
    }

    try {
      setLoading(true);
      const { data } = await api.post("/auth/register", {
        name: form.name,
        email: form.email,
        password: form.password,
        currency: form.currency,
      });
      const masked = data?.data?.maskedEmail || maskEmail(form.email);
      setMaskedEmail(masked);
      toast.success(data?.message || `Verification OTP sent to ${masked}`);
      setStep("otp");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

 const handleVerifyOtp = async (e) => {
    e.preventDefault();
    const cleanOtp = otp.trim();
    if (cleanOtp.length !== 6) {
      toast.error("Enter the 6-digit OTP sent to your email.");
      return;
    }

    try {
      setLoading(true);
      const { data } = await api.post("/auth/verify-otp", {
        email: form.email.trim().toLowerCase(),
        otp: cleanOtp,
      });

      const token = data?.token || data?.data?.token;
      const verifiedUser = data?.user || data?.data?.user || null;

      if (!token) {
        toast.error("OTP verified, but token was missing from response.");
        return;
      }

      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
      window.localStorage.setItem("token", token);
      if (saveSession) {
        saveSession(verifiedUser, token);
      }

      toast.success("Email verified! Welcome to SpendWise.");
      navigate("/dashboard", { replace: true });
      setTimeout(() => {
        if (window.location.pathname !== "/dashboard") {
          window.location.assign("/dashboard");
        }
      }, 150);
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Invalid or expired OTP";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    try {
      setResending(true);
      const { data } = await api.post("/auth/resend-otp", { email: form.email });
      toast.success(data?.message || `New OTP sent to ${maskedEmail}`);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Could not resend OTP");
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7F7F4] px-4 py-8 dark:bg-slate-950">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-7 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <Link to="/" className="inline-flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#143D2B] text-white">
            <Wallet className="h-5 w-5" />
          </div>
          <span className="text-lg font-extrabold text-slate-900 dark:text-white">
            Spend<span className="text-emerald-600">Wise</span>
          </span>
        </Link>

        {step === "register" ? (
          <>
            <h1 className="mt-5 text-xl font-extrabold text-slate-900 dark:text-white">
              Create your account
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Select your country to configure currency, then verify your email with OTP.
            </p>

            <form onSubmit={handleRegisterSubmit} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Jithendra"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-900 outline-none focus:border-emerald-600 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="you@example.com"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-900 outline-none focus:border-emerald-600 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Country
                  </label>
                  <div className="relative mt-1">
                    <Globe className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <select
                      value={form.country}
                      onChange={(e) => handleCountryChange(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-9 pr-3.5 text-xs font-medium text-slate-900 outline-none focus:border-emerald-600 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    >
                      {COUNTRY_CURRENCIES.map((country) => (
                        <option key={country.code} value={country.code}>
                          {country.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {hasMultipleCurrencies ? (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Preferred Currency ({selectedCountry.name} supports multiple)
                    </label>
                    <select
                      value={form.currency}
                      onChange={(e) => setForm({ ...form, currency: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-emerald-500/40 bg-emerald-50/40 px-3.5 py-2.5 text-xs font-semibold text-slate-900 outline-none focus:border-emerald-600 dark:border-emerald-500/30 dark:bg-emerald-950/30 dark:text-white"
                    >
                      {selectedCountry.currencies.map((curr) => (
                        <option key={curr.code} value={curr.code}>
                          {curr.label}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-[11px] dark:border-slate-800 dark:bg-slate-950">
                    <span className="text-slate-500 dark:text-slate-400">Default Currency</span>
                    <span className="font-bold text-emerald-700 dark:text-emerald-400">
                      {selectedCountry.currencies[0].label}
                    </span>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Strong Password
                </label>
                <input
                  type="password"
                  required
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Create a strong password"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-900 outline-none focus:border-emerald-600 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                />

                <ul className="mt-2.5 space-y-1 rounded-xl border border-slate-100 bg-slate-50/80 p-3 text-[11px] dark:border-slate-800 dark:bg-slate-950">
                  {passwordChecks.map((rule) => (
                    <li
                      key={rule.label}
                      className={`flex items-center gap-1.5 ${
                        rule.met
                          ? "font-medium text-emerald-600 dark:text-emerald-400"
                          : "text-slate-500 dark:text-slate-400"
                      }`}
                    >
                      {rule.met ? (
                        <Check className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <X className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      )}
                      <span>{rule.label}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="submit"
                disabled={loading || !isPasswordStrong}
                className="w-full rounded-xl bg-[#143D2B] py-2.5 text-xs font-bold text-white hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? "Sending OTP..." : "Continue & Send OTP"}
              </button>
            </form>

            <p className="mt-5 text-center text-xs text-slate-500 dark:text-slate-400">
              Already have an account?{" "}
              <Link to="/login" className="font-bold text-emerald-700 dark:text-emerald-400">
                Log in
              </Link>
            </p>
          </>
        ) : (
          <>
            <div className="mt-5 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
              <MailCheck className="h-5 w-5" />
            </div>
            <h1 className="mt-3 text-xl font-extrabold text-slate-900 dark:text-white">
              Verify your email
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Enter the 6-digit OTP sent to <strong>{maskedEmail || maskEmail(form.email)}</strong>.
            </p>

            <form onSubmit={handleVerifyOtp} className="mt-5 space-y-4">
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                placeholder="000000"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-center text-lg font-extrabold tracking-[0.4em] text-slate-900 outline-none focus:border-emerald-600 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
              />

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-[#143D2B] py-2.5 text-xs font-bold text-white hover:bg-emerald-900 disabled:opacity-50"
              >
                {loading ? "Verifying..." : "Verify OTP & Open Dashboard"}
              </button>
            </form>

            <div className="mt-4 flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => setStep("register")}
                className="font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400"
              >
                Change email
              </button>
              <button
                type="button"
                disabled={resending}
                onClick={handleResendOtp}
                className="font-bold text-emerald-700 hover:underline disabled:opacity-50 dark:text-emerald-400"
              >
                {resending ? "Resending..." : "Resend OTP"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default RegisterPage;