import React from 'react';
import { Eye, Pencil, Trash2 } from 'lucide-react';

export function CrudActions({ onView, onEdit, onDelete }) {
  return (
    <div className="flex items-center justify-end gap-1.5">
      {onView && (
        <button
          type="button"
          onClick={onView}
          className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-red-600 transition"
          title="Eeg Faahfaahinta"
        >
          <Eye className="h-4 w-4" />
        </button>
      )}
      {onEdit && (
        <button
          type="button"
          onClick={onEdit}
          className="rounded-lg p-1.5 text-slate-600 hover:bg-blue-50 hover:text-blue-600 transition"
          title="Wax Ka Beddel"
        >
          <Pencil className="h-4 w-4" />
        </button>
      )}
      {onDelete && (
        <button
          type="button"
          onClick={onDelete}
          className="rounded-lg p-1.5 text-slate-600 hover:bg-rose-50 hover:text-rose-600 transition"
          title="Tirtir"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
