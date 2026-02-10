import React, { useState, useEffect, useCallback, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import { format } from 'date-fns';
import * as api from '../api';

const LABEL_COLORS = [
  '#61bd4f', '#f2d600', '#ff9f1a', '#eb5a46', '#c377e0',
  '#0079bf', '#00c2e0', '#51e898', '#ff78cb', '#344563'
];

export default function CardDetailModal({
  cardId, listTitle, boardLabels, boardId,
  onClose, onUpdate, onDelete, onArchive, onLabelsChange
}) {
  const [card, setCard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editingDescription, setEditingDescription] = useState(false);
  const [descriptionText, setDescriptionText] = useState('');
  const [showLabelPicker, setShowLabelPicker] = useState(false);
  const [newLabelName, setNewLabelName] = useState('');
  const [newLabelColor, setNewLabelColor] = useState(LABEL_COLORS[0]);
  const [newChecklistTitle, setNewChecklistTitle] = useState('');
  const [showAddChecklist, setShowAddChecklist] = useState(false);
  const descRef = useRef(null);
  const titleRef = useRef(null);
  const saveTimer = useRef(null);

  const loadCard = useCallback(async () => {
    try {
      const data = await api.getCard(cardId);
      setCard(data);
      setDescriptionText(data.description || '');
    } catch (err) {
      console.error('Failed to load card:', err);
    } finally {
      setLoading(false);
    }
  }, [cardId]);

  useEffect(() => { loadCard(); }, [loadCard]);

  useEffect(() => {
    const handler = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  const updateCard = async (updates) => {
    try {
      const updated = await api.updateCard(cardId, updates);
      setCard(prev => ({ ...prev, ...updated }));
      onUpdate(updated);
    } catch (err) {
      console.error('Failed to update card:', err);
    }
  };

  const handleTitleBlur = () => {
    const title = titleRef.current?.value?.trim();
    if (title && title !== card.title) {
      updateCard({ title });
    }
  };

  const handleDescriptionSave = async () => {
    setEditingDescription(false);
    if (descriptionText !== card.description) {
      updateCard({ description: descriptionText });
    }
  };

  // Auto-save description
  const handleDescriptionChange = (val) => {
    setDescriptionText(val);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      api.updateCard(cardId, { description: val }).then(updated => {
        setCard(prev => ({ ...prev, ...updated }));
        onUpdate(updated);
      }).catch(console.error);
    }, 1500);
  };

  const handleToggleComplete = () => {
    updateCard({ completed: !card.completed });
  };

  const handleDueDateChange = (e) => {
    const val = e.target.value;
    updateCard({ due_date: val || null });
  };

  const handleRemoveDueDate = () => {
    updateCard({ due_date: null });
  };

  // Labels
  const handleToggleLabel = async (labelId) => {
    const hasLabel = card.labels?.some(l => l.id === labelId);
    try {
      if (hasLabel) {
        await api.removeCardLabel(cardId, labelId);
        setCard(prev => ({
          ...prev,
          labels: prev.labels.filter(l => l.id !== labelId)
        }));
      } else {
        await api.addCardLabel(cardId, labelId);
        const label = boardLabels.find(l => l.id === labelId);
        setCard(prev => ({
          ...prev,
          labels: [...(prev.labels || []), label]
        }));
      }
      onLabelsChange();
    } catch (err) {
      console.error('Failed to toggle label:', err);
    }
  };

  const handleCreateLabel = async () => {
    try {
      const label = await api.createLabel({
        board_id: boardId,
        name: newLabelName,
        color: newLabelColor
      });
      // Add it to the card
      await api.addCardLabel(cardId, label.id);
      setCard(prev => ({
        ...prev,
        labels: [...(prev.labels || []), label]
      }));
      setNewLabelName('');
      onLabelsChange();
    } catch (err) {
      console.error('Failed to create label:', err);
    }
  };

  // Checklists
  const handleAddChecklist = async () => {
    try {
      const cl = await api.createChecklist(cardId, { title: newChecklistTitle || 'Checklist' });
      setCard(prev => ({
        ...prev,
        checklists: [...(prev.checklists || []), cl]
      }));
      setNewChecklistTitle('');
      setShowAddChecklist(false);
    } catch (err) {
      console.error('Failed to create checklist:', err);
    }
  };

  const handleDeleteChecklist = async (checklistId) => {
    try {
      await api.deleteChecklist(checklistId);
      setCard(prev => ({
        ...prev,
        checklists: prev.checklists.filter(cl => cl.id !== checklistId)
      }));
    } catch (err) {
      console.error('Failed to delete checklist:', err);
    }
  };

  const handleAddChecklistItem = async (checklistId, title) => {
    if (!title.trim()) return;
    try {
      const item = await api.createChecklistItem(checklistId, { title: title.trim() });
      setCard(prev => ({
        ...prev,
        checklists: prev.checklists.map(cl =>
          cl.id === checklistId
            ? { ...cl, items: [...cl.items, item] }
            : cl
        )
      }));
    } catch (err) {
      console.error('Failed to create item:', err);
    }
  };

  const handleToggleChecklistItem = async (itemId, completed) => {
    try {
      await api.updateChecklistItem(itemId, { completed });
      setCard(prev => ({
        ...prev,
        checklists: prev.checklists.map(cl => ({
          ...cl,
          items: cl.items.map(i =>
            i.id === itemId ? { ...i, completed } : i
          )
        }))
      }));
      // Update parent card badges
      const totalItems = card.checklists.reduce((sum, cl) => sum + cl.items.length, 0);
      const completedItems = card.checklists.reduce((sum, cl) =>
        sum + cl.items.filter(i => i.id === itemId ? completed : i.completed).length, 0);
      onUpdate({
        ...card,
        total_checklist_items: totalItems,
        completed_checklist_items: completedItems
      });
    } catch (err) {
      console.error('Failed to toggle item:', err);
    }
  };

  const handleDeleteChecklistItem = async (checklistId, itemId) => {
    try {
      await api.deleteChecklistItem(itemId);
      setCard(prev => ({
        ...prev,
        checklists: prev.checklists.map(cl =>
          cl.id === checklistId
            ? { ...cl, items: cl.items.filter(i => i.id !== itemId) }
            : cl
        )
      }));
    } catch (err) {
      console.error('Failed to delete item:', err);
    }
  };

  const handleDeleteCard = async () => {
    if (!confirm('Delete this card permanently?')) return;
    try {
      await api.deleteCard(cardId);
      onDelete(cardId);
    } catch (err) {
      console.error('Failed to delete card:', err);
    }
  };

  const handleArchiveCard = async () => {
    try {
      await api.archiveCard(cardId, true);
      onArchive(cardId);
    } catch (err) {
      console.error('Failed to archive card:', err);
    }
  };

  if (loading) {
    return (
      <div className="modal-overlay" onClick={onClose}>
        <div className="modal-content" onClick={e => e.stopPropagation()}>
          <div className="loading"><div className="spinner" />Loading card...</div>
        </div>
      </div>
    );
  }

  if (!card) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={e => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>&#10005;</button>

        <input
          ref={titleRef}
          className="card-detail-title"
          defaultValue={card.title}
          onBlur={handleTitleBlur}
          onKeyDown={e => e.key === 'Enter' && e.target.blur()}
          data-testid="card-detail-title"
        />

        <div className="card-detail-list-name">
          in list <strong>{listTitle}</strong>
          {card.completed && <span style={{ marginLeft: 8, color: 'var(--success)' }}>&#10003; Completed</span>}
        </div>

        {/* Labels */}
        {card.labels && card.labels.length > 0 && (
          <div className="card-detail-labels">
            {card.labels.map(label => (
              <span
                key={label.id}
                className="detail-label"
                style={{ background: label.color }}
                onClick={() => setShowLabelPicker(!showLabelPicker)}
              >
                {label.name || '\u00A0\u00A0\u00A0'}
              </span>
            ))}
          </div>
        )}

        <div className="card-detail-body">
          <div className="card-detail-main">
            {/* Description */}
            <div className="card-detail-section">
              <h3>&#9998; Description</h3>
              {editingDescription ? (
                <div className="description-editor">
                  <textarea
                    ref={descRef}
                    value={descriptionText}
                    onChange={e => handleDescriptionChange(e.target.value)}
                    placeholder="Add a more detailed description... (Markdown supported)"
                    autoFocus
                    data-testid="card-description-input"
                  />
                  <div className="form-actions" style={{ marginTop: 8 }}>
                    <button className="btn btn-primary btn-sm" onClick={handleDescriptionSave}>
                      Save
                    </button>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        setEditingDescription(false);
                        setDescriptionText(card.description || '');
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  className="description-preview"
                  onClick={() => setEditingDescription(true)}
                  data-testid="card-description-preview"
                >
                  {card.description ? (
                    <ReactMarkdown>{card.description}</ReactMarkdown>
                  ) : (
                    <span className="description-empty">
                      Add a more detailed description...
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Checklists */}
            {card.checklists?.map(checklist => {
              const total = checklist.items.length;
              const completed = checklist.items.filter(i => i.completed).length;
              const percent = total === 0 ? 0 : Math.round((completed / total) * 100);

              return (
                <div key={checklist.id} className="card-detail-section checklist">
                  <div className="checklist-header">
                    <span>&#9745;</span>
                    <input
                      className="checklist-title-input"
                      defaultValue={checklist.title}
                      onBlur={async (e) => {
                        if (e.target.value.trim() && e.target.value !== checklist.title) {
                          await api.updateChecklist(checklist.id, { title: e.target.value.trim() });
                        }
                      }}
                      onKeyDown={e => e.key === 'Enter' && e.target.blur()}
                    />
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleDeleteChecklist(checklist.id)}
                    >
                      Delete
                    </button>
                  </div>

                  <div className="checklist-progress">
                    <div className="checklist-progress-text">{percent}%</div>
                    <div className="checklist-progress-bar">
                      <div
                        className={`checklist-progress-fill ${percent === 100 ? 'complete' : ''}`}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>

                  {checklist.items.map(item => (
                    <div key={item.id} className="checklist-item">
                      <input
                        type="checkbox"
                        checked={item.completed}
                        onChange={() => handleToggleChecklistItem(item.id, !item.completed)}
                      />
                      <span className={`checklist-item-title ${item.completed ? 'completed' : ''}`}>
                        {item.title}
                      </span>
                      <button
                        className="checklist-item-delete"
                        onClick={() => handleDeleteChecklistItem(checklist.id, item.id)}
                      >
                        &#10005;
                      </button>
                    </div>
                  ))}

                  <ChecklistAddItem
                    onAdd={(title) => handleAddChecklistItem(checklist.id, title)}
                  />
                </div>
              );
            })}

            {/* Activity Log */}
            {card.activities && card.activities.length > 0 && (
              <div className="card-detail-section">
                <h3>&#9201; Activity</h3>
                {card.activities.map(activity => (
                  <div key={activity.id} className="activity-item">
                    <div className="activity-icon">&#9679;</div>
                    <div className="activity-text">
                      <span>{activity.action.replace(/_/g, ' ')}</span>
                      {activity.details && typeof activity.details === 'object' && (
                        <span> - {activity.details.title || ''}</span>
                      )}
                      <div className="activity-time">
                        {format(new Date(activity.created_at), 'MMM d, yyyy h:mm a')}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="card-detail-sidebar">
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>
              Add to card
            </div>

            <div style={{ position: 'relative' }}>
              <button
                className="sidebar-btn"
                onClick={() => setShowLabelPicker(!showLabelPicker)}
              >
                &#9679; Labels
              </button>

              {showLabelPicker && (
                <>
                  <div className="backdrop" onClick={() => setShowLabelPicker(false)} />
                  <div className="label-picker" style={{ right: 0, top: '100%' }}>
                    <h4>Labels</h4>
                    {boardLabels.map(label => (
                      <div
                        key={label.id}
                        className="label-picker-item"
                        onClick={() => handleToggleLabel(label.id)}
                      >
                        <div className="label-picker-check">
                          {card.labels?.some(l => l.id === label.id) ? '✓' : ''}
                        </div>
                        <div
                          className="label-picker-swatch"
                          style={{ background: label.color }}
                        >
                          {label.name}
                        </div>
                      </div>
                    ))}
                    <div className="label-picker-create">
                      <input
                        placeholder="Label name"
                        value={newLabelName}
                        onChange={e => setNewLabelName(e.target.value)}
                      />
                      <div className="label-color-options">
                        {LABEL_COLORS.map(color => (
                          <div
                            key={color}
                            className={`label-color-option ${newLabelColor === color ? 'selected' : ''}`}
                            style={{ background: color }}
                            onClick={() => setNewLabelColor(color)}
                          />
                        ))}
                      </div>
                      <button className="btn btn-primary btn-sm" onClick={handleCreateLabel}>
                        Create Label
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>

            <button
              className="sidebar-btn"
              onClick={() => setShowAddChecklist(!showAddChecklist)}
            >
              &#9745; Checklist
            </button>

            {showAddChecklist && (
              <div style={{ marginBottom: 8 }}>
                <input
                  style={{
                    width: '100%', padding: '6px 8px', borderRadius: 4,
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-input)', color: 'var(--text-primary)',
                    fontSize: 13, marginBottom: 4, outline: 'none'
                  }}
                  placeholder="Checklist title"
                  value={newChecklistTitle}
                  onChange={e => setNewChecklistTitle(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleAddChecklist()}
                  autoFocus
                />
                <button className="btn btn-primary btn-sm" onClick={handleAddChecklist}>
                  Add
                </button>
              </div>
            )}

            <div style={{ position: 'relative' }}>
              <button className="sidebar-btn">
                &#128197; Due Date
              </button>
              <div style={{ padding: '4px 0' }}>
                <input
                  type="date"
                  value={card.due_date ? format(new Date(card.due_date), 'yyyy-MM-dd') : ''}
                  onChange={handleDueDateChange}
                  style={{
                    width: '100%', padding: '6px 8px', borderRadius: 4,
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-input)', color: 'var(--text-primary)',
                    fontSize: 13, outline: 'none'
                  }}
                />
                {card.due_date && (
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={handleRemoveDueDate}
                    style={{ marginTop: 4, width: '100%' }}
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>

            <button
              className={`sidebar-btn ${card.completed ? '' : ''}`}
              onClick={handleToggleComplete}
              style={card.completed ? { background: 'var(--success)', color: 'white' } : {}}
            >
              {card.completed ? '&#10003; Completed' : '&#9744; Mark Complete'}
            </button>

            <div style={{ marginTop: 16, fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>
              Actions
            </div>

            <button className="sidebar-btn" onClick={handleArchiveCard}>
              &#128451; Archive
            </button>

            <button className="sidebar-btn danger" onClick={handleDeleteCard}>
              &#128465; Delete
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ChecklistAddItem({ onAdd }) {
  const [value, setValue] = useState('');
  const [adding, setAdding] = useState(false);

  if (!adding) {
    return (
      <button
        className="btn btn-secondary btn-sm"
        onClick={() => setAdding(true)}
        style={{ marginTop: 4 }}
      >
        + Add an item
      </button>
    );
  }

  return (
    <div className="checklist-add-item">
      <input
        value={value}
        onChange={e => setValue(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter' && value.trim()) {
            onAdd(value.trim());
            setValue('');
          }
          if (e.key === 'Escape') {
            setAdding(false);
            setValue('');
          }
        }}
        placeholder="Add an item..."
        autoFocus
      />
      <div className="form-actions" style={{ marginTop: 4 }}>
        <button
          className="btn btn-primary btn-sm"
          onClick={() => {
            if (value.trim()) {
              onAdd(value.trim());
              setValue('');
            }
          }}
        >
          Add
        </button>
        <button
          className="btn btn-secondary btn-sm"
          onClick={() => { setAdding(false); setValue(''); }}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
