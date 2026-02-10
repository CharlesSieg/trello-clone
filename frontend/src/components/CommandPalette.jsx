import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import * as api from '../api';

export default function CommandPalette({ onClose, darkMode, setDarkMode }) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [boards, setBoards] = useState([]);
  const inputRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    inputRef.current?.focus();
    api.getBoards().then(setBoards).catch(console.error);
  }, []);

  const commands = [
    {
      id: 'home',
      label: 'Go to Home',
      icon: '&#8962;',
      action: () => { navigate('/'); onClose(); }
    },
    {
      id: 'dark-mode',
      label: darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode',
      icon: darkMode ? '\u2600' : '\u263E',
      shortcut: '',
      action: () => { setDarkMode(!darkMode); onClose(); }
    },
    {
      id: 'new-board',
      label: 'Create New Board',
      icon: '+',
      action: () => { navigate('/'); onClose(); }
    },
    {
      id: 'export',
      label: 'Export All Data',
      icon: '&#8681;',
      action: async () => {
        try {
          const data = await api.exportData();
          const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `kanban-export-${new Date().toISOString().slice(0, 10)}.json`;
          a.click();
          URL.revokeObjectURL(url);
        } catch (err) {
          console.error('Export failed:', err);
        }
        onClose();
      }
    },
    {
      id: 'import',
      label: 'Import Data',
      icon: '&#8679;',
      action: () => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json';
        input.onchange = async (e) => {
          const file = e.target.files[0];
          if (!file) return;
          try {
            const text = await file.text();
            const json = JSON.parse(text);
            await api.importData(json.data || json);
            window.location.reload();
          } catch (err) {
            console.error('Import failed:', err);
            alert('Import failed: ' + err.message);
          }
        };
        input.click();
        onClose();
      }
    },
    ...boards.filter(b => !b.archived).map(b => ({
      id: `board-${b.id}`,
      label: `Go to ${b.title}`,
      icon: '&#9635;',
      color: b.background,
      action: () => { navigate(`/board/${b.id}`); onClose(); }
    }))
  ];

  const filtered = commands.filter(cmd =>
    cmd.label.toLowerCase().includes(query.toLowerCase())
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex(prev => Math.min(prev + 1, filtered.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex(prev => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filtered[activeIndex]) {
        filtered[activeIndex].action();
      }
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  return (
    <div className="command-palette" onClick={onClose}>
      <div className="command-palette-container" onClick={e => e.stopPropagation()}>
        <input
          ref={inputRef}
          className="command-palette-input"
          placeholder="Type a command..."
          value={query}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          data-testid="command-palette-input"
        />
        <div className="command-list">
          {filtered.map((cmd, i) => (
            <div
              key={cmd.id}
              className={`command-item ${i === activeIndex ? 'active' : ''}`}
              onClick={cmd.action}
              onMouseEnter={() => setActiveIndex(i)}
            >
              <span
                style={cmd.color ? {
                  width: 20, height: 20, borderRadius: 4,
                  background: cmd.color, display: 'inline-block'
                } : {}}
                dangerouslySetInnerHTML={!cmd.color ? { __html: cmd.icon } : undefined}
              />
              {cmd.label}
              {cmd.shortcut && <span className="shortcut">{cmd.shortcut}</span>}
            </div>
          ))}
          {filtered.length === 0 && (
            <div style={{ padding: 16, textAlign: 'center', color: 'var(--text-tertiary)' }}>
              No commands found
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
