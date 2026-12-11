import { useMemo, useState } from "react";
import { ChevronDown, HelpCircle, Search, ShieldCheck, Sparkles } from "lucide-react";

const FAQ_SECTIONS = [
  {
    category: "Transactions",
    items: [
      {
        id: "tx-add",
        question: "How do I add a new income or expense?",
        answer:
          "Click New Transaction on the Dashboard or Transactions page, choose Income or Expense, enter the amount, title, category, and payment method (such as UPI, Card, or Cash), and save.",
      },
      {
        id: "tx-drafts",
        question: "How do Pending Drafts work before a transaction is saved?",
        answer:
          "Parsed payment alerts appear in Pending Drafts first so you can review the merchant name, amount, and category before they affect your totals. Tap Confirm to post them or Dismiss to ignore.",
      },
      {
        id: "tx-edit-delete",
        question: "Can I edit or delete a transaction after saving it?",
        answer:
          "Yes. Go to the Transactions page and use the Edit or Delete action on any transaction row. Your dashboard totals, charts, and budgets refresh right away.",
      },
      {
        id: "tx-filter-search",
        question: "How can I search, filter, or sort my past transactions?",
        answer:
          "On the Transactions page, use the search bar, type filter (Income or Expense), category filter, date range, or sort dropdown to quickly locate specific entries.",
      },
      {
        id: "tx-duplicates",
        question: "Why didn't the same payment alert get added twice?",
        answer:
          "SpendWise checks for duplicate payment entries so the exact same transaction alert is not accidentally recorded multiple times.",
      },
    ],
  },
  {
    category: "Budgets",
    items: [
      {
        id: "bud-set-limit",
        question: "How do I set a monthly budget limit for a category?",
        answer:
          "Open the Budgets page, pick the month you want to plan for, and click Edit Monthly Budget on any category card to enter your target limit.",
      },
      {
        id: "bud-badges",
        question: "What do Healthy, Near Limit, and Exceeded mean?",
        answer:
          "Healthy means spending is under 80% of your monthly budget, Near Limit means you have reached 80% or more, and Exceeded means spending has passed your monthly limit.",
      },
      {
        id: "bud-savings-rate",
        question: "Why does my Monthly Savings Rate show 0%?",
        answer:
          "Savings rate is based on monthly income minus monthly expenses. If no income is recorded for that month—or expenses equal or exceed income—it displays 0%.",
      },
      {
        id: "bud-month-switch",
        question: "How do I check budgets for a previous or next month?",
        answer:
          "Use the month picker at the top of the Budgets page to switch months, or click This Month to jump back to the current month.",
      },
      {
        id: "bud-no-categories",
        question: "Why do I see no budget cards yet?",
        answer:
          "Budget cards are built from your categories. Create categories first so you can assign monthly spending limits to each one.",
      },
    ],
  },
  {
    category: "Currency & Reports",
    items: [
      {
        id: "rep-change-currency",
        question: "How do I switch my display currency (such as INR or USD)?",
        answer:
          "Open Settings and choose your preferred display currency. Your cards, charts, and reports will format amounts in that selected currency.",
      },
      {
        id: "rep-export-csv",
        question: "How do I export my analytics or transaction data to CSV?",
        answer:
          "Click Export CSV on the Analytics or Transactions page to download a spreadsheet-friendly CSV file for your chosen view.",
      },
      {
        id: "rep-download-pdf",
        question: "How do I download a PDF summary report?",
        answer:
          "Click Download PDF on the Analytics page to generate a summary report with your selected month's income, expenses, net savings, and category breakdown.",
      },
      {
        id: "rep-window-change",
        question: "How do I view 3, 6, or 12 months of income vs. expenses?",
        answer:
          "On the Analytics page, use the month window dropdown to switch between Last 3 Months, Last 6 Months, or Last 12 Months.",
      },
      {
        id: "rep-payment-method",
        question: "Where can I see how much I spent by UPI, Card, or Cash?",
        answer:
          "Scroll down on the Analytics page to the Payment Method Activity section to view transaction counts and totals per payment method for the selected month.",
      },
    ],
  },
  {
    category: "Account & Settings",
    items: [
      {
        id: "acc-login-logout",
        question: "How do I sign out or switch accounts?",
        answer:
          "Click Logout at the bottom of the left sidebar (or inside the mobile navigation menu) to sign out safely and return to the Login screen.",
      },
      {
        id: "acc-theme-toggle",
        question: "How do I switch between Light mode and Dark mode?",
        answer:
          "Click the Sun/Moon theme button in the top-right header bar anytime to toggle between light and dark appearance.",
      },
      {
        id: "acc-profile-info",
        question: "Where can I view my account name and email?",
        answer:
          "Your account initial badge, name, and email are shown at the bottom of the sidebar and in the top-right header.",
      },
      {
        id: "set-notifications",
        question: "How do notification permissions and alerts work on my device?",
        answer:
          "When prompted on supported devices or browsers, you can allow or manage notifications so alerts and draft updates remain easy to spot.",
      },
      {
        id: "set-preferences",
        question: "Are my Settings saved across sessions?",
        answer:
          "Yes, display preferences like your selected currency and theme are saved so your workspace looks the way you expect when you return.",
      },
    ],
  },
  {
    category: "AI & Privacy",
    items: [
      {
        id: "ai-approval",
        question: "Will AI add transactions automatically without my approval?",
        answer:
          "No. AI helps extract draft fields, suggest categories, and answer spending questions, while you stay in charge of confirming entries before they are recorded.",
      },
      {
        id: "ai-otp-redaction",
        question: "Does SpendWise use or store my OTPs, PINs, or card numbers?",
        answer:
          "No. Sensitive patterns like OTPs, PINs/CVVs, and card numbers are redacted before parsing so only relevant transaction details are used.",
      },
      {
        id: "ai-category-suggest",
        question: "How does AI suggest a category for a transaction?",
        answer:
          "It matches merchant names, payment text, and spending keywords against your existing categories so you can accept or change it with one tap.",
      },
      {
        id: "ai-spending-qa",
        question: "What kind of questions can I ask in Spending Q&A?",
        answer:
          "You can ask about your monthly income, total expenses, net savings, top spending categories, or whether any category budget is near or over its limit.",
      },
      {
        id: "ai-fallback",
        question: "What if AI suggestions are unavailable or I prefer manual entry?",
        answer:
          "You can always enter transactions manually, edit any AI-extracted field before saving, and use all core tracking, budgeting, and report features normally.",
      },
    ],
  },
];

