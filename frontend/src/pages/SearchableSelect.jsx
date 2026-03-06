import React, { useState, useRef, useEffect, useMemo } from 'react';

const SearchableSelect = React.memo(({

  value,
  onChange,
  options = [],
  placeholder = '-- Select --',
  searchPlaceholder = 'Search',
  className = '',
  disabled = false,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [hovered, setHovered] = useState(null);
  const [isDark, setIsDark] = useState(false);
  const containerRef = useRef(null);
  const searchRef = useRef(null);

  const selected = options.find(o => String(o.value) === String(value));

  useEffect(() => {
    const handler = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
        setQuery('');
        setHovered(null);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const sync = () => setIsDark(root.classList.contains('dark'));
    sync();

    const obs = new MutationObserver(sync);
    obs.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (open && searchRef.current) searchRef.current.focus();
    if (!open) setHovered(null);
  }, [open]);

  const filtered = useMemo(() => {
    if (!query) return options;
    const lowerQuery = query.toLowerCase();
    return options.filter(o =>
      o.label.toLowerCase().includes(lowerQuery)
    );
  }, [options, query]);

  const handleSelect = (val) => {
    onChange(val);
    setOpen(false);
    setQuery('');
    setHovered(null);
  };

  return (
    <div
      ref={containerRef}
      data-ss-root
      className={className}
      style={{ position: 'relative', fontFamily: 'inherit' }}
    >
      {/* ── Trigger button ── */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen(prev => !prev)}
        style={{
          width: '100%',
          minHeight: '48px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          padding: '10px 14px',
          border: open ? '2px solid #556B2F' : (isDark ? '2px solid rgba(255,255,255,0.10)' : '2px solid #e5e7eb'),
          borderRadius: '12px',
          background: isDark ? '#0A0B0D' : '#fff',
          cursor: disabled ? 'not-allowed' : 'pointer',
          opacity: disabled ? 0.5 : 1,
          boxShadow: open ? '0 0 0 4px rgba(85,107,47,0.10), 0 4px 12px rgba(0,0,0,0.08)' : (isDark ? '0 1px 3px rgba(0,0,0,0.35)' : '0 1px 3px rgba(0,0,0,0.05)'),
          transition: 'border-color 0.2s, box-shadow 0.2s',
          outline: 'none',         /* defeat focus-visible from Blends.css */
        }}
        onFocus={e => e.target.style.outline = 'none'}
      >
        <span style={{
          flex: 1,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          fontSize: '14px',
          fontWeight: selected ? 700 : 500,
          color: selected ? (isDark ? 'rgba(255,255,255,0.92)' : '#3E2723') : (isDark ? 'rgba(255,255,255,0.55)' : '#9ca3af'),
          textAlign: 'left',
        }}>
          {selected ? selected.label : placeholder}
        </span>
        <svg
          width="14" height="14" viewBox="0 0 24 24"
          fill="none" stroke="#9ca3af" strokeWidth="2.5"
          strokeLinecap="round" strokeLinejoin="round"
          style={{
            flexShrink: 0,
            transition: 'transform 0.2s',
            transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
          }}
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {/* ── Dropdown ── */}
      {open && (
        <div
          style={{
            position: 'absolute',
            zIndex: 9999,
            top: 'calc(100% + 6px)',
            left: 0,
            minWidth: 'max(100%, 180px)',
            background: isDark ? '#0A0B0D' : '#fff',
            border: isDark ? '2px solid rgba(255,255,255,0.10)' : '2px solid rgba(85,107,47,0.22)',
            borderRadius: '16px',
            boxShadow: '0 8px 32px rgba(0,0,0,0.13)',
            overflow: 'hidden',
            animation: 'ssDropIn 0.15s cubic-bezier(0.4,0,0.2,1)',
          }}
        >
          {/* Search input */}
          <div style={{ padding: '10px 10px 8px' }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '8px 12px',
              background: isDark ? 'rgba(255,255,255,0.06)' : '#f5f5f3',
              border: isDark ? '1.5px solid rgba(255,255,255,0.10)' : '1.5px solid #e5e7eb',
              borderRadius: '10px',
            }}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none"
                stroke="#9ca3af" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
                style={{ flexShrink: 0 }}
              >
                <circle cx="11" cy="11" r="8"/>
                <line x1="21" y1="21" x2="16.65" y2="16.65"/>
              </svg>
              <input
                ref={searchRef}
                type="text"
                value={query}
                onChange={e => { setQuery(e.target.value); setHovered(null); }}
                placeholder={searchPlaceholder}
                style={{
                  flex: 1,
                  border: 'none',
                  outline: 'none',           /* defeat focus-visible */
                  background: 'transparent',
                  fontSize: '13px',
                  fontWeight: 500,
                  color: isDark ? 'rgba(255,255,255,0.85)' : '#374151',
                  fontFamily: 'inherit',
                }}
              />
              {query && (
                <button
                  type="button"
                  onMouseDown={e => { e.preventDefault(); setQuery(''); }}
                  style={{
                    flexShrink: 0,
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    padding: 0,
                    color: isDark ? 'rgba(255,255,255,0.55)' : '#9ca3af',
                    outline: 'none',
                    display: 'flex',
                    alignItems: 'center',
                  }}
                >
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="3" strokeLinecap="round">
                    <line x1="18" y1="6" x2="6" y2="18"/>
                    <line x1="6" y1="6" x2="18" y2="18"/>
                  </svg>
                </button>
              )}
            </div>
          </div>

          {/* Thin divider */}
          <div style={{ height: '1px', background: isDark ? 'rgba(255,255,255,0.08)' : '#f0efed', margin: '0 10px' }} />

          {/* Options list */}
          <ul style={{
            maxHeight: '210px',
            overflowY: 'auto',
            padding: '6px 0',
            margin: 0,
            listStyle: 'none',
          }}>
            {filtered.length === 0 ? (
              <li style={{
                padding: '18px',
                textAlign: 'center',
                color: isDark ? 'rgba(255,255,255,0.55)' : '#9ca3af',
                fontSize: '13px',
                fontWeight: 500,
              }}>
                <svg style={{ margin: '0 auto 6px', display: 'block' }}
                  width="18" height="18" viewBox="0 0 24 24"
                  fill="none" stroke="#d1d5db" strokeWidth="1.5">
                  <circle cx="11" cy="11" r="8"/>
                  <line x1="21" y1="21" x2="16.65" y2="16.65"/>
                </svg>
                No results
              </li>
            ) : filtered.map(opt => {
              const isSelected = String(opt.value) === String(value);
              const isHov = hovered === opt.value;

              return (
                <li
                  key={opt.value}
                  onMouseEnter={() => setHovered(opt.value)}
                  onMouseLeave={() => setHovered(null)}
                  onMouseDown={e => { e.preventDefault(); handleSelect(String(opt.value)); }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '9px 12px',
                    cursor: 'pointer',
                    fontSize: '13.5px',
                    fontWeight: isSelected ? 700 : 500,
                    color: isSelected ? (isDark ? 'rgba(255,255,255,0.92)' : '#3E2723') : (isDark ? 'rgba(255,255,255,0.85)' : '#374151'),
                    background: isSelected
                      ? 'rgba(85,107,47,0.09)'
                      : isHov
                        ? 'rgba(85,107,47,0.05)'
                        : 'transparent',
                    transition: 'background 0.1s',
                    userSelect: 'none',
                  }}
                >
                  {/* fixed-width checkmark slot */}
                  <span style={{ width: '16px', flexShrink: 0, display: 'flex', alignItems: 'center' }}>
                    {isSelected && (
                      <svg width="12" height="12" viewBox="0 0 24 24"
                        fill="none" stroke="#556B2F" strokeWidth="3"
                        strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12"/>
                      </svg>
                    )}
                  </span>
                  <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {opt.label}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <style>{`
        @keyframes ssDropIn {
          from { opacity: 0; transform: translateY(-6px) scale(0.98); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
        /* neutralise Blends.css focus-visible ring inside this component */
        [data-ss-root] *:focus-visible {
          outline: none !important;
        }
      `}</style>
    </div>
  );
});

export default SearchableSelect;