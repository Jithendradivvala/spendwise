import { Loader2 } from "lucide-react";

const Spinner = ({ label = "Loading..." }) => {
  return (
    <div className="flex min-h-[160px] flex-col items-center justify-center gap-2 text-slate-600 dark:text-slate-300">
      <Loader2 className="h-6 w-6 animate-spin text-emerald-600 dark:text-emerald-400" />
      <span className="text-sm font-medium">{label}</span>
    </div>
  );
};

export default Spinner;