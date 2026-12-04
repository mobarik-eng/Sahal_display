import React from 'react';
import { Loader2 } from 'lucide-react';

export function LoadingSpinner({ label = 'Fadlan sug, xogta waa la soo rarayaa...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-slate-500">
      <Loader2 className="h-8 w-8 animate-spin text-red-600 mb-3" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}
