import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import * as api from '../api';

export default function SearchModal({ onClose }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState({ boards: [], cards: [] });
  const [loading, setLoading] = useState(false);
  const inputRef = useRef(null);
  const navigate = useNavigate();
  const debounceRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const performSearch = useCallback(async (q) => {
    if (!q.trim()) {
      setResults({ boards: [], cards: [] });
      return;
    }
    setLoading(true);
    try {
      const data = await api.search(q);
      setResults(data);
    } catch (err) {
      console.error('Search failed:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleChange = (e) => {
    const val = e.target.value;
    setQuery(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => performSearch(val), 300);
  };

  const handleBoardClick = (boardId) => {
    onClose();
    navigate(`/board/${boardId}`);
  };

  const handleCardClick = (card) => {
    onClose();
    navigate(`/board/${card.board_id}`);
  };

  const hasResults = results.boards.length > 0 || results.cards.length > 0;

  return (
    <div className="search-modal" onClick={onClose}>
      <div className="search-container" onClick={e => e.stopPropagation()}>
        <div className="search-input-wrapper">
          <input
            ref={inputRef}
            className="search-input"
            type="text"
            placeholder="Search boards and cards..."
            value={query}
            onChange={handleChange}
            data-testid="search-input"
          />
        </div>

        <div className="search-results">
          {loading && (
            <div className="loading" style={{ padding: 24 }}>
              <div className="spinner" /> Searching...
            </div>
          )}

          {!loading && query && !hasResults && (
            <div className="search-empty">No results found</div>
          )}

          {!loading && results.boards.length > 0 && (
            <div className="search-section">
              <h3>Boards</h3>
              {results.boards.map(board => (
                <div
                  key={board.id}
                  className="search-result-item"
                  onClick={() => handleBoardClick(board.id)}
                >
                  <div
                    className="search-result-icon"
                    style={{ background: board.background || '#0079bf' }}
                  />
                  <div className="search-result-info">
                    <h4>{board.title}</h4>
                    {board.description && <p>{board.description.slice(0, 80)}</p>}
                    {board.archived && <p style={{ color: 'var(--warning)' }}>Archived</p>}
                  </div>
                </div>
              ))}
            </div>
          )}

          {!loading && results.cards.length > 0 && (
            <div className="search-section">
              <h3>Cards</h3>
              {results.cards.map(card => (
                <div
                  key={card.id}
                  className="search-result-item"
                  onClick={() => handleCardClick(card)}
                >
                  <div
                    className="search-result-icon"
                    style={{ background: 'var(--bg-tertiary)', fontSize: 16 }}
                  >
                    &#9634;
                  </div>
                  <div className="search-result-info">
                    <h4>
                      {card.title}
                      {card.completed && ' ✓'}
                    </h4>
                    <p>{card.board_title} &rarr; {card.list_title}</p>
                    {card.archived && <p style={{ color: 'var(--warning)' }}>Archived</p>}
                  </div>
                </div>
              ))}
            </div>
          )}

          {!query && (
            <div className="search-empty">
              Type to search across boards and cards
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
