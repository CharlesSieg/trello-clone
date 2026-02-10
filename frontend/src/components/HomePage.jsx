import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import * as api from '../api';

const BOARD_COLORS = [
  '#0079bf', '#d29034', '#519839', '#b04632',
  '#89609e', '#cd5a91', '#4bbf6b', '#00aecc', '#838c91'
];

export default function HomePage() {
  const [boards, setBoards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newColor, setNewColor] = useState(BOARD_COLORS[0]);
  const [showArchived, setShowArchived] = useState(false);
  const navigate = useNavigate();

  const loadBoards = useCallback(async () => {
    try {
      const data = await api.getBoards();
      setBoards(data);
    } catch (err) {
      console.error('Failed to load boards:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadBoards(); }, [loadBoards]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    try {
      const board = await api.createBoard({
        title: newTitle.trim(),
        background: newColor
      });
      setBoards(prev => [...prev, board]);
      setNewTitle('');
      setShowCreate(false);
      navigate(`/board/${board.id}`);
    } catch (err) {
      console.error('Failed to create board:', err);
    }
  };

  const handleArchive = async (e, boardId, archived) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await api.archiveBoard(boardId, archived);
      loadBoards();
    } catch (err) {
      console.error('Failed to archive board:', err);
    }
  };

  const handleDelete = async (e, boardId) => {
    e.preventDefault();
    e.stopPropagation();
    if (!confirm('Delete this board and all its contents?')) return;
    try {
      await api.deleteBoard(boardId);
      setBoards(prev => prev.filter(b => b.id !== boardId));
    } catch (err) {
      console.error('Failed to delete board:', err);
    }
  };

  const activeBoards = boards.filter(b => !b.archived);
  const archivedBoards = boards.filter(b => b.archived);

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner" />
        Loading boards...
      </div>
    );
  }

  return (
    <div className="home-page">
      <h2>Your Boards</h2>
      <div className="board-grid">
        {activeBoards.map(board => (
          <Link
            key={board.id}
            to={`/board/${board.id}`}
            className="board-card"
            style={{ background: board.background || '#0079bf' }}
          >
            <span className="board-card-title">{board.title}</span>
          </Link>
        ))}

        {!showCreate ? (
          <div
            className="board-card create-board"
            onClick={() => setShowCreate(true)}
          >
            + Create new board
          </div>
        ) : (
          <div className="create-board-form" onClick={e => e.stopPropagation()}>
            <form onSubmit={handleCreate}>
              <input
                type="text"
                placeholder="Board title"
                value={newTitle}
                onChange={e => setNewTitle(e.target.value)}
                autoFocus
                data-testid="new-board-title"
              />
              <div className="color-picker">
                {BOARD_COLORS.map(color => (
                  <div
                    key={color}
                    className={`color-swatch ${newColor === color ? 'selected' : ''}`}
                    style={{ background: color }}
                    onClick={() => setNewColor(color)}
                  />
                ))}
              </div>
              <div className="form-actions">
                <button type="submit" className="btn btn-primary" data-testid="create-board-submit">
                  Create
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => { setShowCreate(false); setNewTitle(''); }}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      {archivedBoards.length > 0 && (
        <>
          <button
            className="btn btn-secondary"
            onClick={() => setShowArchived(!showArchived)}
            style={{ marginBottom: 16 }}
          >
            {showArchived ? 'Hide' : 'Show'} Archived Boards ({archivedBoards.length})
          </button>

          {showArchived && (
            <div className="board-grid">
              {archivedBoards.map(board => (
                <div
                  key={board.id}
                  className="board-card archived"
                  style={{ background: board.background || '#838c91' }}
                >
                  <span className="board-card-title">{board.title}</span>
                  <div style={{ marginTop: 'auto', display: 'flex', gap: 4, paddingTop: 8 }}>
                    <button
                      className="btn btn-sm"
                      style={{ background: 'rgba(255,255,255,0.3)', color: 'white' }}
                      onClick={(e) => handleArchive(e, board.id, false)}
                    >
                      Restore
                    </button>
                    <button
                      className="btn btn-sm btn-danger"
                      onClick={(e) => handleDelete(e, board.id)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {activeBoards.length === 0 && !showCreate && (
        <div className="empty-state">
          <h3>No boards yet</h3>
          <p>Create your first board to get started</p>
        </div>
      )}
    </div>
  );
}
