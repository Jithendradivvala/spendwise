import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  PiggyBank,
  ShieldCheck,
  Smartphone,
  Wallet,
} from "lucide-react";
import { toast } from "react-toastify";
import { Capacitor } from "@capacitor/core";

const APK_URL = "/downloads/spendwise.apk";
const isNativeOrStandalone =
  Capacitor.isNativePlatform() ||
  (typeof window !== "undefined" &&
    window.matchMedia("(display-mode: standalone)").matches);

const HIGHLIGHTS = [
  {
    icon: Wallet,
    title: "Income & Expense Tracking",
    desc: "Record daily entries across UPI, cards, bank transfers, and cash with clear balances.",
  },
  {
    icon: Smartphone,
    title: "Reviewable Pending Drafts",
    desc: "Inspect payment drafts before posting so you stay in full control of your records.",
  },
  {
    icon: PiggyBank,
    title: "Monthly Category Budgets",
    desc: "Set category limits and monitor progress with Healthy, Near Limit, and Exceeded states.",
  },
  {
    icon: FileSpreadsheet,
    title: "CSV & PDF Exports",
    desc: "Download clean spreadsheets and monthly summary reports whenever you need them.",
  },
];

const HomePage = () => {
  const [installPromptEvent, setInstallPromptEvent] = useState(null);

  useEffect(() => {
    const onBeforeInstallPrompt = (event) => {
      event.preventDefault();
      setInstallPromptEvent(event);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
  }, []);

  const handleInstallApp = async () => {
    if (installPromptEvent) {
      installPromptEvent.prompt();
      const result = await installPromptEvent.userChoice;
      if (result?.outcome === "accepted") {
        toast.success("SpendWise app installed!");
      }
      setInstallPromptEvent(null);
      return;
    }

    const link = document.createElement("a");
    link.href = APK_URL;
    link.setAttribute("download", "SpendWise.apk");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.info("Starting SpendWise Android app download...");
  };

  return (
    <div className="min-h-screen bg-[#F7F7F4] text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Navigation Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/90">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#143D2B] text-white">
              <Wallet className="h-5 w-5" />
            </div>
            <span className="text-lg font-extrabold tracking-tight">
              Spend<span className="text-emerald-600">Wise</span>
            </span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={handleInstallApp}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-600/30 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-950"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Install App</span>
            </button>

            <Link
              to="/login"
              className="rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Log in
            </Link>

            <Link
              to="/register"
              className="rounded-xl bg-[#143D2B] px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-900"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 sm:pt-20">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-600/20 bg-emerald-50 px-3.5 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>Personal Finance Tracker • Web &amp; Android</span>
            </div>

            <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-slate-900 dark:text-white sm:text-5xl">
              Take control of your daily spending, budgets, and savings.
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-slate-600 dark:text-slate-400 sm:text-base">
              Track income and expenses, set monthly category budgets, review payment drafts, and
              export CSV or PDF reports from one clean workspace.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-[#143D2B] px-6 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-emerald-900"
              >
                <span>Create Free Account</span>
                <ArrowRight className="h-4 w-4" />
              </Link>

              <button
                type="button"
                onClick={handleInstallApp}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-800 shadow-2xs transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800"
              >
                <Download className="h-4 w-4 text-emerald-600" />
                <span>Install App</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-5 pt-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Email OTP verification
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Currency switching
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                CSV &amp; PDF exports
              </span>
            </div>
          </div>

          {/* Snapshot & App Card */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
                <div>
                  <p className="text-xs font-medium text-slate-400">Monthly Net Flow</p>
                  <p className="text-2xl font-extrabold text-slate-900 dark:text-white">
                    ₹18,257.00
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <BarChart3 className="h-3.5 w-3.5" />
                  41% Saved
                </span>
              </div>

              <div className="mt-4 space-y-3 text-xs">
                <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Monthly Income
                  </span>
                  <span className="font-bold text-emerald-600">+₹45,000.00</span>
                </div>

                <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Monthly Expenses
                  </span>
                  <span className="font-bold text-rose-600">-₹26,743.00</span>
                </div>

                <div className="rounded-xl border border-emerald-500/20 bg-emerald-50/60 p-3.5 dark:bg-emerald-950/20">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">
                      SpendWise Android App
                    </span>
                    <button
                      type="button"
                      onClick={handleInstallApp}
                      className="text-xs font-bold text-emerald-700 underline hover:text-emerald-600 dark:text-emerald-400"
                    >
                      Install App
                    </button>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
                    Download the app package or install directly for quick mobile access.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Highlights */}
      <section className="border-t border-slate-200/80 bg-white py-14 dark:border-slate-800 dark:bg-slate-900/50">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-xl">
            <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              Everything you need to stay on budget
            </h2>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
              Clear budgeting, real-time updates, and exportable reports across web and Android.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {HIGHLIGHTS.map(({ icon: Icon, title, desc }) => (
              <div
                key={title}
                className="rounded-2xl border border-slate-200 bg-[#F7F7F4]/70 p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-[#143D2B] dark:bg-emerald-950 dark:text-emerald-400">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-sm font-bold text-slate-900 dark:text-white">{title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* New User Download Callout */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-[#143D2B] p-8 text-white sm:flex-row sm:items-center">
          <div className="space-y-2">
            <span className="inline-block rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-emerald-200">
              For New Users
            </span>
            <h2 className="text-2xl font-extrabold">Install SpendWise on Your Device</h2>
            <p className="max-w-xl text-xs leading-relaxed text-emerald-100/90 sm:text-sm">
              New to SpendWise? Install the app or download the Android package, verify your email
              with a 6-digit OTP, and start tracking right away.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleInstallApp}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-xs font-extrabold text-[#143D2B] transition hover:bg-emerald-50 sm:text-sm"
            >
              <Download className="h-4 w-4" />
              <span>Install App</span>
            </button>
            <Link
              to="/register"
              className="rounded-xl border border-white/25 px-5 py-3 text-xs font-bold text-white transition hover:bg-white/10 sm:text-sm"
            >
              Create Account
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};

export default HomePage;