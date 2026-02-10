import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { format, isPast, isToday, isTomorrow, addDays, isBefore } from 'date-fns';
import * as api from '../api';
import CardDetailModal from './CardDetailModal';

export default function BoardView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [board, setBoard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedCard, setSelectedCard] = useState(null);
  const [addingListTitle, setAddingListTitle] = useState('');
  const [showAddList, setShowAddList] = useState(false);
  const [addingCardListId, setAddingCardListId] = useState(null);
  const [addingCardTitle, setAddingCardTitle] = useState('');
  const [listMenuId, setListMenuId] = useState(null);
  const [selectedCards, setSelectedCards] = useState(new Set());
  const [filterLabel, setFilterLabel] = useState('');
  const [filterDue, setFilterDue] = useState('');
  const [filterComplete, setFilterComplete] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const addCardRef = useRef(null);

  const loadBoard = useCallback(async () => {
    try {
      const data = await api.getBoard(id);
      setBoard(data);
    } catch (err) {
      console.error('Failed to load board:', err);
      navigate('/');
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => { loadBoard(); }, [loadBoard]);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
      if (e.key === 'n' && !selectedCard) {
        e.preventDefault();
        if (board?.lists?.length > 0) {
          setAddingCardListId(board.lists[0].id);
          setTimeout(() => addCardRef.current?.focus(), 50);
        }
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [board, selectedCard]);

  const onDragEnd = useCallback(async (result) => {
    const { destination, source, draggableId, type } = result;
    if (!destination) return;
    if (destination.droppableId === source.droppableId && destination.index === source.index) return;

    if (type === 'list') {
      const newLists = Array.from(board.lists);
      const [removed] = newLists.splice(source.index, 1);
      newLists.splice(destination.index, 0, removed);
      setBoard(prev => ({ ...prev, lists: newLists }));
      try {
        await api.reorderLists(board.id, newLists.map(l => l.id));
      } catch (err) {
        console.error('Failed to reorder lists:', err);
        loadBoard();
      }
    } else {
      const sourceList = board.lists.find(l => l.id === source.droppableId);
      const destList = board.lists.find(l => l.id === destination.droppableId);

      if (source.droppableId === destination.droppableId) {
        const newCards = Array.from(sourceList.cards);
        const [removed] = newCards.splice(source.index, 1);
        newCards.splice(destination.index, 0, removed);
        const newLists = board.lists.map(l =>
          l.id === sourceList.id ? { ...l, cards: newCards } : l
        );
        setBoard(prev => ({ ...prev, lists: newLists }));
        try {
          await api.reorderCards(sourceList.id, newCards.map(c => c.id));
        } catch (err) {
          console.error('Failed to reorder cards:', err);
          loadBoard();
        }
      } else {
        const sourceCards = Array.from(sourceList.cards);
        const [removed] = sourceCards.splice(source.index, 1);
        const destCards = Array.from(destList.cards);
        destCards.splice(destination.index, 0, removed);
        const newLists = board.lists.map(l => {
          if (l.id === sourceList.id) return { ...l, cards: sourceCards };
          if (l.id === destList.id) return { ...l, cards: destCards };
          return l;
        });
        setBoard(prev => ({ ...prev, lists: newLists }));
        try {
          await api.moveCard(draggableId, destList.id, destination.index);
        } catch (err) {
          console.error('Failed to move card:', err);
          loadBoard();
        }
      }
    }
  }, [board, loadBoard]);

  const handleCreateList = async (e) => {
    e.preventDefault();
    if (!addingListTitle.trim()) return;
    try {
      const list = await api.createList({ board_id: board.id, title: addingListTitle.trim() });
      setBoard(prev => ({ ...prev, lists: [...prev.lists, list] }));
      setAddingListTitle('');
    } catch (err) {
      console.error('Failed to create list:', err);
    }
  };

  const handleCreateCard = async (listId) => {
    if (!addingCardTitle.trim()) return;
    try {
      const card = await api.createCard({ list_id: listId, title: addingCardTitle.trim() });
      setBoard(prev => ({
        ...prev,
        lists: prev.lists.map(l =>
          l.id === listId ? { ...l, cards: [...l.cards, card] } : l
        )
      }));
      setAddingCardTitle('');
    } catch (err) {
      console.error('Failed to create card:', err);
    }
  };

  const handleUpdateListTitle = async (listId, title) => {
    if (!title.trim()) return;
    try {
      await api.updateList(listId, { title: title.trim() });
      setBoard(prev => ({
        ...prev,
        lists: prev.lists.map(l =>
          l.id === listId ? { ...l, title: title.trim() } : l
        )
      }));
    } catch (err) {
      console.error('Failed to update list:', err);
    }
  };

  const handleArchiveList = async (listId) => {
    try {
      await api.archiveList(listId, true);
      setBoard(prev => ({
        ...prev,
        lists: prev.lists.filter(l => l.id !== listId)
      }));
      setListMenuId(null);
    } catch (err) {
      console.error('Failed to archive list:', err);
    }
  };

  const handleDeleteList = async (listId) => {
    if (!confirm('Delete this list and all its cards?')) return;
    try {
      await api.deleteList(listId);
      setBoard(prev => ({
        ...prev,
        lists: prev.lists.filter(l => l.id !== listId)
      }));
      setListMenuId(null);
    } catch (err) {
      console.error('Failed to delete list:', err);
    }
  };

  const handleBoardTitleChange = async (e) => {
    const title = e.target.value;
    setBoard(prev => ({ ...prev, title }));
  };

  const handleBoardTitleBlur = async () => {
    if (board.title.trim()) {
      await api.updateBoard(board.id, { title: board.title.trim() });
    }
  };

  const handleCardClick = (card, e) => {
    if (e.ctrlKey || e.metaKey) {
      setSelectedCards(prev => {
        const next = new Set(prev);
        if (next.has(card.id)) next.delete(card.id);
        else next.add(card.id);
        return next;
      });
    } else {
      setSelectedCards(new Set());
      setSelectedCard(card);
    }
  };

  const handleCardUpdate = (updatedCard) => {
    setBoard(prev => ({
      ...prev,
      lists: prev.lists.map(l => ({
        ...l,
        cards: l.cards.map(c => c.id === updatedCard.id ? { ...c, ...updatedCard } : c)
      }))
    }));
  };

  const handleCardDelete = (cardId) => {
    setBoard(prev => ({
      ...prev,
      lists: prev.lists.map(l => ({
        ...l,
        cards: l.cards.filter(c => c.id !== cardId)
      }))
    }));
    setSelectedCard(null);
  };

  const handleCardArchive = (cardId) => {
    setBoard(prev => ({
      ...prev,
      lists: prev.lists.map(l => ({
        ...l,
        cards: l.cards.filter(c => c.id !== cardId)
      }))
    }));
    setSelectedCard(null);
  };

  const filterCards = (cards) => {
    return cards.filter(card => {
      if (filterLabel && !card.labels?.some(l => l.id === filterLabel)) return false;
      if (filterComplete === 'completed' && !card.completed) return false;
      if (filterComplete === 'incomplete' && card.completed) return false;
      if (filterDue === 'overdue' && !(card.due_date && isPast(new Date(card.due_date)) && !card.completed)) return false;
      if (filterDue === 'today' && !(card.due_date && isToday(new Date(card.due_date)))) return false;
      if (filterDue === 'week' && !(card.due_date && isBefore(new Date(card.due_date), addDays(new Date(), 7)))) return false;
      if (filterDue === 'none' && card.due_date) return false;
      return true;
    });
  };

  const getDueDateBadge = (card) => {
    if (!card.due_date) return null;
    const due = new Date(card.due_date);
    const now = new Date();
    let className = 'card-badge';
    let text = format(due, 'MMM d');

    if (card.completed) {
      className += ' completed';
    } else if (isPast(due)) {
      className += ' overdue';
    } else if (isToday(due) || isTomorrow(due)) {
      className += ' due-soon';
    }

    return <span className={className}>{'\u23F0'} {text}</span>;
  };

  if (loading) {
    return <div className="loading"><div className="spinner" />Loading board...</div>;
  }

  if (!board) {
    return <div className="loading">Board not found</div>;
  }

  const bgStyle = board.background?.startsWith('http')
    ? { backgroundImage: `url(${board.background})`, backgroundSize: 'cover' }
    : { background: board.background || '#0079bf' };

  return (
    <div className="board-view" style={bgStyle}>
      <div className="board-header">
        <input
          className="board-title-input"
          value={board.title}
          onChange={handleBoardTitleChange}
          onBlur={handleBoardTitleBlur}
          onKeyDown={e => e.key === 'Enter' && e.target.blur()}
          data-testid="board-title"
        />
        <div className="board-actions">
          <button
            className={`board-btn ${showFilters ? 'active' : ''}`}
            onClick={() => setShowFilters(!showFilters)}
          >
            &#9783; Filter
          </button>
          <button
            className="board-btn"
            onClick={async () => {
              await api.archiveBoard(board.id, true);
              navigate('/');
            }}
          >
            Archive Board
          </button>
        </div>
      </div>

      {showFilters && (
        <div className="filter-bar">
          <label>
            Label:
            <select value={filterLabel} onChange={e => setFilterLabel(e.target.value)}>
              <option value="">All</option>
              {board.labels?.map(l => (
                <option key={l.id} value={l.id}>{l.name || l.color}</option>
              ))}
            </select>
          </label>
          <label>
            Due:
            <select value={filterDue} onChange={e => setFilterDue(e.target.value)}>
              <option value="">All</option>
              <option value="overdue">Overdue</option>
              <option value="today">Today</option>
              <option value="week">This week</option>
              <option value="none">No date</option>
            </select>
          </label>
          <label>
            Status:
            <select value={filterComplete} onChange={e => setFilterComplete(e.target.value)}>
              <option value="">All</option>
              <option value="completed">Completed</option>
              <option value="incomplete">Incomplete</option>
            </select>
          </label>
          {(filterLabel || filterDue || filterComplete) && (
            <button
              className="board-btn"
              onClick={() => { setFilterLabel(''); setFilterDue(''); setFilterComplete(''); }}
            >
              Clear filters
            </button>
          )}
        </div>
      )}

      <DragDropContext onDragEnd={onDragEnd}>
        <Droppable droppableId="board" type="list" direction="horizontal">
          {(provided) => (
            <div
              className="lists-container"
              ref={provided.innerRef}
              {...provided.droppableProps}
            >
              {board.lists.map((list, index) => (
                <Draggable key={list.id} draggableId={list.id} index={index}>
                  {(provided, snapshot) => (
                    <div
                      className="list"
                      ref={provided.innerRef}
                      {...provided.draggableProps}
                      style={{
                        ...provided.draggableProps.style,
                        opacity: snapshot.isDragging ? 0.8 : 1
                      }}
                    >
                      <div className="list-header" {...provided.dragHandleProps}>
                        <input
                          className="list-title-input"
                          defaultValue={list.title}
                          onBlur={(e) => handleUpdateListTitle(list.id, e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') e.target.blur();
                          }}
                          data-testid={`list-title-${list.id}`}
                        />
                        <div style={{ position: 'relative' }}>
                          <button
                            className="list-menu-btn"
                            onClick={() => setListMenuId(listMenuId === list.id ? null : list.id)}
                          >
                            &#8943;
                          </button>
                          {listMenuId === list.id && (
                            <>
                              <div className="backdrop" onClick={() => setListMenuId(null)} />
                              <div className="list-menu">
                                <button
                                  className="list-menu-item"
                                  onClick={() => {
                                    setAddingCardListId(list.id);
                                    setListMenuId(null);
                                  }}
                                >
                                  Add card
                                </button>
                                <button
                                  className="list-menu-item"
                                  onClick={() => handleArchiveList(list.id)}
                                >
                                  Archive list
                                </button>
                                <button
                                  className="list-menu-item danger"
                                  onClick={() => handleDeleteList(list.id)}
                                >
                                  Delete list
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      </div>

                      <Droppable droppableId={list.id} type="card">
                        {(provided, snapshot) => (
                          <div className="list-cards">
                            <div
                              className="list-cards-inner"
                              ref={provided.innerRef}
                              {...provided.droppableProps}
                              style={{
                                background: snapshot.isDraggingOver
                                  ? 'rgba(0,0,0,0.04)' : 'transparent',
                                borderRadius: 8,
                                transition: 'background 0.1s'
                              }}
                            >
                              {filterCards(list.cards).map((card, cardIndex) => (
                                <Draggable
                                  key={card.id}
                                  draggableId={card.id}
                                  index={cardIndex}
                                >
                                  {(provided, snapshot) => (
                                    <div
                                      className={`card ${card.completed ? 'completed' : ''} ${snapshot.isDragging ? 'dragging' : ''} ${selectedCards.has(card.id) ? 'selected' : ''}`}
                                      ref={provided.innerRef}
                                      {...provided.draggableProps}
                                      {...provided.dragHandleProps}
                                      onClick={(e) => handleCardClick(card, e)}
                                      data-testid={`card-${card.id}`}
                                    >
                                      {card.labels && card.labels.length > 0 && (
                                        <div className="card-labels">
                                          {card.labels.map(label => (
                                            <span
                                              key={label.id}
                                              className="card-label"
                                              style={{ background: label.color }}
                                              title={label.name}
                                            />
                                          ))}
                                        </div>
                                      )}
                                      <div className="card-title">{card.title}</div>
                                      <div className="card-badges">
                                        {getDueDateBadge(card)}
                                        {card.description && (
                                          <span className="card-badge" title="Has description">
                                            &#9776;
                                          </span>
                                        )}
                                        {(card.total_checklist_items > 0) && (
                                          <span
                                            className={`card-badge ${card.completed_checklist_items === card.total_checklist_items ? 'completed' : ''}`}
                                          >
                                            &#9745; {card.completed_checklist_items}/{card.total_checklist_items}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  )}
                                </Draggable>
                              ))}
                              {provided.placeholder}
                            </div>
                          </div>
                        )}
                      </Droppable>

                      <div className="list-footer">
                        {addingCardListId === list.id ? (
                          <div className="add-card-form">
                            <textarea
                              ref={addCardRef}
                              placeholder="Enter a title for this card..."
                              value={addingCardTitle}
                              onChange={e => setAddingCardTitle(e.target.value)}
                              onKeyDown={e => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                  e.preventDefault();
                                  handleCreateCard(list.id);
                                }
                                if (e.key === 'Escape') {
                                  setAddingCardListId(null);
                                  setAddingCardTitle('');
                                }
                              }}
                              autoFocus
                              data-testid="new-card-title"
                            />
                            <div className="form-actions">
                              <button
                                className="btn btn-primary btn-sm"
                                onClick={() => handleCreateCard(list.id)}
                                data-testid="create-card-submit"
                              >
                                Add card
                              </button>
                              <button
                                className="btn btn-secondary btn-sm"
                                onClick={() => {
                                  setAddingCardListId(null);
                                  setAddingCardTitle('');
                                }}
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            className="add-card-btn"
                            onClick={() => {
                              setAddingCardListId(list.id);
                              setAddingCardTitle('');
                            }}
                            data-testid={`add-card-btn-${list.id}`}
                          >
                            + Add a card
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </Draggable>
              ))}
              {provided.placeholder}

              {showAddList ? (
                <form className="add-list-form" onSubmit={handleCreateList}>
                  <input
                    placeholder="Enter list title..."
                    value={addingListTitle}
                    onChange={e => setAddingListTitle(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Escape') {
                        setShowAddList(false);
                        setAddingListTitle('');
                      }
                    }}
                    autoFocus
                    data-testid="new-list-title"
                  />
                  <div className="form-actions">
                    <button type="submit" className="btn btn-primary btn-sm" data-testid="create-list-submit">
                      Add list
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => { setShowAddList(false); setAddingListTitle(''); }}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  className="add-list-btn"
                  onClick={() => setShowAddList(true)}
                  data-testid="add-list-btn"
                >
                  + Add another list
                </button>
              )}
            </div>
          )}
        </Droppable>
      </DragDropContext>

      {selectedCard && (
        <CardDetailModal
          cardId={selectedCard.id}
          listTitle={board.lists.find(l => l.cards.some(c => c.id === selectedCard.id))?.title || ''}
          boardLabels={board.labels || []}
          boardId={board.id}
          onClose={() => setSelectedCard(null)}
          onUpdate={handleCardUpdate}
          onDelete={handleCardDelete}
          onArchive={handleCardArchive}
          onLabelsChange={loadBoard}
        />
      )}
    </div>
  );
}
