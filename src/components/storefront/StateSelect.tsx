'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';

const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
] as const;

interface StateSelectProps {
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}

export function StateSelect({ value, onChange, required = false }: StateSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return INDIAN_STATES;
    return INDIAN_STATES.filter((st) => st.toLowerCase().includes(q));
  }, [query]);

  return (
    <div className="cc-select-wrap" ref={wrapRef}>
      {/* Hidden input keeps native HTML5 required validation working */}
      <input
        tabIndex={-1}
        aria-hidden="true"
        required={required}
        value={value}
        onChange={() => {}}
        style={{
          position: 'absolute',
          opacity: 0,
          pointerEvents: 'none',
          width: '100%',
          height: '1px',
          bottom: 0,
          left: 0,
        }}
      />

      <button
        type="button"
        className={`cc-select-trigger ${open ? 'open' : ''} ${!value ? 'placeholder' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span>{value || 'Select state'}</span>
        <ChevronDown size={16} className={`cc-select-chev ${open ? 'open' : ''}`} />
      </button>

      {open ? (
        <div className="cc-select-menu" role="listbox" aria-label="Select state">
          <div className="cc-select-search">
            <Search size={14} color="var(--muted)" />
            <input
              type="search"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search state..."
              aria-label="Filter states"
            />
          </div>

          <div className="cc-select-list">
            {filtered.length === 0 ? (
              <div className="cc-select-empty">No matching state</div>
            ) : (
              filtered.map((st) => {
                const selected = st === value;
                return (
                  <button
                    key={st}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    className={`cc-select-option ${selected ? 'selected' : ''}`}
                    onClick={() => {
                      onChange(st);
                      setQuery('');
                      setOpen(false);
                    }}
                  >
                    <span>{st}</span>
                    {selected ? <Check size={15} /> : null}
                  </button>
                );
              })
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
