import React, { useState } from 'react';
import { Upload, Image as ImageIcon } from 'lucide-react';
import { api } from '../../api/client.js';

export function ImageInput({ value, onChange, label = 'Sawirka / Astaanta' }) {
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState('');

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr('');
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        setUploading(true);
        const res = await api.post('/upload/image', { dataUrl: reader.result });
        onChange(res.url);
      } catch (error) {
        setErr(error.message);
      } finally {
        setUploading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-2">
      <label className="block text-sm font-semibold text-slate-700">{label}</label>
      <div className="flex items-center gap-3">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
          {value ? (
            <img src={value} alt="Sawir" className="h-full w-full object-cover" />
          ) : (
            <ImageIcon className="h-6 w-6 text-slate-400" />
          )}
        </div>
        <div className="flex-1 space-y-1.5">
          <div className="flex gap-2">
            <input
              type="text"
              value={value || ''}
              onChange={(e) => onChange(e.target.value)}
              placeholder="Geli URL sawir ama soo geli fayl..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-red-500 focus:outline-none"
            />
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shrink-0">
              <Upload className="h-4 w-4" />
              <span>{uploading ? 'Sug...' : 'Soo Geli'}</span>
              <input type="file" accept="image/*" onChange={handleFile} className="hidden" />
            </label>
          </div>
          {err && <p className="text-xs text-rose-600">{err}</p>}
        </div>
      </div>
    </div>
  );
}