const CATEGORY_TABS = ["All", ...FAQ_SECTIONS.map((sec) => sec.category)];

const HelpPage = () => {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [openFaqId, setOpenFaqId] = useState("tx-add");

  const filteredSections = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return FAQ_SECTIONS.filter(
      (sec) => activeCategory === "All" || sec.category === activeCategory
    )
      .map((sec) => {
        const items = sec.items.filter(
          (item) =>
            !query ||
            item.question.toLowerCase().includes(query) ||
            item.answer.toLowerCase().includes(query) ||
            sec.category.toLowerCase().includes(query)
        );
        return { category: sec.category, items };
      })
      .filter((sec) => sec.items.length > 0);
  }, [searchQuery, activeCategory]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
              <HelpCircle className="h-3.5 w-3.5" />
              <span>Help &amp; FAQ</span>
            </div>
            <h1 className="mt-2 text-xl font-extrabold text-slate-900 dark:text-white">
              Frequently Asked Questions
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Answers covering Transactions, Budgets, Currency &amp; Reports, Account &amp; Settings, and AI &amp; Privacy.
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>Drafts stay reviewable before saving</span>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search FAQ questions..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2 pl-10 pr-3.5 text-xs text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {CATEGORY_TABS.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveCategory(tab)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  activeCategory === tab
                    ? "bg-emerald-600 text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>
      </div>

      {filteredSections.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          No FAQ questions match your search. Try another keyword or select All.
        </div>
      ) : (
        <div className="space-y-6">
          {filteredSections.map((section) => (
            <section key={section.category} className="space-y-2.5">
              <div className="px-1">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  {section.category}
                </h2>
              </div>

              <div className="space-y-2.5">
                {section.items.map((faq) => {
                  const expanded = openFaqId === faq.id;
                  return (
                    <div
                      key={faq.id}
                      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
                    >
                      <button
                        type="button"
                        onClick={() => setOpenFaqId(expanded ? null : faq.id)}
                        className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                      >
                        <span className="text-sm font-semibold text-slate-900 dark:text-white">
                          {faq.question}
                        </span>
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                            expanded ? "rotate-180" : ""
                          }`}
                        />
                      </button>

                      {expanded && (
                        <div className="border-t border-slate-100 px-5 py-4 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-300">
                          {faq.answer}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300">
        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
        <p>
          <strong>Tip:</strong> Want to test a payment alert or ask about this month&apos;s
          spending? Use <strong>SpendWise AI Helper</strong> on your Dashboard.
        </p>
      </div>
    </div>
  );
};

export default HelpPage;