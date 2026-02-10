const API = '/api';

async function request(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(err.error || 'Request failed');
  }
  if (res.status === 204 || options.method === 'DELETE') {
    return { success: true };
  }
  return res.json();
}

// Boards
export const getBoards = () => request(`${API}/boards`);
export const getBoard = (id) => request(`${API}/boards/${id}`);
export const createBoard = (data) => request(`${API}/boards`, { method: 'POST', body: JSON.stringify(data) });
export const updateBoard = (id, data) => request(`${API}/boards/${id}`, { method: 'PUT', body: JSON.stringify(data) });
export const deleteBoard = (id) => request(`${API}/boards/${id}`, { method: 'DELETE' });
export const archiveBoard = (id, archived) => request(`${API}/boards/${id}/archive`, { method: 'PATCH', body: JSON.stringify({ archived }) });
export const reorderBoards = (boardIds) => request(`${API}/boards/reorder`, { method: 'PUT', body: JSON.stringify({ board_ids: boardIds }) });

// Lists
export const createList = (data) => request(`${API}/lists`, { method: 'POST', body: JSON.stringify(data) });
export const updateList = (id, data) => request(`${API}/lists/${id}`, { method: 'PUT', body: JSON.stringify(data) });
export const deleteList = (id) => request(`${API}/lists/${id}`, { method: 'DELETE' });
export const archiveList = (id, archived) => request(`${API}/lists/${id}/archive`, { method: 'PATCH', body: JSON.stringify({ archived }) });
export const reorderLists = (boardId, listIds) => request(`${API}/lists/reorder`, { method: 'PUT', body: JSON.stringify({ board_id: boardId, list_ids: listIds }) });

// Cards
export const createCard = (data) => request(`${API}/cards`, { method: 'POST', body: JSON.stringify(data) });
export const getCard = (id) => request(`${API}/cards/${id}`);
export const updateCard = (id, data) => request(`${API}/cards/${id}`, { method: 'PUT', body: JSON.stringify(data) });
export const deleteCard = (id) => request(`${API}/cards/${id}`, { method: 'DELETE' });
export const archiveCard = (id, archived) => request(`${API}/cards/${id}/archive`, { method: 'PATCH', body: JSON.stringify({ archived }) });
export const moveCard = (cardId, listId, position) => request(`${API}/cards/${cardId}/move`, { method: 'PUT', body: JSON.stringify({ list_id: listId, position }) });
export const reorderCards = (listId, cardIds) => request(`${API}/cards/reorder`, { method: 'PUT', body: JSON.stringify({ list_id: listId, card_ids: cardIds }) });
export const addCardLabel = (cardId, labelId) => request(`${API}/cards/${cardId}/labels`, { method: 'POST', body: JSON.stringify({ label_id: labelId }) });
export const removeCardLabel = (cardId, labelId) => request(`${API}/cards/${cardId}/labels/${labelId}`, { method: 'DELETE' });

// Labels
export const createLabel = (data) => request(`${API}/labels`, { method: 'POST', body: JSON.stringify(data) });
export const updateLabel = (id, data) => request(`${API}/labels/${id}`, { method: 'PUT', body: JSON.stringify(data) });
export const deleteLabel = (id) => request(`${API}/labels/${id}`, { method: 'DELETE' });

// Checklists
export const createChecklist = (cardId, data) => request(`${API}/checklists`, { method: 'POST', body: JSON.stringify({ card_id: cardId, ...data }) });
export const updateChecklist = (id, data) => request(`${API}/checklists/${id}`, { method: 'PUT', body: JSON.stringify(data) });
export const deleteChecklist = (id) => request(`${API}/checklists/${id}`, { method: 'DELETE' });
export const createChecklistItem = (checklistId, data) => request(`${API}/checklists/${checklistId}/items`, { method: 'POST', body: JSON.stringify(data) });
export const updateChecklistItem = (id, data) => request(`${API}/checklists/items/${id}`, { method: 'PUT', body: JSON.stringify(data) });
export const deleteChecklistItem = (id) => request(`${API}/checklists/items/${id}`, { method: 'DELETE' });

// Activities
export const getActivities = (boardId) => request(`${API}/activities?board_id=${boardId}`);

// Search
export const search = (q) => request(`${API}/search?q=${encodeURIComponent(q)}`);

// Export/Import
export const exportData = () => request(`${API}/export`);
export const importData = (data) => request(`${API}/import`, { method: 'POST', body: JSON.stringify({ data }) });
